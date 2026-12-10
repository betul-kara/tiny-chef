import { ICafeStatusService } from '../core/interfaces/ICafeSoulServices';
import { IRushHourService } from '../core/interfaces/IFeatureServices';
import { IGridMap } from '../core/interfaces/IGridMap';
import { IThemeService } from '../core/interfaces/IThemeAndMusic';
import { IBuildService, IIsometricProjector, ILocalizationService } from '../core/interfaces/IServices';
import { GridPoint } from '../core/types/GridPoint';
import { IsoDrawHelpers } from './IsoDrawHelpers';

const WALL_HEIGHT = 96;

/**
 * Renders cafe walls, windows, wooden floor tiles, ambient occlusion shadows,
 * warm window sunbeams, Rush Hour atmosphere, and build-mode placement highlights.
 */
export class IsoTileRenderer {
  private readonly gridMap: IGridMap;
  private readonly projector: IIsometricProjector;
  private readonly buildService: IBuildService;
  private readonly rushHour: IRushHourService;
  private readonly themeService: IThemeService;
  private readonly cafeStatus: ICafeStatusService;
  private readonly i18n: ILocalizationService;

  constructor(
    gridMap: IGridMap,
    projector: IIsometricProjector,
    buildService: IBuildService,
    rushHour: IRushHourService,
    themeService: IThemeService,
    cafeStatus: ICafeStatusService,
    i18n: ILocalizationService,
  ) {
    this.gridMap = gridMap;
    this.projector = projector;
    this.buildService = buildService;
    this.rushHour = rushHour;
    this.themeService = themeService;
    this.cafeStatus = cafeStatus;
    this.i18n = i18n;
  }

  public renderRoomShell(ctx: CanvasRenderingContext2D, hoveredTile: GridPoint | null): void {
    this.drawFloorSlab(ctx);
    this.drawBackWalls(ctx);
    this.drawFloorTiles(ctx, hoveredTile);
    this.drawWallAmbientShadows(ctx);
    this.drawWindowSunbeams(ctx);
    this.drawEntranceMat(ctx);
  }

  private drawFloorSlab(ctx: CanvasRenderingContext2D): void {
    const { cols, rows } = this.gridMap;
    const top = this.projector.gridToScreen(0, 0);
    const right = this.projector.gridToScreen(cols, 0);
    const bottom = this.projector.gridToScreen(cols, rows);
    const left = this.projector.gridToScreen(0, rows);

    // Deep soft drop shadow beneath entire cafe foundation
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(top.x, top.y + 14);
    ctx.lineTo(right.x + 12, right.y + 20);
    ctx.lineTo(bottom.x, bottom.y + 30);
    ctx.lineTo(left.x - 12, left.y + 20);
    ctx.closePath();
    ctx.fillStyle = 'rgba(28, 22, 16, 0.24)';
    ctx.fill();
    ctx.restore();

    const floorTheme = this.themeService.getActiveFloor();
    const thickness = 15;
    ctx.fillStyle = floorTheme.trimColor;
    ctx.beginPath();
    ctx.moveTo(left.x, left.y);
    ctx.lineTo(bottom.x, bottom.y);
    ctx.lineTo(bottom.x, bottom.y + thickness);
    ctx.lineTo(left.x, left.y + thickness);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#5c3c24';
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

    const wallTheme = this.themeService.getActiveWall();
    this.drawWallQuad(ctx, corner, leftEnd, wallTheme.primaryColor, wallTheme.trimColor);
    this.drawWallQuad(ctx, corner, rightEnd, wallTheme.secondaryColor, wallTheme.trimColor);

    // Inner corner depth shadow
    ctx.strokeStyle = 'rgba(30, 50, 68, 0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(corner.x, corner.y);
    ctx.lineTo(corner.x, corner.y - WALL_HEIGHT);
    ctx.stroke();

    // Windows & charming red-and-cream striped cafe awning along right wall
    this.drawWindowOnRightWall(ctx, 1.3);
    this.drawWindowOnRightWall(ctx, Math.min(cols - 1.7, 3.6));
    if (cols >= 8) {
      this.drawWindowOnRightWall(ctx, cols - 2.1);
    }
    this.drawCafeAwning(ctx, 0.9, Math.min(cols - 0.5, 5.2));
    this.drawWallMenuBoard(ctx, 2.1);
    this.drawCafeSignPlaque(ctx, 0.45);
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

    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.lineTo(end.x, end.y - 20);
    ctx.lineTo(start.x, start.y - 20);
    ctx.closePath();
    ctx.fillStyle = '#f5ebe0';
    ctx.fill();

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
    ctx.fillStyle = '#e0f5ff';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.5;
    ctx.stroke();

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
    ctx.fillStyle = '#2f353b';
    ctx.fill();
    ctx.strokeStyle = '#b07d4f';
    ctx.lineWidth = 3.5;
    ctx.stroke();
  }

  private drawFloorTiles(ctx: CanvasRenderingContext2D, hoveredTile: GridPoint | null): void {
    const { cols, rows } = this.gridMap;
    const buildMode = this.buildService.isBuildMode;
    const floorTheme = this.themeService.getActiveFloor();

    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const center = this.projector.gridToScreen(col + 0.5, row + 0.5);
        const isEven = (col + row) % 2 === 0;
        const fill = isEven ? floorTheme.primaryColor : floorTheme.secondaryColor;
        const stroke = buildMode ? 'rgba(92, 61, 46, 0.38)' : 'rgba(139, 94, 60, 0.22)';
        IsoDrawHelpers.drawDiamond(ctx, center, this.projector.tileWidth, this.projector.tileHeight, fill, stroke, 1);

        if (hoveredTile && hoveredTile.col === col && hoveredTile.row === row) {
          this.drawTileHoverOverlay(ctx, center, hoveredTile);
        }
      }
    }
  }

  private drawWallAmbientShadows(ctx: CanvasRenderingContext2D): void {
    const { cols, rows } = this.gridMap;
    const corner = this.projector.gridToScreen(0, 0);
    const leftEnd = this.projector.gridToScreen(0, rows);
    const leftInner = this.projector.gridToScreen(0.45, rows);
    const cornerInner = this.projector.gridToScreen(0.45, 0.45);
    const rightEnd = this.projector.gridToScreen(cols, 0);
    const rightInner = this.projector.gridToScreen(cols, 0.45);

    ctx.save();
    ctx.fillStyle = 'rgba(74, 46, 27, 0.14)';
    ctx.beginPath();
    ctx.moveTo(corner.x, corner.y);
    ctx.lineTo(leftEnd.x, leftEnd.y);
    ctx.lineTo(leftInner.x, leftInner.y);
    ctx.lineTo(cornerInner.x, cornerInner.y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(74, 46, 27, 0.10)';
    ctx.beginPath();
    ctx.moveTo(corner.x, corner.y);
    ctx.lineTo(rightEnd.x, rightEnd.y);
    ctx.lineTo(rightInner.x, rightInner.y);
    ctx.lineTo(cornerInner.x, cornerInner.y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawWindowSunbeams(ctx: CanvasRenderingContext2D): void {
    const { cols } = this.gridMap;
    const beamCols = cols >= 8 ? [1.3, 3.6, cols - 2.1] : [1.3, 3.6];
    const alpha = this.rushHour.isActive ? 0.2 : 0.13;

    ctx.save();
    ctx.fillStyle = `rgba(255, 244, 196, ${alpha})`;
    for (const c of beamCols) {
      const a = this.projector.gridToScreen(c, 0);
      const b = this.projector.gridToScreen(c + 1.15, 0);
      const d = this.projector.gridToScreen(c + 0.4, 2.2);
      const e = this.projector.gridToScreen(c + 1.55, 2.2);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(e.x, e.y);
      ctx.lineTo(d.x, d.y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  private drawTileHoverOverlay(
    ctx: CanvasRenderingContext2D,
    center: { x: number; y: number },
    tile: GridPoint,
  ): void {
    if (this.buildService.isBuildMode && (this.buildService.selectedCatalogId || this.buildService.movingInstanceId)) {
      const check = this.buildService.canPlaceAt(tile);
      const fill = check.valid ? 'rgba(34, 197, 94, 0.44)' : 'rgba(239, 68, 68, 0.46)';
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
      'rgba(255, 255, 255, 0.72)',
      1.5,
    );
  }

  private drawCafeAwning(ctx: CanvasRenderingContext2D, colStart: number, colEnd: number): void {
    const stripes = 6;
    const step = (colEnd - colStart) / stripes;
    for (let i = 0; i < stripes; i += 1) {
      const a = this.projector.gridToScreen(colStart + i * step, 0);
      const b = this.projector.gridToScreen(colStart + (i + 1) * step, 0);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y - WALL_HEIGHT + 4);
      ctx.lineTo(b.x, b.y - WALL_HEIGHT + 4);
      ctx.lineTo(b.x + 8, b.y - WALL_HEIGHT + 21);
      ctx.lineTo(a.x + 8, a.y - WALL_HEIGHT + 21);
      ctx.closePath();
      ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#fff7ed';
      ctx.fill();
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }

  private drawCafeSignPlaque(ctx: CanvasRenderingContext2D, rowStart: number): void {
    const a = this.projector.gridToScreen(0, rowStart);
    const b = this.projector.gridToScreen(0, rowStart + 1.35);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y - 54);
    ctx.lineTo(b.x, b.y - 54);
    ctx.lineTo(b.x, b.y - 78);
    ctx.lineTo(a.x, a.y - 78);
    ctx.closePath();
    ctx.fillStyle = '#78350f';
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    const midX = (a.x + b.x) * 0.5;
    const midY = (a.y + b.y) * 0.5 - 66;
    ctx.save();
    ctx.translate(midX, midY);
    ctx.rotate(-0.46);
    ctx.fillStyle = '#fffbeb';
    ctx.font = '800 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TINY CHEF', 0, 0);
    ctx.restore();
  }

  private drawEntranceMat(ctx: CanvasRenderingContext2D): void {
    const tile = this.gridMap.entranceTile;
    const center = this.projector.gridToScreen(tile.col + 0.5, tile.row + 0.5);
    const scale = this.projector.tileWidth / 96;
    const isOpen = this.cafeStatus.isOpen;
    const fill = isOpen ? '#c8553d' : '#64748b';
    const stroke = isOpen ? '#8c3422' : '#334155';
    const key = isOpen ? 'world.openMat' : 'world.closedMat';
    IsoDrawHelpers.drawDiamond(ctx, center, 62 * scale, 31 * scale, fill, stroke, 2);
    ctx.fillStyle = '#fff5eb';
    ctx.font = `700 ${Math.max(8, Math.round(10 * scale))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.i18n.t(key), center.x, center.y);
  }
}
