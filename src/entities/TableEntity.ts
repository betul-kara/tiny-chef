export interface TableSeatState {
  occupantCustomerId: string | null;
  servedRecipeId: string | null;
  claimedByWaiterId: string | null;
}

function emptySeat(): TableSeatState {
  return { occupantCustomerId: null, servedRecipeId: null, claimedByWaiterId: null };
}

/**
 * 2-seat dining table entity tracking Seat 0 and Seat 1 independently so
 * solo guests and pairs can dine simultaneously without waiter/chef claim conflicts.
 */
export class TableEntity {
  public readonly furnitureId: string;
  public readonly seats: [TableSeatState, TableSeatState] = [emptySeat(), emptySeat()];
  public isDirty = false;
  public cleanClaimedByWaiterId: string | null = null;
  private hadMealFinished = false;

  constructor(furnitureId: string) {
    this.furnitureId = furnitureId;
  }

  public get hasAnyOccupant(): boolean {
    return this.seats[0].occupantCustomerId !== null || this.seats[1].occupantCustomerId !== null;
  }

  public get isAvailableForGuest(): boolean {
    return !this.hasAnyOccupant && !this.isDirty;
  }

  public get occupantCustomerId(): string | null {
    return this.seats[0].occupantCustomerId ?? this.seats[1].occupantCustomerId;
  }

  public get servedRecipeId(): string | null {
    return this.seats[0].servedRecipeId ?? this.seats[1].servedRecipeId;
  }

  public get claimedByWaiterId(): string | null {
    return this.cleanClaimedByWaiterId;
  }

  public set claimedByWaiterId(id: string | null) {
    this.cleanClaimedByWaiterId = id;
  }

  public reserve(customerId: string): void {
    this.reserveSeat(0, customerId);
  }

  public reserveSeat(seatIndex: 0 | 1, customerId: string): void {
    this.seats[seatIndex].occupantCustomerId = customerId;
    this.seats[seatIndex].servedRecipeId = null;
    this.seats[seatIndex].claimedByWaiterId = null;
  }

  public serveDish(recipeId: string): void {
    this.serveSeat(0, recipeId);
  }

  public serveSeat(seatIndex: 0 | 1, recipeId: string): void {
    this.seats[seatIndex].servedRecipeId = recipeId;
    this.seats[seatIndex].claimedByWaiterId = null;
  }

  public claimSeat(seatIndex: 0 | 1, waiterId: string | null): void {
    this.seats[seatIndex].claimedByWaiterId = waiterId;
  }

  public getSeatClaim(seatIndex: 0 | 1): string | null {
    return this.seats[seatIndex].claimedByWaiterId;
  }

  public finishSeatMeal(seatIndex: 0 | 1, leftDirtyPlate: boolean): void {
    this.seats[seatIndex].occupantCustomerId = null;
    this.seats[seatIndex].servedRecipeId = null;
    this.seats[seatIndex].claimedByWaiterId = null;
    if (leftDirtyPlate) {
      this.hadMealFinished = true;
    }
    if (!this.hasAnyOccupant && this.hadMealFinished) {
      this.isDirty = true;
      this.hadMealFinished = false;
      this.cleanClaimedByWaiterId = null;
    }
  }

  public finishMealAndDirty(): void {
    this.finishSeatMeal(0, true);
  }

  public vacateSeatClean(seatIndex: 0 | 1): void {
    this.finishSeatMeal(seatIndex, false);
  }

  public vacateClean(): void {
    this.vacateSeatClean(0);
    this.vacateSeatClean(1);
  }

  public clean(): void {
    this.isDirty = false;
    this.cleanClaimedByWaiterId = null;
    this.hadMealFinished = false;
  }
}
