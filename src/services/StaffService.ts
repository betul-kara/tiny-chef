import { ECONOMY_CONFIG } from '../data/EconomyConfig';
import { IBranchRepository, BranchStaffSaveData } from '../core/interfaces/IBranchServices';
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
import { BranchId } from '../core/types/DomainModels';
import { SousChefState, StoveState, WaiterState } from '../core/types/GameEnums';
import { SousChefEntity } from '../entities/SousChefEntity';
import { WaiterEntity } from '../entities/WaiterEntity';

const MAX_WAITERS = ECONOMY_CONFIG.teamUpgrades.waiter.length;
const MAX_CHEF_SPEED_LEVEL = ECONOMY_CONFIG.teamUpgrades.chefSpeed.length + 1;
const MAX_CHEF_TRAY_LEVEL = ECONOMY_CONFIG.teamUpgrades.multiPlateTray.length + 1;
const MAX_WAITER_LEVEL = ECONOMY_CONFIG.teamUpgrades.waiterSpeed.length + 1;
const MAX_SOUS_CHEF_LEVEL = ECONOMY_CONFIG.teamUpgrades.sousChef.length;

const BASE_WAITER_WALK_SPEED = 2.05;
const BASE_CHEF_WALK_SPEED = 3.3;
const BASE_SOUS_CHEF_WALK_SPEED = 2.7;
const SOUS_CHEF_STOCK_CAP = 8;

/**
 * Manages Waiters (who auto-serve stocked dishes & clean dirty tables) and
 * automated Sous-Chef kitchen helpers (Lv 1 & Lv 2) governed strictly by EconomyConfig.
 */
export class StaffService implements IStaffService {
  private readonly waiters: WaiterEntity[] = [];
  private sousChef: SousChefEntity | undefined;
  private activeBranchId: BranchId = 'shop_bistro';
  private _waiterLevel = 1;
  private _chefSpeedLevel = 1;
  private _chefTrayLevel = 1;
  private _sousChefLevel = 0;
  private readonly sousChefCookSeq = new Map<string, number>();
  private sousChefSeqTick = 0;

  private readonly gridMap: IGridMap;
  private readonly pathfinder: IPathfinder;
  private readonly cooking: ICookingService;
  private readonly customerService: ICustomerService;
  private readonly economy: IEconomyService;
  private readonly boosters: IBoosterService;
  private readonly recipeRepo: IRecipeRepository;
  private readonly branchRepo: IBranchRepository;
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
    recipeRepo: IRecipeRepository,
    branchRepo: IBranchRepository,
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
    this.recipeRepo = recipeRepo;
    this.branchRepo = branchRepo;
    this.eventBus = eventBus;
    this.audio = audio;
    this.i18n = i18n;

    this.eventBus.on('branch:changed', ({ branchId }) => {
      this.activeBranchId = branchId;
    });
    this.eventBus.on('chef:claimedTable', ({ tableId, seatIndex }) => this.yieldTableToChef(tableId, seatIndex));
    this.eventBus.on('build:modeChanged', ({ active }) => {
      if (active) {
        for (const waiter of this.waiters) {
          this.abortWaiterTask(waiter);
        }
        this.abortSousChefTask();
      } else {
        for (const waiter of this.waiters) {
          if (!this.gridMap.isWalkable(waiter.mover.currentGridPoint)) {
            waiter.mover.teleport(this.gridMap.findNearestWalkableTile(waiter.mover.currentGridPoint));
          }
        }
        if (this.sousChef && !this.gridMap.isWalkable(this.sousChef.mover.currentGridPoint)) {
          this.sousChef.mover.teleport(this.gridMap.findNearestWalkableTile(this.sousChef.mover.currentGridPoint));
        }
      }
    });
  }

  public get waiterLevel(): number {
    return this._waiterLevel;
  }

  public get sousChefLevel(): number {
    return this._sousChefLevel;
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

  public get maxSousChefLevel(): number {
    return MAX_SOUS_CHEF_LEVEL;
  }

  public get hasSousChef(): boolean {
    return this.sousChef !== undefined;
  }

  public getWaiters(): readonly WaiterEntity[] {
    return this.waiters;
  }

  public getSousChef(): SousChefEntity | undefined {
    return this.sousChef;
  }

  public getSousChefCost(): number {
    const idx = Math.min(ECONOMY_CONFIG.teamUpgrades.sousChef.length - 1, this._sousChefLevel);
    return ECONOMY_CONFIG.teamUpgrades.sousChef[idx]?.cost ?? this.branchRepo.getById(this.activeBranchId)?.sousChefCost ?? 1600;
  }

  public getSousChefReqLevel(): number {
    const idx = Math.min(ECONOMY_CONFIG.teamUpgrades.sousChef.length - 1, this._sousChefLevel);
    return ECONOMY_CONFIG.teamUpgrades.sousChef[idx]?.reqLevel ?? 7;
  }

  public getCount(_type: StaffType): number {
    return this.waiters.length;
  }

  public getHireCost(_type: StaffType): number {
    const idx = Math.min(ECONOMY_CONFIG.teamUpgrades.waiter.length - 1, this.waiters.length);
    return ECONOMY_CONFIG.teamUpgrades.waiter[idx]?.cost ?? 1800;
  }

  public getHireReqLevel(_type: StaffType): number {
    const idx = Math.min(ECONOMY_CONFIG.teamUpgrades.waiter.length - 1, this.waiters.length);
    return ECONOMY_CONFIG.teamUpgrades.waiter[idx]?.reqLevel ?? 8;
  }

  public getUpgradeCost(): number {
    const idx = Math.min(ECONOMY_CONFIG.teamUpgrades.waiterSpeed.length - 1, Math.max(0, this._waiterLevel - 1));
    return ECONOMY_CONFIG.teamUpgrades.waiterSpeed[idx]?.cost ?? 2500;
  }

  public getWaiterSpeedReqLevel(): number {
    const idx = Math.min(ECONOMY_CONFIG.teamUpgrades.waiterSpeed.length - 1, Math.max(0, this._waiterLevel - 1));
    return ECONOMY_CONFIG.teamUpgrades.waiterSpeed[idx]?.reqLevel ?? 9;
  }

  public getChefSpeedUpgradeCost(): number {
    const idx = Math.min(ECONOMY_CONFIG.teamUpgrades.chefSpeed.length - 1, Math.max(0, this._chefSpeedLevel - 1));
    return ECONOMY_CONFIG.teamUpgrades.chefSpeed[idx]?.cost ?? 1600;
  }

  public getChefSpeedReqLevel(): number {
    const idx = Math.min(ECONOMY_CONFIG.teamUpgrades.chefSpeed.length - 1, Math.max(0, this._chefSpeedLevel - 1));
    return ECONOMY_CONFIG.teamUpgrades.chefSpeed[idx]?.reqLevel ?? 8;
  }

  public getChefTrayUpgradeCost(): number {
    const idx = Math.min(ECONOMY_CONFIG.teamUpgrades.multiPlateTray.length - 1, Math.max(0, this._chefTrayLevel - 1));
    return ECONOMY_CONFIG.teamUpgrades.multiPlateTray[idx]?.cost ?? 1200;
  }

  public getChefTrayReqLevel(): number {
    const idx = Math.min(ECONOMY_CONFIG.teamUpgrades.multiPlateTray.length - 1, Math.max(0, this._chefTrayLevel - 1));
    return ECONOMY_CONFIG.teamUpgrades.multiPlateTray[idx]?.reqLevel ?? 7;
  }

  public getChefWalkSpeed(): number {
    return (BASE_CHEF_WALK_SPEED + (this._chefSpeedLevel - 1) * 0.45) * this.boosters.getSpeedMultiplier();
  }

  public getChefCleanDuration(): number {
    return Math.max(0.22, (0.62 - (this._chefSpeedLevel - 1) * 0.07) / this.boosters.getSpeedMultiplier());
  }

  public getChefTrayCapacity(): number {
    return this._chefTrayLevel;
  }

  public canHireMore(_type: StaffType): boolean {
    return this.waiters.length < MAX_WAITERS;
  }

  public canAffordFirstWaiter(): boolean {
    return (
      this.waiters.length === 0 &&
      this.economy.level >= this.getHireReqLevel('waiter') &&
      this.economy.canAfford(this.getHireCost('waiter'))
    );
  }

  public hasAffordableUpgradeOrHire(): boolean {
    if (
      this.canHireMore('waiter') &&
      this.economy.level >= this.getHireReqLevel('waiter') &&
      this.economy.canAfford(this.getHireCost('waiter'))
    ) {
      return true;
    }
    if (
      this._sousChefLevel < MAX_SOUS_CHEF_LEVEL &&
      this.economy.level >= this.getSousChefReqLevel() &&
      this.economy.canAfford(this.getSousChefCost())
    ) {
      return true;
    }
    return (
      this.waiters.length > 0 &&
      this._waiterLevel < MAX_WAITER_LEVEL &&
      this.economy.level >= this.getWaiterSpeedReqLevel() &&
      this.economy.canAfford(this.getUpgradeCost())
    );
  }

  public hireSousChef(): boolean {
    if (this._sousChefLevel >= 1) return this.upgradeSousChef();
    const req = this.getSousChefReqLevel();
    if (this.economy.level < req) {
      this.audio.playError();
      this.eventBus.emit('ui:toast', { message: this.i18n.t('toast.upgradeLevelReq', { level: req }), tone: 'warning' });
      return false;
    }
    const cost = this.getSousChefCost();
    if (!this.economy.spend(cost)) {
      this.audio.playError();
      this.eventBus.emit('ui:toast', { message: this.i18n.t('toast.notEnoughCash'), tone: 'warning' });
      return false;
    }

    this._sousChefLevel = 1;
    this.spawnSousChef();
    this.audio.playMissionComplete();
    this.eventBus.emit('staff:sousChefHired', { branchId: this.activeBranchId });
    this.eventBus.emit('staff:changed', undefined);
    this.eventBus.emit('ui:toast', { message: this.i18n.t('toast.sousChefHired'), tone: 'success' });
    return true;
  }

  public upgradeSousChef(): boolean {
    if (this._sousChefLevel === 0) return this.hireSousChef();
    if (this._sousChefLevel >= MAX_SOUS_CHEF_LEVEL) return false;
    const req = this.getSousChefReqLevel();
    if (this.economy.level < req) {
      this.audio.playError();
      this.eventBus.emit('ui:toast', { message: this.i18n.t('toast.upgradeLevelReq', { level: req }), tone: 'warning' });
      return false;
    }
    if (!this.economy.spend(this.getSousChefCost())) {
      this.audio.playError();
      this.eventBus.emit('ui:toast', { message: this.i18n.t('toast.notEnoughCash'), tone: 'warning' });
      return false;
    }

    this._sousChefLevel += 1;
    this.audio.playMissionComplete();
    this.eventBus.emit('staff:changed', undefined);
    this.eventBus.emit('ui:toast', {
      message: this.i18n.t('toast.sousChefUpgraded', { level: this._sousChefLevel }),
      tone: 'success',
    });
    return true;
  }

  public hireStaff(type: StaffType): boolean {
    if (!this.canHireMore(type)) return false;
    const req = this.getHireReqLevel(type);
    if (this.economy.level < req) {
      this.audio.playError();
      this.eventBus.emit('ui:toast', { message: this.i18n.t('toast.upgradeLevelReq', { level: req }), tone: 'warning' });
      return false;
    }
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
    const req = this.getWaiterSpeedReqLevel();
    if (this.economy.level < req) {
      this.audio.playError();
      this.eventBus.emit('ui:toast', { message: this.i18n.t('toast.upgradeLevelReq', { level: req }), tone: 'warning' });
      return false;
    }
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
    const req = this.getChefSpeedReqLevel();
    if (this.economy.level < req) {
      this.audio.playError();
      this.eventBus.emit('ui:toast', { message: this.i18n.t('toast.upgradeLevelReq', { level: req }), tone: 'warning' });
      return false;
    }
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
    const req = this.getChefTrayReqLevel();
    if (this.economy.level < req) {
      this.audio.playError();
      this.eventBus.emit('ui:toast', { message: this.i18n.t('toast.upgradeLevelReq', { level: req }), tone: 'warning' });
      return false;
    }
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
    const speed = (BASE_WAITER_WALK_SPEED + (this._waiterLevel - 1) * 0.38) * this.boosters.getSpeedMultiplier();
    for (const waiter of this.waiters) {
      this.updateWaiter(waiter, deltaSeconds, speed);
    }
    if (this.sousChef) {
      const tierBoost = this._sousChefLevel >= 2 ? 1.35 : 1;
      const sousSpeed = (BASE_SOUS_CHEF_WALK_SPEED + (this._waiterLevel - 1) * 0.3) * tierBoost * this.boosters.getSpeedMultiplier();
      this.updateSousChef(this.sousChef, deltaSeconds, sousSpeed);
    }
  }

  public serialize(): StaffSaveData {
    return {
      waiterCount: this.waiters.length,
      waiterLevel: this._waiterLevel,
      chefSpeedLevel: this._chefSpeedLevel,
      chefTrayLevel: this._chefTrayLevel,
      sousChefCount: this.sousChef ? 1 : 0,
      sousChefLevel: this._sousChefLevel,
    };
  }

  public hydrate(data: StaffSaveData): void {
    this.waiters.length = 0;
    this.sousChef = undefined;
    this._waiterLevel = Math.max(1, Math.min(MAX_WAITER_LEVEL, data.waiterLevel ?? 1));
    this._chefSpeedLevel = Math.max(1, Math.min(MAX_CHEF_SPEED_LEVEL, data.chefSpeedLevel ?? 1));
    this._chefTrayLevel = Math.max(1, Math.min(MAX_CHEF_TRAY_LEVEL, data.chefTrayLevel ?? 1));
    this._sousChefLevel = Math.max(
      0,
      Math.min(MAX_SOUS_CHEF_LEVEL, data.sousChefLevel ?? ((data.sousChefCount ?? 0) > 0 ? 1 : 0)),
    );
    for (let i = 0; i < Math.min(MAX_WAITERS, data.waiterCount ?? 0); i += 1) {
      this.spawnWaiter();
    }
    if (this._sousChefLevel > 0) {
      this.spawnSousChef();
    }
    this.eventBus.emit('staff:changed', undefined);
  }

  public serializeBranchStaff(): BranchStaffSaveData {
    return {
      waiterCount: this.waiters.length,
      waiterLevel: this._waiterLevel,
      sousChefCount: this.sousChef ? 1 : 0,
    };
  }

  public hydrateBranchStaff(data: BranchStaffSaveData, branchId: BranchId): void {
    this.activeBranchId = branchId;
    this.waiters.length = 0;
    this.sousChef = undefined;
    this._waiterLevel = Math.max(1, Math.min(MAX_WAITER_LEVEL, data.waiterLevel ?? 1));
    for (let i = 0; i < Math.min(MAX_WAITERS, data.waiterCount ?? 0); i += 1) {
      this.spawnWaiter();
    }
    if ((data.sousChefCount ?? 0) > 0) {
      this.spawnSousChef();
    }
    this.eventBus.emit('staff:changed', undefined);
  }

  private spawnWaiter(): void {
    const id = `waiter_${this.waiters.length + 1}`;
    this.waiters.push(new WaiterEntity(id, this.gridMap.entranceTile));
  }

  private spawnSousChef(): void {
    this.sousChef = new SousChefEntity(`sous_chef_${this.activeBranchId}`, this.gridMap.entranceTile);
  }

  private updateSousChef(sous: SousChefEntity, deltaSeconds: number, speed: number): void {
    if (sous.state === SousChefState.Idle) {
      sous.scanCooldown -= deltaSeconds;
      if (sous.scanCooldown <= 0) {
        sous.scanCooldown = this._sousChefLevel >= 2 ? 0.22 : 0.45;
        this.tryAssignSousChefTask(sous);
      }
      return;
    }

    if (!this.isSousChefTaskValid(sous)) {
      this.abortSousChefTask();
      return;
    }

    const arrived = sous.mover.advance(deltaSeconds, speed);
    if (!arrived) return;

    if (sous.state === SousChefState.WalkingToStartCook) {
      this.handleSousChefArrivedToCook(sous);
    } else if (sous.state === SousChefState.WalkingToCollect) {
      this.handleSousChefArrivedToCollect(sous);
    } else if (sous.state === SousChefState.DeliveringBatchToCounter) {
      this.handleSousChefArrivedAtCounter(sous);
    }
  }

  private tryAssignSousChefTask(sous: SousChefEntity): void {
    for (const stove of this.cooking.getStoves()) {
      if (!stove.isReady || !stove.activeRecipeId) continue;
      if (!this.cooking.canAcceptRecipeOnCounters(stove.activeRecipeId)) continue;
      const stoveItem = this.gridMap.getFurnitureById(stove.furnitureId);
      const adjacent = stoveItem ? this.gridMap.getAdjacentWalkableTile(stoveItem.position) : undefined;
      if (!adjacent) continue;

      if (sous.mover.currentGridPoint.equals(adjacent)) {
        sous.assignCollectTask(stove.furnitureId, []);
        this.handleSousChefArrivedToCollect(sous);
        return;
      }
      const path = this.pathfinder.findPath(sous.mover.currentGridPoint, adjacent);
      if (path.length > 0) {
        sous.assignCollectTask(stove.furnitureId, path);
        return;
      }
    }

    const waitingCustomers = this.customerService.getWaitingCustomers();
    const assignedIds = this.cooking.getAssignedRecipeIds();
    const candidates = assignedIds
      .map((id) => this.recipeRepo.getById(id))
      .filter((r): r is NonNullable<typeof r> => Boolean(r && r.branchId === this.activeBranchId))
      .map((recipe) => {
        const counterStock = this.cooking.getTotalStockForRecipe(recipe.id);
        let inFlightPortions = sous.carryingBatch?.recipeId === recipe.id ? sous.carryingBatch.portions : 0;
        let isAlreadyCooking = false;
        for (const stove of this.cooking.getStoves()) {
          if (stove.activeRecipeId === recipe.id && stove.state !== StoveState.Idle) {
            inFlightPortions += recipe.portions;
            isAlreadyCooking = true;
          }
        }
        const waitingDemand = waitingCustomers.filter((c) => c.desiredRecipeId === recipe.id).length;
        const projectedSupply = counterStock + inFlightPortions;
        const urgentDeficit = Math.max(0, waitingDemand - projectedSupply);
        const effectiveStock = projectedSupply - waitingDemand;
        return {
          recipe,
          projectedSupply,
          urgentDeficit,
          effectiveStock,
          isAlreadyCooking,
          lastSeq: this.sousChefCookSeq.get(recipe.id) ?? 0,
        };
      })
      .filter((entry) => entry.projectedSupply < SOUS_CHEF_STOCK_CAP || entry.urgentDeficit > 0)
      .sort((a, b) => {
        if (b.urgentDeficit !== a.urgentDeficit) return b.urgentDeficit - a.urgentDeficit;
        if (a.effectiveStock !== b.effectiveStock) return a.effectiveStock - b.effectiveStock;
        return a.lastSeq - b.lastSeq;
      });

    for (const candidate of candidates) {
      const { recipe, urgentDeficit, projectedSupply, isAlreadyCooking } = candidate;
      if (!this.economy.canAfford(recipe.cookCost)) continue;
      if (isAlreadyCooking && projectedSupply > 0 && urgentDeficit === 0) continue;

      const idleStove = this.cooking.findIdleStoveForStation(recipe.station);
      if (!idleStove) continue;
      const stoveItem = this.gridMap.getFurnitureById(idleStove.furnitureId);
      const adjacent = stoveItem ? this.gridMap.getAdjacentWalkableTile(stoveItem.position) : undefined;
      if (!adjacent) continue;

      this.sousChefSeqTick += 1;
      this.sousChefCookSeq.set(recipe.id, this.sousChefSeqTick);

      if (sous.mover.currentGridPoint.equals(adjacent)) {
        sous.assignCookTask(idleStove.furnitureId, recipe.id, []);
        this.handleSousChefArrivedToCook(sous);
        return;
      }
      const path = this.pathfinder.findPath(sous.mover.currentGridPoint, adjacent);
      if (path.length > 0) {
        sous.assignCookTask(idleStove.furnitureId, recipe.id, path);
        return;
      }
    }
  }

  private isSousChefTaskValid(sous: SousChefEntity): boolean {
    if (sous.state === SousChefState.WalkingToStartCook) {
      return Boolean(sous.targetStoveId && this.cooking.getStove(sous.targetStoveId)?.state === StoveState.Idle);
    }
    if (sous.state === SousChefState.WalkingToCollect) {
      return Boolean(sous.targetStoveId && this.cooking.getStove(sous.targetStoveId)?.isReady);
    }
    if (sous.state === SousChefState.DeliveringBatchToCounter) {
      return Boolean(sous.targetCounterId && sous.carryingBatch && this.gridMap.getFurnitureById(sous.targetCounterId));
    }
    return false;
  }

  private handleSousChefArrivedToCook(sous: SousChefEntity): void {
    if (sous.targetStoveId && sous.targetRecipeId) {
      this.cooking.startCooking(sous.targetStoveId, sous.targetRecipeId);
    }
    sous.resetToIdle();
  }

  private handleSousChefArrivedToCollect(sous: SousChefEntity): void {
    if (!sous.targetStoveId) {
      sous.resetToIdle();
      return;
    }
    const batch = this.cooking.pickupReadyBatchFromStove(sous.targetStoveId);
    if (!batch) {
      sous.resetToIdle();
      return;
    }
    const counterItem = this.gridMap.getFurnitureById(batch.targetCounterId);
    const adjacent = counterItem ? this.gridMap.getAdjacentWalkableTile(counterItem.position) : undefined;
    if (!adjacent || sous.mover.currentGridPoint.equals(adjacent)) {
      this.cooking.depositBatchToCounter(batch.targetCounterId, batch.recipeId, batch.portions, batch.isFresh, sous.targetStoveId);
      sous.resetToIdle();
      return;
    }

    const path = this.pathfinder.findPath(sous.mover.currentGridPoint, adjacent);
    if (path.length === 0) {
      this.cooking.depositBatchToCounter(batch.targetCounterId, batch.recipeId, batch.portions, batch.isFresh, sous.targetStoveId);
      sous.resetToIdle();
      return;
    }

    sous.beginDeliverBatch(
      { recipeId: batch.recipeId, portions: batch.portions, isFresh: batch.isFresh },
      batch.targetCounterId,
      path,
    );
  }

  private handleSousChefArrivedAtCounter(sous: SousChefEntity): void {
    if (sous.carryingBatch && sous.targetCounterId) {
      this.cooking.depositBatchToCounter(
        sous.targetCounterId,
        sous.carryingBatch.recipeId,
        sous.carryingBatch.portions,
        sous.carryingBatch.isFresh,
      );
    }
    sous.resetToIdle();
  }

  private abortSousChefTask(): void {
    if (!this.sousChef) return;
    if (this.sousChef.carryingBatch) {
      const targetId = this.sousChef.targetCounterId ?? '';
      this.cooking.depositBatchToCounter(
        targetId,
        this.sousChef.carryingBatch.recipeId,
        this.sousChef.carryingBatch.portions,
        this.sousChef.carryingBatch.isFresh,
      );
    }
    this.sousChef.resetToIdle();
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
      if (waiter.reservedCounterId) {
        this.cooking.releasePortionReservation(waiter.reservedCounterId);
        waiter.reservedCounterId = null;
      }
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
    if (waiter.state === WaiterState.WalkingToCounter) {
      const counter = waiter.targetCounterId ? this.cooking.getCounter(waiter.targetCounterId) : undefined;
      if (!counter || counter.isEmpty) {
        return false;
      }
    }
    if (waiter.targetSeatIndex === null || table.getSeatClaim(waiter.targetSeatIndex) !== waiter.id) {
      return false;
    }
    return this.customerService
      .getWaitingCustomersAtTable(table.furnitureId)
      .some((c) => c.seatIndex === waiter.targetSeatIndex);
  }

  private abortWaiterTask(waiter: WaiterEntity): void {
    if (waiter.reservedCounterId) {
      this.cooking.releasePortionReservation(waiter.reservedCounterId);
      waiter.reservedCounterId = null;
    }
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
      const counter = this.cooking.findCounterWithAvailableRecipe(customer.desiredRecipeId);
      if (!counter) continue;

      const counterItem = this.gridMap.getFurnitureById(counter.furnitureId);
      const table = this.customerService.getTable(customer.tableId);
      if (!counterItem || !table) continue;

      const adjacent = this.gridMap.getAdjacentWalkableTile(counterItem.position);
      if (!adjacent) continue;

      const path = this.pathfinder.findPath(waiter.mover.currentGridPoint, adjacent);
      if (path.length === 0) continue;

      if (!this.cooking.reservePortionOnCounter(counter.furnitureId)) continue;

      table.claimSeat(customer.seatIndex, waiter.id);
      waiter.assignServeTask(counter.furnitureId, table.furnitureId, customer.seatIndex, path, true);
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
      if (waiter.reservedCounterId) {
        this.cooking.releasePortionReservation(waiter.reservedCounterId);
      }
      waiter.resetToIdle();
      return;
    }

    const consumeReservation = waiter.reservedCounterId === waiter.targetCounterId;
    if (waiter.reservedCounterId && !consumeReservation) {
      this.cooking.releasePortionReservation(waiter.reservedCounterId);
    }
    waiter.reservedCounterId = null;

    const dish = this.cooking.takePortionFromCounter(waiter.targetCounterId, consumeReservation);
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
