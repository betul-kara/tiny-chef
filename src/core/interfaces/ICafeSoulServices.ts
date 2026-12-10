import { GridPoint, WorldPosition } from '../types/GridPoint';
import { IUpdatable } from './IServices';

export interface ClickRippleState {
  readonly col: number;
  readonly row: number;
  readonly age: number;
}

export interface CafeStatusSaveData {
  isOpen: boolean;
  servedEverCount: number;
  cafeName?: string;
}

export interface ICafeStatusService {
  readonly isOpen: boolean;
  readonly servedEverCount: number;
  readonly cafeName: string;
  toggleOpen(): void;
  setOpen(open: boolean): void;
  setCafeName(name: string): void;
  recordServed(): void;
  serialize(): CafeStatusSaveData;
  hydrate(data: CafeStatusSaveData): void;
}

export interface IChefActorService extends IUpdatable {
  readonly position: WorldPosition;
  readonly isMoving: boolean;
  readonly carryingRecipeId: string | null;
  readonly lastClickRipple: ClickRippleState | null;
  moveToTile(tile: GridPoint): void;
  moveNearTile(col: number, row: number, carryRecipeId?: string | null): void;
}
