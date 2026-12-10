import { CounterStock } from '../core/types/DomainModels';

export class CounterEntity {
  public readonly furnitureId: string;
  public stock: CounterStock | null = null;

  constructor(furnitureId: string) {
    this.furnitureId = furnitureId;
  }

  public get isEmpty(): boolean {
    return this.stock === null || this.stock.portions <= 0;
  }

  public placeStock(recipeId: string, portions: number, isFresh: boolean): void {
    this.stock = { recipeId, portions, isFresh };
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
