import { FacingDirection, FurnitureCategory, MissionMetric } from './GameEnums';
import { GridPoint } from './GridPoint';

export type CookingStationType = 'espresso_machine' | 'bakery_oven' | 'stove';
export type BranchId = 'shop_bistro' | 'shop_trattoria' | 'shop_sakura';
export type DecorGroup = 'plants' | 'rugs' | 'cafeProps' | 'entertainment';

export type UnlockableFeatureId =
  | 'build'
  | 'staff'
  | 'achievements'
  | 'rushHour'
  | 'avatar'
  | 'daily'
  | 'boosters';

export interface RecipeDefinition {
  readonly id: string;
  readonly nameKey: string;
  readonly station: CookingStationType;
  readonly branchId: BranchId;
  readonly icon: string;
  readonly accentColor: string;
  readonly cookSeconds: number;
  readonly portions: number;
  readonly cookCost: number;
  readonly sellPrice: number;
  readonly xpReward: number;
  readonly unlockLevel: number;
}

export interface FurnitureColorVariant {
  readonly id: string;
  readonly labelKey: string;
  readonly primaryHex: string;
  readonly secondaryHex: string;
  readonly cushionHex: string;
}

export interface FurnitureDefinition {
  readonly id: string;
  readonly nameKey: string;
  readonly category: FurnitureCategory;
  readonly cost: number;
  readonly gemCost?: number;
  readonly walkable: boolean;
  readonly icon: string;
  readonly accentColor: string;
  readonly roleKey?: string;
  readonly patienceBonusSec?: number;
  readonly tipBonusPct?: number;
  readonly colorVariants?: readonly FurnitureColorVariant[];
  readonly decorGroup?: DecorGroup;
  readonly footprintCols?: number;
  readonly footprintRows?: number;
}

export interface MissionDefinition {
  readonly id: string;
  readonly descriptionKey: string;
  readonly metric: MissionMetric;
  readonly target: number;
  readonly cashReward: number;
  readonly gemReward: number;
  readonly xpReward: number;
}

export interface AchievementDefinition {
  readonly id: string;
  readonly titleKey: string;
  readonly descKey: string;
  readonly icon: string;
  readonly target: number;
  readonly cashReward: number;
  readonly gemReward: number;
}

export interface AchievementSnapshot {
  readonly definition: AchievementDefinition;
  readonly progress: number;
  readonly isCompleted: boolean;
  readonly isClaimed: boolean;
}

export type ChefGender = 'female' | 'male';
export type AvatarSlot = 'skin' | 'hair' | 'hat' | 'apron';

export interface AvatarItemDefinition {
  readonly id: string;
  readonly slot: AvatarSlot;
  readonly nameKey: string;
  readonly color: string;
  readonly style: string;
  readonly cashCost: number;
  readonly gemCost: number;
}

export interface AvatarLoadout {
  gender: ChefGender;
  skinId: string;
  hairId: string;
  hatId: string;
  apronId: string;
  hairColor?: string;
  hatColor?: string;
  apronColor?: string;
  hasCompletedSetup?: boolean;
}

export interface RoomExpansionTier {
  readonly tier: number;
  readonly id?: string;
  readonly size: number;
  readonly cashCost: number;
  readonly requiredLevel: number;
  readonly isPatio?: boolean;
}

export interface PlacedFurniture {
  readonly instanceId: string;
  readonly definitionId: string;
  readonly category: FurnitureCategory;
  position: GridPoint;
  facing: FacingDirection;
  colorVariant?: string;
}

export interface CounterStock {
  readonly recipeId: string;
  portions: number;
  readonly isFresh: boolean;
}

export interface MissionSnapshot {
  readonly definition: MissionDefinition;
  readonly progress: number;
  readonly isCompleted: boolean;
  readonly isClaimed: boolean;
}

export interface ToastPayload {
  readonly message: string;
  readonly tone: 'info' | 'success' | 'warning';
}

export interface FloatingTextPayload {
  readonly col: number;
  readonly row: number;
  readonly text: string;
  readonly color: string;
}

export interface BurstEffectPayload {
  readonly col: number;
  readonly row: number;
  readonly kind: 'sparkle' | 'confetti' | 'steam';
}

export interface OfflineEarningsPayload {
  readonly awayMinutes: number;
  readonly cashEarned: number;
}

export interface GameEventMap {
  'economy:changed': void;
  'economy:levelUp': { level: number };
  'cooking:started': { stoveId: string; recipeId: string };
  'cooking:ready': { stoveId: string; recipeId: string };
  'cooking:collected': { stoveId: string; counterId: string; recipeId: string; isFresh: boolean };
  'counter:assigned': { counterId: string; recipeId: string | null };
  'mastery:upgraded': { recipeId: string; stars: number };
  'customer:served': {
    tableId: string;
    seatIndex?: 0 | 1;
    recipeId: string;
    revenue: number;
    wasFresh: boolean;
    wasVip: boolean;
  };
  'customer:walkedOut': { tableId: string; seatIndex?: 0 | 1; recipeId: string };
  'table:cleaned': { tableId: string };
  'chef:claimedTable': { tableId: string; seatIndex?: 0 | 1 };
  'staff:changed': void;
  'staff:hired': { count: number };
  'staff:sousChefHired': { branchId: BranchId };
  'staff:upgraded': { level: number };
  'branch:changed': { branchId: BranchId };
  'branch:unlocked': { branchId: BranchId; unlockedCount: number };
  'branch:passiveCollected': { amount: number };
  'chef:upgraded': void;
  'feature:unlocked': { feature: UnlockableFeatureId };
  'coach:changed': void;
  'reputation:changed': void;
  'reputation:starUp': { stars: number };
  'build:modeChanged': { active: boolean };
  'build:itemPlaced': { definitionId: string; isNewPurchase: boolean };
  'build:inventoryChanged': void;
  'room:expanded': { size: number; tier: number };
  'avatar:changed': void;
  'theme:changed': void;
  'wallDecor:changed': void;
  'cafe:statusChanged': { isOpen: boolean };
  'cafe:nameChanged': { cafeName: string };
  'rushHour:changed': { active: boolean; remainingSec: number; chargeRatio: number };
  'booster:changed': void;
  'mission:updated': void;
  'mission:claimed': { missionId: string; cashReward: number; gemReward: number };
  'achievements:updated': void;
  'retention:offlineReady': OfflineEarningsPayload;
  'retention:dailyUpdated': void;
  'ui:openRecipeModal': { stoveId: string; stationType: CookingStationType };
  'ui:openCounterModal': { counterId: string };
  'ui:openBuildCategory': {
    tab: 'kitchen' | 'seating' | 'decor' | 'wallDecor' | 'wall' | 'floor' | 'door';
    preselectId?: string;
  };
  'ui:toast': ToastPayload;
  'vfx:floatingText': FloatingTextPayload;
  'vfx:burst': BurstEffectPayload;
  'vfx:bounce': { instanceId: string };
  'assets:loaded': void;
  'locale:changed': { locale: string };
}
