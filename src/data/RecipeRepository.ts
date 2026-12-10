import { IRecipeRepository } from '../core/interfaces/IRepositories';
import { CookingStationType, RecipeDefinition } from '../core/types/DomainModels';

const RECIPES: readonly RecipeDefinition[] = [
  {
    id: 'espresso',
    nameKey: 'recipe.espresso',
    station: 'espresso_machine',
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
    station: 'bakery_oven',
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
    id: 'burger',
    nameKey: 'recipe.burger',
    station: 'stove',
    icon: '🍔',
    accentColor: '#d45b2c',
    cookSeconds: 12,
    portions: 8,
    cookCost: 24,
    sellPrice: 20,
    xpReward: 14,
    unlockLevel: 2,
  },
  {
    id: 'cupcake',
    nameKey: 'recipe.cupcake',
    station: 'bakery_oven',
    icon: '🧁',
    accentColor: '#e26d8a',
    cookSeconds: 10,
    portions: 8,
    cookCost: 18,
    sellPrice: 17,
    xpReward: 12,
    unlockLevel: 3,
  },
  {
    id: 'pasta',
    nameKey: 'recipe.pasta',
    station: 'stove',
    icon: '🍝',
    accentColor: '#dc2626',
    cookSeconds: 15,
    portions: 10,
    cookCost: 38,
    sellPrice: 26,
    xpReward: 18,
    unlockLevel: 4,
  },
  {
    id: 'pizza',
    nameKey: 'recipe.pizza',
    station: 'stove',
    icon: '🍕',
    accentColor: '#ea580c',
    cookSeconds: 18,
    portions: 10,
    cookCost: 52,
    sellPrice: 32,
    xpReward: 22,
    unlockLevel: 5,
  },
  {
    id: 'matcha',
    nameKey: 'recipe.matcha',
    station: 'espresso_machine',
    icon: '🍵',
    accentColor: '#65a30d',
    cookSeconds: 12,
    portions: 10,
    cookCost: 42,
    sellPrice: 29,
    xpReward: 20,
    unlockLevel: 6,
  },
  {
    id: 'sushi',
    nameKey: 'recipe.sushi',
    station: 'stove',
    icon: '🍣',
    accentColor: '#f43f5e',
    cookSeconds: 22,
    portions: 12,
    cookCost: 75,
    sellPrice: 40,
    xpReward: 28,
    unlockLevel: 7,
  },
  {
    id: 'souffle',
    nameKey: 'recipe.souffle',
    station: 'bakery_oven',
    icon: '🍮',
    accentColor: '#92400e',
    cookSeconds: 25,
    portions: 12,
    cookCost: 95,
    sellPrice: 48,
    xpReward: 34,
    unlockLevel: 8,
  },
  {
    id: 'steak',
    nameKey: 'recipe.steak',
    station: 'stove',
    icon: '🥩',
    accentColor: '#991b1b',
    cookSeconds: 30,
    portions: 14,
    cookCost: 130,
    sellPrice: 60,
    xpReward: 44,
    unlockLevel: 10,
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

  public getByStation(station: CookingStationType): readonly RecipeDefinition[] {
    return RECIPES.filter((recipe) => recipe.station === station);
  }
}
