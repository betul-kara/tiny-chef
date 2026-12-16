import { BranchId, PlacedFurniture } from '../types/DomainModels';
import { FacingDirection, FurnitureCategory } from '../types/GameEnums';
import { CafeReputationSaveData, CafeStatusSaveData } from './ICafeSoulServices';
import { IUpdatable } from './IServices';
import { CounterStockSaveData, StoveSaveData } from './ISimulationServices';
import { RoomThemeSaveData } from './IThemeAndMusic';

export interface StarterFurnitureSpec {
  readonly instanceId: string;
  readonly definitionId: string;
  readonly category: FurnitureCategory;
  readonly col: number;
  readonly row: number;
  readonly facing?: FacingDirection;
  readonly colorVariant?: string;
}

export interface BranchDefinition {
  readonly id: BranchId;
  readonly nameKey: string;
  readonly subtitleKey: string;
  readonly icon: string;
  readonly accentColor: string;
  readonly unlockRevenue: number;
  readonly sousChefCost: number;
  readonly basePassivePerMin: number;
  readonly defaultWallId: string;
  readonly defaultFloorId: string;
  readonly defaultDoorId: string;
  readonly starterFurniture: readonly StarterFurnitureSpec[];
  readonly starterCounterAssignments: Readonly<Record<string, string>>;
}

export interface BranchStaffSaveData {
  waiterCount: number;
  waiterLevel: number;
  sousChefCount: number;
}

export interface BranchSaveData {
  expansionTier: number;
  furniture: PlacedFurniture[];
  counterAssignments: Record<string, string>;
  counterStocks?: Record<string, CounterStockSaveData>;
  stoveStates?: Record<string, StoveSaveData>;
  stockedOnceRecipes?: string[];
  theme: RoomThemeSaveData;
  wallDecor: Record<string, string>;
  staff: BranchStaffSaveData;
  cafeStatus: CafeStatusSaveData;
  reputation: CafeReputationSaveData;
  pendingPassiveCash: number;
  passiveRatePerMin: number;
}

export interface BranchesSaveData {
  activeBranchId: BranchId;
  unlockedBranches: BranchId[];
  branches: Partial<Record<BranchId, BranchSaveData>>;
}

export interface IBranchRepository {
  getAll(): readonly BranchDefinition[];
  getById(id: BranchId): BranchDefinition | undefined;
}

export interface IBranchService extends IUpdatable {
  readonly activeBranchId: BranchId;
  getAllBranches(): readonly BranchDefinition[];
  getActiveBranch(): BranchDefinition;
  isUnlocked(branchId: BranchId): boolean;
  canUnlock(branchId: BranchId): boolean;
  getUnlockedCount(): number;
  getUnlockableBranch(): BranchDefinition | undefined;
  getBranchSnapshot(branchId: BranchId): BranchSaveData | undefined;
  getPassiveRatePerMin(branchId: BranchId): number;
  getPendingPassiveCash(branchId: BranchId): number;
  getTotalPendingPassiveCash(): number;
  unlockBranch(branchId: BranchId): boolean;
  switchBranch(branchId: BranchId): boolean;
  collectPassiveIncome(branchId?: BranchId): number;
  serialize(): BranchesSaveData;
  hydrate(data: BranchesSaveData): void;
}
