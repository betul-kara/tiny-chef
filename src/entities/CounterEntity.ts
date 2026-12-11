import { CounterStock } from '../core/types/DomainModels';

export const MAX_COUNTER_STACK = 24;

export class CounterEntity {
  public readonly furnitureId: string;
  public assignedRecipeId: string | null = null;
  public stock: CounterStock | null = null;

  constructor(furnitureId: string) {
    this.furnitureId = furnitureId;
  }

  public get isEmpty(): boolean {
    return this.stock === null || this.stock.portions <= 0;
  }

  public assignRecipe(recipeId: string | null): void {
    if (this.stock && this.stock.recipeId !== recipeId) {
      this.stock = null;
    }
    this.assignedRecipeId = recipeId;
  }

  public canAccept(recipeId: string): boolean {
    if (this.assignedRecipeId !== null && this.assignedRecipeId !== recipeId) {
      return false;
    }
    if (this.isEmpty) return true;
    return this.stock !== null && this.stock.recipeId === recipeId && this.stock.portions < MAX_COUNTER_STACK;
  }

  public placeStock(recipeId: string, portions: number, isFresh: boolean): void {
    this.assignedRecipeId = recipeId;
    this.stock = { recipeId, portions: Math.min(MAX_COUNTER_STACK, portions), isFresh };
  }

  public addStock(recipeId: string, portions: number, isFresh: boolean): boolean {
    if (!this.canAccept(recipeId)) return false;
    if (this.assignedRecipeId === null) {
      this.assignedRecipeId = recipeId;
    }
    if (this.isEmpty || !this.stock) {
      this.placeStock(recipeId, portions, isFresh);
      return true;
    }
    this.stock = {
      recipeId,
      portions: Math.min(MAX_COUNTER_STACK, this.stock.portions + portions),
      isFresh: this.stock.isFresh || isFresh,
    };
    return true;
  }

  public takeOnePortion(): { recipeId: string; isFresh: boolean } | null {
    if (!this.stock || this.stock.portions <= 0) return null;
    const served = { recipeId: this.stock.recipeId, isFresh: this.stock.isFresh };
    this.stock.portions -= 1;
    if (this.stock.portions <= 0) {
      this.stock = null;
    }
    return served;
  }
}
