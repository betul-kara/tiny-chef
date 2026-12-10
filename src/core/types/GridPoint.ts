/**
 * Immutable Value Object representing a coordinate on the isometric cafe grid.
 */
export class GridPoint {
  public readonly col: number;
  public readonly row: number;

  constructor(col: number, row: number) {
    this.col = col;
    this.row = row;
  }

  public equals(other: GridPoint): boolean {
    return this.col === other.col && this.row === other.row;
  }

  public toKey(): string {
    return `${this.col},${this.row}`;
  }

  public manhattanDistanceTo(other: GridPoint): number {
    return Math.abs(this.col - other.col) + Math.abs(this.row - other.row);
  }

  public offset(dCol: number, dRow: number): GridPoint {
    return new GridPoint(this.col + dCol, this.row + dRow);
  }
}

/**
 * Continuous 2D floating-point position on the grid (used for smooth walking).
 */
export interface WorldPosition {
  col: number;
  row: number;
}

/**
 * 2D pixel coordinate on the canvas.
 */
export interface ScreenPoint {
  x: number;
  y: number;
}
