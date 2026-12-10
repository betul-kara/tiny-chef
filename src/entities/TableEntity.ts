export class TableEntity {
  public readonly furnitureId: string;
  public occupantCustomerId: string | null = null;
  public servedRecipeId: string | null = null;
  public isDirty = false;
  public claimedByWaiterId: string | null = null;

  constructor(furnitureId: string) {
    this.furnitureId = furnitureId;
  }

  public get isAvailableForGuest(): boolean {
    return this.occupantCustomerId === null && !this.isDirty;
  }

  public reserve(customerId: string): void {
    this.occupantCustomerId = customerId;
  }

  public serveDish(recipeId: string): void {
    this.servedRecipeId = recipeId;
    this.claimedByWaiterId = null;
  }

  public finishMealAndDirty(): void {
    this.occupantCustomerId = null;
    this.servedRecipeId = null;
    this.isDirty = true;
    this.claimedByWaiterId = null;
  }

  public vacateClean(): void {
    this.occupantCustomerId = null;
    this.servedRecipeId = null;
    this.claimedByWaiterId = null;
  }

  public clean(): void {
    this.isDirty = false;
    this.claimedByWaiterId = null;
  }
}
