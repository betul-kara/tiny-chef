import { UnlockableFeatureId } from '../types/DomainModels';
import { GridPoint, WorldPosition } from '../types/GridPoint';
import { IUpdatable } from './IServices';

export interface ChefActorFacing {
  readonly screenX: 1 | -1;
  readonly isBackView: boolean;
}

export interface ClickRippleState {
  readonly col: number;
  readonly row: number;
  readonly age: number;
}

export interface CafeStatusSaveData {
  isOpen: boolean;
  servedEverCount: number;
  cafeName?: string;
}

export interface CafeReputationSaveData {
  popularity: number;
}

export interface ICafeStatusService {
  readonly isOpen: boolean;
  readonly servedEverCount: number;
  readonly cafeName: string;
  toggleOpen(): void;
  setOpen(open: boolean): void;
  setCafeName(name: string): void;
  recordServed(): void;
  serialize(): CafeStatusSaveData;
  hydrate(data: CafeStatusSaveData): void;
}

export interface StarRatingBreakdown {
  readonly satisfactionPct: number;
  readonly menuCount: number;
  readonly menuTarget: number;
  readonly decorCount: number;
  readonly decorTarget: number;
}

export interface ICafeReputationService extends IUpdatable {
  readonly popularity: number;
  readonly starRating: number;
  readonly starTier: 1 | 2 | 3 | 4 | 5;
  readonly comboCount: number;
  readonly distinctDecorCount: number;
  getStarBreakdown(): StarRatingBreakdown;
  getStarTipBonusPct(): number;
  getPatienceBonusSeconds(): number;
  getAmbianceTipBonusPct(): number;
  getComboBonus(): number;
  getTotalTipMultiplier(): number;
  getCustomerPatienceSeconds(): number;
  getSpawnIntervalSeconds(): number;
  getVipChance(): number;
  isDecorBonusActive(definitionId: string): boolean;
  serialize(): CafeReputationSaveData;
  hydrate(data: CafeReputationSaveData): void;
}

export interface ChefTaskPreview {
  readonly col: number;
  readonly row: number;
  readonly stepNumber: number;
}

export interface CarriedPlate {
  readonly recipeId: string;
  readonly isFresh: boolean;
  readonly targetTableId?: string;
  readonly portions?: number;
}

export interface IChefActorService extends IUpdatable {
  readonly position: WorldPosition;
  readonly facing: ChefActorFacing;
  readonly isMoving: boolean;
  readonly isCleaning: boolean;
  readonly cleaningProgress: number;
  readonly carriedItems: readonly CarriedPlate[];
  readonly queuedPreviews: readonly ChefTaskPreview[];
  readonly lastClickRipple: ClickRippleState | null;
  moveToTile(tile: GridPoint): void;
  hasCarriedRecipe(recipeId: string): boolean;
  enqueueCook(stoveId: string, recipeId: string): boolean;
  enqueueCollectStove(stoveId: string): void;
  enqueuePickupFromCounter(counterId: string): void;
  enqueueServeOrCleanTable(tableId: string, preferredSeatIndex?: 0 | 1): void;
  cancelTasksForFurniture(furnitureId: string): void;
  resetForBranch(): void;
}

export interface IFeatureUnlockService {
  isUnlocked(feature: UnlockableFeatureId): boolean;
  evaluateProgress(silent?: boolean): void;
  serialize(): UnlockableFeatureId[];
  hydrate(unlocked: UnlockableFeatureId[] | undefined): void;
}

export interface CoachTipStep {
  readonly icon: string;
  readonly labelKey: string;
}

export interface CoachTipCard {
  readonly id: string;
  readonly icon: string;
  readonly titleKey: string;
  readonly bodyKey: string;
  readonly steps: readonly CoachTipStep[];
}

export interface ITipCoachService {
  getActiveTip(): CoachTipCard | null;
  dismissActiveTip(): void;
  serialize(): string[];
  hydrate(seenIds: string[] | undefined): void;
}
