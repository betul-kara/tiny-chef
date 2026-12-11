import {
  CarriedPlate,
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
  | { kind: 'pickup_plate'; counterId: string; tableId: string; recipeId: string }
  | { kind: 'deliver_plate'; tableId: string }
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
  private carriedBatch: { recipeId: string; portions: number; isFresh: boolean; stoveId: string } | null = null;
  private readonly carriedPlates: Array<{ tableId: string; recipeId: string; isFresh: boolean }> = [];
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
      targetTableId: p.tableId,
    }));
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

  public enqueueServeOrCleanTable(tableId: string): void {
    const table = this.customers.getTable(tableId);
    if (!table) return;

    if (table.isDirty) {
      if (this.hasQueuedTaskFor('clean_table', tableId)) return;
      table.claimedByWaiterId = 'chef';
      this.eventBus.emit('chef:claimedTable', { tableId });
      this.pushTask({ kind: 'clean_table', tableId });
      return;
    }

    const waiting = this.customers.getWaitingCustomerAtTable(tableId);
    if (!waiting) return;

    const alreadyCarryingForTable = this.carriedPlates.some((p) => p.tableId === tableId);
    const counter = this.cooking.findCounterWithExactRecipe(waiting.desiredRecipeId);
    if (!alreadyCarryingForTable && !counter) {
      this.audio.playError();
      const wanted = this.recipeRepo.getById(waiting.desiredRecipeId);
      const recipeName = wanted ? this.i18n.t(wanted.nameKey) : waiting.desiredRecipeId;
      this.eventBus.emit('ui:toast', {
        message: this.i18n.t('toast.wrongDishMissing', { recipe: recipeName }),
        tone: 'warning',
      });
      return;
    }

    if (this.hasQueuedTaskFor('deliver_plate', tableId)) return;
    table.claimedByWaiterId = 'chef';
    this.eventBus.emit('chef:claimedTable', { tableId });
    this.pushTask({ kind: 'deliver_plate', tableId });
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
        this.releaseTableClaim(this.activeTask.tableId);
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
      if (active) this.clearAllTasksForBuildMode();
    });
    this.eventBus.on('customer:walkedOut', ({ tableId }) => {
      this.returnCarriedPlateForTable(tableId);
      this.cancelTasksForFurniture(tableId);
    });
    this.eventBus.on('customer:served', ({ tableId }) => {
      this.returnCarriedPlateForTable(tableId);
      this.cancelServeTasksForTable(tableId);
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

    for (const plate of this.carriedPlates) {
      this.cooking.returnPortionToCounter(plate.recipeId, plate.isFresh);
    }
    this.carriedPlates.length = 0;

    if (this.carriedBatch) {
      this.cooking.depositBatchToCounter(
        this.carriedBatch.recipeId,
        this.carriedBatch.recipeId,
        this.carriedBatch.portions,
        this.carriedBatch.isFresh,
        this.carriedBatch.stoveId,
      );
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

    if (task.kind === 'deliver_plate') {
      this.beginDeliverOrPickupTask(task.tableId);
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

  private beginDeliverOrPickupTask(tableId: string): void {
    const carryingAlready = this.carriedPlates.some((p) => p.tableId === tableId);
    if (carryingAlready) {
      const tableItem = this.gridMap.getFurnitureById(tableId);
      const walkSpot = tableItem ? this.findFreeAdjacentTile(tableItem.position) : undefined;
      if (!walkSpot) {
        this.returnCarriedPlateForTable(tableId);
        this.releaseTableClaim(tableId);
        return;
      }
      const path = this.pathfinder.findPath(this.mover.currentGridPoint, walkSpot);
      this.activeTask = { kind: 'deliver_plate', tableId };
      if (path.length > 0) {
        this.mover.setPath(path);
      } else {
        this.handleArrivedAtTaskTarget();
      }
      return;
    }

    const waiting = this.customers.getWaitingCustomerAtTable(tableId);
    if (!waiting) {
      this.releaseTableClaim(tableId);
      return;
    }

    const counter = this.cooking.findCounterWithExactRecipe(waiting.desiredRecipeId);
    const counterItem = counter ? this.gridMap.getFurnitureById(counter.furnitureId) : undefined;
    const walkSpot = counterItem ? this.findFreeAdjacentTile(counterItem.position) : undefined;
    if (!counter || !walkSpot) {
      this.releaseTableClaim(tableId);
      return;
    }

    const path = this.pathfinder.findPath(this.mover.currentGridPoint, walkSpot);
    if (path.length === 0 && !this.mover.currentGridPoint.equals(walkSpot)) {
      this.releaseTableClaim(tableId);
      return;
    }

    this.activeTask = {
      kind: 'pickup_plate',
      counterId: counter.furnitureId,
      tableId,
      recipeId: waiting.desiredRecipeId,
    };
    if (path.length > 0) {
      this.mover.setPath(path);
    } else {
      this.handleArrivedAtTaskTarget();
    }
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

    if (task.kind === 'pickup_plate') {
      this.handleArrivedAtPickupCounter(task);
      return;
    }

    if (task.kind === 'deliver_plate') {
      this.finishDeliverPlate(task.tableId);
      this.activeTask = null;
      this.startNextQueuedTask();
      return;
    }

    if (task.kind === 'clean_table') {
      if (!this.customers.getTable(task.tableId)?.isDirty) {
        this.releaseTableClaim(task.tableId);
        this.activeTask = null;
        this.startNextQueuedTask();
        return;
      }
      this.cleanElapsed = 0;
      this.cleanTotal = this.upgrades.getChefCleanDuration();
    }
  }

  private handleArrivedAtPickupCounter(task: Extract<ChefTask, { kind: 'pickup_plate' }>): void {
    const waiting = this.customers.getWaitingCustomerAtTable(task.tableId);
    const dish = waiting ? this.cooking.takePortionFromCounter(task.counterId) : null;
    this.activeTask = null;

    if (!waiting || !dish) {
      if (dish) this.cooking.returnPortionToCounter(dish.recipeId, dish.isFresh);
      this.releaseTableClaim(task.tableId);
      this.startNextQueuedTask();
      return;
    }

    this.carriedPlates.push({
      tableId: task.tableId,
      recipeId: dish.recipeId,
      isFresh: dish.isFresh,
    });

    // Multi-Plate Tray Optimization: also grab plates from same counter or queue next pickup
    const trayCap = this.upgrades.getChefTrayCapacity();
    for (const queued of this.queue) {
      if (this.carriedPlates.length >= trayCap) break;
      if (queued.kind !== 'deliver_plate') continue;
      if (this.carriedPlates.some((p) => p.tableId === queued.tableId)) continue;

      const qGuest = this.customers.getWaitingCustomerAtTable(queued.tableId);
      const c = this.cooking.getCounter(task.counterId);
      if (qGuest && c && !c.isEmpty && c.stock?.recipeId === qGuest.desiredRecipeId) {
        const extra = this.cooking.takePortionFromCounter(task.counterId);
        if (extra) {
          this.carriedPlates.push({
            tableId: queued.tableId,
            recipeId: extra.recipeId,
            isFresh: extra.isFresh,
          });
        }
      }
    }

    // If tray still has room & next queued task is a table delivery needing another counter, stop by it first
    const nextTask = this.queue[0];
    if (
      this.carriedPlates.length < trayCap &&
      nextTask?.kind === 'deliver_plate' &&
      !this.carriedPlates.some((p) => p.tableId === nextTask.tableId)
    ) {
      this.queue.unshift({ kind: 'deliver_plate', tableId: task.tableId });
      this.startNextQueuedTask();
      return;
    }

    this.beginDeliverOrPickupTask(task.tableId);
  }

  private finishDeliverPlate(tableId: string): void {
    const idx = this.carriedPlates.findIndex((p) => p.tableId === tableId);
    if (idx !== -1) {
      const [plate] = this.carriedPlates.splice(idx, 1);
      const delivered = this.customers.deliverDishToTable(tableId, plate.recipeId, plate.isFresh);
      if (!delivered) {
        this.cooking.returnPortionToCounter(plate.recipeId, plate.isFresh);
      }
    }
    this.releaseTableClaim(tableId);
  }

  private finishCleanTable(tableId: string): void {
    this.customers.cleanTable(tableId);
    this.releaseTableClaim(tableId);
  }

  private returnCarriedPlateForTable(tableId: string): void {
    const idx = this.carriedPlates.findIndex((p) => p.tableId === tableId);
    if (idx !== -1) {
      const [plate] = this.carriedPlates.splice(idx, 1);
      this.cooking.returnPortionToCounter(plate.recipeId, plate.isFresh);
    }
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
        return true;
      case 'pickup_plate':
      case 'deliver_plate':
        return Boolean(this.customers.getWaitingCustomerAtTable(task.tableId));
      case 'clean_table':
        return Boolean(this.customers.getTable(task.tableId)?.isDirty);
    }
  }

  private abortSingleTask(task: ChefTask): void {
    if (task.kind === 'pickup_plate' || task.kind === 'deliver_plate') {
      this.returnCarriedPlateForTable(task.tableId);
    }
    this.releaseClaimForTask(task);
  }

  private cancelServeTasksForTable(tableId: string): void {
    this.cancelMatchingTasks(
      (t) => (t.kind === 'pickup_plate' || t.kind === 'deliver_plate') && t.tableId === tableId,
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
      case 'pickup_plate':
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
      case 'pickup_plate':
        return task.counterId === furnitureId || task.tableId === furnitureId;
      case 'deliver_plate':
      case 'clean_table':
        return task.tableId === furnitureId;
    }
  }

  private releaseClaimForTask(task: ChefTask): void {
    if (task.kind === 'deliver_plate' || task.kind === 'clean_table' || task.kind === 'pickup_plate') {
      this.releaseTableClaim(task.tableId);
    }
  }

  private releaseTableClaim(tableId: string): void {
    const table = this.customers.getTable(tableId);
    if (table && table.claimedByWaiterId === 'chef') {
      table.claimedByWaiterId = null;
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
