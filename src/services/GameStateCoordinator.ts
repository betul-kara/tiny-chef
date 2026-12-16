import { IBranchService } from '../core/interfaces/IBranchServices';
import {
  ICafeReputationService,
  ICafeStatusService,
  IFeatureUnlockService,
  ITipCoachService,
} from '../core/interfaces/ICafeSoulServices';
import { IEventBus } from '../core/interfaces/IEventBus';
import {
  IAvatarService,
  IExpansionService,
  IRecipeMasteryService,
  IRetentionService,
} from '../core/interfaces/IFeatureServices';
import { IGridMap } from '../core/interfaces/IGridMap';
import { IAchievementService } from '../core/interfaces/IPhase4Services';
import { IBuildService, IEconomyService, IMissionService } from '../core/interfaces/IServices';
import {
  ICookingService,
  ICustomerService,
  ISaveService,
  IStaffService,
} from '../core/interfaces/ISimulationServices';
import { IThemeService } from '../core/interfaces/IThemeAndMusic';
import { IWallDecorService } from '../core/interfaces/IWallDecor';
import { PlacedFurniture } from '../core/types/DomainModels';
import { FacingDirection, FurnitureCategory } from '../core/types/GameEnums';
import { GridPoint } from '../core/types/GridPoint';
import { TableSeatLayout } from '../rendering/TableSeatLayout';

/**
 * Coordinates initial cafe layout seeding, legacy migration, auto-saving, and state hydration.
 */
export class GameStateCoordinator {
  private readonly gridMap: IGridMap;
  private readonly economy: IEconomyService;
  private readonly missions: IMissionService;
  private readonly cooking: ICookingService;
  private readonly customers: ICustomerService;
  private readonly staff: IStaffService;
  private readonly mastery: IRecipeMasteryService;
  private readonly expansion: IExpansionService;
  private readonly avatar: IAvatarService;
  private readonly theme: IThemeService;
  private readonly wallDecor: IWallDecorService;
  private readonly cafeStatus: ICafeStatusService;
  private readonly reputation: ICafeReputationService;
  private readonly featureUnlocks: IFeatureUnlockService;
  private readonly retention: IRetentionService;
  private readonly buildService: IBuildService;
  private readonly achievements: IAchievementService;
  private readonly tipCoach: ITipCoachService;
  private readonly branches: IBranchService;
  private readonly saveService: ISaveService;
  private readonly eventBus: IEventBus;
  private isResetting = false;

  constructor(
    gridMap: IGridMap,
    economy: IEconomyService,
    missions: IMissionService,
    cooking: ICookingService,
    customers: ICustomerService,
    staff: IStaffService,
    mastery: IRecipeMasteryService,
    expansion: IExpansionService,
    avatar: IAvatarService,
    theme: IThemeService,
    wallDecor: IWallDecorService,
    cafeStatus: ICafeStatusService,
    reputation: ICafeReputationService,
    featureUnlocks: IFeatureUnlockService,
    retention: IRetentionService,
    buildService: IBuildService,
    achievements: IAchievementService,
    tipCoach: ITipCoachService,
    branches: IBranchService,
    saveService: ISaveService,
    eventBus: IEventBus,
  ) {
    this.gridMap = gridMap;
    this.economy = economy;
    this.missions = missions;
    this.cooking = cooking;
    this.customers = customers;
    this.staff = staff;
    this.mastery = mastery;
    this.expansion = expansion;
    this.avatar = avatar;
    this.theme = theme;
    this.wallDecor = wallDecor;
    this.cafeStatus = cafeStatus;
    this.reputation = reputation;
    this.featureUnlocks = featureUnlocks;
    this.retention = retention;
    this.buildService = buildService;
    this.achievements = achievements;
    this.tipCoach = tipCoach;
    this.branches = branches;
    this.saveService = saveService;
    this.eventBus = eventBus;
  }

  public initializeWorld(): void {
    const saved = this.saveService.load();
    if (saved && saved.furniture.length > 0) {
      this.restoreSnapshot(saved);
    } else {
      this.seedStarterCafe();
    }
    this.subscribeAutoSave();
  }

  public resetProgress(): void {
    this.isResetting = true;
    this.saveService.clear();
    window.location.reload();
  }

  public saveNow(): void {
    if (this.isResetting) return;
    this.saveService.save({
      version: 1,
      economy: this.economy.serialize(),
      missions: this.missions.serialize(),
      staff: this.staff.serialize(),
      mastery: this.mastery.serialize(),
      expansionTier: this.expansion.serialize(),
      avatar: this.avatar.serialize(),
      theme: this.theme.serialize(),
      wallDecor: this.wallDecor.serialize(),
      cafeStatus: this.cafeStatus.serialize(),
      reputation: this.reputation.serialize(),
      counterAssignments: this.cooking.serializeCounters(),
      counterStocks: this.cooking.serializeCounterStocks(),
      stoveStates: this.cooking.serializeStoves(),
      stockedOnceRecipes: this.cooking.serializeStockedOnce(),
      unlockedFeatures: this.featureUnlocks.serialize(),
      retention: this.retention.serialize(),
      inventory: this.buildService.serializeInventory(),
      achievements: this.achievements.serialize(),
      seenTips: this.tipCoach.serialize(),
      branches: this.branches.serialize(),
      furniture: this.gridMap.getAllFurniture().map((item) => ({
        ...item,
        position: new GridPoint(item.position.col, item.position.row),
      })),
    });
  }

  private seedStarterCafe(): void {
    const starterItems: PlacedFurniture[] = [
      this.createItem('espresso_1', 'espresso_machine', FurnitureCategory.Stove, 1, 0, FacingDirection.West),
      this.createItem('counter_1', 'counter', FurnitureCategory.Counter, 3, 0, FacingDirection.West),
      this.createItem('table_1', 'table', FurnitureCategory.Table, 1, 4, FacingDirection.West),
      this.createItem('chair_1', 'dining_chair', FurnitureCategory.Chair, 1, 3, FacingDirection.West),
      this.createItem('chair_2', 'dining_chair', FurnitureCategory.Chair, 1, 5, FacingDirection.North),
      this.createItem('table_2', 'table', FurnitureCategory.Table, 4, 3, FacingDirection.West),
      this.createItem('chair_3', 'dining_chair', FurnitureCategory.Chair, 4, 2, FacingDirection.West),
      this.createItem('chair_4', 'dining_chair', FurnitureCategory.Chair, 4, 4, FacingDirection.North),
      this.createItem('rug_1', 'rug', FurnitureCategory.Decor, 2, 2, FacingDirection.West),
      this.createItem('plant_1', 'plant', FurnitureCategory.Decor, 5, 0, FacingDirection.West),
    ];

    for (const item of starterItems) {
      this.registerPlacedItem(item);
    }
    this.cooking.assignCounterRecipe('counter_1', 'espresso');
    this.featureUnlocks.evaluateProgress(true);
  }

  private restoreSnapshot(saved: NonNullable<ReturnType<ISaveService['load']>>): void {
    if (saved.expansionTier !== undefined) {
      this.expansion.hydrate(saved.expansionTier);
    }
    for (const raw of saved.furniture) {
      const span = this.gridMap.getItemFootprint(raw.definitionId, raw.facing);
      const clampedCol = Math.max(0, Math.min(this.gridMap.cols - span.cols, raw.position.col));
      const clampedRow = Math.max(0, Math.min(this.gridMap.rows - span.rows, raw.position.row));
      const hydrated: PlacedFurniture = {
        ...raw,
        position: new GridPoint(clampedCol, clampedRow),
      };
      this.registerPlacedItem(hydrated);
    }
    this.relocateIfBlockingEntrance();
    TableSeatLayout.migrateLegacyTablesWithoutChairs(this.gridMap);
    TableSeatLayout.repairUnlinkedSingleTableChairs(this.gridMap);
    this.economy.hydrate(saved.economy);
    this.missions.hydrate(saved.missions);
    this.staff.hydrate(saved.staff);
    if (saved.mastery) this.mastery.hydrate(saved.mastery);
    if (saved.avatar) this.avatar.hydrate(saved.avatar);
    if (saved.theme) this.theme.hydrate(saved.theme);
    this.wallDecor.hydrate(saved.wallDecor);
    if (saved.cafeStatus) this.cafeStatus.hydrate(saved.cafeStatus);
    if (saved.economy.level > 1 || (saved.cafeStatus?.servedEverCount ?? 0) > 0) {
      this.avatar.completeSetup();
    }
    if (saved.reputation) this.reputation.hydrate(saved.reputation);
    this.featureUnlocks.hydrate(saved.unlockedFeatures);
    if (saved.counterAssignments) {
      this.cooking.hydrateCounters(saved.counterAssignments);
    } else {
      const counters = this.cooking.getCounters();
      if (counters[0]) {
        this.cooking.assignCounterRecipe(counters[0].furnitureId, 'espresso');
      }
      if (counters[1]) {
        this.cooking.assignCounterRecipe(counters[1].furnitureId, 'croissant');
      }
    }
    this.cooking.hydrateCounterStocks(saved.counterStocks);
    this.cooking.hydrateStoves(saved.stoveStates);
    this.cooking.hydrateStockedOnce(saved.stockedOnceRecipes);
    if (saved.retention) this.retention.hydrate(saved.retention);
    if (saved.inventory) this.buildService.hydrateInventory(saved.inventory);
    if (saved.achievements) this.achievements.hydrate(saved.achievements);
    this.tipCoach.hydrate(saved.seenTips);
    if (saved.branches) this.branches.hydrate(saved.branches);

    // Ensure Phase 3 legacy saves have an espresso machine stored if none exists yet
    if (!this.cooking.getOwnedStationTypes().has('espresso_machine') && this.buildService.getInventoryCount('espresso_machine') === 0) {
      this.buildService.hydrateInventory({
        ...this.buildService.serializeInventory(),
        espresso_machine: 1,
      });
    }
  }

  private registerPlacedItem(item: PlacedFurniture): void {
    this.gridMap.placeFurniture(item);
    if (item.category === FurnitureCategory.Stove) {
      this.cooking.registerStove(item.instanceId);
    } else if (item.category === FurnitureCategory.Counter) {
      this.cooking.registerCounter(item.instanceId);
    } else if (item.category === FurnitureCategory.Table) {
      this.customers.registerTable(item.instanceId);
    }
  }

  private relocateIfBlockingEntrance(): void {
    const door = this.gridMap.entranceTile;
    if (!this.gridMap.isTileOccupiedByBlockingFurniture(door)) return;

    const blocker = this.gridMap.getFurnitureAt(door);
    if (!blocker) return;

    for (let row = 0; row < this.gridMap.rows; row += 1) {
      for (let col = 1; col < this.gridMap.cols; col += 1) {
        const candidate = new GridPoint(col, row);
        if (!this.gridMap.isTileOccupiedByBlockingFurniture(candidate)) {
          this.gridMap.moveFurniture(blocker.instanceId, candidate);
          return;
        }
      }
    }
  }

  private createItem(
    instanceId: string,
    definitionId: string,
    category: FurnitureCategory,
    col: number,
    row: number,
    facing: FacingDirection = FacingDirection.South,
  ): PlacedFurniture {
    return {
      instanceId,
      definitionId,
      category,
      position: new GridPoint(col, row),
      facing,
    };
  }

  private subscribeAutoSave(): void {
    this.eventBus.on('economy:changed', () => this.saveNow());
    this.eventBus.on('build:itemPlaced', () => this.saveNow());
    this.eventBus.on('build:inventoryChanged', () => this.saveNow());
    this.eventBus.on('mission:claimed', () => this.saveNow());
    this.eventBus.on('achievements:updated', () => this.saveNow());
    this.eventBus.on('staff:changed', () => this.saveNow());
    this.eventBus.on('room:expanded', () => this.saveNow());
    this.eventBus.on('avatar:changed', () => this.saveNow());
    this.eventBus.on('theme:changed', () => this.saveNow());
    this.eventBus.on('wallDecor:changed', () => this.saveNow());
    this.eventBus.on('cafe:statusChanged', () => this.saveNow());
    this.eventBus.on('cafe:nameChanged', () => this.saveNow());
    this.eventBus.on('feature:unlocked', () => this.saveNow());
    this.eventBus.on('counter:assigned', () => this.saveNow());
    this.eventBus.on('cooking:started', () => this.saveNow());
    this.eventBus.on('cooking:ready', () => this.saveNow());
    this.eventBus.on('cooking:collected', () => this.saveNow());
    this.eventBus.on('customer:served', () => this.saveNow());
    this.eventBus.on('reputation:changed', () => this.saveNow());
    this.eventBus.on('chef:upgraded', () => this.saveNow());
    this.eventBus.on('retention:dailyUpdated', () => this.saveNow());
    this.eventBus.on('coach:changed', () => this.saveNow());
    this.eventBus.on('branch:changed', () => this.saveNow());
    this.eventBus.on('branch:unlocked', () => this.saveNow());
    this.eventBus.on('branch:passiveCollected', () => this.saveNow());
    this.eventBus.on('staff:sousChefHired', () => this.saveNow());
    window.addEventListener('beforeunload', () => this.saveNow());
  }
}
