import { FurnitureDefinition, MissionDefinition, RecipeDefinition } from '../types/DomainModels';

export interface IRecipeRepository {
  getAll(): readonly RecipeDefinition[];
  getById(id: string): RecipeDefinition | undefined;
  getUnlocked(playerLevel: number): readonly RecipeDefinition[];
}

export interface IFurnitureRepository {
  getAll(): readonly FurnitureDefinition[];
  getById(id: string): FurnitureDefinition | undefined;
}

export interface IMissionRepository {
  getAll(): readonly MissionDefinition[];
}
