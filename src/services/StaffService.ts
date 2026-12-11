import { IEventBus } from '../core/interfaces/IEventBus';
import { IBoosterService } from '../core/interfaces/IFeatureServices';
import { IGridMap } from '../core/interfaces/IGridMap';
import { IPathfinder } from '../core/interfaces/IPathfinder';
import { IRecipeRepository } from '../core/interfaces/IRepositories';
import { IAudioService, IEconomyService, ILocalizationService } from '../core/interfaces/IServices';
import {
  ICookingService,
  ICustomerService,
  IStaffService,
  StaffSaveData,
  StaffType,
} from '../core/interfaces/ISimulationServices';
import { CookingStationType } from '../core/types/DomainModels';
import { WaiterState } from '../core/types/GameEnums';
import { WaiterEntity } from '../entities/WaiterEntity';

const MAX_BY_ROLE: Record<StaffType, number> = {
  waiter: 3,
  sousChef: 2,
};

const BASE_COST_BY_ROLE: Record<StaffType, number> = {
  waiter: 120,
  sousChef: 260,
};

const COST_STEP_BY_ROLE: Record<StaffType, number> = {
  waiter: 160,
  sousChef: 260,
};

const BASE_UPGRADE_COST = 160;
const BASE_WALK_SPEED = 2.45;
const LOW_STOCK_THRESHOLD = 3;

export class StaffService implements IStaffService {
  private readonly waiters: WaiterEntity[] = [];
  private _sousChefCount = 0;
  private _waiterLevel = 1;
  private sousChefTimer = 1.5;

  private readonly gridMap: IGridMap;
  private readonly pathfinder: IPathfinder;
  private readonly cooking: ICookingService;
  private readonly customerService: ICustomerService;
  private readonly recipeRepo: IRecipeRepository;
  private readonly economy: IEconomyService;
  private readonly boosters: IBoosterService;
  private readonly eventBus: IEventBus;
  private readonly audio: IAudioService;
  private readonly i18n: ILocalizationService;

  constructor(
    gridMap: IGridMap,
    pathfinder: IPathfinder,
    cooking: ICookingService,
    customerService: ICustomerService,
    recipeRepo: IRecipeRepository,
    economy: IEconomyService,
    boosters: IBoosterService,
    eventBus: IEventBus,
    audio: IAudioService,
    i18n: ILocalizationService,
  ) {
    this.gridMap = gridMap;
    this.pathfinder = pathfinder;
    this.cooking = cooking;
    this.customerService = customerService;
    this.recipeRepo = recipeRepo;
    this.economy = economy;
    this.boosters = boosters;
    this.eventBus = eventBus;
    this.audio = audio;
    this.i18n = i18n;
  }

  public get waiterLevel(): number {
    return this._waiterLevel;
  }

  public get sousChefCount(): number {
    return this._sousChefCount;
  }

  public getWaiters(): readonly WaiterEntity[] {
    return this.waiters;
  }

  public getCount(type: StaffType): number {
    return type === 'waiter' ? this.waiters.length : this._sousChefCount;
  }

  public getHireCost(type: StaffType): number {
    return BASE_COST_BY_ROLE[type] + this.getCount(type) * COST_STEP_BY_ROLE[type];
  }

  public getUpgradeCost(): number {
    return Math.round(BASE_UPGRADE_COST * Math.pow(1.7, this._waiterLevel - 1));
  }

  public canHireMore(type: StaffType): boolean {
    return this.getCount(type) < MAX_BY_ROLE[type];
  }

  public hireStaff(type: StaffType): boolean {
    if (!this.canHireMore(type)) return false;
    if (!this.economy.spend(this.getHireCost(type))) {
      this.audio.playError();
      this.eventBus.emit('ui:toast', { message: this.i18n.t('toast.notEnoughCash'), tone: 'warning' });
      return false;
    }

    if (type === 'waiter') {
      this.spawnWaiter();
    } else {
      this._sousChefCount += 1;
    }

    this.audio.playMissionComplete();
    this.eventBus.emit('staff:hired', { count: this.totalStaffCount() });
    this.eventBus.emit('staff:changed', undefined);

    const toastKey = type === 'waiter' ? 'toast.waiterHired' : 'toast.sousChefHired';
    this.eventBus.emit('ui:toast', { message: this.i18n.t(toastKey), tone: 'success' });
    return true;
  }

  public upgradeStaff(): boolean {
    if (this.totalStaffCount() === 0) return false;
    if (!this.economy.spend(this.getUpgradeCost())) {
      this.audio.playError();
      this.eventBus.emit('ui:toast', { message: this.i18n.t('toast.notEnoughCash'), tone: 'warning' });
      return false;
    }

    this._waiterLevel += 1;
    this.audio.playMissionComplete();
    this.eventBus.emit('staff:upgraded', { level: this._waiterLevel });
    this.eventBus.emit('staff:changed', undefined);
    this.eventBus.emit('ui:toast', {
      message: this.i18n.t('toast.waiterUpgraded', { level: this._waiterLevel }),
      tone: 'success',
    });
    return true;
  }

  public update(deltaSeconds: number): void {
    const speed = (BASE_WALK_SPEED + (this._waiterLevel - 1) * 0.65) * this.boosters.getSpeedMultiplier();
    for (const waiter of this.waiters) {
      this.updateWaiter(waiter, deltaSeconds, speed);
    }
    this.updateSousChefs(deltaSeconds);
  }

  public serialize(): StaffSaveData {
    return {
      waiterCount: this.waiters.length,
      sousChefCount: this._sousChefCount,
      waiterLevel: this._waiterLevel,
    };
  }

  public hydrate(data: StaffSaveData): void {
    this.waiters.length = 0;
    this._sousChefCount = data.sousChefCount ?? 0;
    this._waiterLevel = Math.max(1, data.waiterLevel ?? 1);
    for (let i = 0; i < (data.waiterCount ?? 0); i += 1) {
      this.spawnWaiter();
    }
    this.eventBus.emit('staff:changed', undefined);
  }

  private totalStaffCount(): number {
    return this.waiters.length + this._sousChefCount;
  }

  private spawnWaiter(): void {
    const id = `waiter_${this.waiters.length + 1}`;
    this.waiters.push(new WaiterEntity(id, this.gridMap.entranceTile));
  }

  private updateSousChefs(deltaSeconds: number): void {
    if (this._sousChefCount <= 0) return;

    this.sousChefTimer -= deltaSeconds * (1 + (this._waiterLevel - 1) * 0.25) * this.boosters.getSpeedMultiplier();
    if (this.sousChefTimer > 0) return;
    this.sousChefTimer = Math.max(1.2, 3.2 - this._sousChefCount * 0.7);

    for (const stove of this.cooking.getStoves()) {
      if (
        stove.isReady &&
        stove.activeRecipeId &&
        this.cooking.canAcceptRecipeOnCounters(stove.activeRecipeId) &&
        this.cooking.collectFromStove(stove.furnitureId, true)
      ) {
        return;
      }
    }

    const stations: readonly CookingStationType[] = ['espresso_machine', 'bakery_oven', 'stove'];
    for (const station of stations) {
      const idleStove = this.cooking.findIdleStoveForStation(station);
      if (!idleStove) continue;
      const recipeId = this.pickSousChefRecipe(station);
      if (recipeId && this.cooking.startCooking(idleStove.furnitureId, recipeId)) {
        return;
      }
    }
  }

  private pickSousChefRecipe(station: CookingStationType): string | null {
    const cookingNow = new Set(
      this.cooking
        .getStoves()
        .map((s) => s.activeRecipeId)
        .filter((id): id is string => Boolean(id)),
    );

    const eligible = this.recipeRepo
      .getUnlocked(this.economy.level)
      .filter(
        (r) =>
          r.station === station &&
          !cookingNow.has(r.id) &&
          this.economy.canAfford(r.cookCost) &&
          this.cooking.canAcceptRecipeOnCounters(r.id),
      );
    if (eligible.length === 0) return null;

    const eligibleById = new Map(eligible.map((r) => [r.id, r]));

    // Tier 1: Urgent guest demand with zero counter stock
    for (const guest of this.customerService.getWaitingCustomers()) {
      if (eligibleById.has(guest.desiredRecipeId) && this.cooking.getTotalStockForRecipe(guest.desiredRecipeId) === 0) {
        return guest.desiredRecipeId;
      }
    }

    // Tier 2: Full menu coverage (cook unstocked unlocked recipes first)
    const unstocked = eligible.filter((r) => this.cooking.getTotalStockForRecipe(r.id) === 0);
    if (unstocked.length > 0) {
      return unstocked[Math.floor(Math.random() * unstocked.length)].id;
    }

    // Tier 3: Restock lowest-portion dish only when at or below LOW_STOCK_THRESHOLD
    const lowStock = eligible
      .map((r) => ({ recipe: r, stock: this.cooking.getTotalStockForRecipe(r.id) }))
      .filter((entry) => entry.stock <= LOW_STOCK_THRESHOLD)
      .sort((a, b) => a.stock - b.stock);
    if (lowStock.length > 0) {
      return lowStock[0].recipe.id;
    }

    // Tier 4: Pause calmly and save cash when all dishes have > 3 portions
    return null;
  }

  private updateWaiter(waiter: WaiterEntity, deltaSeconds: number, speed: number): void {
    if (waiter.state === WaiterState.Idle) {
      this.tryAssignTask(waiter);
      return;
    }

    const arrived = waiter.mover.advance(deltaSeconds, speed);
    if (!arrived) return;

    if (waiter.state === WaiterState.WalkingToCounter) {
      this.handleArrivedAtCounter(waiter);
    } else if (waiter.state === WaiterState.DeliveringToTable) {
      this.handleArrivedAtDeliveryTable(waiter);
    } else if (waiter.state === WaiterState.WalkingToClean) {
      this.handleArrivedAtDirtyTable(waiter);
    }
  }

  private tryAssignTask(waiter: WaiterEntity): void {
    if (this.tryAssignServeTask(waiter)) return;
    this.tryAssignCleanTask(waiter);
  }

  private tryAssignServeTask(waiter: WaiterEntity): boolean {
    for (const customer of this.customerService.getWaitingCustomers(true)) {
      const counter = this.cooking.findCounterWithExactRecipe(customer.desiredRecipeId);
      if (!counter) continue;

      const counterItem = this.gridMap.getFurnitureById(counter.furnitureId);
      const table = this.customerService.getTable(customer.tableId);
      if (!counterItem || !table) continue;

      const adjacent = this.gridMap.getAdjacentWalkableTile(counterItem.position);
      if (!adjacent) continue;

      const path = this.pathfinder.findPath(waiter.mover.currentGridPoint, adjacent);
      if (path.length === 0) continue;

      table.claimedByWaiterId = waiter.id;
      waiter.assignServeTask(counter.furnitureId, table.furnitureId, path);
      return true;
    }
    return false;
  }

  private tryAssignCleanTask(waiter: WaiterEntity): boolean {
    const dirtyTable = this.customerService.findDirtyTable(true);
    if (!dirtyTable) return false;

    const tableItem = this.gridMap.getFurnitureById(dirtyTable.furnitureId);
    if (!tableItem) return false;

    const adjacent = this.gridMap.getAdjacentWalkableTile(tableItem.position);
    if (!adjacent) return false;

    const path = this.pathfinder.findPath(waiter.mover.currentGridPoint, adjacent);
    if (path.length === 0) return false;

    dirtyTable.claimedByWaiterId = waiter.id;
    waiter.assignCleanTask(dirtyTable.furnitureId, path);
    return true;
  }

  private handleArrivedAtCounter(waiter: WaiterEntity): void {
    if (!waiter.targetCounterId || !waiter.targetTableId) {
      waiter.resetToIdle();
      return;
    }

    const dish = this.cooking.takePortionFromCounter(waiter.targetCounterId);
    const tableItem = this.gridMap.getFurnitureById(waiter.targetTableId);
    if (!dish || !tableItem) {
      this.releaseTableClaim(waiter.targetTableId);
      waiter.resetToIdle();
      return;
    }

    const adjacent = this.gridMap.getAdjacentWalkableTile(tableItem.position);
    const path = adjacent ? this.pathfinder.findPath(waiter.mover.currentGridPoint, adjacent) : [];
    if (path.length === 0) {
      this.releaseTableClaim(waiter.targetTableId);
      waiter.resetToIdle();
      return;
    }

    waiter.beginDelivery(dish, path);
  }

  private handleArrivedAtDeliveryTable(waiter: WaiterEntity): void {
    if (waiter.targetTableId && waiter.carrying) {
      this.customerService.deliverDishToTable(
        waiter.targetTableId,
        waiter.carrying.recipeId,
        waiter.carrying.isFresh,
      );
      this.releaseTableClaim(waiter.targetTableId);
    }
    waiter.resetToIdle();
  }

  private handleArrivedAtDirtyTable(waiter: WaiterEntity): void {
    if (waiter.targetTableId) {
      this.customerService.cleanTable(waiter.targetTableId);
      this.releaseTableClaim(waiter.targetTableId);
    }
    waiter.resetToIdle();
  }

  private releaseTableClaim(tableId: string): void {
    const table = this.customerService.getTable(tableId);
    if (table) table.claimedByWaiterId = null;
  }
}
