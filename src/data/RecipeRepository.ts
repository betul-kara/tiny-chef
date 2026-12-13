import { IRecipeRepository } from '../core/interfaces/IRepositories';
import { BranchId, CookingStationType, RecipeDefinition } from '../core/types/DomainModels';

const RECIPES: readonly RecipeDefinition[] = [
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
    sellPrice: 18,
    xpReward: 9,
    unlockLevel: 1,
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
    sellPrice: 25,
    xpReward: 12,
    unlockLevel: 2,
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
    sellPrice: 36,
    xpReward: 16,
    unlockLevel: 3,
  },

  // Shop 2: Coastal Italian Trattoria
  {
    id: 'pasta',
    nameKey: 'recipe.pasta',
    station: 'stove',
    branchId: 'shop_trattoria',
    icon: '🍝',
    accentColor: '#dc2626',
    cookSeconds: 11,
    portions: 4,
    cookCost: 24,
    sellPrice: 48,
    xpReward: 20,
    unlockLevel: 1,
  },
  {
    id: 'pizza',
    nameKey: 'recipe.pizza',
    station: 'bakery_oven',
    branchId: 'shop_trattoria',
    icon: '🍕',
    accentColor: '#ea580c',
    cookSeconds: 14,
    portions: 3,
    cookCost: 30,
    sellPrice: 64,
    xpReward: 24,
    unlockLevel: 1,
  },
  {
    id: 'souffle',
    nameKey: 'recipe.souffle',
    station: 'bakery_oven',
    branchId: 'shop_trattoria',
    icon: '🍮',
    accentColor: '#92400e',
    cookSeconds: 16,
    portions: 3,
    cookCost: 38,
    sellPrice: 82,
    xpReward: 28,
    unlockLevel: 1,
  },

  // Shop 3: Sakura Sushi & Matcha House
  {
    id: 'matcha',
    nameKey: 'recipe.matcha',
    station: 'espresso_machine',
    branchId: 'shop_sakura',
    icon: '🍵',
    accentColor: '#65a30d',
    cookSeconds: 9,
    portions: 4,
    cookCost: 36,
    sellPrice: 74,
    xpReward: 26,
    unlockLevel: 1,
  },
  {
    id: 'sushi',
    nameKey: 'recipe.sushi',
    station: 'stove',
    branchId: 'shop_sakura',
    icon: '🍣',
    accentColor: '#f43f5e',
    cookSeconds: 14,
    portions: 3,
    cookCost: 50,
    sellPrice: 105,
    xpReward: 34,
    unlockLevel: 1,
  },
  {
    id: 'steak',
    nameKey: 'recipe.steak',
    station: 'stove',
    branchId: 'shop_sakura',
    icon: '🥩',
    accentColor: '#991b1b',
    cookSeconds: 18,
    portions: 3,
    cookCost: 68,
    sellPrice: 142,
    xpReward: 42,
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
