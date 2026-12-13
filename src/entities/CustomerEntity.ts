import { CustomerState } from '../core/types/GameEnums';
import { GridPoint } from '../core/types/GridPoint';
import { PathFollower } from './PathFollower';

export interface CharacterAppearance {
  readonly presetId?: 'maya' | 'chloe' | 'leo' | 'mert' | 'vip';
  readonly gender?: 'female' | 'male';
  readonly skinColor: string;
  readonly hairColor: string;
  readonly shirtColor: string;
  readonly pantsColor?: string;
  readonly shoeColor?: string;
  readonly accentColor?: string;
  readonly hairStyle?: 'waves' | 'ponytail' | 'glasses' | 'beanie' | 'vip';
}

const CUSTOMER_WALK_SPEED = 2.3;
const DEFAULT_PATIENCE_SECONDS = 30;
const EAT_DURATION_SECONDS = 4.5;

export class CustomerEntity {
  public readonly id: string;
  public readonly name: string;
  public readonly isTutorialGuest: boolean;
  public readonly isVip: boolean;
  public readonly appearance: CharacterAppearance;
  public readonly mover: PathFollower;
  public readonly tableId: string;
  public readonly seatIndex: 0 | 1;
  public readonly desiredRecipeId: string;

  public state: CustomerState = CustomerState.WalkingToTable;
  public patienceSeconds: number;
  public readonly maxPatienceSeconds: number;
  public eatRemainingSeconds = EAT_DURATION_SECONDS;
  public startDelayRemaining: number;
  public leftAngry = false;

  constructor(
    id: string,
    name: string,
    spawnTile: GridPoint,
    tableId: string,
    desiredRecipeId: string,
    appearance: CharacterAppearance,
    isTutorialGuest = false,
    isVip = false,
    patienceSeconds = DEFAULT_PATIENCE_SECONDS,
    seatIndex: 0 | 1 = 0,
    startDelaySeconds = 0,
  ) {
    this.id = id;
    this.name = name;
    this.isTutorialGuest = isTutorialGuest;
    this.isVip = isVip;
    this.tableId = tableId;
    this.seatIndex = seatIndex;
    this.startDelayRemaining = startDelaySeconds;
    this.desiredRecipeId = desiredRecipeId;
    this.appearance = appearance;
    this.patienceSeconds = patienceSeconds;
    this.maxPatienceSeconds = patienceSeconds;
    this.mover = new PathFollower(spawnTile);
  }

  public get isSeated(): boolean {
    return this.state === CustomerState.WaitingForFood || this.state === CustomerState.Eating;
  }

  public get patienceRatio(): number {
    if (this.isTutorialGuest) return 1;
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
