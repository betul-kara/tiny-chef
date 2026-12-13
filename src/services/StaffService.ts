import { IEventBus } from '../core/interfaces/IEventBus';
import { IBoosterService } from '../core/interfaces/IFeatureServices';
import { IGridMap } from '../core/interfaces/IGridMap';
import { IPathfinder } from '../core/interfaces/IPathfinder';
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

const MAX_WAITERS = 3;
const MAX_CHEF_SPEED_LEVEL = 5;
const MAX_CHEF_TRAY_LEVEL = 3;
const MAX_WAITER_LEVEL = 5;

const BASE_WAITER_COST = 120;
const WAITER_COST_STEP = 150;
const BASE_WAITER_UPGRADE_COST = 140;
const BASE_WAITER_WALK_SPEED = 2.45;
const BASE_CHEF_WALK_SPEED = 3.3;

/**
 * Manages Waiters (who auto-serve stocked dishes & clean dirty tables)
 * plus Tiny Chef physical upgrades (Walk/Clean Speed & Multi-Plate Tray Capacity).
 */
export class StaffService implements IStaffService {
  private readonly waiters: WaiterEntity[] = [];
  private _waiterLevel = 1;
  private _chefSpeedLevel = 1;
  private _chefTrayLevel = 1;

  private readonly gridMap: IGridMap;
  private readonly pathfinder: IPathfinder;
  private readonly cooking: ICookingService;
  private readonly customerService: ICustomerService;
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
    this.economy = economy;
    this.boosters = boosters;
    this.eventBus = eventBus;
    this.audio = audio;
    this.i18n = i18n;

    this.eventBus.on('chef:claimedTable', ({ tableId, seatIndex }) => this.yieldTableToChef(tableId, seatIndex));
    this.eventBus.on('build:modeChanged', ({ active }) => {
      if (active) {
        for (const waiter of this.waiters) {
          this.abortWaiterTask(waiter);
        }
      } else {
        for (const waiter of this.waiters) {
          if (!this.gridMap.isWalkable(waiter.mover.currentGridPoint)) {
            waiter.mover.teleport(this.gridMap.findNearestWalkableTile(waiter.mover.currentGridPoint));
          }
        }
      }
    });
  }

  public get waiterLevel(): number {
    return this._waiterLevel;
  }

  public get chefSpeedLevel(): number {
    return this._chefSpeedLevel;
  }

  public get chefTrayLevel(): number {
    return this._chefTrayLevel;
  }

  public get maxChefSpeedLevel(): number {
    return MAX_CHEF_SPEED_LEVEL;
  }

  public get maxChefTrayLevel(): number {
    return MAX_CHEF_TRAY_LEVEL;
  }

  public get maxWaiterLevel(): number {
    return MAX_WAITER_LEVEL;
  }

  public getWaiters(): readonly WaiterEntity[] {
    return this.waiters;
  }

  public getCount(_type: StaffType): number {
    return this.waiters.length;
  }

  public getHireCost(_type: StaffType): number {
    return BASE_WAITER_COST + this.waiters.length * WAITER_COST_STEP;
  }

  public getUpgradeCost(): number {
    return Math.round(BASE_WAITER_UPGRADE_COST * Math.pow(1.7, this._waiterLevel - 1));
  }

  public getChefSpeedUpgradeCost(): number {
    return Math.round(75 * Math.pow(1.75, this._chefSpeedLevel - 1));
  }

  public getChefTrayUpgradeCost(): number {
    return this._chefTrayLevel === 1 ? 110 : 240;
  }

  public getChefWalkSpeed(): number {
    return (BASE_CHEF_WALK_SPEED + (this._chefSpeedLevel - 1) * 0.55) * this.boosters.getSpeedMultiplier();
  }

  public getChefCleanDuration(): number {
    return Math.max(0.24, (0.62 - (this._chefSpeedLevel - 1) * 0.08) / this.boosters.getSpeedMultiplier());
  }

  public getChefTrayCapacity(): number {
    return this._chefTrayLevel;
  }

  public canHireMore(_type: StaffType): boolean {
    return this.waiters.length < MAX_WAITERS;
  }

  public canAffordFirstWaiter(): boolean {
    return this.waiters.length === 0 && this.economy.canAfford(this.getHireCost('waiter'));
  }

  public hasAffordableUpgradeOrHire(): boolean {
    if (this.canHireMore('waiter') && this.economy.canAfford(this.getHireCost('waiter'))) {
      return true;
    }
    if (this._chefSpeedLevel < MAX_CHEF_SPEED_LEVEL && this.economy.canAfford(this.getChefSpeedUpgradeCost())) {
      return true;
    }
    if (this._chefTrayLevel < MAX_CHEF_TRAY_LEVEL && this.economy.canAfford(this.getChefTrayUpgradeCost())) {
      return true;
    }
    return (
      this.waiters.length > 0 &&
      this._waiterLevel < MAX_WAITER_LEVEL &&
      this.economy.canAfford(this.getUpgradeCost())
    );
  }

  public hireStaff(type: StaffType): boolean {
    if (!this.canHireMore(type)) return false;
    if (!this.economy.spend(this.getHireCost(type))) {
      this.audio.playError();
      this.eventBus.emit('ui:toast', { message: this.i18n.t('toast.notEnoughCash'), tone: 'warning' });
      return false;
    }

    this.spawnWaiter();
    this.audio.playMissionComplete();
    this.eventBus.emit('staff:hired', { count: this.waiters.length });
    this.eventBus.emit('staff:changed', undefined);
    this.eventBus.emit('ui:toast', { message: this.i18n.t('toast.waiterHired'), tone: 'success' });
    return true;
  }

  public upgradeStaff(): boolean {
    if (this.waiters.length === 0 || this._waiterLevel >= MAX_WAITER_LEVEL) return false;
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

  public upgradeChefSpeed(): boolean {
    if (this._chefSpeedLevel >= MAX_CHEF_SPEED_LEVEL) return false;
    if (!this.economy.spend(this.getChefSpeedUpgradeCost())) {
      this.audio.playError();
      this.eventBus.emit('ui:toast', { message: this.i18n.t('toast.notEnoughCash'), tone: 'warning' });
      return false;
    }

    this._chefSpeedLevel += 1;
    this.audio.playMissionComplete();
    this.eventBus.emit('chef:upgraded', undefined);
    this.eventBus.emit('staff:changed', undefined);
    this.eventBus.emit('ui:toast', {
      message: this.i18n.t('toast.chefSpeedUpgraded', { level: this._chefSpeedLevel }),
      tone: 'success',
    });
    return true;
  }

  public upgradeChefTray(): boolean {
    if (this._chefTrayLevel >= MAX_CHEF_TRAY_LEVEL) return false;
    if (!this.economy.spend(this.getChefTrayUpgradeCost())) {
      this.audio.playError();
      this.eventBus.emit('ui:toast', { message: this.i18n.t('toast.notEnoughCash'), tone: 'warning' });
      return false;
    }

    this._chefTrayLevel += 1;
    this.audio.playMissionComplete();
    this.eventBus.emit('chef:upgraded', undefined);
    this.eventBus.emit('staff:changed', undefined);
    this.eventBus.emit('ui:toast', {
      message: this.i18n.t('toast.chefTrayUpgraded', { count: this._chefTrayLevel }),
      tone: 'success',
    });
    return true;
  }

  public update(deltaSeconds: number): void {
    const speed = (BASE_WAITER_WALK_SPEED + (this._waiterLevel - 1) * 0.65) * this.boosters.getSpeedMultiplier();
    for (const waiter of this.waiters) {
      this.updateWaiter(waiter, deltaSeconds, speed);
    }
  }

  public serialize(): StaffSaveData {
    return {
      waiterCount: this.waiters.length,
      waiterLevel: this._waiterLevel,
      chefSpeedLevel: this._chefSpeedLevel,
      chefTrayLevel: this._chefTrayLevel,
    };
  }

  public hydrate(data: StaffSaveData): void {
    this.waiters.length = 0;
    this._waiterLevel = Math.max(1, Math.min(MAX_WAITER_LEVEL, data.waiterLevel ?? 1));
    this._chefSpeedLevel = Math.max(1, Math.min(MAX_CHEF_SPEED_LEVEL, data.chefSpeedLevel ?? 1));
    this._chefTrayLevel = Math.max(1, Math.min(MAX_CHEF_TRAY_LEVEL, data.chefTrayLevel ?? 1));
    for (let i = 0; i < Math.min(MAX_WAITERS, data.waiterCount ?? 0); i += 1) {
      this.spawnWaiter();
    }
    this.eventBus.emit('staff:changed', undefined);
  }

  private spawnWaiter(): void {
    const id = `waiter_${this.waiters.length + 1}`;
    this.waiters.push(new WaiterEntity(id, this.gridMap.entranceTile));
  }

  private updateWaiter(waiter: WaiterEntity, deltaSeconds: number, speed: number): void {
    if (waiter.state === WaiterState.Idle) {
      this.tryAssignTask(waiter);
      return;
    }

    if (!this.isWaiterTaskValid(waiter)) {
      this.abortWaiterTask(waiter);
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

  private yieldTableToChef(tableId: string, seatIndex?: 0 | 1): void {
    for (const waiter of this.waiters) {
      if (waiter.state === WaiterState.Idle || waiter.targetTableId !== tableId) continue;
      if (seatIndex !== undefined && waiter.targetSeatIndex !== seatIndex) continue;
      if (waiter.carrying) {
        this.cooking.returnPortionToCounter(waiter.carrying.recipeId, waiter.carrying.isFresh);
      }
      waiter.resetToIdle();
    }
  }

  private isWaiterTaskValid(waiter: WaiterEntity): boolean {
    const table = waiter.targetTableId ? this.customerService.getTable(waiter.targetTableId) : undefined;
    if (!table) return false;

    if (waiter.state === WaiterState.WalkingToClean) {
      return table.cleanClaimedByWaiterId === waiter.id && table.isDirty;
    }
    if (waiter.targetSeatIndex === null || table.getSeatClaim(waiter.targetSeatIndex) !== waiter.id) {
      return false;
    }
    return this.customerService
      .getWaitingCustomersAtTable(table.furnitureId)
      .some((c) => c.seatIndex === waiter.targetSeatIndex);
  }

  private abortWaiterTask(waiter: WaiterEntity): void {
    if (waiter.carrying) {
      this.cooking.returnPortionToCounter(waiter.carrying.recipeId, waiter.carrying.isFresh);
    }
    if (waiter.targetTableId) {
      this.releaseWaiterClaim(waiter.targetTableId, waiter.targetSeatIndex, waiter.id);
    }
    waiter.resetToIdle();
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

      table.claimSeat(customer.seatIndex, waiter.id);
      waiter.assignServeTask(counter.furnitureId, table.furnitureId, customer.seatIndex, path);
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

    dirtyTable.cleanClaimedByWaiterId = waiter.id;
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
      this.releaseWaiterClaim(waiter.targetTableId, waiter.targetSeatIndex, waiter.id);
      waiter.resetToIdle();
      return;
    }

    const adjacent = this.gridMap.getAdjacentWalkableTile(tableItem.position);
    const path = adjacent ? this.pathfinder.findPath(waiter.mover.currentGridPoint, adjacent) : [];
    if (path.length === 0) {
      this.cooking.returnPortionToCounter(dish.recipeId, dish.isFresh);
      this.releaseWaiterClaim(waiter.targetTableId, waiter.targetSeatIndex, waiter.id);
      waiter.resetToIdle();
      return;
    }

    waiter.beginDelivery(dish, path);
  }

  private handleArrivedAtDeliveryTable(waiter: WaiterEntity): void {
    if (waiter.targetTableId && waiter.carrying) {
      const delivered = this.customerService.deliverDishToTable(
        waiter.targetTableId,
        waiter.carrying.recipeId,
        waiter.carrying.isFresh,
        waiter.targetSeatIndex ?? undefined,
      );
      if (!delivered) {
        this.cooking.returnPortionToCounter(waiter.carrying.recipeId, waiter.carrying.isFresh);
      }
      this.releaseWaiterClaim(waiter.targetTableId, waiter.targetSeatIndex, waiter.id);
    }
    waiter.resetToIdle();
  }

  private handleArrivedAtDirtyTable(waiter: WaiterEntity): void {
    if (waiter.targetTableId) {
      this.customerService.cleanTable(waiter.targetTableId);
      this.releaseWaiterClaim(waiter.targetTableId, null, waiter.id);
    }
    waiter.resetToIdle();
  }

  private releaseWaiterClaim(tableId: string, seatIndex: 0 | 1 | null, waiterId: string): void {
    const table = this.customerService.getTable(tableId);
    if (!table) return;
    if (seatIndex === null) {
      if (table.cleanClaimedByWaiterId === waiterId) table.cleanClaimedByWaiterId = null;
    } else if (table.getSeatClaim(seatIndex) === waiterId) {
      table.claimSeat(seatIndex, null);
    }
  }
}
