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
import { WaiterState } from '../core/types/GameEnums';
import { WaiterEntity } from '../entities/WaiterEntity';

const MAX_BY_ROLE: Record<StaffType, number> = {
  waiter: 3,
  sousChef: 2,
  busboy: 2,
};

const BASE_COST_BY_ROLE: Record<StaffType, number> = {
  waiter: 70,
  sousChef: 140,
  busboy: 100,
};

const BASE_UPGRADE_COST = 95;
const BASE_WALK_SPEED = 2.45;

export class StaffService implements IStaffService {
  private readonly waiters: WaiterEntity[] = [];
  private _sousChefCount = 0;
  private _busboyCount = 0;
  private _waiterLevel = 1;
  private sousChefTimer = 1.5;
  private busboyTimer = 1.2;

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

  public get busboyCount(): number {
    return this._busboyCount;
  }

  public getWaiters(): readonly WaiterEntity[] {
    return this.waiters;
  }

  public getCount(type: StaffType): number {
    if (type === 'waiter') return this.waiters.length;
    if (type === 'sousChef') return this._sousChefCount;
    return this._busboyCount;
  }

  public getHireCost(type: StaffType): number {
    return BASE_COST_BY_ROLE[type] + this.getCount(type) * 110;
  }

  public getUpgradeCost(): number {
    return Math.round(BASE_UPGRADE_COST * Math.pow(1.65, this._waiterLevel - 1));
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
    } else if (type === 'sousChef') {
      this._sousChefCount += 1;
    } else {
      this._busboyCount += 1;
    }

    this.audio.playMissionComplete();
    this.eventBus.emit('staff:hired', { count: this.totalStaffCount() });
    this.eventBus.emit('staff:changed', undefined);

    const toastKey =
      type === 'waiter'
        ? 'toast.waiterHired'
        : type === 'sousChef'
          ? 'toast.sousChefHired'
          : 'toast.busboyHired';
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
    this.updateBusboys(deltaSeconds);
  }

  public serialize(): StaffSaveData {
    return {
      waiterCount: this.waiters.length,
      sousChefCount: this._sousChefCount,
      busboyCount: this._busboyCount,
      waiterLevel: this._waiterLevel,
    };
  }

  public hydrate(data: StaffSaveData): void {
    this.waiters.length = 0;
    this._sousChefCount = data.sousChefCount ?? 0;
    this._busboyCount = data.busboyCount ?? 0;
    this._waiterLevel = Math.max(1, data.waiterLevel ?? 1);
    for (let i = 0; i < (data.waiterCount ?? 0); i += 1) {
      this.spawnWaiter();
    }
    this.eventBus.emit('staff:changed', undefined);
  }

  private totalStaffCount(): number {
    return this.waiters.length + this._sousChefCount + this._busboyCount;
  }

  private spawnWaiter(): void {
    const id = `waiter_${this.waiters.length + 1}`;
    this.waiters.push(new WaiterEntity(id, this.gridMap.entranceTile));
  }

  private updateSousChefs(deltaSeconds: number): void {
    if (this._sousChefCount <= 0) return;
    // Pause auto-production cleanly whenever all serving counters are full (zero error spam).
    if (!this.cooking.hasEmptyCounter()) return;

    this.sousChefTimer -= deltaSeconds * (1 + (this._waiterLevel - 1) * 0.25) * this.boosters.getSpeedMultiplier();
    if (this.sousChefTimer > 0) return;
    this.sousChefTimer = Math.max(1.2, 3.2 - this._sousChefCount * 0.7);

    // 1. Auto-collect ready dishes silently if a counter is open
    for (const stove of this.cooking.getStoves()) {
      if (stove.isReady && this.cooking.collectFromStove(stove.furnitureId, true)) {
        return;
      }
    }

    // 2. Auto-start cooking on an idle stove only while counter capacity exists
    const idleStove = this.cooking.findIdleStove();
    if (!idleStove) return;

    const recipeId = this.pickSousChefRecipe();
    this.cooking.startCooking(idleStove.furnitureId, recipeId);
  }

  private pickSousChefRecipe(): string {
    const unlocked = this.recipeRepo.getUnlocked(this.economy.level);
    const stocked = new Set(this.cooking.getStockedRecipeIds());
    const unstockedAffordable = unlocked.filter(
      (r) => !stocked.has(r.id) && this.economy.canAfford(r.cookCost),
    );
    if (unstockedAffordable.length > 0) {
      return unstockedAffordable[Math.floor(Math.random() * unstockedAffordable.length)].id;
    }

    const last = this.recipeRepo.getById(this.cooking.lastCookedRecipeId);
    if (last && this.economy.canAfford(last.cookCost)) return last.id;
    return 'espresso';
  }

  private updateBusboys(deltaSeconds: number): void {
    if (this._busboyCount <= 0) return;
    this.busboyTimer -= deltaSeconds * (1 + (this._waiterLevel - 1) * 0.25) * this.boosters.getSpeedMultiplier();
    if (this.busboyTimer > 0) return;
    this.busboyTimer = Math.max(1.0, 2.8 - this._busboyCount * 0.7);

    const dirty = this.customerService.findDirtyTable(true);
    if (!dirty) return;
    if (this.customerService.cleanTable(dirty.furnitureId)) {
      const tip = 3 + this._waiterLevel;
      this.economy.addCash(tip, true);
    }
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
    if (this._busboyCount === 0) {
      this.tryAssignCleanTask(waiter);
    }
  }

  private tryAssignServeTask(waiter: WaiterEntity): boolean {
    const customer = this.customerService.findWaitingCustomer(true);
    if (!customer) return false;

    const counter = this.cooking.findCounterWithFood(customer.desiredRecipeId);
    if (!counter) return false;

    const counterItem = this.gridMap.getFurnitureById(counter.furnitureId);
    const table = this.customerService.getTable(customer.tableId);
    if (!counterItem || !table) return false;

    const adjacent = this.gridMap.getAdjacentWalkableTile(counterItem.position);
    if (!adjacent) return false;

    const path = this.pathfinder.findPath(waiter.mover.currentGridPoint, adjacent);
    if (path.length === 0) return false;

    table.claimedByWaiterId = waiter.id;
    waiter.assignServeTask(counter.furnitureId, table.furnitureId, path);
    return true;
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
