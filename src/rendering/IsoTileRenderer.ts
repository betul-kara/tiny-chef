import { IGridMap } from '../core/interfaces/IGridMap';
import { IBuildService, IIsometricProjector } from '../core/interfaces/IServices';
import { GridPoint } from '../core/types/GridPoint';
import { IsoDrawHelpers } from './IsoDrawHelpers';

const WALL_HEIGHT = 96;

/**
 * Responsible solely for rendering the cafe exterior backdrop, walls, windows,
 * entrance door, isometric wooden floor tiles, and build-mode placement guides.
 */
export class IsoTileRenderer {
  private readonly gridMap: IGridMap;
  private readonly projector: IIsometricProjector;
  private readonly buildService: IBuildService;

  constructor(gridMap: IGridMap, projector: IIsometricProjector, buildService: IBuildService) {
    this.gridMap = gridMap;
    this.projector = projector;
    this.buildService = buildService;
  }

  public renderRoomShell(ctx: CanvasRenderingContext2D, hoveredTile: GridPoint | null): void {
    this.drawFloorSlab(ctx);
    this.drawBackWalls(ctx);
    this.drawFloorTiles(ctx, hoveredTile);
    this.drawEntranceMat(ctx);
  }

  private drawFloorSlab(ctx: CanvasRenderingContext2D): void {
    const { cols, rows } = this.gridMap;
    const top = this.projector.gridToScreen(0, 0);
    const right = this.projector.gridToScreen(cols, 0);
    const bottom = this.projector.gridToScreen(cols, rows);
    const left = this.projector.gridToScreen(0, rows);

    // Warm drop shadow under cafe room
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(top.x, top.y + 12);
    ctx.lineTo(right.x + 8, right.y + 16);
    ctx.lineTo(bottom.x, bottom.y + 24);
    ctx.lineTo(left.x - 8, left.y + 16);
    ctx.closePath();
    ctx.fillStyle = 'rgba(42, 34, 24, 0.18)';
    ctx.fill();
    ctx.restore();

    // Outer wooden foundation edges
    const thickness = 14;
    ctx.fillStyle = '#8b5e3c';
    ctx.beginPath();
    ctx.moveTo(left.x, left.y);
    ctx.lineTo(bottom.x, bottom.y);
    ctx.lineTo(bottom.x, bottom.y + thickness);
    ctx.lineTo(left.x, left.y + thickness);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#6f482c';
    ctx.beginPath();
    ctx.moveTo(bottom.x, bottom.y);
    ctx.lineTo(right.x, right.y);
    ctx.lineTo(right.x, right.y + thickness);
    ctx.lineTo(bottom.x, bottom.y + thickness);
    ctx.closePath();
    ctx.fill();
  }

  private drawBackWalls(ctx: CanvasRenderingContext2D): void {
    const { cols, rows } = this.gridMap;
    const corner = this.projector.gridToScreen(0, 0);
    const leftEnd = this.projector.gridToScreen(0, rows);
    const rightEnd = this.projector.gridToScreen(cols, 0);

    // Left wall (row axis)
    this.drawWallQuad(ctx, corner, leftEnd, '#6fa8c9', '#568dad');
    // Right wall (col axis)
    this.drawWallQuad(ctx, corner, rightEnd, '#82bad9', '#679dbd');

    // Cozy windows along right wall
    this.drawWindowOnRightWall(ctx, 1.3);
    this.drawWindowOnRightWall(ctx, 3.6);
    // Cafe sign / menu board on left wall
    this.drawWallMenuBoard(ctx, 2.2);
  }

  private drawWallQuad(
    ctx: CanvasRenderingContext2D,
    start: { x: number; y: number },
    end: { x: number; y: number },
    wallColor: string,
    trimColor: string,
  ): void {
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.lineTo(end.x, end.y - WALL_HEIGHT);
    ctx.lineTo(start.x, start.y - WALL_HEIGHT);
    ctx.closePath();
    ctx.fillStyle = wallColor;
    ctx.fill();
    ctx.strokeStyle = '#3d5a6c';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Cream wainscoting / baseboard
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.lineTo(end.x, end.y - 20);
    ctx.lineTo(start.x, start.y - 20);
    ctx.closePath();
    ctx.fillStyle = '#f5ebe0';
    ctx.fill();

    // Top wall crown
    ctx.beginPath();
    ctx.moveTo(start.x, start.y - WALL_HEIGHT);
    ctx.lineTo(end.x, end.y - WALL_HEIGHT);
    ctx.lineTo(end.x, end.y - WALL_HEIGHT + 7);
    ctx.lineTo(start.x, start.y - WALL_HEIGHT + 7);
    ctx.closePath();
    ctx.fillStyle = trimColor;
    ctx.fill();
  }

  private drawWindowOnRightWall(ctx: CanvasRenderingContext2D, colStart: number): void {
    const a = this.projector.gridToScreen(colStart, 0);
    const b = this.projector.gridToScreen(colStart + 1.15, 0);
    const bottomOffset = 34;
    const topOffset = 78;

    ctx.beginPath();
    ctx.moveTo(a.x, a.y - bottomOffset);
    ctx.lineTo(b.x, b.y - bottomOffset);
    ctx.lineTo(b.x, b.y - topOffset);
    ctx.lineTo(a.x, a.y - topOffset);
    ctx.closePath();
    ctx.fillStyle = '#d9f2ff';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Window mullion
    const midX = (a.x + b.x) * 0.5;
    const midY = (a.y + b.y) * 0.5;
    ctx.beginPath();
    ctx.moveTo(midX, midY - bottomOffset);
    ctx.lineTo(midX, midY - topOffset);
    ctx.stroke();
  }

  private drawWallMenuBoard(ctx: CanvasRenderingContext2D, rowStart: number): void {
    const a = this.projector.gridToScreen(0, rowStart);
    const b = this.projector.gridToScreen(0, rowStart + 1.5);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y - 34);
    ctx.lineTo(b.x, b.y - 34);
    ctx.lineTo(b.x, b.y - 76);
    ctx.lineTo(a.x, a.y - 76);
    ctx.closePath();
    ctx.fillStyle = '#32383e';
    ctx.fill();
    ctx.strokeStyle = '#b07d4f';
    ctx.lineWidth = 3.5;
    ctx.stroke();
  }

  private drawFloorTiles(ctx: CanvasRenderingContext2D, hoveredTile: GridPoint | null): void {
    const { cols, rows } = this.gridMap;
    const buildMode = this.buildService.isBuildMode;

    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const center = this.projector.gridToScreen(col + 0.5, row + 0.5);
        const isEven = (col + row) % 2 === 0;
        const fill = isEven ? '#f2d0a4' : '#e6be8a';
        const stroke = buildMode ? 'rgba(92, 61, 46, 0.35)' : 'rgba(139, 94, 60, 0.22)';
        IsoDrawHelpers.drawDiamond(ctx, center, this.projector.tileWidth, this.projector.tileHeight, fill, stroke, 1);

        if (hoveredTile && hoveredTile.col === col && hoveredTile.row === row) {
          this.drawTileHoverOverlay(ctx, center, hoveredTile);
        }
      }
    }
  }

  private drawTileHoverOverlay(
    ctx: CanvasRenderingContext2D,
    center: { x: number; y: number },
    tile: GridPoint,
  ): void {
    if (this.buildService.isBuildMode && (this.buildService.selectedCatalogId || this.buildService.movingInstanceId)) {
      const check = this.buildService.canPlaceAt(tile);
      const fill = check.valid ? 'rgba(34, 197, 94, 0.42)' : 'rgba(239, 68, 68, 0.45)';
      const stroke = check.valid ? '#16a34a' : '#dc2626';
      IsoDrawHelpers.drawDiamond(ctx, center, this.projector.tileWidth - 4, this.projector.tileHeight - 2, fill, stroke, 2.5);
      return;
    }

    IsoDrawHelpers.drawDiamond(
      ctx,
      center,
      this.projector.tileWidth - 4,
      this.projector.tileHeight - 2,
      'rgba(255, 255, 255, 0.22)',
      'rgba(255, 255, 255, 0.7)',
      1.5,
    );
  }

  private drawEntranceMat(ctx: CanvasRenderingContext2D): void {
    const tile = this.gridMap.entranceTile;
    const center = this.projector.gridToScreen(tile.col + 0.5, tile.row + 0.5);
    IsoDrawHelpers.drawDiamond(ctx, center, 62, 31, '#c8553d', '#8c3422', 2);
    ctx.fillStyle = '#fff5eb';
    ctx.font = '700 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('OPEN', center.x, center.y);
  }
}
