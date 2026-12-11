import { CounterEntity } from '../../entities/CounterEntity';
import { CustomerEntity } from '../../entities/CustomerEntity';
import { StoveEntity } from '../../entities/StoveEntity';
import { TableEntity } from '../../entities/TableEntity';
import { WaiterEntity } from '../../entities/WaiterEntity';
import { CookingStationType, PlacedFurniture, RecipeDefinition } from '../types/DomainModels';
import { CafeStatusSaveData } from './ICafeSoulServices';
import { AvatarSaveData, RetentionSaveData } from './IFeatureServices';
import { AchievementSaveData } from './IPhase4Services';
import { RoomThemeSaveData } from './IThemeAndMusic';
import { EconomySaveData, IUpdatable, MissionSaveData } from './IServices';

/**
 * Interface Segregation: exposes only counter stock operations for serving & ordering.
 */
export interface ICounterStorage {
  getCounters(): readonly CounterEntity[];
  getStockedRecipeIds(): string[];
  getOwnedStationTypes(): Set<CookingStationType>;
  findCounterWithFood(preferredRecipeId?: string): CounterEntity | undefined;
  findCounterWithExactRecipe(recipeId: string): CounterEntity | undefined;
  takePortionFromCounter(counterId: string): { recipeId: string; isFresh: boolean } | null;
}

export interface ICookingService extends IUpdatable, ICounterStorage {
  readonly lastCookedRecipeId: string;
  registerStove(furnitureId: string): void;
  unregisterStove(furnitureId: string): boolean;
  registerCounter(furnitureId: string): void;
  unregisterCounter(furnitureId: string): boolean;
  getStoves(): readonly StoveEntity[];
  getStove(furnitureId: string): StoveEntity | undefined;
  getOwnedStationTypes(): Set<CookingStationType>;
  findIdleStove(): StoveEntity | undefined;
  findIdleStoveForStation(station: CookingStationType): StoveEntity | undefined;
  hasEmptyCounter(): boolean;
  canAcceptRecipeOnCounters(recipeId: string): boolean;
  getTotalStockForRecipe(recipeId: string): number;
  getUncookedUnlockedRecipesForStation(station: CookingStationType): readonly RecipeDefinition[];
  hasActiveCooking(): boolean;
  handleStoveClick(furnitureId: string): void;
  startCooking(stoveId: string, recipeId: string): boolean;
  collectFromStove(stoveId: string, silent?: boolean): boolean;
}

export interface ICustomerService extends IUpdatable {
  registerTable(furnitureId: string): void;
  unregisterTable(furnitureId: string): boolean;
  getTables(): readonly TableEntity[];
  getTable(furnitureId: string): TableEntity | undefined;
  getCustomers(): readonly CustomerEntity[];
  getWaitingCustomerAtTable(tableId: string): CustomerEntity | undefined;
  getWaitingCustomers(unclaimedOnly?: boolean): readonly CustomerEntity[];
  findWaitingCustomer(unclaimedOnly?: boolean): CustomerEntity | undefined;
  findDirtyTable(unclaimedOnly?: boolean): TableEntity | undefined;
  handleTableClick(tableId: string): boolean;
  deliverDishToTable(tableId: string, recipeId: string, isFresh: boolean): boolean;
  cleanTable(tableId: string): boolean;
}

export type StaffType = 'waiter' | 'sousChef';

export interface IStaffService extends IUpdatable {
  readonly waiterLevel: number;
  readonly sousChefCount: number;
  getWaiters(): readonly WaiterEntity[];
  getCount(type: StaffType): number;
  getHireCost(type: StaffType): number;
  getUpgradeCost(): number;
  canHireMore(type: StaffType): boolean;
  hireStaff(type: StaffType): boolean;
  upgradeStaff(): boolean;
  serialize(): StaffSaveData;
  hydrate(data: StaffSaveData): void;
}

export interface StaffSaveData {
  waiterCount: number;
  sousChefCount: number;
  waiterLevel: number;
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
  retention?: RetentionSaveData;
  inventory?: Record<string, number>;
  achievements?: AchievementSaveData;
}

export interface ISaveService {
  save(snapshot: GameSaveSnapshot): void;
  load(): GameSaveSnapshot | null;
  clear(): void;
}
