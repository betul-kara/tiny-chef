import { WorldPosition } from '../types/GridPoint';
import { IUpdatable } from './IServices';

export interface ICafeStatusService {
  readonly isOpen: boolean;
  readonly servedEverCount: number;
  toggleOpen(): void;
  setOpen(open: boolean): void;
  recordServed(): void;
  serialize(): { isOpen: boolean; servedEverCount: number };
  hydrate(data: { isOpen: boolean; servedEverCount: number }): void;
}

export interface IChefActorService extends IUpdatable {
  readonly position: WorldPosition;
  readonly isMoving: boolean;
  readonly carryingRecipeId: string | null;
  moveNearTile(col: number, row: number, carryRecipeId?: string | null): void;
}
