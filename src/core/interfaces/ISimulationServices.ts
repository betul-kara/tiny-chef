import { CounterEntity } from '../../entities/CounterEntity';
import { CustomerEntity } from '../../entities/CustomerEntity';
import { SousChefEntity } from '../../entities/SousChefEntity';
import { StoveEntity } from '../../entities/StoveEntity';
import { TableEntity } from '../../entities/TableEntity';
import { WaiterEntity } from '../../entities/WaiterEntity';
import {
  BranchId,
  CookingStationType,
  PlacedFurniture,
  RecipeDefinition,
  UnlockableFeatureId,
} from '../types/DomainModels';
import { BranchesSaveData, BranchStaffSaveData } from './IBranchServices';
import { CafeReputationSaveData, CafeStatusSaveData } from './ICafeSoulServices';
import { AvatarSaveData, RetentionSaveData } from './IFeatureServices';
import { AchievementSaveData } from './IPhase4Services';
import { RoomThemeSaveData } from './IThemeAndMusic';
import { EconomySaveData, IUpdatable, MissionSaveData } from './IServices';
import { StoveState } from '../types/GameEnums';

export interface CounterStockSaveData {
  recipeId: string;
  portions: number;
  isFresh: boolean;
}

export interface StoveSaveData {
  state: StoveState;
  activeRecipeId: string | null;
  elapsedSeconds: number;
  totalCookSeconds: number;
  freshRemainingSeconds: number;
}

/**
 * Interface Segregation: exposes only counter stock operations for serving & ordering.
 */
export interface ICounterStorage {
  readonly activeBranchId: BranchId;
  getCounters(): readonly CounterEntity[];
  getStockedRecipeIds(): string[];
  getAssignedRecipeIds(): string[];
  getOrderableAssignedRecipeIds(): string[];
  hasRecipeBeenStockedOnce(recipeId: string): boolean;
  getOwnedStationTypes(): Set<CookingStationType>;
  findCounterWithFood(preferredRecipeId?: string): CounterEntity | undefined;
  findCounterWithExactRecipe(recipeId: string): CounterEntity | undefined;
  findCounterWithAvailableRecipe(recipeId: string): CounterEntity | undefined;
  reservePortionOnCounter(counterId: string): boolean;
  releasePortionReservation(counterId: string): void;
  takePortionFromCounter(counterId: string, consumeReservation?: boolean): { recipeId: string; isFresh: boolean } | null;
  returnPortionToCounter(recipeId: string, isFresh: boolean): boolean;
}

export interface BatchPickupResult {
  readonly recipeId: string;
  readonly portions: number;
  readonly isFresh: boolean;
  readonly targetCounterId: string;
}

export interface ICookingService extends IUpdatable, ICounterStorage {
  readonly lastCookedRecipeId: string;
  registerStove(furnitureId: string): void;
  unregisterStove(furnitureId: string): boolean;
  registerCounter(furnitureId: string): void;
  autoAssignNewCounter(furnitureId: string): void;
  unregisterCounter(furnitureId: string): boolean;
  getStoves(): readonly StoveEntity[];
  getStove(furnitureId: string): StoveEntity | undefined;
  getCounter(furnitureId: string): CounterEntity | undefined;
  getOwnedStationTypes(): Set<CookingStationType>;
  findIdleStove(): StoveEntity | undefined;
  findIdleStoveForStation(station: CookingStationType): StoveEntity | undefined;
  findUnassignedCounter(): CounterEntity | undefined;
  assignCounterRecipe(counterId: string, recipeId: string | null): boolean;
  getUnassignedUnlockedRecipes(): readonly RecipeDefinition[];
  hasEmptyCounter(): boolean;
  canAcceptRecipeOnCounters(recipeId: string): boolean;
  getTotalStockForRecipe(recipeId: string): number;
  getUncookedUnlockedRecipesForStation(station: CookingStationType): readonly RecipeDefinition[];
  hasActiveCooking(): boolean;
  handleStoveClick(furnitureId: string): void;
  handleCounterClick(furnitureId: string): void;
  startCooking(stoveId: string, recipeId: string): boolean;
  collectFromStove(stoveId: string, silent?: boolean): boolean;
  pickupReadyBatchFromStove(stoveId: string): BatchPickupResult | null;
  depositBatchToCounter(counterId: string, recipeId: string, portions: number, isFresh: boolean, stoveId?: string): boolean;
  restoreBatchToStove(stoveId: string, recipeId: string, isFresh: boolean): boolean;
  getStationType(stoveId: string): CookingStationType | null;
  serializeCounters(): Record<string, string>;
  hydrateCounters(assignments: Record<string, string>): void;
  serializeCounterStocks(): Record<string, CounterStockSaveData>;
  hydrateCounterStocks(data?: Record<string, CounterStockSaveData>): void;
  serializeStoves(): Record<string, StoveSaveData>;
  hydrateStoves(data?: Record<string, StoveSaveData>): void;
  serializeStockedOnce(): string[];
  hydrateStockedOnce(ids?: string[]): void;
  setActiveBranch(branchId: BranchId): void;
  resetForBranch(branchId: BranchId): void;
}

export interface ICustomerService extends IUpdatable {
  registerTable(furnitureId: string): void;
  unregisterTable(furnitureId: string): boolean;
  getTables(): readonly TableEntity[];
  getTable(furnitureId: string): TableEntity | undefined;
  getCustomers(): readonly CustomerEntity[];
  getWaitingCustomersAtTable(tableId: string): readonly CustomerEntity[];
  getWaitingCustomerAtTable(tableId: string, preferredRecipeId?: string): CustomerEntity | undefined;
  getWaitingCustomers(unclaimedOnly?: boolean): readonly CustomerEntity[];
  findWaitingCustomer(unclaimedOnly?: boolean): CustomerEntity | undefined;
  findDirtyTable(unclaimedOnly?: boolean): TableEntity | undefined;
  handleTableClick(tableId: string): boolean;
  deliverDishToTable(tableId: string, recipeId: string, isFresh: boolean, targetSeatIndex?: 0 | 1): boolean;
  cleanTable(tableId: string): boolean;
  resetForBranch(): void;
}

export type StaffType = 'waiter';

/**
 * Interface Segregation: exposes Tiny Chef physical speed & tray capacity upgrades.
 */
export interface IChefUpgradeProvider {
  readonly chefSpeedLevel: number;
  readonly chefTrayLevel: number;
  getChefWalkSpeed(): number;
  getChefCleanDuration(): number;
  getChefTrayCapacity(): number;
}

export interface IStaffService extends IUpdatable, IChefUpgradeProvider {
  readonly waiterLevel: number;
  readonly sousChefLevel: number;
  readonly maxChefSpeedLevel: number;
  readonly maxChefTrayLevel: number;
  readonly maxWaiterLevel: number;
  readonly maxSousChefLevel: number;
  readonly hasSousChef: boolean;
  getWaiters(): readonly WaiterEntity[];
  getSousChef(): SousChefEntity | undefined;
  getCount(type: StaffType): number;
  getHireCost(type: StaffType): number;
  getHireReqLevel(type: StaffType): number;
  getSousChefCost(): number;
  getSousChefReqLevel(): number;
  getUpgradeCost(): number;
  getWaiterSpeedReqLevel(): number;
  getChefSpeedUpgradeCost(): number;
  getChefSpeedReqLevel(): number;
  getChefTrayUpgradeCost(): number;
  getChefTrayReqLevel(): number;
  canHireMore(type: StaffType): boolean;
  canAffordFirstWaiter(): boolean;
  hasAffordableUpgradeOrHire(): boolean;
  hireStaff(type: StaffType): boolean;
  hireSousChef(): boolean;
  upgradeSousChef(): boolean;
  upgradeStaff(): boolean;
  upgradeChefSpeed(): boolean;
  upgradeChefTray(): boolean;
  serialize(): StaffSaveData;
  hydrate(data: StaffSaveData): void;
  serializeBranchStaff(): BranchStaffSaveData;
  hydrateBranchStaff(data: BranchStaffSaveData, branchId: BranchId): void;
}

export interface StaffSaveData {
  waiterCount: number;
  waiterLevel: number;
  chefSpeedLevel?: number;
  chefTrayLevel?: number;
  sousChefCount?: number;
  sousChefLevel?: number;
}

export interface GameSaveSnapshot {
  version: number;
  economy: EconomySaveData;
  missions: MissionSaveData;
  staff: StaffSaveData;
  furniture: PlacedFurniture[];
  mastery?: Record<string, number>;
  expansionTier?: number;
  avatar?: AvatarSaveData;
  theme?: RoomThemeSaveData;
  cafeStatus?: CafeStatusSaveData;
  reputation?: CafeReputationSaveData;
  counterAssignments?: Record<string, string>;
  counterStocks?: Record<string, CounterStockSaveData>;
  stoveStates?: Record<string, StoveSaveData>;
  stockedOnceRecipes?: string[];
  retention?: RetentionSaveData;
  inventory?: Record<string, number>;
  achievements?: AchievementSaveData;
  unlockedFeatures?: UnlockableFeatureId[];
  seenTips?: string[];
  wallDecor?: Record<string, string>;
  branches?: BranchesSaveData;
}

export interface ISaveService {
  save(snapshot: GameSaveSnapshot): void;
  load(): GameSaveSnapshot | null;
  clear(): void;
}
