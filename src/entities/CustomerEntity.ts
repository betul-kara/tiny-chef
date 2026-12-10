import { CustomerState } from '../core/types/GameEnums';
import { GridPoint } from '../core/types/GridPoint';
import { PathFollower } from './PathFollower';

export interface CharacterAppearance {
  readonly skinColor: string;
  readonly hairColor: string;
  readonly shirtColor: string;
}

const CUSTOMER_WALK_SPEED = 2.3;
const DEFAULT_PATIENCE_SECONDS = 32;
const EAT_DURATION_SECONDS = 4.5;

export class CustomerEntity {
  public readonly id: string;
  public readonly appearance: CharacterAppearance;
  public readonly mover: PathFollower;
  public readonly tableId: string;
  public readonly desiredRecipeId: string;

  public state: CustomerState = CustomerState.WalkingToTable;
  public patienceSeconds = DEFAULT_PATIENCE_SECONDS;
  public readonly maxPatienceSeconds = DEFAULT_PATIENCE_SECONDS;
  public eatRemainingSeconds = EAT_DURATION_SECONDS;

  constructor(
    id: string,
    spawnTile: GridPoint,
    tableId: string,
    desiredRecipeId: string,
    appearance: CharacterAppearance,
  ) {
    this.id = id;
    this.tableId = tableId;
    this.desiredRecipeId = desiredRecipeId;
    this.appearance = appearance;
    this.mover = new PathFollower(spawnTile);
  }

  public get patienceRatio(): number {
    return Math.max(0, Math.min(1, this.patienceSeconds / this.maxPatienceSeconds));
  }

  public advanceWalk(deltaSeconds: number): boolean {
    return this.mover.advance(deltaSeconds, CUSTOMER_WALK_SPEED);
  }

  public startWaiting(): void {
    this.state = CustomerState.WaitingForFood;
    this.patienceSeconds = this.maxPatienceSeconds;
  }

  public startEating(): void {
    this.state = CustomerState.Eating;
    this.eatRemainingSeconds = EAT_DURATION_SECONDS;
  }

  public startLeaving(exitPath: GridPoint[]): void {
    this.state = CustomerState.Leaving;
    this.mover.setPath(exitPath);
  }
}
