import { SousChefState } from '../core/types/GameEnums';
import { GridPoint } from '../core/types/GridPoint';
import { PathFollower } from './PathFollower';

export interface CarriedSousChefBatch {
  readonly recipeId: string;
  readonly portions: number;
  readonly isFresh: boolean;
}

/**
 * Automated kitchen Sous-Chef who walks to idle machines, starts dishes needed on counters,
 * collects finished batches, and stocks Serving Counters automatically.
 */
export class SousChefEntity {
  public readonly id: string;
  public readonly mover: PathFollower;
  public state: SousChefState = SousChefState.Idle;
  public targetStoveId: string | null = null;
  public targetRecipeId: string | null = null;
  public targetCounterId: string | null = null;
  public carryingBatch: CarriedSousChefBatch | null = null;
  public scanCooldown = 0;

  constructor(id: string, spawnTile: GridPoint) {
    this.id = id;
    this.mover = new PathFollower(spawnTile);
  }

  public assignCookTask(stoveId: string, recipeId: string, pathToStove: GridPoint[]): void {
    this.state = SousChefState.WalkingToStartCook;
    this.targetStoveId = stoveId;
    this.targetRecipeId = recipeId;
    this.targetCounterId = null;
    this.carryingBatch = null;
    this.mover.setPath(pathToStove);
  }

  public assignCollectTask(stoveId: string, pathToStove: GridPoint[]): void {
    this.state = SousChefState.WalkingToCollect;
    this.targetStoveId = stoveId;
    this.targetRecipeId = null;
    this.targetCounterId = null;
    this.carryingBatch = null;
    this.mover.setPath(pathToStove);
  }

  public beginDeliverBatch(batch: CarriedSousChefBatch, counterId: string, pathToCounter: GridPoint[]): void {
    this.carryingBatch = batch;
    this.targetCounterId = counterId;
    this.state = SousChefState.DeliveringBatchToCounter;
    this.mover.setPath(pathToCounter);
  }

  public resetToIdle(): void {
    this.state = SousChefState.Idle;
    this.targetStoveId = null;
    this.targetRecipeId = null;
    this.targetCounterId = null;
    this.carryingBatch = null;
    this.mover.clearPath();
  }
}
