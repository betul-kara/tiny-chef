import { StoveState } from '../core/types/GameEnums';

const FRESH_WINDOW_SECONDS = 10;

export class StoveEntity {
  public readonly furnitureId: string;
  public state: StoveState = StoveState.Idle;
  public activeRecipeId: string | null = null;
  public elapsedSeconds = 0;
  public totalCookSeconds = 0;
  public freshRemainingSeconds = 0;

  constructor(furnitureId: string) {
    this.furnitureId = furnitureId;
  }

  public get progress(): number {
    if (this.state === StoveState.Idle || this.totalCookSeconds <= 0) return 0;
    if (this.state !== StoveState.Cooking) return 1;
    return Math.min(1, this.elapsedSeconds / this.totalCookSeconds);
  }

  public get isReady(): boolean {
    return this.state === StoveState.ReadyFresh || this.state === StoveState.ReadyNormal;
  }

  public get isFresh(): boolean {
    return this.state === StoveState.ReadyFresh;
  }

  public startCooking(recipeId: string, cookSeconds: number): void {
    this.activeRecipeId = recipeId;
    this.totalCookSeconds = cookSeconds;
    this.elapsedSeconds = 0;
    this.freshRemainingSeconds = FRESH_WINDOW_SECONDS;
    this.state = StoveState.Cooking;
  }

  public restoreState(data: {
    state: StoveState;
    activeRecipeId: string | null;
    elapsedSeconds: number;
    totalCookSeconds: number;
    freshRemainingSeconds: number;
  }): void {
    if (!data.activeRecipeId || data.state === StoveState.Idle) {
      this.clear();
      return;
    }
    this.activeRecipeId = data.activeRecipeId;
    this.totalCookSeconds = Math.max(0.5, data.totalCookSeconds);
    this.elapsedSeconds = Math.max(0, Math.min(this.totalCookSeconds, data.elapsedSeconds));
    this.freshRemainingSeconds = Math.max(0, Math.min(FRESH_WINDOW_SECONDS, data.freshRemainingSeconds));
    this.state = data.state;
  }

  public restoreReadyBatch(recipeId: string, isFresh: boolean): void {
    this.activeRecipeId = recipeId;
    this.totalCookSeconds = Math.max(1, this.totalCookSeconds);
    this.elapsedSeconds = this.totalCookSeconds;
    this.freshRemainingSeconds = isFresh ? FRESH_WINDOW_SECONDS : 0;
    this.state = isFresh ? StoveState.ReadyFresh : StoveState.ReadyNormal;
  }

  /**
   * Advances cooking timer. Returns true on the exact tick the dish becomes ready.
   */
  public tick(deltaSeconds: number): boolean {
    if (this.state === StoveState.Cooking) {
      this.elapsedSeconds += deltaSeconds;
      if (this.elapsedSeconds >= this.totalCookSeconds) {
        this.state = StoveState.ReadyFresh;
        this.freshRemainingSeconds = FRESH_WINDOW_SECONDS;
        return true;
      }
      return false;
    }

    if (this.state === StoveState.ReadyFresh) {
      this.freshRemainingSeconds = Math.max(0, this.freshRemainingSeconds - deltaSeconds);
      if (this.freshRemainingSeconds === 0) {
        this.state = StoveState.ReadyNormal;
      }
    }

    return false;
  }

  public clear(): void {
    this.state = StoveState.Idle;
    this.activeRecipeId = null;
    this.elapsedSeconds = 0;
    this.totalCookSeconds = 0;
    this.freshRemainingSeconds = 0;
  }
}
