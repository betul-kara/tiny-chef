import { FacingDirection, FurnitureCategory, MissionMetric } from './GameEnums';
import { GridPoint } from './GridPoint';

export interface RecipeDefinition {
  readonly id: string;
  readonly nameKey: string;
  readonly icon: string;
  readonly accentColor: string;
  readonly cookSeconds: number;
  readonly portions: number;
  readonly cookCost: number;
  readonly sellPrice: number;
  readonly xpReward: number;
  readonly unlockLevel: number;
}

export interface FurnitureDefinition {
  readonly id: string;
  readonly nameKey: string;
  readonly category: FurnitureCategory;
  readonly cost: number;
  readonly walkable: boolean;
  readonly icon: string;
  readonly accentColor: string;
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

export interface PlacedFurniture {
  readonly instanceId: string;
  readonly definitionId: string;
  readonly category: FurnitureCategory;
  position: GridPoint;
  facing: FacingDirection;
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

export interface GameEventMap {
  'economy:changed': void;
  'economy:levelUp': { level: number };
  'cooking:started': { stoveId: string; recipeId: string };
  'cooking:ready': { stoveId: string; recipeId: string };
  'cooking:collected': { stoveId: string; counterId: string; recipeId: string; isFresh: boolean };
  'customer:served': { tableId: string; recipeId: string; revenue: number; wasFresh: boolean };
  'table:cleaned': { tableId: string };
  'staff:hired': { count: number };
  'staff:upgraded': { level: number };
  'build:modeChanged': { active: boolean };
  'build:itemPlaced': { definitionId: string; isNewPurchase: boolean };
  'mission:updated': void;
  'mission:claimed': { missionId: string; cashReward: number; gemReward: number };
  'ui:openRecipeModal': { stoveId: string };
  'ui:toast': ToastPayload;
  'vfx:floatingText': FloatingTextPayload;
  'locale:changed': { locale: string };
}
