import { ICafeStatusService } from '../core/interfaces/ICafeSoulServices';
import { IRushHourService } from '../core/interfaces/IFeatureServices';
import { IGridMap } from '../core/interfaces/IGridMap';
import { IThemeService } from '../core/interfaces/IThemeAndMusic';
import { IBuildService, IIsometricProjector, ILocalizationService } from '../core/interfaces/IServices';
import { GridPoint } from '../core/types/GridPoint';
import { IsoDrawHelpers } from './IsoDrawHelpers';

/**
 * Renders scaled cafe walls, upper-left sunlit entrance doorway with overhead cafe signboard,
 * natural windows, chalkboard menu, smooth floor in gameplay (crisp tile grid in Build Mode),
 * and warm window sunbeams.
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
    const scale = this.projector.tileWidth / 96;
    const wallHeight = 96 * scale;
    this.drawFloorSlab(ctx, scale);
    this.drawBackWalls(ctx, scale, wallHeight);
    this.drawFloorTiles(ctx, hoveredTile);
    this.drawWallAmbientShadows(ctx);
    this.drawWindowSunbeams(ctx);
    this.drawEntranceMat(ctx, scale);
  }

  private drawFloorSlab(ctx: CanvasRenderingContext2D, scale: number): void {
    const { cols, rows } = this.gridMap;
    const top = this.projector.gridToScreen(0, 0);
    const right = this.projector.gridToScreen(cols, 0);
    const bottom = this.projector.gridToScreen(cols, rows);
    const left = this.projector.gridToScreen(0, rows);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(top.x, top.y + 12 * scale);
    ctx.lineTo(right.x + 10 * scale, right.y + 16 * scale);
    ctx.lineTo(bottom.x, bottom.y + 24 * scale);
    ctx.lineTo(left.x - 10 * scale, left.y + 16 * scale);
    ctx.closePath();
    ctx.fillStyle = 'rgba(28, 22, 16, 0.20)';
    ctx.fill();
    ctx.restore();

    const floorTheme = this.themeService.getActiveFloor();
    const thickness = Math.max(9, 15 * scale);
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

  private drawBackWalls(ctx: CanvasRenderingContext2D, scale: number, wallHeight: number): void {
    const { cols, rows } = this.gridMap;
    const corner = this.projector.gridToScreen(0, 0);
    const leftEnd = this.projector.gridToScreen(0, rows);
    const rightEnd = this.projector.gridToScreen(cols, 0);

    const wallTheme = this.themeService.getActiveWall();
    this.drawWallQuad(ctx, corner, leftEnd, wallTheme.primaryColor, wallTheme.trimColor, wallHeight, scale);
    this.drawWallQuad(ctx, corner, rightEnd, wallTheme.secondaryColor, wallTheme.trimColor, wallHeight, scale);

    ctx.strokeStyle = 'rgba(30, 50, 68, 0.30)';
    ctx.lineWidth = Math.max(2, 3.5 * scale);
    ctx.beginPath();
    ctx.moveTo(corner.x, corner.y);
    ctx.lineTo(corner.x, corner.y - wallHeight);
    ctx.stroke();

    // Right wall sunlit windows & chalkboard menu
    this.drawWindowOnRightWall(ctx, 1.05, scale);
    this.drawWindowOnRightWall(ctx, 2.85, scale);
    this.drawWallMenuBoard(ctx, Math.min(cols - 1.35, 4.4), scale);

    // Upper-left wall cozy window & main sunlit Entrance Doorway with overhead signboard
    this.drawWindowOnLeftWall(ctx, 0.9, scale);
    this.drawLeftWallEntranceDoor(ctx, scale);
  }

  private drawWallQuad(
    ctx: CanvasRenderingContext2D,
    start: { x: number; y: number },
    end: { x: number; y: number },
    wallColor: string,
    trimColor: string,
    wallHeight: number,
    scale: number,
  ): void {
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.lineTo(end.x, end.y - wallHeight);
    ctx.lineTo(start.x, start.y - wallHeight);
    ctx.closePath();
    ctx.fillStyle = wallColor;
    ctx.fill();
    ctx.strokeStyle = '#3d5a6c';
    ctx.lineWidth = Math.max(1.2, 2 * scale);
    ctx.stroke();

    // Cream wainscot baseboard
    const baseH = 18 * scale;
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.lineTo(end.x, end.y - baseH);
    ctx.lineTo(start.x, start.y - baseH);
    ctx.closePath();
    ctx.fillStyle = '#f5ebe0';
    ctx.fill();

    // Crown trim along top
    const crownH = 7 * scale;
    ctx.beginPath();
    ctx.moveTo(start.x, start.y - wallHeight);
    ctx.lineTo(end.x, end.y - wallHeight);
    ctx.lineTo(end.x, end.y - wallHeight + crownH);
    ctx.lineTo(start.x, start.y - wallHeight + crownH);
    ctx.closePath();
    ctx.fillStyle = trimColor;
    ctx.fill();
  }

  private drawWindowOnRightWall(ctx: CanvasRenderingContext2D, colStart: number, scale: number): void {
    const a = this.projector.gridToScreen(colStart, 0);
    const b = this.projector.gridToScreen(colStart + 1.12, 0);
    const bottomOffset = 34 * scale;
    const topOffset = 78 * scale;

    ctx.beginPath();
    ctx.moveTo(a.x, a.y - bottomOffset);
    ctx.lineTo(b.x, b.y - bottomOffset);
    ctx.lineTo(b.x, b.y - topOffset);
    ctx.lineTo(a.x, a.y - topOffset);
    ctx.closePath();
    ctx.fillStyle = '#e0f5ff';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2, 3.2 * scale);
    ctx.stroke();

    const midX = (a.x + b.x) * 0.5;
    const midY = (a.y + b.y) * 0.5;
    ctx.beginPath();
    ctx.moveTo(midX, midY - bottomOffset);
    ctx.lineTo(midX, midY - topOffset);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = Math.max(1.2, 2 * scale);
    ctx.beginPath();
    ctx.moveTo(a.x + 8 * scale, a.y - bottomOffset - 11 * scale);
    ctx.lineTo(a.x + 19 * scale, a.y - topOffset + 10 * scale);
    ctx.stroke();

    ctx.strokeStyle = '#d4a373';
    ctx.lineWidth = Math.max(2, 3.8 * scale);
    ctx.beginPath();
    ctx.moveTo(a.x - 2 * scale, a.y - bottomOffset + 2 * scale);
    ctx.lineTo(b.x + 2 * scale, b.y - bottomOffset + 2 * scale);
    ctx.stroke();
  }

  private drawWindowOnLeftWall(ctx: CanvasRenderingContext2D, rowStart: number, scale: number): void {
    const a = this.projector.gridToScreen(0, rowStart + 1.05);
    const b = this.projector.gridToScreen(0, rowStart);
    const bottomOffset = 34 * scale;
    const topOffset = 76 * scale;

    ctx.beginPath();
    ctx.moveTo(a.x, a.y - bottomOffset);
    ctx.lineTo(b.x, b.y - bottomOffset);
    ctx.lineTo(b.x, b.y - topOffset);
    ctx.lineTo(a.x, a.y - topOffset);
    ctx.closePath();
    ctx.fillStyle = '#e0f5ff';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2, 3 * scale);
    ctx.stroke();

    const midX = (a.x + b.x) * 0.5;
    const midY = (a.y + b.y) * 0.5;
    ctx.beginPath();
    ctx.moveTo(midX, midY - bottomOffset);
    ctx.lineTo(midX, midY - topOffset);
    ctx.stroke();

    ctx.strokeStyle = '#d4a373';
    ctx.lineWidth = Math.max(2, 3.6 * scale);
    ctx.beginPath();
    ctx.moveTo(a.x - 2 * scale, a.y - bottomOffset + 2 * scale);
    ctx.lineTo(b.x + 2 * scale, b.y - bottomOffset + 2 * scale);
    ctx.stroke();
  }

  private drawLeftWallEntranceDoor(ctx: CanvasRenderingContext2D, scale: number): void {
    const doorRow = this.gridMap.entranceTile.row;
    const leftEdge = this.projector.gridToScreen(0, doorRow + 1.02);
    const rightEdge = this.projector.gridToScreen(0, doorRow - 0.02);
    const doorH = 66 * scale;

    // Bright outdoor threshold gradient inside doorway opening
    const grad = ctx.createLinearGradient(leftEdge.x, leftEdge.y - doorH, rightEdge.x, rightEdge.y);
    grad.addColorStop(0, '#fef3c7');
    grad.addColorStop(1, '#bae6fd');
    ctx.beginPath();
    ctx.moveTo(leftEdge.x, leftEdge.y);
    ctx.lineTo(rightEdge.x, rightEdge.y);
    ctx.lineTo(rightEdge.x, rightEdge.y - doorH);
    ctx.lineTo(leftEdge.x, leftEdge.y - doorH);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Open cafe door leaf tucked on left jamb
    const leafW = 0.28;
    const leafInner = this.projector.gridToScreen(0, doorRow + 1.02 - leafW);
    ctx.beginPath();
    ctx.moveTo(leftEdge.x, leftEdge.y);
    ctx.lineTo(leafInner.x, leafInner.y);
    ctx.lineTo(leafInner.x, leafInner.y - doorH);
    ctx.lineTo(leftEdge.x, leftEdge.y - doorH);
    ctx.closePath();
    ctx.fillStyle = '#c87d55';
    ctx.fill();

    // Crisp timber doorframe
    ctx.strokeStyle = '#7c4d2b';
    ctx.lineWidth = Math.max(2.2, 3.6 * scale);
    ctx.beginPath();
    ctx.moveTo(leftEdge.x, leftEdge.y);
    ctx.lineTo(leftEdge.x, leftEdge.y - doorH);
    ctx.lineTo(rightEdge.x, rightEdge.y - doorH);
    ctx.lineTo(rightEdge.x, rightEdge.y);
    ctx.stroke();

    // Overhead angled wooden cafe signboard matching the reference photo
    const signA = this.projector.gridToScreen(0, doorRow + 1.32);
    const signB = this.projector.gridToScreen(0, doorRow - 0.32);
    const signBottom = 70 * scale;
    const signTop = 88 * scale;

    ctx.beginPath();
    ctx.moveTo(signA.x, signA.y - signBottom);
    ctx.lineTo(signB.x, signB.y - signBottom);
    ctx.lineTo(signB.x, signB.y - signTop);
    ctx.lineTo(signA.x, signA.y - signTop);
    ctx.closePath();
    ctx.fillStyle = '#8b3a2b';
    ctx.fill();
    ctx.strokeStyle = '#f5ebe0';
    ctx.lineWidth = Math.max(1.2, 2 * scale);
    ctx.stroke();

    const cx = (signA.x + signB.x) * 0.5;
    const cy = (signA.y + signB.y) * 0.5 - (signBottom + signTop) * 0.5;
    const angle = Math.atan2(signB.y - signA.y, signB.x - signA.x);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = '#fffbeb';
    ctx.font = `800 ${Math.max(8, Math.round(10.5 * scale))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.cafeStatus.cafeName, 0, 0);
    ctx.restore();
  }

  private drawWallMenuBoard(ctx: CanvasRenderingContext2D, colStart: number, scale: number): void {
    const a = this.projector.gridToScreen(colStart, 0);
    const b = this.projector.gridToScreen(colStart + 1.15, 0);
    const yBot = 36 * scale;
    const yTop = 76 * scale;

    ctx.beginPath();
    ctx.moveTo(a.x, a.y - yBot);
    ctx.lineTo(b.x, b.y - yBot);
    ctx.lineTo(b.x, b.y - yTop);
    ctx.lineTo(a.x, a.y - yTop);
    ctx.closePath();
    ctx.fillStyle = '#2f353b';
    ctx.fill();
    ctx.strokeStyle = '#b07d4f';
    ctx.lineWidth = Math.max(2, 3.2 * scale);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(248, 250, 252, 0.58)';
    ctx.lineWidth = Math.max(1, 1.5 * scale);
    for (let i = 0; i < 3; i += 1) {
      const yOff = (65 - i * 8.5) * scale;
      ctx.beginPath();
      ctx.moveTo(a.x + 6 * scale, a.y - yOff + 2 * scale);
      ctx.lineTo(b.x - 6 * scale, b.y - yOff - 2 * scale);
      ctx.stroke();
    }
  }

  private drawFloorTiles(ctx: CanvasRenderingContext2D, hoveredTile: GridPoint | null): void {
    const { cols, rows } = this.gridMap;
    const buildMode = this.buildService.isBuildMode;
    const floorTheme = this.themeService.getActiveFloor();

    if (!buildMode && floorTheme.id !== 'floor_retro_checker') {
      this.drawSmoothFloor(ctx, cols, rows, floorTheme.primaryColor, floorTheme.secondaryColor);
      if (hoveredTile) {
        const center = this.projector.gridToScreen(hoveredTile.col + 0.5, hoveredTile.row + 0.5);
        this.drawTileHoverOverlay(ctx, center, hoveredTile);
      }
      return;
    }

    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const center = this.projector.gridToScreen(col + 0.5, row + 0.5);
        const isEven = (col + row) % 2 === 0;
        const fill = isEven ? floorTheme.primaryColor : floorTheme.secondaryColor;
        const stroke = buildMode ? 'rgba(92, 61, 46, 0.42)' : 'rgba(139, 94, 60, 0.16)';
        IsoDrawHelpers.drawDiamond(
          ctx,
          center,
          this.projector.tileWidth,
          this.projector.tileHeight,
          fill,
          stroke,
          buildMode ? 1.25 : 0.8,
        );

        if (hoveredTile && hoveredTile.col === col && hoveredTile.row === row) {
          this.drawTileHoverOverlay(ctx, center, hoveredTile);
        }
      }
    }
  }

  private drawSmoothFloor(
    ctx: CanvasRenderingContext2D,
    cols: number,
    rows: number,
    primary: string,
    secondary: string,
  ): void {
    const top = this.projector.gridToScreen(0, 0);
    const right = this.projector.gridToScreen(cols, 0);
    const bottom = this.projector.gridToScreen(cols, rows);
    const left = this.projector.gridToScreen(0, rows);

    const grad = ctx.createLinearGradient(top.x, top.y, bottom.x, bottom.y);
    grad.addColorStop(0, primary);
    grad.addColorStop(1, secondary);

    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(right.x, right.y);
    ctx.lineTo(bottom.x, bottom.y);
    ctx.lineTo(left.x, left.y);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Subtle warm wood-plank lines without square grid clutter
    ctx.save();
    ctx.strokeStyle = 'rgba(120, 78, 46, 0.10)';
    ctx.lineWidth = 1;
    for (let r = 0.5; r < rows; r += 0.5) {
      const p1 = this.projector.gridToScreen(0, r);
      const p2 = this.projector.gridToScreen(cols, r);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }
    ctx.restore();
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
    ctx.fillStyle = 'rgba(74, 46, 27, 0.12)';
    ctx.beginPath();
    ctx.moveTo(corner.x, corner.y);
    ctx.lineTo(leftEnd.x, leftEnd.y);
    ctx.lineTo(leftInner.x, leftInner.y);
    ctx.lineTo(cornerInner.x, cornerInner.y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(74, 46, 27, 0.09)';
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
    const beamCols = [1.05, 2.85];
    const alpha = this.rushHour.isActive ? 0.18 : 0.11;
    const beamColor = `rgba(255, 244, 196, ${alpha.toFixed(3)})`;

    ctx.save();
    ctx.fillStyle = beamColor;
    for (const c of beamCols) {
      const a = this.projector.gridToScreen(c, 0);
      const b = this.projector.gridToScreen(c + 1.12, 0);
      const d = this.projector.gridToScreen(c + 0.35, 2.0);
      const e = this.projector.gridToScreen(c + 1.47, 2.0);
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
      'rgba(255, 255, 255, 0.18)',
      'rgba(255, 255, 255, 0.55)',
      1.3,
    );
  }

  private drawEntranceMat(ctx: CanvasRenderingContext2D, scale: number): void {
    const tile = this.gridMap.entranceTile;
    const center = this.projector.gridToScreen(tile.col + 0.45, tile.row + 0.5);
    const isOpen = this.cafeStatus.isOpen;
    const fill = isOpen ? '#c8553d' : '#64748b';
    const stroke = isOpen ? '#8c3422' : '#334155';
    const key = isOpen ? 'world.openMat' : 'world.closedMat';
    IsoDrawHelpers.drawDiamond(ctx, center, 58 * scale, 29 * scale, fill, stroke, 2 * scale);
    ctx.fillStyle = '#fff5eb';
    ctx.font = `700 ${Math.max(8, Math.round(9.5 * scale))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.i18n.t(key), center.x, center.y);
  }
}
