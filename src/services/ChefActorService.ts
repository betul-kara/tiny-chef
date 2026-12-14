import {
  CarriedPlate,
  ChefActorFacing,
  ChefTaskPreview,
  ClickRippleState,
  IChefActorService,
} from '../core/interfaces/ICafeSoulServices';
import { IEventBus } from '../core/interfaces/IEventBus';
import { IGridMap } from '../core/interfaces/IGridMap';
import { IPathfinder } from '../core/interfaces/IPathfinder';
import { IRecipeRepository } from '../core/interfaces/IRepositories';
import { IAudioService, IEconomyService, ILocalizationService } from '../core/interfaces/IServices';
import {
  IChefUpgradeProvider,
  ICookingService,
  ICustomerService,
} from '../core/interfaces/ISimulationServices';
import { StoveState } from '../core/types/GameEnums';
import { GridPoint, WorldPosition } from '../core/types/GridPoint';
import { PathFollower } from '../entities/PathFollower';

type ChefTask =
  | { kind: 'walk_tile'; tile: GridPoint }
  | { kind: 'start_cook'; stoveId: string; recipeId: string }
  | { kind: 'collect_stove'; stoveId: string }
  | { kind: 'deposit_counter'; counterId: string; recipeId: string; portions: number; isFresh: boolean; stoveId: string }
  | { kind: 'pickup_counter'; counterId: string; reserved?: boolean }
  | { kind: 'deliver_plate'; tableId: string; seatIndex: 0 | 1; recipeId: string }
  | { kind: 'clean_table'; tableId: string };

const MAX_QUEUED_TASKS = 3;
const RIPPLE_DURATION_SECONDS = 0.45;
const CARDINAL_OFFSETS: readonly [number, number][] = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
];
const DIAGONAL_OFFSETS: readonly [number, number][] = [
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1],
];

/**
 * Physical Tiny Chef controller with zero teleportation:
 * walks to stoves, counters, and tables in strict order (up to 3 queued clicks)
 * and supports Multi-Plate Tray pickup when upgraded.
 */
export class ChefActorService implements IChefActorService {
  private readonly mover: PathFollower;
  private readonly gridMap: IGridMap;
  private readonly pathfinder: IPathfinder;
  private readonly cooking: ICookingService;
  private readonly customers: ICustomerService;
  private readonly upgrades: IChefUpgradeProvider;
  private readonly recipeRepo: IRecipeRepository;
  private readonly economy: IEconomyService;
  private readonly audio: IAudioService;
  private readonly i18n: ILocalizationService;
  private readonly eventBus: IEventBus;

  private activeTask: ChefTask | null = null;
  private readonly queue: ChefTask[] = [];
  private carriedBatch: { recipeId: string; portions: number; isFresh: boolean; stoveId: string; targetCounterId: string } | null = null;
  private readonly carriedPlates: Array<{ recipeId: string; isFresh: boolean }> = [];
  private cleanElapsed = 0;
  private cleanTotal = 0.6;
  private _lastClickRipple: { col: number; row: number; age: number } | null = null;

  constructor(
    gridMap: IGridMap,
    pathfinder: IPathfinder,
    cooking: ICookingService,
    customers: ICustomerService,
    upgrades: IChefUpgradeProvider,
    recipeRepo: IRecipeRepository,
    economy: IEconomyService,
    audio: IAudioService,
    i18n: ILocalizationService,
    eventBus: IEventBus,
  ) {
    this.gridMap = gridMap;
    this.pathfinder = pathfinder;
    this.cooking = cooking;
    this.customers = customers;
    this.upgrades = upgrades;
    this.recipeRepo = recipeRepo;
    this.economy = economy;
    this.audio = audio;
    this.i18n = i18n;
    this.eventBus = eventBus;
    this.mover = new PathFollower(new GridPoint(2, 1));

    this.subscribeLifecycleEvents();
  }

  public get position(): WorldPosition {
    return this.mover.position;
  }

  public get facing(): ChefActorFacing {
    return this.mover.facing;
  }

  public get isMoving(): boolean {
    return this.mover.isMoving;
  }

  public get isCleaning(): boolean {
    return this.activeTask?.kind === 'clean_table' && !this.mover.isMoving;
  }

  public get cleaningProgress(): number {
    if (!this.isCleaning || this.cleanTotal <= 0) return 0;
    return Math.min(1, this.cleanElapsed / this.cleanTotal);
  }

  public get carriedItems(): readonly CarriedPlate[] {
    if (this.carriedBatch) {
      return [
        {
          recipeId: this.carriedBatch.recipeId,
          isFresh: this.carriedBatch.isFresh,
          portions: this.carriedBatch.portions,
        },
      ];
    }
    return this.carriedPlates.map((p) => ({
      recipeId: p.recipeId,
      isFresh: p.isFresh,
    }));
  }

  public hasCarriedRecipe(recipeId: string): boolean {
    return this.carriedPlates.some((p) => p.recipeId === recipeId);
  }

  public get queuedPreviews(): readonly ChefTaskPreview[] {
    const previews: ChefTaskPreview[] = [];
    const list = this.activeTask ? [this.activeTask, ...this.queue] : this.queue;
    let step = 1;
    for (const task of list) {
      const pos = this.resolveTaskTargetPos(task);
      if (pos) {
        previews.push({ col: pos.col, row: pos.row, stepNumber: step++ });
      }
    }
    return previews;
  }

  public get lastClickRipple(): ClickRippleState | null {
    return this._lastClickRipple;
  }

  public moveToTile(tile: GridPoint): void {
    if (!this.gridMap.isWalkable(tile)) return;
    this._lastClickRipple = { col: tile.col, row: tile.row, age: 0 };

    if (!this.activeTask && this.carriedPlates.length === 0 && !this.carriedBatch) {
      this.pushTask({ kind: 'walk_tile', tile });
    } else if (this.queue.length === 0 && this.activeTask?.kind === 'walk_tile') {
      this.activeTask = null;
      this.pushTask({ kind: 'walk_tile', tile });
    }
  }

  public enqueueCook(stoveId: string, recipeId: string): boolean {
    const stove = this.cooking.getStove(stoveId);
    const recipe = this.recipeRepo.getById(recipeId);
    if (!stove || !recipe || stove.state !== StoveState.Idle) return false;
    if (!this.economy.canAfford(recipe.cookCost)) {
      this.audio.playError();
      this.eventBus.emit('ui:toast', { message: this.i18n.t('toast.notEnoughCash'), tone: 'warning' });
      return false;
    }

    if (this.hasQueuedTaskFor('start_cook', stoveId)) return true;
    this.pushTask({ kind: 'start_cook', stoveId, recipeId });
    return true;
  }

  public enqueueCollectStove(stoveId: string): void {
    const stove = this.cooking.getStove(stoveId);
    if (!stove || !stove.isReady || !stove.activeRecipeId) return;

    if (!this.cooking.canAcceptRecipeOnCounters(stove.activeRecipeId)) {
      const recipe = this.recipeRepo.getById(stove.activeRecipeId);
      const recipeLabel = recipe ? this.i18n.t(recipe.nameKey) : stove.activeRecipeId;
      this.audio.playError();
      this.eventBus.emit('ui:toast', {
        message: this.i18n.t('toast.needAssignedCounter', { recipe: recipeLabel }),
        tone: 'warning',
      });
      return;
    }

    if (this.hasQueuedTaskFor('collect_stove', stoveId)) return;
    this.pushTask({ kind: 'collect_stove', stoveId });
  }

  public enqueuePickupFromCounter(counterId: string): void {
    const counter = this.cooking.getCounter(counterId);
    if (!counter) return;

    const allTasks = this.activeTask ? [this.activeTask, ...this.queue] : this.queue;
    const queuedForCounter = allTasks.filter((t) => t.kind === 'pickup_counter' && t.counterId === counterId).length;

    if (counter.isEmpty) {
      const canReturnToCounter = Boolean(counter.assignedRecipeId && this.hasCarriedRecipe(counter.assignedRecipeId));
      if (!canReturnToCounter || queuedForCounter >= 1) return;
      this.pushTask({ kind: 'pickup_counter', counterId, reserved: false });
      return;
    }

    const stockedId = counter.stock?.recipeId;
    const trayCap = this.upgrades.getChefTrayCapacity();
    if (stockedId && this.hasCarriedRecipe(stockedId)) {
      const carriedSame = this.carriedPlates.filter((p) => p.recipeId === stockedId).length;
      const demand = this.countWaitingDemandFor(stockedId);
      if (this.carriedPlates.length >= trayCap || carriedSame >= demand) {
        if (queuedForCounter >= 1) return;
        this.pushTask({ kind: 'pickup_counter', counterId, reserved: false });
        return;
      }
    }

    if (!this.cooking.reservePortionOnCounter(counterId)) return;
    this.pushTask({ kind: 'pickup_counter', counterId, reserved: true });
  }

  public enqueueServeOrCleanTable(tableId: string, preferredSeatIndex?: 0 | 1): void {
    const table = this.customers.getTable(tableId);
    if (!table) return;

    if (table.isDirty) {
      if (this.hasQueuedTaskFor('clean_table', tableId)) return;
      table.cleanClaimedByWaiterId = 'chef';
      this.eventBus.emit('chef:claimedTable', { tableId });
      this.pushTask({ kind: 'clean_table', tableId });
      return;
    }

    const allTasks = this.activeTask ? [this.activeTask, ...this.queue] : this.queue;
    const queuedSeats = new Set<0 | 1>();
    for (const task of allTasks) {
      if (task.kind === 'deliver_plate' && task.tableId === tableId) {
        queuedSeats.add(task.seatIndex);
      }
    }

    const candidates = this.customers
      .getWaitingCustomersAtTable(tableId)
      .filter((c) => !queuedSeats.has(c.seatIndex));
    if (candidates.length === 0) return;

    const ordered =
      preferredSeatIndex !== undefined
        ? [...candidates].sort((a, b) => (a.seatIndex === preferredSeatIndex ? -1 : b.seatIndex === preferredSeatIndex ? 1 : 0))
        : candidates;

    const readyTarget = ordered.find((c) => this.hasUncommittedSupplyFor(c.desiredRecipeId));
    if (!readyTarget) {
      const firstWanted = ordered[0];
      this.audio.playError();
      const wanted = this.recipeRepo.getById(firstWanted.desiredRecipeId);
      const recipeName = wanted ? this.i18n.t(wanted.nameKey) : firstWanted.desiredRecipeId;
      const counter = this.cooking.findCounterWithExactRecipe(firstWanted.desiredRecipeId);
      if (counter) {
        this.eventBus.emit('vfx:bounce', { instanceId: counter.furnitureId });
        this.eventBus.emit('ui:toast', {
          message: this.i18n.t('toast.pickUpFromCounterFirst', { recipe: recipeName }),
          tone: 'warning',
        });
      } else {
        this.eventBus.emit('ui:toast', {
          message: this.i18n.t('toast.wrongDishMissing', { recipe: recipeName }),
          tone: 'warning',
        });
      }
      return;
    }

    table.claimSeat(readyTarget.seatIndex, 'chef');
    this.eventBus.emit('chef:claimedTable', { tableId, seatIndex: readyTarget.seatIndex });
    this.pushTask({
      kind: 'deliver_plate',
      tableId,
      seatIndex: readyTarget.seatIndex,
      recipeId: readyTarget.desiredRecipeId,
    });
  }

  public cancelTasksForFurniture(furnitureId: string): void {
    if (this.activeTask && this.taskTouchesFurniture(this.activeTask, furnitureId)) {
      this.releaseClaimForTask(this.activeTask);
      this.activeTask = null;
      this.cleanElapsed = 0;
    }
    for (let i = this.queue.length - 1; i >= 0; i -= 1) {
      if (this.taskTouchesFurniture(this.queue[i], furnitureId)) {
        this.releaseClaimForTask(this.queue[i]);
        this.queue.splice(i, 1);
      }
    }
  }

  public resetForBranch(): void {
    this.activeTask = null;
    this.queue.length = 0;
    this.carriedBatch = null;
    this.carriedPlates.length = 0;
    this.cleanElapsed = 0;
    this._lastClickRipple = null;
    this.mover.teleport(this.gridMap.entranceTile);
  }

  public update(deltaSeconds: number): void {
    if (this._lastClickRipple) {
      this._lastClickRipple.age += deltaSeconds;
      if (this._lastClickRipple.age >= RIPPLE_DURATION_SECONDS) {
        this._lastClickRipple = null;
      }
    }

    this.pruneInvalidTasks();

    if (!this.activeTask) {
      this.startNextQueuedTask();
      if (!this.activeTask) return;
    }

    if (this.activeTask.kind === 'clean_table' && !this.mover.isMoving) {
      if (!this.customers.getTable(this.activeTask.tableId)?.isDirty) {
        this.releaseCleanClaim(this.activeTask.tableId);
        this.activeTask = null;
        this.cleanElapsed = 0;
        this.startNextQueuedTask();
        return;
      }
      this.cleanElapsed += deltaSeconds;
      if (this.cleanElapsed >= this.cleanTotal) {
        this.finishCleanTable(this.activeTask.tableId);
        this.activeTask = null;
        this.startNextQueuedTask();
      }
      return;
    }

    const arrived = this.mover.advance(deltaSeconds, this.upgrades.getChefWalkSpeed());
    if (arrived) {
      this.handleArrivedAtTaskTarget();
    }
  }

  private subscribeLifecycleEvents(): void {
    this.eventBus.on('build:modeChanged', ({ active }) => {
      if (active) {
        this.clearAllTasksForBuildMode();
      } else if (!this.gridMap.isWalkable(this.mover.currentGridPoint)) {
        this.mover.teleport(this.gridMap.findNearestWalkableTile(this.mover.currentGridPoint));
      }
    });
    this.eventBus.on('customer:walkedOut', ({ tableId, seatIndex }) => {
      this.cancelServeTasksForTable(tableId, seatIndex);
    });
    this.eventBus.on('customer:served', ({ tableId, seatIndex }) => {
      this.cancelServeTasksForTable(tableId, seatIndex);
    });
    this.eventBus.on('table:cleaned', ({ tableId }) => {
      this.cancelCleanTasksForTable(tableId);
    });
    this.eventBus.on('cooking:started', ({ stoveId }) => {
      this.cancelStartCookForStove(stoveId);
    });
  }

  private clearAllTasksForBuildMode(): void {
    if (this.activeTask) this.releaseClaimForTask(this.activeTask);
    for (const task of this.queue) {
      this.releaseClaimForTask(task);
    }
    this.activeTask = null;
    this.queue.length = 0;
    this.cleanElapsed = 0;

    const remainingPlates: CarriedPlate[] = [];
    for (const plate of this.carriedPlates) {
      if (!this.cooking.returnPortionToCounter(plate.recipeId, plate.isFresh)) {
        remainingPlates.push(plate);
      }
    }
    this.carriedPlates.splice(0, this.carriedPlates.length, ...remainingPlates);

    if (this.carriedBatch) {
      const deposited = this.cooking.depositBatchToCounter(
        this.carriedBatch.targetCounterId,
        this.carriedBatch.recipeId,
        this.carriedBatch.portions,
        this.carriedBatch.isFresh,
        this.carriedBatch.stoveId,
      );
      if (!deposited) {
        this.cooking.restoreBatchToStove(
          this.carriedBatch.stoveId,
          this.carriedBatch.recipeId,
          this.carriedBatch.isFresh,
        );
      }
      this.carriedBatch = null;
    }
  }

  private pushTask(task: ChefTask): void {
    if (!this.activeTask) {
      this.beginTask(task);
      return;
    }

    if (this.queue.length >= MAX_QUEUED_TASKS) {
      const removed = this.queue.shift();
      if (removed) this.releaseClaimForTask(removed);
    }
    this.queue.push(task);
  }

  private startNextQueuedTask(): void {
    while (this.queue.length > 0 && !this.activeTask) {
      const next = this.queue.shift();
      if (next) this.beginTask(next);
    }
  }

  private beginTask(task: ChefTask): void {
    if (task.kind === 'walk_tile') {
      const path = this.pathfinder.findPath(this.mover.currentGridPoint, task.tile);
      if (path.length === 0) return;
      this.activeTask = task;
      this.mover.setPath(path);
      return;
    }

    const targetPos = this.resolveTaskTargetPos(task);
    if (!targetPos) {
      this.releaseClaimForTask(task);
      return;
    }

    const walkSpot = this.findFreeAdjacentTile(targetPos);
    if (!walkSpot) {
      this.releaseClaimForTask(task);
      return;
    }

    const path = this.pathfinder.findPath(this.mover.currentGridPoint, walkSpot);
    if (path.length === 0 && !this.mover.currentGridPoint.equals(walkSpot)) {
      this.releaseClaimForTask(task);
      return;
    }

    this.activeTask = task;
    if (task.kind === 'clean_table') {
      this.cleanElapsed = 0;
      this.cleanTotal = this.upgrades.getChefCleanDuration();
    }

    if (path.length > 0) {
      this.mover.setPath(path);
    } else if (task.kind !== 'clean_table') {
      this.handleArrivedAtTaskTarget();
    }
  }

  private hasUncommittedSupplyFor(recipeId: string): boolean {
    let supply = this.carriedPlates.filter((p) => p.recipeId === recipeId).length;
    const allTasks = this.activeTask ? [this.activeTask, ...this.queue] : this.queue;
    for (const task of allTasks) {
      if (task.kind === 'pickup_counter') {
        const c = this.cooking.getCounter(task.counterId);
        if (c && !c.isEmpty && c.stock?.recipeId === recipeId) {
          supply += 1;
        }
      } else if (task.kind === 'deliver_plate' && task.recipeId === recipeId) {
        supply -= 1;
      }
    }
    return supply > 0;
  }

  private handleArrivedAtTaskTarget(): void {
    const task = this.activeTask;
    if (!task) return;

    if (task.kind === 'walk_tile') {
      this.activeTask = null;
      this.startNextQueuedTask();
      return;
    }

    if (task.kind === 'start_cook') {
      this.cooking.startCooking(task.stoveId, task.recipeId);
      this.activeTask = null;
      this.startNextQueuedTask();
      return;
    }

    if (task.kind === 'collect_stove') {
      const pickup = this.cooking.pickupReadyBatchFromStove(task.stoveId);
      this.activeTask = null;
      if (pickup) {
        this.carriedBatch = {
          recipeId: pickup.recipeId,
          portions: pickup.portions,
          isFresh: pickup.isFresh,
          stoveId: task.stoveId,
          targetCounterId: pickup.targetCounterId,
        };
        this.beginTask({
          kind: 'deposit_counter',
          counterId: pickup.targetCounterId,
          recipeId: pickup.recipeId,
          portions: pickup.portions,
          isFresh: pickup.isFresh,
          stoveId: task.stoveId,
        });
      } else {
        this.startNextQueuedTask();
      }
      return;
    }

    if (task.kind === 'deposit_counter') {
      this.carriedBatch = null;
      this.cooking.depositBatchToCounter(task.counterId, task.recipeId, task.portions, task.isFresh, task.stoveId);
      this.activeTask = null;
      this.startNextQueuedTask();
      return;
    }

    if (task.kind === 'pickup_counter') {
      this.handleArrivedAtCounter(task.counterId, Boolean(task.reserved));
      task.reserved = false;
      this.activeTask = null;
      this.startNextQueuedTask();
      return;
    }

    if (task.kind === 'deliver_plate') {
      this.finishDeliverPlate(task.tableId, task.seatIndex, task.recipeId);
      this.activeTask = null;
      this.startNextQueuedTask();
      return;
    }

    if (task.kind === 'clean_table') {
      if (!this.customers.getTable(task.tableId)?.isDirty) {
        this.releaseCleanClaim(task.tableId);
        this.activeTask = null;
        this.startNextQueuedTask();
        return;
      }
      this.cleanElapsed = 0;
      this.cleanTotal = this.upgrades.getChefCleanDuration();
    }
  }

  private countWaitingDemandFor(recipeId: string): number {
    let count = 0;
    for (const c of this.customers.getWaitingCustomers()) {
      if (c.desiredRecipeId === recipeId) count += 1;
    }
    return count;
  }

  private returnAllMatchingToCounter(
    counter: NonNullable<ReturnType<ICookingService['getCounter']>>,
    recipeId: string,
  ): number {
    let returnedCount = 0;
    for (let i = this.carriedPlates.length - 1; i >= 0; i -= 1) {
      if (this.carriedPlates[i].recipeId !== recipeId) continue;
      const [plate] = this.carriedPlates.splice(i, 1);
      if (counter.addStock(plate.recipeId, 1, plate.isFresh)) {
        returnedCount += 1;
      } else {
        this.carriedPlates.splice(i, 0, plate);
        break;
      }
    }
    if (returnedCount > 0) {
      this.emitCounterReturnFeedback(counter.furnitureId);
    }
    return returnedCount;
  }

  private handleArrivedAtCounter(counterId: string, reserved: boolean): void {
    const releaseIfReserved = (): void => {
      if (reserved) {
        this.cooking.releasePortionReservation(counterId);
      }
    };

    const counter = this.cooking.getCounter(counterId);
    if (!counter) {
      releaseIfReserved();
      return;
    }

    const trayCap = this.upgrades.getChefTrayCapacity();
    if (counter.isEmpty) {
      releaseIfReserved();
      if (counter.assignedRecipeId) {
        this.returnAllMatchingToCounter(counter, counter.assignedRecipeId);
      }
      return;
    }

    const stockedId = counter.stock?.recipeId;
    const carriedSame = stockedId ? this.carriedPlates.filter((p) => p.recipeId === stockedId).length : 0;
    const demand = stockedId ? this.countWaitingDemandFor(stockedId) : 0;

    if (stockedId && carriedSame > 0 && (this.carriedPlates.length >= trayCap || carriedSame >= demand)) {
      releaseIfReserved();
      this.returnAllMatchingToCounter(counter, stockedId);
      return;
    }

    while (this.carriedPlates.length >= trayCap) {
      const oldest = this.carriedPlates[0];
      if (!oldest || !this.cooking.returnPortionToCounter(oldest.recipeId, oldest.isFresh)) {
        break;
      }
      this.carriedPlates.shift();
    }

    if (this.carriedPlates.length >= trayCap) {
      releaseIfReserved();
      return;
    }

    const dish = this.cooking.takePortionFromCounter(counterId, reserved);
    if (!dish) return;
    this.carriedPlates.push({ recipeId: dish.recipeId, isFresh: dish.isFresh });
    this.audio.playClick();
    this.eventBus.emit('vfx:bounce', { instanceId: counterId });
  }

  private emitCounterReturnFeedback(counterId: string): void {
    this.audio.playClick();
    this.eventBus.emit('vfx:bounce', { instanceId: counterId });
    this.eventBus.emit('ui:toast', { message: this.i18n.t('toast.plateReturned'), tone: 'info' });
  }

  private finishDeliverPlate(tableId: string, seatIndex: 0 | 1, recipeId: string): void {
    const idx = this.carriedPlates.findIndex((p) => p.recipeId === recipeId);
    if (idx !== -1) {
      const [plate] = this.carriedPlates.splice(idx, 1);
      const delivered = this.customers.deliverDishToTable(tableId, plate.recipeId, plate.isFresh, seatIndex);
      if (!delivered) {
        this.cooking.returnPortionToCounter(plate.recipeId, plate.isFresh);
      }
    }
    this.releaseSeatClaim(tableId, seatIndex);
  }

  private finishCleanTable(tableId: string): void {
    this.customers.cleanTable(tableId);
    this.releaseCleanClaim(tableId);
  }

  private pruneInvalidTasks(): void {
    for (let i = this.queue.length - 1; i >= 0; i -= 1) {
      if (!this.isTaskStillValid(this.queue[i])) {
        this.abortSingleTask(this.queue[i]);
        this.queue.splice(i, 1);
      }
    }

    if (this.activeTask && !this.isTaskStillValid(this.activeTask)) {
      this.abortSingleTask(this.activeTask);
      this.activeTask = null;
      this.cleanElapsed = 0;
      this.mover.setPath([]);
    }
  }

  private isTaskStillValid(task: ChefTask): boolean {
    switch (task.kind) {
      case 'walk_tile':
        return this.gridMap.isWalkable(task.tile);
      case 'start_cook':
        return this.cooking.getStove(task.stoveId)?.state === StoveState.Idle;
      case 'collect_stove':
        return Boolean(this.cooking.getStove(task.stoveId)?.isReady);
      case 'deposit_counter':
        return Boolean(this.gridMap.getFurnitureById(task.counterId));
      case 'pickup_counter': {
        const counter = this.cooking.getCounter(task.counterId);
        if (!counter) return false;
        if (!counter.isEmpty) return true;
        return Boolean(counter.assignedRecipeId && this.hasCarriedRecipe(counter.assignedRecipeId));
      }
      case 'deliver_plate':
        return this.customers
          .getWaitingCustomersAtTable(task.tableId)
          .some((c) => c.seatIndex === task.seatIndex);
      case 'clean_table':
        return Boolean(this.customers.getTable(task.tableId)?.isDirty);
    }
  }

  private abortSingleTask(task: ChefTask): void {
    this.releaseClaimForTask(task);
  }

  private cancelServeTasksForTable(tableId: string, seatIndex?: 0 | 1): void {
    this.cancelMatchingTasks(
      (t) =>
        t.kind === 'deliver_plate' &&
        t.tableId === tableId &&
        (seatIndex === undefined || t.seatIndex === seatIndex),
    );
  }

  private cancelCleanTasksForTable(tableId: string): void {
    this.cancelMatchingTasks((t) => t.kind === 'clean_table' && t.tableId === tableId);
  }

  private cancelStartCookForStove(stoveId: string): void {
    this.cancelMatchingTasks((t) => t.kind === 'start_cook' && t.stoveId === stoveId);
  }

  private cancelMatchingTasks(predicate: (task: ChefTask) => boolean): void {
    if (this.activeTask && predicate(this.activeTask)) {
      this.abortSingleTask(this.activeTask);
      this.activeTask = null;
      this.cleanElapsed = 0;
      this.mover.setPath([]);
    }
    for (let i = this.queue.length - 1; i >= 0; i -= 1) {
      if (predicate(this.queue[i])) {
        this.abortSingleTask(this.queue[i]);
        this.queue.splice(i, 1);
      }
    }
  }

  private resolveTaskTargetPos(task: ChefTask): GridPoint | undefined {
    switch (task.kind) {
      case 'walk_tile':
        return task.tile;
      case 'start_cook':
      case 'collect_stove':
        return this.gridMap.getFurnitureById(task.stoveId)?.position;
      case 'deposit_counter':
      case 'pickup_counter':
        return this.gridMap.getFurnitureById(task.counterId)?.position;
      case 'deliver_plate':
      case 'clean_table':
        return this.gridMap.getFurnitureById(task.tableId)?.position;
    }
  }

  private hasQueuedTaskFor(kind: ChefTask['kind'], targetId: string): boolean {
    const all = this.activeTask ? [this.activeTask, ...this.queue] : this.queue;
    return all.some((t) => t.kind === kind && this.taskTouchesFurniture(t, targetId));
  }

  private taskTouchesFurniture(task: ChefTask, furnitureId: string): boolean {
    switch (task.kind) {
      case 'walk_tile':
        return false;
      case 'start_cook':
      case 'collect_stove':
        return task.stoveId === furnitureId;
      case 'deposit_counter':
        return task.counterId === furnitureId || task.stoveId === furnitureId;
      case 'pickup_counter':
        return task.counterId === furnitureId;
      case 'deliver_plate':
      case 'clean_table':
        return task.tableId === furnitureId;
    }
  }

  private releaseClaimForTask(task: ChefTask): void {
    if (task.kind === 'deliver_plate') {
      this.releaseSeatClaim(task.tableId, task.seatIndex);
    } else if (task.kind === 'clean_table') {
      this.releaseCleanClaim(task.tableId);
    } else if (task.kind === 'pickup_counter' && task.reserved) {
      this.cooking.releasePortionReservation(task.counterId);
      task.reserved = false;
    }
  }

  private releaseSeatClaim(tableId: string, seatIndex: 0 | 1): void {
    const table = this.customers.getTable(tableId);
    if (table && table.getSeatClaim(seatIndex) === 'chef') {
      table.claimSeat(seatIndex, null);
    }
  }

  private releaseCleanClaim(tableId: string): void {
    const table = this.customers.getTable(tableId);
    if (table && table.cleanClaimedByWaiterId === 'chef') {
      table.cleanClaimedByWaiterId = null;
    }
  }

  private findFreeAdjacentTile(target: GridPoint): GridPoint | undefined {
    const occupied = this.getGuestOccupiedKeys();
    const firstPass = this.pickBestCandidate(target, CARDINAL_OFFSETS, occupied, false);
    if (firstPass) return firstPass;

    const diagPass = this.pickBestCandidate(target, DIAGONAL_OFFSETS, occupied, false);
    if (diagPass) return diagPass;

    return this.pickBestCandidate(target, CARDINAL_OFFSETS, occupied, true);
  }

  private pickBestCandidate(
    target: GridPoint,
    offsets: readonly [number, number][],
    occupied: Set<string>,
    allowOccupied: boolean,
  ): GridPoint | undefined {
    let best: GridPoint | undefined;
    let bestDist = Infinity;
    const current = this.mover.currentGridPoint;

    for (const [dc, dr] of offsets) {
      const candidate = target.offset(dc, dr);
      if (!this.gridMap.isWalkable(candidate)) continue;
      if (!allowOccupied && occupied.has(candidate.toKey())) continue;

      const dist = current.manhattanDistanceTo(candidate);
      if (dist < bestDist) {
        bestDist = dist;
        best = candidate;
      }
    }
    return best;
  }

  private getGuestOccupiedKeys(): Set<string> {
    const keys = new Set<string>();
    for (const customer of this.customers.getCustomers()) {
      keys.add(customer.mover.currentGridPoint.toKey());
    }
    return keys;
  }
}
