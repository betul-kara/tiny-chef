import { CounterStock } from '../core/types/DomainModels';

export const MAX_COUNTER_STACK = 24;

export class CounterEntity {
  public readonly furnitureId: string;
  public assignedRecipeId: string | null = null;
  public stock: CounterStock | null = null;
  private _reservedPortions = 0;

  constructor(furnitureId: string) {
    this.furnitureId = furnitureId;
  }

  public get isEmpty(): boolean {
    return this.stock === null || this.stock.portions <= 0;
  }

  public get reservedPortions(): number {
    return this._reservedPortions;
  }

  public get availablePortions(): number {
    return Math.max(0, (this.stock?.portions ?? 0) - this._reservedPortions);
  }

  public reservePortion(): boolean {
    if (this.availablePortions <= 0) return false;
    this._reservedPortions += 1;
    return true;
  }

  public releaseReservation(): void {
    this._reservedPortions = Math.max(0, this._reservedPortions - 1);
  }

  public assignRecipe(recipeId: string | null): void {
    if (this.stock && this.stock.recipeId !== recipeId) {
      this.stock = null;
      this._reservedPortions = 0;
    }
    if (recipeId === null) {
      this._reservedPortions = 0;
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
    this._reservedPortions = Math.min(this._reservedPortions, this.stock.portions);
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

  public takeOnePortion(consumeReservation = false): { recipeId: string; isFresh: boolean } | null {
    if (!this.stock || this.stock.portions <= 0) {
      if (consumeReservation) this.releaseReservation();
      return null;
    }
    if (!consumeReservation && this.availablePortions <= 0) {
      return null;
    }
    if (consumeReservation) {
      this._reservedPortions = Math.max(0, this._reservedPortions - 1);
    }
    const served = { recipeId: this.stock.recipeId, isFresh: this.stock.isFresh };
    this.stock.portions -= 1;
    if (this.stock.portions <= 0) {
      this.stock = null;
      this._reservedPortions = 0;
    } else {
      this._reservedPortions = Math.min(this._reservedPortions, this.stock.portions);
    }
    return served;
  }

  public returnTakenPortion(recipeId: string, isFresh: boolean): boolean {
    return this.addStock(recipeId, 1, isFresh);
  }
}
