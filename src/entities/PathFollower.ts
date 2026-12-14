import { GridPoint, WorldPosition } from '../core/types/GridPoint';

export interface ActorFacing {
  readonly screenX: 1 | -1;
  readonly isBackView: boolean;
}

/**
 * Reusable path-following movement component (Composition + DRY).
 * Used by both Customers and Waiters without duplicating movement math.
 */
export class PathFollower {
  public readonly position: WorldPosition;
  private path: GridPoint[] = [];
  private waypointIndex = 0;
  private _facingCol = 0;
  private _facingRow = 1;
  private _lastScreenX: 1 | -1 = 1;

  constructor(start: GridPoint) {
    this.position = { col: start.col, row: start.row };
  }

  public get isMoving(): boolean {
    return this.waypointIndex < this.path.length;
  }

  public get facing(): ActorFacing {
    return {
      screenX: this._lastScreenX,
      isBackView: this._facingCol + this._facingRow < -0.15,
    };
  }

  public get currentGridPoint(): GridPoint {
    return new GridPoint(Math.round(this.position.col), Math.round(this.position.row));
  }

  public setPath(path: GridPoint[]): void {
    this.path = path;
    this.waypointIndex = 0;
  }

  public clearPath(): void {
    this.path = [];
    this.waypointIndex = 0;
  }

  public teleport(tile: GridPoint): void {
    this.position.col = tile.col;
    this.position.row = tile.row;
    this.clearPath();
  }

  public advance(deltaSeconds: number, tilesPerSecond: number): boolean {
    if (!this.isMoving) return true;

    let remainingMove = deltaSeconds * tilesPerSecond;
    while (remainingMove > 0 && this.waypointIndex < this.path.length) {
      const target = this.path[this.waypointIndex];
      const dc = target.col - this.position.col;
      const dr = target.row - this.position.row;
      const dist = Math.hypot(dc, dr);

      if (dist > 1e-4) {
        this._facingCol = dc / dist;
        this._facingRow = dr / dist;
        const isoX = this._facingCol - this._facingRow;
        if (Math.abs(isoX) > 0.05) {
          this._lastScreenX = isoX >= 0 ? 1 : -1;
        }
      }

      if (dist <= remainingMove) {
        this.position.col = target.col;
        this.position.row = target.row;
        remainingMove -= dist;
        this.waypointIndex += 1;
      } else {
        this.position.col += (dc / dist) * remainingMove;
        this.position.row += (dr / dist) * remainingMove;
        remainingMove = 0;
      }
    }

    return !this.isMoving;
  }
}
