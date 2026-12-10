import { IEventBus } from '../core/interfaces/IEventBus';
import { IGridMap } from '../core/interfaces/IGridMap';
import { IPathfinder } from '../core/interfaces/IPathfinder';
import { IAudioService, IEconomyService, ILocalizationService } from '../core/interfaces/IServices';
import {
  ICounterStorage,
  ICustomerService,
  IStaffService,
  StaffSaveData,
} from '../core/interfaces/ISimulationServices';
import { WaiterState } from '../core/types/GameEnums';
import { WaiterEntity } from '../entities/WaiterEntity';

const MAX_WAITERS_PHASE_1 = 2;
const BASE_HIRE_COST = 70;
const BASE_UPGRADE_COST = 90;
const BASE_WALK_SPEED = 2.4;

export class StaffService implements IStaffService {
  private readonly waiters: WaiterEntity[] = [];
  private _waiterLevel = 1;

  private readonly gridMap: IGridMap;
  private readonly pathfinder: IPathfinder;
  private readonly counterStorage: ICounterStorage;
  private readonly customerService: ICustomerService;
  private readonly economy: IEconomyService;
  private readonly eventBus: IEventBus;
  private readonly audio: IAudioService;
  private readonly i18n: ILocalizationService;

  constructor(
    gridMap: IGridMap,
    pathfinder: IPathfinder,
    counterStorage: ICounterStorage,
    customerService: ICustomerService,
    economy: IEconomyService,
    eventBus: IEventBus,
    audio: IAudioService,
    i18n: ILocalizationService,
  ) {
    this.gridMap = gridMap;
    this.pathfinder = pathfinder;
    this.counterStorage = counterStorage;
    this.customerService = customerService;
    this.economy = economy;
    this.eventBus = eventBus;
    this.audio = audio;
    this.i18n = i18n;
  }

  public get waiterLevel(): number {
    return this._waiterLevel;
  }

  public getWaiters(): readonly WaiterEntity[] {
    return this.waiters;
  }

  public getHireCost(): number {
    return BASE_HIRE_COST + this.waiters.length * 95;
  }

  public getUpgradeCost(): number {
    return Math.round(BASE_UPGRADE_COST * Math.pow(1.6, this._waiterLevel - 1));
  }

  public canHireMore(): boolean {
    return this.waiters.length < MAX_WAITERS_PHASE_1;
  }

  public hireWaiter(): boolean {
    if (!this.canHireMore()) return false;
    if (!this.economy.spend(this.getHireCost())) {
      this.audio.playError();
      this.eventBus.emit('ui:toast', { message: this.i18n.t('toast.notEnoughCash'), tone: 'warning' });
      return false;
    }

    this.spawnWaiter();
    this.audio.playMissionComplete();
    this.eventBus.emit('staff:hired', { count: this.waiters.length });
    this.eventBus.emit('ui:toast', { message: this.i18n.t('toast.waiterHired'), tone: 'success' });
    return true;
  }

  public upgradeWaiters(): boolean {
    if (this.waiters.length === 0) return false;
    if (!this.economy.spend(this.getUpgradeCost())) {
      this.audio.playError();
      this.eventBus.emit('ui:toast', { message: this.i18n.t('toast.notEnoughCash'), tone: 'warning' });
      return false;
    }

    this._waiterLevel += 1;
    this.audio.playMissionComplete();
    this.eventBus.emit('staff:upgraded', { level: this._waiterLevel });
    this.eventBus.emit('ui:toast', {
      message: this.i18n.t('toast.waiterUpgraded', { level: this._waiterLevel }),
      tone: 'success',
    });
    return true;
  }

  public update(deltaSeconds: number): void {
    const speed = BASE_WALK_SPEED + (this._waiterLevel - 1) * 0.75;
    for (const waiter of this.waiters) {
      this.updateWaiter(waiter, deltaSeconds, speed);
    }
  }

  public serialize(): StaffSaveData {
    return { waiterCount: this.waiters.length, waiterLevel: this._waiterLevel };
  }

  public hydrate(data: StaffSaveData): void {
    this.waiters.length = 0;
    this._waiterLevel = Math.max(1, data.waiterLevel);
    for (let i = 0; i < data.waiterCount; i += 1) {
      this.spawnWaiter();
    }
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
    const customer = this.customerService.findWaitingCustomer(true);
    if (!customer) return false;

    const counter = this.counterStorage.findCounterWithFood(customer.desiredRecipeId);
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

    const dish = this.counterStorage.takePortionFromCounter(waiter.targetCounterId);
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
