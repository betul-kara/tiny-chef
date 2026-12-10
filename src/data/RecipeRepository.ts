import { IRecipeRepository } from '../core/interfaces/IRepositories';
import { RecipeDefinition } from '../core/types/DomainModels';

const RECIPES: readonly RecipeDefinition[] = [
  {
    id: 'espresso',
    nameKey: 'recipe.espresso',
    icon: '☕',
    accentColor: '#7c4d2b',
    cookSeconds: 5,
    portions: 6,
    cookCost: 0,
    sellPrice: 8,
    xpReward: 6,
    unlockLevel: 1,
  },
  {
    id: 'croissant',
    nameKey: 'recipe.croissant',
    icon: '🥐',
    accentColor: '#d9913b',
    cookSeconds: 8,
    portions: 6,
    cookCost: 10,
    sellPrice: 12,
    xpReward: 9,
    unlockLevel: 1,
  },
  {
    id: 'cupcake',
    nameKey: 'recipe.cupcake',
    icon: '🧁',
    accentColor: '#e26d8a',
    cookSeconds: 10,
    portions: 8,
    cookCost: 18,
    sellPrice: 16,
    xpReward: 12,
    unlockLevel: 1,
  },
  {
    id: 'burger',
    nameKey: 'recipe.burger',
    icon: '🍔',
    accentColor: '#d45b2c',
    cookSeconds: 12,
    portions: 8,
    cookCost: 26,
    sellPrice: 22,
    xpReward: 16,
    unlockLevel: 1,
  },
];

export class RecipeRepository implements IRecipeRepository {
  public getAll(): readonly RecipeDefinition[] {
    return RECIPES;
  }

  public getById(id: string): RecipeDefinition | undefined {
    return RECIPES.find((recipe) => recipe.id === id);
  }

  public getUnlocked(playerLevel: number): readonly RecipeDefinition[] {
    return RECIPES.filter((recipe) => recipe.unlockLevel <= playerLevel);
  }
}
