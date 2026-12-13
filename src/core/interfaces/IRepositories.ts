import {
  AvatarItemDefinition,
  BranchId,
  CookingStationType,
  FurnitureDefinition,
  MissionDefinition,
  RecipeDefinition,
  RoomExpansionTier,
} from '../types/DomainModels';

export interface IRecipeRepository {
  getAll(): readonly RecipeDefinition[];
  getById(id: string): RecipeDefinition | undefined;
  getUnlocked(playerLevel: number): readonly RecipeDefinition[];
  getByStation(station: CookingStationType): readonly RecipeDefinition[];
  getByBranch(branchId: BranchId): readonly RecipeDefinition[];
  getUnlockedByBranch(branchId: BranchId, playerLevel: number): readonly RecipeDefinition[];
}

export interface IFurnitureRepository {
  getAll(): readonly FurnitureDefinition[];
  getById(id: string): FurnitureDefinition | undefined;
}

export interface IMissionRepository {
  getAll(): readonly MissionDefinition[];
}

export interface IAvatarRepository {
  getAll(): readonly AvatarItemDefinition[];
  getBySlot(slot: AvatarItemDefinition['slot']): readonly AvatarItemDefinition[];
  getById(id: string): AvatarItemDefinition | undefined;
  getColorPalette(slot: AvatarItemDefinition['slot']): readonly string[];
}

export interface IExpansionRepository {
  getAll(): readonly RoomExpansionTier[];
  getByTier(tier: number): RoomExpansionTier | undefined;
}
