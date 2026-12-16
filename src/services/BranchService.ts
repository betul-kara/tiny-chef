import {
  BranchDefinition,
  BranchesSaveData,
  BranchSaveData,
  IBranchRepository,
  IBranchService,
} from '../core/interfaces/IBranchServices';
import {
  ICafeReputationService,
  ICafeStatusService,
  IChefActorService,
} from '../core/interfaces/ICafeSoulServices';
import { IEventBus } from '../core/interfaces/IEventBus';
import { IExpansionService } from '../core/interfaces/IFeatureServices';
import { IGridMap } from '../core/interfaces/IGridMap';
import {
  IAudioService,
  IBuildService,
  IEconomyService,
  ILocalizationService,
} from '../core/interfaces/IServices';
import {
  ICookingService,
  ICustomerService,
  IStaffService,
} from '../core/interfaces/ISimulationServices';
import { IThemeService } from '../core/interfaces/IThemeAndMusic';
import { IWallDecorService } from '../core/interfaces/IWallDecor';
import { BranchId, PlacedFurniture } from '../core/types/DomainModels';
import { FacingDirection, FurnitureCategory } from '../core/types/GameEnums';
import { GridPoint } from '../core/types/GridPoint';
import { TableSeatLayout } from '../rendering/TableSeatLayout';

const MAX_PASSIVE_BANK_MINUTES = 30;

/**
 * Manages the 3-shop city franchise: active branch context, instant shop switching
 * with full per-branch layout/staff/theme persistence, and idle franchise income accumulation.
 */
export class BranchService implements IBranchService {
  private _activeBranchId: BranchId = 'shop_bistro';
  private readonly unlockedBranches = new Set<BranchId>(['shop_bistro']);
  private readonly snapshots = new Map<BranchId, BranchSaveData>();

  private readonly branchRepo: IBranchRepository;
  private readonly gridMap: IGridMap;
  private readonly economy: IEconomyService;
  private readonly cooking: ICookingService;
  private readonly customers: ICustomerService;
  private readonly staff: IStaffService;
  private readonly chefActor: IChefActorService;
  private readonly expansion: IExpansionService;
  private readonly theme: IThemeService;
  private readonly wallDecor: IWallDecorService;
  private readonly cafeStatus: ICafeStatusService;
  private readonly reputation: ICafeReputationService;
  private readonly buildService: IBuildService;
  private readonly eventBus: IEventBus;
  private readonly audio: IAudioService;
  private readonly i18n: ILocalizationService;

  constructor(
    branchRepo: IBranchRepository,
    gridMap: IGridMap,
    economy: IEconomyService,
    cooking: ICookingService,
    customers: ICustomerService,
    staff: IStaffService,
    chefActor: IChefActorService,
    expansion: IExpansionService,
    theme: IThemeService,
    wallDecor: IWallDecorService,
    cafeStatus: ICafeStatusService,
    reputation: ICafeReputationService,
    buildService: IBuildService,
    eventBus: IEventBus,
    audio: IAudioService,
    i18n: ILocalizationService,
  ) {
    this.branchRepo = branchRepo;
    this.gridMap = gridMap;
    this.economy = economy;
    this.cooking = cooking;
    this.customers = customers;
    this.staff = staff;
    this.chefActor = chefActor;
    this.expansion = expansion;
    this.theme = theme;
    this.wallDecor = wallDecor;
    this.cafeStatus = cafeStatus;
    this.reputation = reputation;
    this.buildService = buildService;
    this.eventBus = eventBus;
    this.audio = audio;
    this.i18n = i18n;
  }

  public get activeBranchId(): BranchId {
    return this._activeBranchId;
  }

  public getAllBranches(): readonly BranchDefinition[] {
    return this.branchRepo.getAll();
  }

  public getActiveBranch(): BranchDefinition {
    return this.branchRepo.getById(this._activeBranchId) ?? this.branchRepo.getAll()[0];
  }

  public isUnlocked(branchId: BranchId): boolean {
    return this.unlockedBranches.has(branchId);
  }

  public canUnlock(branchId: BranchId): boolean {
    if (this.unlockedBranches.has(branchId)) return false;
    const def = this.branchRepo.getById(branchId);
    return Boolean(def && this.economy.totalEarnedCash >= def.unlockRevenue);
  }

  public getUnlockedCount(): number {
    return this.unlockedBranches.size;
  }

  public getUnlockableBranch(): BranchDefinition | undefined {
    return this.branchRepo.getAll().find((b) => this.canUnlock(b.id));
  }

  public getBranchSnapshot(branchId: BranchId): BranchSaveData | undefined {
    if (branchId === this._activeBranchId) {
      return this.buildLiveSnapshot();
    }
    return this.snapshots.get(branchId);
  }

  public getPassiveRatePerMin(branchId: BranchId): number {
    if (!this.isUnlocked(branchId)) return 0;
    if (branchId === this._activeBranchId) {
      return this.computeActivePassiveRate();
    }
    return this.snapshots.get(branchId)?.passiveRatePerMin ?? this.branchRepo.getById(branchId)?.basePassivePerMin ?? 18;
  }

  public getPendingPassiveCash(branchId: BranchId): number {
    if (branchId === this._activeBranchId || !this.isUnlocked(branchId)) return 0;
    return Math.floor(this.snapshots.get(branchId)?.pendingPassiveCash ?? 0);
  }

  public getTotalPendingPassiveCash(): number {
    let total = 0;
    for (const id of this.unlockedBranches) {
      if (id !== this._activeBranchId) {
        total += this.getPendingPassiveCash(id);
      }
    }
    return total;
  }

  public unlockBranch(branchId: BranchId): boolean {
    const def = this.branchRepo.getById(branchId);
    if (!def || !this.canUnlock(branchId)) return false;

    this.unlockedBranches.add(branchId);
    this.snapshots.set(branchId, this.createStarterSnapshot(def));
    this.audio.playMissionComplete();
    this.eventBus.emit('branch:unlocked', { branchId, unlockedCount: this.unlockedBranches.size });
    this.eventBus.emit('ui:toast', {
      message: this.i18n.t('toast.branchUnlocked', { name: this.i18n.t(def.nameKey) }),
      tone: 'success',
    });
    this.switchBranch(branchId);
    return true;
  }

  public switchBranch(branchId: BranchId): boolean {
    if (branchId === this._activeBranchId || !this.unlockedBranches.has(branchId)) return false;
    const def = this.branchRepo.getById(branchId);
    if (!def) return false;

    if (this.buildService.isBuildMode) {
      this.buildService.exitBuildMode();
    }

    this.snapshots.set(this._activeBranchId, this.buildLiveSnapshot());

    this.gridMap.clearAllFurniture();
    this.cooking.resetForBranch(branchId);
    this.customers.resetForBranch();
    this.chefActor.resetForBranch();

    const target = this.snapshots.get(branchId) ?? this.createStarterSnapshot(def);
    this.snapshots.set(branchId, target);
    this._activeBranchId = branchId;

    this.applySnapshotToLiveWorld(target, branchId);
    this.audio.playClick();
    this.eventBus.emit('branch:changed', { branchId });
    this.eventBus.emit('reputation:changed', undefined);
    this.eventBus.emit('vfx:burst', {
      col: this.gridMap.cols * 0.5,
      row: this.gridMap.rows * 0.5,
      kind: 'confetti',
    });
    this.eventBus.emit('ui:toast', {
      message: this.i18n.t('toast.branchSwitched', { name: this.i18n.t(def.nameKey) }),
      tone: 'info',
    });
    return true;
  }

  public collectPassiveIncome(branchId?: BranchId): number {
    let collected = 0;
    const targets: BranchId[] = branchId ? [branchId] : Array.from(this.unlockedBranches);

    for (const id of targets) {
      if (id === this._activeBranchId || !this.isUnlocked(id)) continue;
      const snap = this.snapshots.get(id);
      if (!snap) continue;
      const whole = Math.floor(snap.pendingPassiveCash);
      if (whole <= 0) continue;
      snap.pendingPassiveCash -= whole;
      collected += whole;
    }

    if (collected <= 0) return 0;

    this.economy.addCash(collected, true);
    this.audio.playCash();
    this.eventBus.emit('branch:passiveCollected', { amount: collected });
    this.eventBus.emit('ui:toast', {
      message: this.i18n.t('toast.passiveCollected', { cash: collected }),
      tone: 'success',
    });
    return collected;
  }

  public update(deltaSeconds: number): void {
    for (const id of this.unlockedBranches) {
      if (id === this._activeBranchId) continue;
      let snap = this.snapshots.get(id);
      if (!snap) {
        const def = this.branchRepo.getById(id);
        if (!def) continue;
        snap = this.createStarterSnapshot(def);
        this.snapshots.set(id, snap);
      }
      const rate = Math.max(0, snap.passiveRatePerMin);
      const maxBank = rate * MAX_PASSIVE_BANK_MINUTES;
      snap.pendingPassiveCash = Math.min(maxBank, snap.pendingPassiveCash + (rate / 60) * deltaSeconds);
    }
  }

  public serialize(): BranchesSaveData {
    this.snapshots.set(this._activeBranchId, this.buildLiveSnapshot());
    const record: Partial<Record<BranchId, BranchSaveData>> = {};
    for (const [id, snap] of this.snapshots.entries()) {
      record[id] = {
        ...snap,
        furniture: snap.furniture.map((item) => ({
          ...item,
          position: new GridPoint(item.position.col, item.position.row),
        })),
      };
    }
    return {
      activeBranchId: this._activeBranchId,
      unlockedBranches: Array.from(this.unlockedBranches),
      branches: record,
    };
  }

  public hydrate(data: BranchesSaveData): void {
    this.unlockedBranches.clear();
    this.unlockedBranches.add('shop_bistro');
    for (const id of data.unlockedBranches ?? []) {
      if (this.branchRepo.getById(id)) {
        this.unlockedBranches.add(id);
      }
    }

    this._activeBranchId = 'shop_bistro';
    this.cooking.setActiveBranch('shop_bistro');

    this.snapshots.clear();
    for (const [key, raw] of Object.entries(data.branches ?? {})) {
      const id = key as BranchId;
      if (!raw || !this.branchRepo.getById(id)) continue;
      this.snapshots.set(id, {
        ...raw,
        furniture: raw.furniture.map((f) => ({
          ...f,
          position: new GridPoint(f.position.col, f.position.row),
        })),
      });
    }

    this.eventBus.emit('branch:changed', { branchId: this._activeBranchId });
  }

  private buildLiveSnapshot(): BranchSaveData {
    const existingPending = this.snapshots.get(this._activeBranchId)?.pendingPassiveCash ?? 0;
    return {
      expansionTier: this.expansion.serialize(),
      furniture: this.gridMap.getAllFurniture().map((item) => ({
        ...item,
        position: new GridPoint(item.position.col, item.position.row),
      })),
      counterAssignments: this.cooking.serializeCounters(),
      counterStocks: this.cooking.serializeCounterStocks(),
      stoveStates: this.cooking.serializeStoves(),
      stockedOnceRecipes: this.cooking.serializeStockedOnce(),
      theme: this.theme.serialize(),
      wallDecor: this.wallDecor.serialize(),
      staff: this.staff.serializeBranchStaff(),
      cafeStatus: this.cafeStatus.serialize(),
      reputation: this.reputation.serialize(),
      pendingPassiveCash: existingPending,
      passiveRatePerMin: this.computeActivePassiveRate(),
    };
  }

  private createStarterSnapshot(def: BranchDefinition): BranchSaveData {
    const unlockedThemes = this.theme.serialize().unlockedIds;
    const starterItems: PlacedFurniture[] = def.starterFurniture.map((spec) => ({
      instanceId: spec.instanceId,
      definitionId: spec.definitionId,
      category: spec.category,
      position: new GridPoint(spec.col, spec.row),
      facing: spec.facing ?? FacingDirection.South,
      colorVariant: spec.colorVariant,
    }));

    return {
      expansionTier: 0,
      furniture: starterItems,
      counterAssignments: { ...def.starterCounterAssignments },
      theme: {
        loadout: {
          wallId: def.defaultWallId,
          floorId: def.defaultFloorId,
          doorId: def.defaultDoorId,
        },
        unlockedIds: Array.from(new Set([...unlockedThemes, def.defaultWallId, def.defaultFloorId, def.defaultDoorId])),
      },
      wallDecor: {},
      staff: {
        waiterCount: 0,
        waiterLevel: this.staff.waiterLevel,
        sousChefCount: 0,
      },
      cafeStatus: {
        isOpen: true,
        servedEverCount: 0,
        cafeName: this.i18n.t(def.nameKey),
      },
      reputation: { popularity: 55 },
      pendingPassiveCash: 0,
      passiveRatePerMin: def.basePassivePerMin,
    };
  }

  private applySnapshotToLiveWorld(snap: BranchSaveData, branchId: BranchId): void {
    this.expansion.hydrate(snap.expansionTier ?? 0);
    for (const raw of snap.furniture) {
      const item: PlacedFurniture = {
        ...raw,
        position: new GridPoint(raw.position.col, raw.position.row),
      };
      this.gridMap.placeFurniture(item);
      if (item.category === FurnitureCategory.Stove) {
        this.cooking.registerStove(item.instanceId);
      } else if (item.category === FurnitureCategory.Counter) {
        this.cooking.registerCounter(item.instanceId);
      } else if (item.category === FurnitureCategory.Table) {
        this.customers.registerTable(item.instanceId);
      }
    }
    TableSeatLayout.migrateLegacyTablesWithoutChairs(this.gridMap);
    this.cooking.hydrateCounters(snap.counterAssignments ?? {});
    this.cooking.hydrateCounterStocks(snap.counterStocks);
    this.cooking.hydrateStoves(snap.stoveStates);
    this.cooking.hydrateStockedOnce(snap.stockedOnceRecipes);
    this.staff.hydrateBranchStaff(
      snap.staff ?? { waiterCount: 0, waiterLevel: 1, sousChefCount: 0 },
      branchId,
    );
    this.theme.hydrate(snap.theme);
    this.wallDecor.hydrate(snap.wallDecor ?? {});
    this.cafeStatus.hydrate(snap.cafeStatus);
    this.reputation.hydrate(snap.reputation);
  }

  private computeActivePassiveRate(): number {
    const def = this.branchRepo.getById(this._activeBranchId);
    const base = def?.basePassivePerMin ?? 18;
    const staffData = this.staff.serializeBranchStaff();
    const staffBonus = staffData.waiterCount * (12 + staffData.waiterLevel * 4) + (staffData.sousChefCount > 0 ? 45 : 0);
    const ambianceBonus = Math.round(this.reputation.popularity * 0.35 + this.reputation.getAmbianceTipBonusPct() * 1.2);
    return base + staffBonus + ambianceBonus;
  }
}
