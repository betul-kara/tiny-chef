import { WaiterState } from '../core/types/GameEnums';
import { GridPoint } from '../core/types/GridPoint';
import { PathFollower } from './PathFollower';

export interface CarriedDish {
  readonly recipeId: string;
  readonly isFresh: boolean;
}

export class WaiterEntity {
  public readonly id: string;
  public readonly mover: PathFollower;
  public state: WaiterState = WaiterState.Idle;
  public targetCounterId: string | null = null;
  public reservedCounterId: string | null = null;
  public targetTableId: string | null = null;
  public targetSeatIndex: 0 | 1 | null = null;
  public carrying: CarriedDish | null = null;

  constructor(id: string, spawnTile: GridPoint) {
    this.id = id;
    this.mover = new PathFollower(spawnTile);
  }

  public assignServeTask(
    counterId: string,
    tableId: string,
    seatIndex: 0 | 1,
    pathToCounter: GridPoint[],
    reserveCounter = false,
  ): void {
    this.state = WaiterState.WalkingToCounter;
    this.targetCounterId = counterId;
    this.reservedCounterId = reserveCounter ? counterId : null;
    this.targetTableId = tableId;
    this.targetSeatIndex = seatIndex;
    this.carrying = null;
    this.mover.setPath(pathToCounter);
  }

  public assignCleanTask(tableId: string, pathToTable: GridPoint[]): void {
    this.state = WaiterState.WalkingToClean;
    this.targetCounterId = null;
    this.reservedCounterId = null;
    this.targetTableId = tableId;
    this.targetSeatIndex = null;
    this.carrying = null;
    this.mover.setPath(pathToTable);
  }

  public beginDelivery(dish: CarriedDish, pathToTable: GridPoint[]): void {
    this.carrying = dish;
    this.reservedCounterId = null;
    this.state = WaiterState.DeliveringToTable;
    this.mover.setPath(pathToTable);
  }

  public resetToIdle(): void {
    this.state = WaiterState.Idle;
    this.targetCounterId = null;
    this.reservedCounterId = null;
    this.targetTableId = null;
    this.targetSeatIndex = null;
    this.carrying = null;
    this.mover.clearPath();
  }
}
