import { IIsometricProjector } from '../core/interfaces/IServices';
import { GridPoint, ScreenPoint } from '../core/types/GridPoint';

/**
 * Converts between logical isometric grid coordinates and 2D screen pixels.
 */
export class IsometricProjector implements IIsometricProjector {
  private _tileWidth: number;
  private _tileHeight: number;
  private originX = 0;
  private originY = 0;

  constructor(tileWidth = 96, tileHeight = 48) {
    this._tileWidth = tileWidth;
    this._tileHeight = tileHeight;
  }

  public get tileWidth(): number {
    return this._tileWidth;
  }

  public get tileHeight(): number {
    return this._tileHeight;
  }

  public setTileSize(tileWidth: number, tileHeight: number): void {
    this._tileWidth = tileWidth;
    this._tileHeight = tileHeight;
  }

  public setOrigin(x: number, y: number): void {
    this.originX = x;
    this.originY = y;
  }

  public gridToScreen(col: number, row: number): ScreenPoint {
    const halfW = this._tileWidth * 0.5;
    const halfH = this._tileHeight * 0.5;
    return {
      x: this.originX + (col - row) * halfW,
      y: this.originY + (col + row) * halfH,
    };
  }

  public screenToGrid(x: number, y: number): GridPoint {
    const floatPos = this.screenToFloatGrid(x, y);
    return new GridPoint(Math.floor(floatPos.col), Math.floor(floatPos.row));
  }

  public screenToFloatGrid(x: number, y: number): { col: number; row: number } {
    const halfW = this._tileWidth * 0.5;
    const halfH = this._tileHeight * 0.5;
    const dx = x - this.originX;
    const dy = y - this.originY;
    const col = (dx / halfW + dy / halfH) * 0.5;
    const row = (dy / halfH - dx / halfW) * 0.5;
    return { col, row };
  }
}
