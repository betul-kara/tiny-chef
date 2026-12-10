import { IIsometricProjector } from '../core/interfaces/IServices';
import { GridPoint, ScreenPoint } from '../core/types/GridPoint';

/**
 * Converts between logical isometric grid coordinates and 2D screen pixels.
 */
export class IsometricProjector implements IIsometricProjector {
  public readonly tileWidth: number;
  public readonly tileHeight: number;
  private originX = 0;
  private originY = 0;

  constructor(tileWidth = 96, tileHeight = 48) {
    this.tileWidth = tileWidth;
    this.tileHeight = tileHeight;
  }

  public setOrigin(x: number, y: number): void {
    this.originX = x;
    this.originY = y;
  }

  public gridToScreen(col: number, row: number): ScreenPoint {
    const halfW = this.tileWidth * 0.5;
    const halfH = this.tileHeight * 0.5;
    return {
      x: this.originX + (col - row) * halfW,
      y: this.originY + (col + row) * halfH,
    };
  }

  public screenToGrid(x: number, y: number): GridPoint {
    const halfW = this.tileWidth * 0.5;
    const halfH = this.tileHeight * 0.5;
    const dx = x - this.originX;
    const dy = y - this.originY;
    const col = Math.floor((dx / halfW + dy / halfH) * 0.5);
    const row = Math.floor((dy / halfH - dx / halfW) * 0.5);
    return new GridPoint(col, row);
  }
}
