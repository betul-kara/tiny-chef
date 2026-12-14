import { ECONOMY_CONFIG, computeBatchCookCost } from './EconomyConfig';
import { IRecipeRepository } from '../core/interfaces/IRepositories';
import { BranchId, CookingStationType, RecipeDefinition } from '../core/types/DomainModels';

const RAW_RECIPES: readonly RecipeDefinition[] = [
  // Shop 1: Corner Bistro
  {
    id: 'espresso',
    nameKey: 'recipe.espresso',
    station: 'espresso_machine',
    branchId: 'shop_bistro',
    icon: '☕',
    accentColor: '#7c4d2b',
    cookSeconds: 6,
    portions: 4,
    cookCost: 6,
    sellPrice: 12,
    xpReward: 7,
    unlockLevel: 1,
  },
  {
    id: 'croissant',
    nameKey: 'recipe.croissant',
    station: 'bakery_oven',
    branchId: 'shop_bistro',
    icon: '🥐',
    accentColor: '#d9913b',
    cookSeconds: 8,
    portions: 4,
    cookCost: 10,
    sellPrice: 16,
    xpReward: 9,
    unlockLevel: 2,
  },
  {
    id: 'cupcake',
    nameKey: 'recipe.cupcake',
    station: 'bakery_oven',
    branchId: 'shop_bistro',
    icon: '🧁',
    accentColor: '#e26d8a',
    cookSeconds: 10,
    portions: 3,
    cookCost: 12,
    sellPrice: 22,
    xpReward: 12,
    unlockLevel: 3,
  },
  {
    id: 'burger',
    nameKey: 'recipe.burger',
    station: 'stove',
    branchId: 'shop_bistro',
    icon: '🍔',
    accentColor: '#d45b2c',
    cookSeconds: 12,
    portions: 3,
    cookCost: 18,
    sellPrice: 30,
    xpReward: 16,
    unlockLevel: 4,
  },

  // Single-Cafe 10-Recipe Progressive Menu (Levels 1 -> 10, 1 dish per level)
  {
    id: 'pasta',
    nameKey: 'recipe.pasta',
    station: 'stove',
    branchId: 'shop_bistro',
    icon: '🍝',
    accentColor: '#dc2626',
    cookSeconds: 11,
    portions: 4,
    cookCost: 22,
    sellPrice: 38,
    xpReward: 19,
    unlockLevel: 5,
  },
  {
    id: 'pizza',
    nameKey: 'recipe.pizza',
    station: 'bakery_oven',
    branchId: 'shop_bistro',
    icon: '🍕',
    accentColor: '#ea580c',
    cookSeconds: 13,
    portions: 3,
    cookCost: 28,
    sellPrice: 48,
    xpReward: 23,
    unlockLevel: 6,
  },
  {
    id: 'matcha',
    nameKey: 'recipe.matcha',
    station: 'espresso_machine',
    branchId: 'shop_bistro',
    icon: '🍵',
    accentColor: '#65a30d',
    cookSeconds: 9,
    portions: 4,
    cookCost: 30,
    sellPrice: 58,
    xpReward: 25,
    unlockLevel: 7,
  },
  {
    id: 'sushi',
    nameKey: 'recipe.sushi',
    station: 'stove',
    branchId: 'shop_bistro',
    icon: '🍣',
    accentColor: '#f43f5e',
    cookSeconds: 14,
    portions: 3,
    cookCost: 42,
    sellPrice: 72,
    xpReward: 30,
    unlockLevel: 8,
  },
  {
    id: 'souffle',
    nameKey: 'recipe.souffle',
    station: 'bakery_oven',
    branchId: 'shop_bistro',
    icon: '🍮',
    accentColor: '#92400e',
    cookSeconds: 16,
    portions: 3,
    cookCost: 52,
    sellPrice: 88,
    xpReward: 36,
    unlockLevel: 9,
  },
  {
    id: 'steak',
    nameKey: 'recipe.steak',
    station: 'stove',
    branchId: 'shop_bistro',
    icon: '🥩',
    accentColor: '#991b1b',
    cookSeconds: 18,
    portions: 3,
    cookCost: 66,
    sellPrice: 105,
    xpReward: 42,
    unlockLevel: 10,
  },
];

const RECIPES: readonly RecipeDefinition[] = RAW_RECIPES.map((recipe) => {
  const sellPrice = ECONOMY_CONFIG.dishPrices[recipe.id] ?? recipe.sellPrice;
  return {
    ...recipe,
    sellPrice,
    cookCost: computeBatchCookCost(sellPrice, recipe.portions),
  };
});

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

  public getByBranch(branchId: BranchId): readonly RecipeDefinition[] {
    return RECIPES.filter((recipe) => recipe.branchId === branchId);
  }

  public getUnlockedByBranch(branchId: BranchId, playerLevel: number): readonly RecipeDefinition[] {
    return RECIPES.filter((recipe) => recipe.branchId === branchId && recipe.unlockLevel <= playerLevel);
  }
}
