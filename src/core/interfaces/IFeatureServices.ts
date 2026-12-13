import { AvatarLoadout, ChefGender, OfflineEarningsPayload, RoomExpansionTier } from '../types/DomainModels';
import { IUpdatable } from './IServices';

export interface IRecipeMasteryService {
  getCookCount(recipeId: string): number;
  getStars(recipeId: string): number;
  getNextStarTarget(recipeId: string): number | null;
  getCookTimeMultiplier(recipeId: string): number;
  getSellPriceMultiplier(recipeId: string): number;
  recordBatchCooked(recipeId: string): void;
  serialize(): Record<string, number>;
  hydrate(data: Record<string, number>): void;
}

export interface IRushHourService extends IUpdatable {
  readonly isActive: boolean;
  readonly remainingSeconds: number;
  readonly chargeRatio: number;
  readonly currentCharge: number;
  readonly targetCharge: number;
  getCashMultiplier(): number;
  getSpawnSpeedMultiplier(): number;
  registerCustomerServed(): void;
}

export type BoosterType = 'cash2x' | 'speed';

export interface IBoosterService extends IUpdatable {
  getRemainingSeconds(type: BoosterType): number;
  isActive(type: BoosterType): boolean;
  getCashMultiplier(): number;
  getSpeedMultiplier(): number;
  activateViaAd(type: BoosterType): Promise<boolean>;
}

export interface IPlatformService {
  readonly isCrazyGames: boolean;
  init(): Promise<void>;
  gameplayStart(): void;
  gameplayStop(): void;
  happytime(): void;
  requestRewardedAd(): Promise<boolean>;
  saveData(key: string, json: string): void;
  loadData(key: string): string | null;
  removeData(key: string): void;
}

export interface IExpansionService {
  readonly currentTier: number;
  getNextTier(): RoomExpansionTier | undefined;
  canExpand(): boolean;
  tryExpand(): boolean;
  serialize(): number;
  hydrate(tier: number): void;
}

export interface IAvatarService {
  readonly hasCompletedSetup: boolean;
  getLoadout(): AvatarLoadout;
  setGender(gender: ChefGender): void;
  setSlotColor(slot: 'hair' | 'hat' | 'apron', color: string): void;
  completeSetup(): void;
  isUnlocked(itemId: string): boolean;
  buyOrEquip(itemId: string, customColor?: string): boolean;
  serialize(): AvatarSaveData;
  hydrate(data: AvatarSaveData): void;
}

export interface AvatarSaveData {
  loadout: AvatarLoadout;
  unlockedIds: string[];
}

export interface DailyRewardTier {
  readonly day: number;
  readonly cash: number;
  readonly gems: number;
}

export interface RetentionSaveData {
  lastActiveAt: number;
  dailyStreak: number;
  lastClaimDate: string | null;
}

export interface IRetentionService {
  readonly pendingOffline: OfflineEarningsPayload | null;
  getDailyRewards(): readonly DailyRewardTier[];
  getCurrentStreak(): number;
  canClaimDaily(): boolean;
  claimDailyReward(): boolean;
  evaluateOfflineEarnings(lastActiveAt: number): void;
  claimOfflineEarnings(doubledViaAd: boolean): Promise<boolean>;
  serialize(): RetentionSaveData;
  hydrate(data: RetentionSaveData): void;
}
