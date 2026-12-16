import { ICafeStatusService } from '../core/interfaces/ICafeSoulServices';
import { IRushHourService } from '../core/interfaces/IFeatureServices';
import { IGridMap } from '../core/interfaces/IGridMap';
import { IThemeService } from '../core/interfaces/IThemeAndMusic';
import { IWallDecorService, WallSlotId } from '../core/interfaces/IWallDecor';
import { IBuildService, IIsometricProjector, ILocalizationService } from '../core/interfaces/IServices';
import { ISpriteLoader, SpriteAsset } from '../core/interfaces/ISpriteLoader';
import { GridPoint, ScreenPoint } from '../core/types/GridPoint';
import { IsoDrawHelpers } from './IsoDrawHelpers';

interface WallSlotQuad {
  readonly id: WallSlotId;
  readonly a: ScreenPoint;
  readonly b: ScreenPoint;
  readonly yBot: number;
  readonly yTop: number;
}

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
  private readonly wallDecor: IWallDecorService;
  private readonly cafeStatus: ICafeStatusService;
  private readonly spriteLoader: ISpriteLoader;
  private readonly i18n: ILocalizationService;
  private readonly patternCache = new Map<string, { source: CanvasImageSource; pattern: CanvasPattern }>();

  constructor(
    gridMap: IGridMap,
    projector: IIsometricProjector,
    buildService: IBuildService,
    rushHour: IRushHourService,
    themeService: IThemeService,
    wallDecor: IWallDecorService,
    cafeStatus: ICafeStatusService,
    spriteLoader: ISpriteLoader,
    i18n: ILocalizationService,
  ) {
    this.gridMap = gridMap;
    this.projector = projector;
    this.buildService = buildService;
    this.rushHour = rushHour;
    this.themeService = themeService;
    this.wallDecor = wallDecor;
    this.cafeStatus = cafeStatus;
    this.spriteLoader = spriteLoader;
    this.i18n = i18n;
  }

  public pickWallSlotAtScreen(screenX: number, screenY: number): WallSlotId | undefined {
    const scale = this.projector.tileWidth / 96;
    for (const slot of this.getWallSlots(scale)) {
      const minX = Math.min(slot.a.x, slot.b.x) - 4 * scale;
      const maxX = Math.max(slot.a.x, slot.b.x) + 4 * scale;
      if (screenX < minX || screenX > maxX) continue;
      const dx = slot.b.x - slot.a.x;
      const t = Math.abs(dx) < 1 ? 0.5 : (screenX - slot.a.x) / dx;
      const baseY = slot.a.y + (slot.b.y - slot.a.y) * Math.max(0, Math.min(1, t));
      if (screenY >= baseY - slot.yTop - 5 * scale && screenY <= baseY - slot.yBot + 5 * scale) {
        return slot.id;
      }
    }
    return undefined;
  }

  public static renderWallDecorThumbnail(
    canvas: HTMLCanvasElement,
    decorId: string,
    sprite?: SpriteAsset | null,
  ): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = 52;
    const cssH = 42;
    canvas.width = cssW * dpr;
    canvas.height = cssH * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, cssW, cssH);
    IsoTileRenderer.drawWallDecorOnQuad(
      ctx,
      { x: 6, y: cssH - 3 },
      { x: cssW - 6, y: cssH - 3 },
      3,
      cssH - 5,
      decorId,
      0.95,
      sprite,
    );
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
    const thickness = Math.max(10, 17 * scale);
    ctx.fillStyle = floorTheme.trimColor;
    ctx.beginPath();
    ctx.moveTo(left.x, left.y);
    ctx.lineTo(bottom.x, bottom.y);
    ctx.lineTo(bottom.x, bottom.y + thickness);
    ctx.lineTo(left.x, left.y + thickness);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(74, 46, 27, 0.35)';
    ctx.lineWidth = Math.max(1, 1.4 * scale);
    ctx.stroke();

    ctx.fillStyle = '#5c3c24';
    ctx.beginPath();
    ctx.moveTo(bottom.x, bottom.y);
    ctx.lineTo(right.x, right.y);
    ctx.lineTo(right.x, right.y + thickness);
    ctx.lineTo(bottom.x, bottom.y + thickness);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle sunlit top-edge bevel highlight & corner edge line on 3D floor slab
    ctx.strokeStyle = 'rgba(255, 245, 225, 0.45)';
    ctx.lineWidth = Math.max(1.2, 1.8 * scale);
    ctx.beginPath();
    ctx.moveTo(left.x, left.y + 1);
    ctx.lineTo(bottom.x, bottom.y + 1);
    ctx.lineTo(right.x, right.y + 1);
    ctx.moveTo(bottom.x, bottom.y);
    ctx.lineTo(bottom.x, bottom.y + thickness);
    ctx.stroke();
  }

  private drawBackWalls(ctx: CanvasRenderingContext2D, scale: number, wallHeight: number): void {
    const { cols, rows } = this.gridMap;
    const wallThick = 0.24;
    const corner = this.projector.gridToScreen(0, 0);
    const leftEnd = this.projector.gridToScreen(0, rows);
    const rightEnd = this.projector.gridToScreen(cols, 0);

    const outCorner = this.projector.gridToScreen(-wallThick, -wallThick);
    const outLeftEnd = this.projector.gridToScreen(-wallThick, rows);
    const outRightEnd = this.projector.gridToScreen(cols, -wallThick);

    const wallTheme = this.themeService.getActiveWall();

    // 1. Draw solid 3D wall thickness cutaway end-caps & beveled top coping cap
    this.drawWallEndCapAndCoping(
      ctx,
      corner,
      leftEnd,
      rightEnd,
      outCorner,
      outLeftEnd,
      outRightEnd,
      wallHeight,
      scale,
      wallTheme.trimColor,
    );

    // 2. Inner textured walls with wainscoting
    this.drawWallQuad(ctx, corner, leftEnd, wallTheme.primaryColor, wallTheme.trimColor, wallHeight, scale, wallTheme.id);
    this.drawWallQuad(ctx, corner, rightEnd, wallTheme.secondaryColor, wallTheme.trimColor, wallHeight, scale, wallTheme.id);

    // Warm oak vertical corner beam softening hard corner intersection
    ctx.strokeStyle = 'rgba(92, 58, 33, 0.34)';
    ctx.lineWidth = Math.max(2.2, 4 * scale);
    ctx.beginPath();
    ctx.moveTo(corner.x, corner.y);
    ctx.lineTo(corner.x, corner.y - wallHeight);
    ctx.stroke();

    // Right wall sunlit 3D recessed windows & kitchen-adjacent chalkboard menu
    this.drawWindowOnRightWall(ctx, 1.05, scale);
    this.drawWindowOnRightWall(ctx, 2.72, scale);
    if (cols >= 8) {
      this.drawWindowOnRightWall(ctx, Math.min(cols - 1.85, 6.2), scale);
    }
    this.drawWallMenuBoard(ctx, 4.15, scale);

    // Upper-left wall cozy 3D window & main sunlit Entrance Doorway
    this.drawWindowOnLeftWall(ctx, 0.9, scale);
    this.drawLeftWallEntranceDoor(ctx, scale);
    this.drawWallDecorSlots(ctx, scale);
  }

  private drawWallEndCapAndCoping(
    ctx: CanvasRenderingContext2D,
    corner: ScreenPoint,
    leftEnd: ScreenPoint,
    rightEnd: ScreenPoint,
    outCorner: ScreenPoint,
    outLeftEnd: ScreenPoint,
    outRightEnd: ScreenPoint,
    wallHeight: number,
    scale: number,
    trimColor: string,
  ): void {
    ctx.save();
    ctx.strokeStyle = '#6b4d38';
    ctx.lineWidth = Math.max(1.2, 1.7 * scale);

    // Left cutaway end-face (visible stone/wood wall depth)
    ctx.fillStyle = '#d8c3ab';
    ctx.beginPath();
    ctx.moveTo(outLeftEnd.x, outLeftEnd.y);
    ctx.lineTo(leftEnd.x, leftEnd.y);
    ctx.lineTo(leftEnd.x, leftEnd.y - wallHeight);
    ctx.lineTo(outLeftEnd.x, outLeftEnd.y - wallHeight);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Right cutaway end-face
    ctx.fillStyle = '#c4ab91';
    ctx.beginPath();
    ctx.moveTo(rightEnd.x, rightEnd.y);
    ctx.lineTo(outRightEnd.x, outRightEnd.y);
    ctx.lineTo(outRightEnd.x, outRightEnd.y - wallHeight);
    ctx.lineTo(rightEnd.x, rightEnd.y - wallHeight);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Top 3D ivory/oak wall coping cap connecting both wall thickness ledges
    ctx.fillStyle = '#f3e7d8';
    ctx.beginPath();
    ctx.moveTo(outLeftEnd.x, outLeftEnd.y - wallHeight);
    ctx.lineTo(outCorner.x, outCorner.y - wallHeight);
    ctx.lineTo(outRightEnd.x, outRightEnd.y - wallHeight);
    ctx.lineTo(rightEnd.x, rightEnd.y - wallHeight);
    ctx.lineTo(corner.x, corner.y - wallHeight);
    ctx.lineTo(leftEnd.x, leftEnd.y - wallHeight);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle colored trim bevel along outer ledge top
    ctx.strokeStyle = trimColor;
    ctx.lineWidth = Math.max(1.2, 2 * scale);
    ctx.beginPath();
    ctx.moveTo(outLeftEnd.x, outLeftEnd.y - wallHeight + 1.5 * scale);
    ctx.lineTo(outCorner.x, outCorner.y - wallHeight + 1.5 * scale);
    ctx.lineTo(outRightEnd.x, outRightEnd.y - wallHeight + 1.5 * scale);
    ctx.stroke();
    ctx.restore();
  }

  private drawWallQuad(
    ctx: CanvasRenderingContext2D,
    start: { x: number; y: number },
    end: { x: number; y: number },
    wallColor: string,
    trimColor: string,
    wallHeight: number,
    scale: number,
    themeId: string,
  ): void {
    const midY = (start.y + end.y) * 0.5;
    const grad = ctx.createLinearGradient(start.x, midY - wallHeight, start.x, midY);
    grad.addColorStop(0, wallColor);
    grad.addColorStop(1, trimColor);

    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.lineTo(end.x, end.y - wallHeight);
    ctx.lineTo(start.x, start.y - wallHeight);
    ctx.closePath();
    ctx.fillStyle = wallColor;
    ctx.fill();
    ctx.save();
    ctx.globalAlpha = 0.24;
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = '#6b4d38';
    ctx.lineWidth = Math.max(1.2, 1.8 * scale);
    ctx.stroke();

    // Subtle painted wallpaper pinstripes or brick courses clipped inside wall quad
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.lineTo(end.x, end.y - wallHeight);
    ctx.lineTo(start.x, start.y - wallHeight);
    ctx.closePath();
    ctx.clip();

    // Overlay hand-painted Venetian plaster/wallpaper texture matching ref_style.png
    const plasterPattern = this.getCachedPattern(ctx, 'tex_plaster_wall');
    if (plasterPattern) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = plasterPattern;
      ctx.fillRect(
        Math.min(start.x, end.x) - 10,
        Math.min(start.y, end.y) - wallHeight - 10,
        Math.abs(end.x - start.x) + 20,
        Math.abs(end.y - start.y) + wallHeight + 20,
      );
      ctx.restore();
    }

    const baseH = 30 * scale;
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const len = Math.hypot(dx, dy);
    const step = Math.max(12, 18 * scale);
    const count = Math.max(4, Math.floor(len / step));
    ctx.strokeStyle = themeId === 'wall_warm_brick' ? 'rgba(92, 42, 28, 0.14)' : 'rgba(255, 250, 240, 0.11)';
    ctx.lineWidth = Math.max(1, 1.4 * scale);
    for (let i = 1; i < count; i += 1) {
      const t = i / count;
      const px = start.x + dx * t;
      const py = start.y + dy * t;
      ctx.beginPath();
      ctx.moveTo(px, py - baseH);
      ctx.lineTo(px, py - wallHeight + 7 * scale);
      ctx.stroke();
    }
    if (themeId === 'wall_warm_brick') {
      for (const hFrac of [0.46, 0.62, 0.78]) {
        const off = hFrac * wallHeight;
        ctx.beginPath();
        ctx.moveTo(start.x, start.y - off);
        ctx.lineTo(end.x, end.y - off);
        ctx.stroke();
      }
    }

    // Warm cream & honey-oak wooden wainscoting (lambri + pervaz)
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.lineTo(end.x, end.y - baseH);
    ctx.lineTo(start.x, start.y - baseH);
    ctx.closePath();
    const woodGrad = ctx.createLinearGradient(start.x, midY - baseH, start.x, midY);
    woodGrad.addColorStop(0, '#efe1cf');
    woodGrad.addColorStop(1, '#dec5a8');
    ctx.fillStyle = woodGrad;
    ctx.fill();

    // Vertical wainscoting beadboard paneling seams
    const panelStep = Math.max(10, 14 * scale);
    const panelCount = Math.max(4, Math.floor(len / panelStep));
    ctx.strokeStyle = 'rgba(139, 94, 60, 0.22)';
    ctx.lineWidth = 1;
    for (let i = 1; i < panelCount; i += 1) {
      const t = i / panelCount;
      const px = start.x + dx * t;
      const py = start.y + dy * t;
      ctx.beginPath();
      ctx.moveTo(px, py - 6 * scale);
      ctx.lineTo(px, py - baseH + 2 * scale);
      ctx.stroke();
    }

    // Raised oak chair-rail molding at top of wainscoting
    const railH = 4 * scale;
    ctx.beginPath();
    ctx.moveTo(start.x, start.y - baseH);
    ctx.lineTo(end.x, end.y - baseH);
    ctx.lineTo(end.x, end.y - baseH - railH);
    ctx.lineTo(start.x, start.y - baseH - railH);
    ctx.closePath();
    ctx.fillStyle = '#c49363';
    ctx.fill();
    ctx.strokeStyle = '#7c4d2b';
    ctx.lineWidth = Math.max(0.8, 1.1 * scale);
    ctx.stroke();

    // Grounded oak baseboard skirt
    const skirtH = 6 * scale;
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.lineTo(end.x, end.y - skirtH);
    ctx.lineTo(start.x, start.y - skirtH);
    ctx.closePath();
    ctx.fillStyle = '#a47144';
    ctx.fill();
    ctx.restore();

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
    const bottomOffset = 36 * scale;
    const topOffset = 78 * scale;

    // 3D recessed window casing & deep inner sill jamb
    ctx.fillStyle = '#dfd0bd';
    ctx.beginPath();
    ctx.moveTo(a.x - 3 * scale, a.y - bottomOffset + 3 * scale);
    ctx.lineTo(b.x + 3 * scale, b.y - bottomOffset + 3 * scale);
    ctx.lineTo(b.x + 3 * scale, b.y - topOffset - 3 * scale);
    ctx.lineTo(a.x - 3 * scale, a.y - topOffset - 3 * scale);
    ctx.closePath();
    ctx.fill();

    const skyGrad = ctx.createLinearGradient(a.x, a.y - topOffset, a.x, a.y - bottomOffset);
    skyGrad.addColorStop(0, '#bfe8ff');
    skyGrad.addColorStop(1, '#fff8e7');

    ctx.beginPath();
    ctx.moveTo(a.x, a.y - bottomOffset);
    ctx.lineTo(b.x, b.y - bottomOffset);
    ctx.lineTo(b.x, b.y - topOffset);
    ctx.lineTo(a.x, a.y - topOffset);
    ctx.closePath();
    ctx.fillStyle = skyGrad;
    ctx.fill();
    ctx.strokeStyle = '#fffaf0';
    ctx.lineWidth = Math.max(2, 3.4 * scale);
    ctx.stroke();

    // Soft sheer ivory café curtains at upper window corners
    ctx.fillStyle = 'rgba(255, 250, 240, 0.56)';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y - topOffset);
    ctx.lineTo(b.x, b.y - topOffset);
    ctx.lineTo(b.x, b.y - topOffset + 10 * scale);
    ctx.quadraticCurveTo((a.x + b.x) * 0.5, (a.y + b.y) * 0.5 - topOffset + 3 * scale, a.x, a.y - topOffset + 10 * scale);
    ctx.closePath();
    ctx.fill();

    const midX = (a.x + b.x) * 0.5;
    const midY = (a.y + b.y) * 0.5;
    const hMid = (bottomOffset + topOffset) * 0.5;
    ctx.strokeStyle = '#fffaf0';
    ctx.lineWidth = Math.max(1.5, 2.2 * scale);
    ctx.beginPath();
    ctx.moveTo(midX, midY - bottomOffset);
    ctx.lineTo(midX, midY - topOffset);
    ctx.moveTo(a.x, a.y - hMid);
    ctx.lineTo(b.x, b.y - hMid);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = Math.max(1.2, 2 * scale);
    ctx.beginPath();
    ctx.moveTo(a.x + 8 * scale, a.y - bottomOffset - 11 * scale);
    ctx.lineTo(a.x + 19 * scale, a.y - topOffset + 10 * scale);
    ctx.stroke();

    // Protruding warm oak windowsill + cast shadow
    ctx.strokeStyle = 'rgba(74, 46, 27, 0.28)';
    ctx.lineWidth = Math.max(2.2, 3.4 * scale);
    ctx.beginPath();
    ctx.moveTo(a.x - 3 * scale, a.y - bottomOffset + 5.5 * scale);
    ctx.lineTo(b.x + 3 * scale, b.y - bottomOffset + 5.5 * scale);
    ctx.stroke();

    ctx.strokeStyle = '#b07d4f';
    ctx.lineWidth = Math.max(2.8, 4.4 * scale);
    ctx.beginPath();
    ctx.moveTo(a.x - 3 * scale, a.y - bottomOffset + 2 * scale);
    ctx.lineTo(b.x + 3 * scale, b.y - bottomOffset + 2 * scale);
    ctx.stroke();
  }

  private drawWindowOnLeftWall(ctx: CanvasRenderingContext2D, rowStart: number, scale: number): void {
    const a = this.projector.gridToScreen(0, rowStart + 1.05);
    const b = this.projector.gridToScreen(0, rowStart);
    const bottomOffset = 36 * scale;
    const topOffset = 76 * scale;

    ctx.fillStyle = '#dfd0bd';
    ctx.beginPath();
    ctx.moveTo(a.x - 3 * scale, a.y - bottomOffset + 3 * scale);
    ctx.lineTo(b.x + 3 * scale, b.y - bottomOffset + 3 * scale);
    ctx.lineTo(b.x + 3 * scale, b.y - topOffset - 3 * scale);
    ctx.lineTo(a.x - 3 * scale, a.y - topOffset - 3 * scale);
    ctx.closePath();
    ctx.fill();

    const skyGrad = ctx.createLinearGradient(a.x, a.y - topOffset, a.x, a.y - bottomOffset);
    skyGrad.addColorStop(0, '#bfe8ff');
    skyGrad.addColorStop(1, '#fff8e7');

    ctx.beginPath();
    ctx.moveTo(a.x, a.y - bottomOffset);
    ctx.lineTo(b.x, b.y - bottomOffset);
    ctx.lineTo(b.x, b.y - topOffset);
    ctx.lineTo(a.x, a.y - topOffset);
    ctx.closePath();
    ctx.fillStyle = skyGrad;
    ctx.fill();
    ctx.strokeStyle = '#fffaf0';
    ctx.lineWidth = Math.max(2, 3.2 * scale);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 250, 240, 0.56)';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y - topOffset);
    ctx.lineTo(b.x, b.y - topOffset);
    ctx.lineTo(b.x, b.y - topOffset + 9 * scale);
    ctx.quadraticCurveTo((a.x + b.x) * 0.5, (a.y + b.y) * 0.5 - topOffset + 3 * scale, a.x, a.y - topOffset + 9 * scale);
    ctx.closePath();
    ctx.fill();

    const midX = (a.x + b.x) * 0.5;
    const midY = (a.y + b.y) * 0.5;
    const hMid = (bottomOffset + topOffset) * 0.5;
    ctx.strokeStyle = '#fffaf0';
    ctx.lineWidth = Math.max(1.4, 2 * scale);
    ctx.beginPath();
    ctx.moveTo(midX, midY - bottomOffset);
    ctx.lineTo(midX, midY - topOffset);
    ctx.moveTo(a.x, a.y - hMid);
    ctx.lineTo(b.x, b.y - hMid);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(74, 46, 27, 0.25)';
    ctx.lineWidth = Math.max(2, 3 * scale);
    ctx.beginPath();
    ctx.moveTo(a.x - 2.5 * scale, a.y - bottomOffset + 5 * scale);
    ctx.lineTo(b.x + 2.5 * scale, b.y - bottomOffset + 5 * scale);
    ctx.stroke();

    ctx.strokeStyle = '#b07d4f';
    ctx.lineWidth = Math.max(2.6, 4.2 * scale);
    ctx.beginPath();
    ctx.moveTo(a.x - 2.5 * scale, a.y - bottomOffset + 2 * scale);
    ctx.lineTo(b.x + 2.5 * scale, b.y - bottomOffset + 2 * scale);
    ctx.stroke();
  }

  private drawLeftWallEntranceDoor(ctx: CanvasRenderingContext2D, scale: number): void {
    const doorRow = this.gridMap.entranceTile.row;
    const isOpen = this.cafeStatus.isOpen;
    const doorTheme = this.themeService.getActiveDoor();
    const leftEdge = this.projector.gridToScreen(0, doorRow + 1.02);
    const rightEdge = this.projector.gridToScreen(0, doorRow - 0.02);
    const doorH = 64 * scale;

    if (isOpen) {
      // Level, sunlit open doorway matching exterior patio sandstone + warm sill + folded open door leaf
      const grad = ctx.createLinearGradient(leftEdge.x, leftEdge.y - doorH, leftEdge.x, leftEdge.y);
      grad.addColorStop(0, '#e0f2fe');
      grad.addColorStop(0.55, '#fef9c3');
      grad.addColorStop(1, '#edd9c7');
      this.fillWallPolygon(ctx, leftEdge, rightEdge, 0, doorH, grad);

      // Flush wooden/brass threshold sill keeping entrance level with interior floor
      this.fillWallPolygon(
        ctx,
        leftEdge,
        rightEdge,
        0,
        3.5 * scale,
        '#c9a070',
        doorTheme.trimColor,
        Math.max(1, 1.4 * scale),
      );

      // Opened door leaf folded neatly flat against interior left wall beside doorway
      const openA = this.projector.gridToScreen(0, doorRow + 1.66);
      const openB = this.projector.gridToScreen(0, doorRow + 1.04);
      this.drawStyledDoorLeaf(ctx, openA, openB, doorRow + 1.66, doorRow + 1.04, doorH, doorTheme.id, doorTheme.primaryColor, doorTheme.secondaryColor, doorTheme.trimColor, scale, false);
    } else {
      // Closed styled entrance door + hanging CLOSED sign
      this.drawStyledDoorLeaf(ctx, leftEdge, rightEdge, doorRow + 1.02, doorRow - 0.02, doorH, doorTheme.id, doorTheme.primaryColor, doorTheme.secondaryColor, doorTheme.trimColor, scale, true);

      // Hanging crimson CLOSED plaque inside door glass
      const cA = this.projector.gridToScreen(0, doorRow + 0.8);
      const cB = this.projector.gridToScreen(0, doorRow + 0.2);
      const midX = (cA.x + cB.x) * 0.5;
      const midY = (cA.y + cB.y) * 0.5;
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = Math.max(1, 1.3 * scale);
      ctx.beginPath();
      ctx.moveTo(midX, midY - 52 * scale);
      ctx.lineTo(midX, midY - 46 * scale);
      ctx.stroke();

      this.fillWallPolygon(ctx, cA, cB, 35 * scale, 47 * scale, '#b91c1c', '#fef3c7', Math.max(1, 1.4 * scale));
      this.drawShearedWallText(
        ctx,
        cA,
        cB,
        midY - 41 * scale,
        this.i18n.t('world.closedMat'),
        '#ffffff',
        `800 ${Math.max(5.5, Math.round(6.6 * scale))}px system-ui, sans-serif`,
      );
    }

    // Crisp doorframe matched to door theme
    ctx.strokeStyle = doorTheme.trimColor;
    ctx.lineWidth = Math.max(2.2, 3.6 * scale);
    ctx.beginPath();
    ctx.moveTo(leftEdge.x, leftEdge.y);
    ctx.lineTo(leftEdge.x, leftEdge.y - doorH);
    ctx.lineTo(rightEdge.x, rightEdge.y - doorH);
    ctx.lineTo(rightEdge.x, rightEdge.y);
    ctx.stroke();

    // Sleek framed espresso & gold signboard snugly above doorframe with true upright isometric shear
    const signA = this.projector.gridToScreen(0, doorRow + 1.2);
    const signB = this.projector.gridToScreen(0, doorRow - 0.2);
    const signBot = 68 * scale;
    const signTop = 83 * scale;
    this.fillWallPolygon(ctx, signA, signB, signBot, signTop, '#3b2316', '#f5ebe0', Math.max(1.2, 2 * scale));
    this.fillWallPolygon(
      ctx,
      this.projector.gridToScreen(0, doorRow + 1.13),
      this.projector.gridToScreen(0, doorRow - 0.13),
      signBot + 2.2 * scale,
      signTop - 2.2 * scale,
      '#4a2e1b',
      '#f59e0b',
      Math.max(0.8, 1.1 * scale),
    );

    const signMidY = (signA.y + signB.y) * 0.5 - (signBot + signTop) * 0.5;
    this.drawShearedWallText(
      ctx,
      signA,
      signB,
      signMidY,
      this.cafeStatus.cafeName,
      '#fffbeb',
      `800 ${Math.max(8, Math.round(9.8 * scale))}px system-ui, sans-serif`,
    );
  }

  private drawStyledDoorLeaf(
    ctx: CanvasRenderingContext2D,
    edgeA: ScreenPoint,
    edgeB: ScreenPoint,
    rowA: number,
    rowB: number,
    doorH: number,
    doorId: string,
    primary: string,
    secondary: string,
    trim: string,
    scale: number,
    showFullKnob: boolean,
  ): void {
    this.fillWallPolygon(ctx, edgeA, edgeB, 0, doorH, primary, trim, Math.max(1.5, 2 * scale));

    const span = rowA - rowB;
    const pA = this.projector.gridToScreen(0, rowA - span * 0.14);
    const pB = this.projector.gridToScreen(0, rowB + span * 0.14);
    this.fillWallPolygon(ctx, pA, pB, 6 * scale, 24 * scale, secondary, trim, Math.max(1, 1.3 * scale));

    const wA = this.projector.gridToScreen(0, rowA - span * 0.16);
    const wB = this.projector.gridToScreen(0, rowB + span * 0.16);
    const glassFill = doorId === 'door_arched_bistro' ? '#fef3c7' : doorId === 'door_loft_steel' ? '#bae6fd' : '#dbeafe';
    this.fillWallPolygon(ctx, wA, wB, 30 * scale, 56 * scale, glassFill, trim, Math.max(1.2, 1.5 * scale));

    // Mullion crossbars for French / Loft / Arched Bistro door models
    if (doorId === 'door_french_pastel' || doorId === 'door_loft_steel') {
      const mMid = this.projector.gridToScreen(0, (rowA + rowB) * 0.5);
      ctx.strokeStyle = trim;
      ctx.lineWidth = Math.max(1, 1.4 * scale);
      ctx.beginPath();
      ctx.moveTo(mMid.x, mMid.y - 30 * scale);
      ctx.lineTo(mMid.x, mMid.y - 56 * scale);
      ctx.moveTo(wA.x, wA.y - 43 * scale);
      ctx.lineTo(wB.x, wB.y - 43 * scale);
      ctx.stroke();
    } else if (doorId === 'door_arched_bistro') {
      const mMid = this.projector.gridToScreen(0, (rowA + rowB) * 0.5);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = Math.max(1, 1.4 * scale);
      ctx.beginPath();
      ctx.moveTo(wA.x, wA.y - 48 * scale);
      ctx.quadraticCurveTo(mMid.x, mMid.y - 60 * scale, wB.x, wB.y - 48 * scale);
      ctx.stroke();
    }

    const knobRow = showFullKnob ? rowB + span * 0.22 : rowA - span * 0.22;
    const knobPt = this.projector.gridToScreen(0, knobRow);
    ctx.fillStyle = doorId === 'door_loft_steel' ? '#e2e8f0' : '#fbbf24';
    ctx.beginPath();
    ctx.arc(knobPt.x, knobPt.y - 27 * scale, 2.5 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  private getWallSlots(scale: number): readonly WallSlotQuad[] {
    const { rows } = this.gridMap;
    const doorRow = this.gridMap.entranceTile.row;
    const l2Start = Math.min(rows - 0.14, doorRow + 2.48);
    const l2End = Math.min(rows - 0.72, doorRow + 1.84);
    const yBot = 36 * scale;
    const yTop = 74 * scale;

    return [
      { id: 'L1', a: this.projector.gridToScreen(0, 0.76), b: this.projector.gridToScreen(0, 0.18), yBot, yTop },
      { id: 'L2', a: this.projector.gridToScreen(0, l2Start), b: this.projector.gridToScreen(0, l2End), yBot, yTop },
      { id: 'R1', a: this.projector.gridToScreen(0.24, 0), b: this.projector.gridToScreen(0.84, 0), yBot, yTop },
      { id: 'R2', a: this.projector.gridToScreen(2.24, 0), b: this.projector.gridToScreen(2.68, 0), yBot, yTop },
      {
        id: 'R3',
        a: this.projector.gridToScreen(5.40, 0),
        b: this.projector.gridToScreen(5.96, 0),
        yBot,
        yTop,
      },
    ];
  }

  private drawWallDecorSlots(ctx: CanvasRenderingContext2D, scale: number): void {
    const isBuild = this.buildService.isBuildMode;
    const hasSelectedWallDecor = Boolean(this.wallDecor.selectedWallDecorId);

    for (const slot of this.getWallSlots(scale)) {
      const placed = this.wallDecor.getPlacedAtSlot(slot.id);
      if (isBuild && (hasSelectedWallDecor || placed)) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(slot.a.x, slot.a.y - slot.yBot);
        ctx.lineTo(slot.b.x, slot.b.y - slot.yBot);
        ctx.lineTo(slot.b.x, slot.b.y - slot.yTop);
        ctx.lineTo(slot.a.x, slot.a.y - slot.yTop);
        ctx.closePath();
        ctx.fillStyle = placed ? 'rgba(251, 191, 36, 0.18)' : 'rgba(56, 189, 248, 0.22)';
        ctx.fill();
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = placed ? '#f59e0b' : '#0ea5e9';
        ctx.lineWidth = Math.max(1.3, 1.8 * scale);
        ctx.stroke();
        ctx.restore();
      }

      if (placed) {
        IsoTileRenderer.drawWallDecorOnQuad(
          ctx,
          slot.a,
          slot.b,
          slot.yBot,
          slot.yTop,
          placed.id,
          scale,
          this.spriteLoader.getWallDecorSprite(placed.id),
        );
      }
    }
  }

  public static drawWallDecorOnQuad(
    ctx: CanvasRenderingContext2D,
    a: ScreenPoint,
    b: ScreenPoint,
    yBot: number,
    yTop: number,
    decorId: string,
    scale: number,
    sprite?: SpriteAsset | null,
  ): void {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const cx = (a.x + b.x) * 0.5;
    const cy = (a.y + b.y) * 0.5 - (yBot + yTop) * 0.5;
    const w = Math.max(14, Math.hypot(dx, dy) * 0.92);
    const h = Math.max(14, (yTop - yBot) * 0.88);
    const shearY = Math.abs(dx) < 1 ? 0 : dy / dx;

    if (sprite) {
      const sw = sprite instanceof HTMLImageElement ? sprite.naturalWidth : sprite.width;
      const sh = sprite instanceof HTMLImageElement ? sprite.naturalHeight : sprite.height;
      if (sw > 0 && sh > 0) {
        const fit = Math.min(w / sw, h / sh) * 1.06;
        const dw = sw * fit;
        const dh = sh * fit;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.transform(1, shearY, 0, 1, 0, 0);
        ctx.shadowColor = 'rgba(42, 26, 14, 0.34)';
        ctx.shadowBlur = 5 * scale;
        ctx.shadowOffsetX = 2.5 * scale;
        ctx.shadowOffsetY = 3.5 * scale;
        ctx.drawImage(sprite, -dw * 0.5, -dh * 0.5, dw, dh);
        ctx.restore();
        return;
      }
    }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.transform(1, shearY, 0, 1, 0, 0);

    if (decorId === 'wall_art_botanical') {
      ctx.fillStyle = '#fffbeb';
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = Math.max(1.5, 2.2 * scale);
      ctx.fillRect(-w * 0.45, -h * 0.45, w * 0.9, h * 0.9);
      ctx.strokeRect(-w * 0.45, -h * 0.45, w * 0.9, h * 0.9);
      ctx.fillStyle = '#16a34a';
      ctx.beginPath();
      ctx.ellipse(-w * 0.08, 0, w * 0.16, h * 0.28, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.ellipse(w * 0.1, h * 0.04, w * 0.14, h * 0.22, 0.35, 0, Math.PI * 2);
      ctx.fill();
    } else if (decorId === 'wall_clock_vintage') {
      const r = Math.min(w, h) * 0.42;
      ctx.fillStyle = '#fffbeb';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = Math.max(1.8, 2.5 * scale);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = Math.max(1.2, 1.6 * scale);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -r * 0.62);
      ctx.moveTo(0, 0);
      ctx.lineTo(r * 0.5, 0);
      ctx.stroke();
    } else if (decorId === 'wall_shelf_cups') {
      ctx.fillStyle = '#92400e';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = Math.max(1.2, 1.5 * scale);
      ctx.fillRect(-w * 0.48, h * 0.12, w * 0.96, h * 0.16);
      ctx.strokeRect(-w * 0.48, h * 0.12, w * 0.96, h * 0.16);
      const cupColors = ['#f43f5e', '#38bdf8', '#fbbf24'];
      for (let i = 0; i < 3; i += 1) {
        const mx = (i - 1) * w * 0.26;
        ctx.fillStyle = cupColors[i];
        ctx.fillRect(mx - w * 0.09, -h * 0.2, w * 0.18, h * 0.32);
        ctx.strokeRect(mx - w * 0.09, -h * 0.2, w * 0.18, h * 0.32);
      }
    } else if (decorId === 'wall_hanging_ivy') {
      ctx.fillStyle = '#d97706';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = Math.max(1.2, 1.5 * scale);
      ctx.fillRect(-w * 0.3, -h * 0.42, w * 0.6, h * 0.32);
      ctx.strokeRect(-w * 0.3, -h * 0.42, w * 0.6, h * 0.32);
      ctx.fillStyle = '#22c55e';
      for (const [lx, ly, r] of [
        [-w * 0.2, -h * 0.08, h * 0.15],
        [0, -h * 0.16, h * 0.18],
        [w * 0.2, -h * 0.05, h * 0.15],
        [-w * 0.1, h * 0.14, h * 0.13],
        [w * 0.12, h * 0.18, h * 0.14],
      ]) {
        ctx.beginPath();
        ctx.arc(lx, ly, r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (decorId === 'wall_neon_coffee') {
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = Math.max(1.5, 2 * scale);
      ctx.beginPath();
      ctx.roundRect(-w * 0.46, -h * 0.38, w * 0.92, h * 0.76, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.font = `${Math.max(10, Math.round(h * 0.55))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('☕', 0, 1);
    } else if (decorId === 'wall_mirror_gold') {
      ctx.fillStyle = '#bae6fd';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = Math.max(2, 2.8 * scale);
      ctx.beginPath();
      ctx.ellipse(0, 0, w * 0.38, h * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.lineWidth = Math.max(1, 1.5 * scale);
      ctx.beginPath();
      ctx.moveTo(-w * 0.14, h * 0.16);
      ctx.lineTo(w * 0.12, -h * 0.2);
      ctx.stroke();
    }

    ctx.restore();
  }

  private fillWallPolygon(
    ctx: CanvasRenderingContext2D,
    a: { x: number; y: number },
    b: { x: number; y: number },
    yBottom: number,
    yTop: number,
    fill: string | CanvasGradient,
    stroke?: string,
    lineWidth = 1.5,
  ): void {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y - yBottom);
    ctx.lineTo(b.x, b.y - yBottom);
    ctx.lineTo(b.x, b.y - yTop);
    ctx.lineTo(a.x, a.y - yTop);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  }

  private drawShearedWallText(
    ctx: CanvasRenderingContext2D,
    a: { x: number; y: number },
    b: { x: number; y: number },
    centerY: number,
    text: string,
    color: string,
    font: string,
  ): void {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const cx = (a.x + b.x) * 0.5;
    if (Math.abs(dx) < 1) return;

    ctx.save();
    ctx.translate(cx, centerY);
    ctx.transform(1, dy / dx, 0, 1, 0, 0);
    ctx.fillStyle = color;
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 0, 0, Math.max(12, Math.abs(dx) * 0.86));
    ctx.restore();
  }

  private drawWallMenuBoard(ctx: CanvasRenderingContext2D, colStart: number, scale: number): void {
    const a = this.projector.gridToScreen(colStart, 0);
    const b = this.projector.gridToScreen(colStart + 1.15, 0);
    const yBot = 36 * scale;
    const yTop = 76 * scale;

    // Subtle cast wall shadow behind 3D chalkboard frame
    ctx.fillStyle = 'rgba(74, 46, 27, 0.16)';
    ctx.beginPath();
    ctx.moveTo(a.x - 1 * scale, a.y - yBot + 4 * scale);
    ctx.lineTo(b.x + 2 * scale, b.y - yBot + 4 * scale);
    ctx.lineTo(b.x + 2 * scale, b.y - yTop + 3 * scale);
    ctx.lineTo(a.x - 1 * scale, a.y - yTop + 3 * scale);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(a.x, a.y - yBot);
    ctx.lineTo(b.x, b.y - yBot);
    ctx.lineTo(b.x, b.y - yTop);
    ctx.lineTo(a.x, a.y - yTop);
    ctx.closePath();
    ctx.fillStyle = '#333b3f';
    ctx.fill();
    ctx.strokeStyle = '#9c6c42';
    ctx.lineWidth = Math.max(2.4, 3.8 * scale);
    ctx.stroke();

    // Protruding oak chalk ledge along bottom
    ctx.strokeStyle = '#c49363';
    ctx.lineWidth = Math.max(2, 3 * scale);
    ctx.beginPath();
    ctx.moveTo(a.x - 2 * scale, a.y - yBot + 1.5 * scale);
    ctx.lineTo(b.x + 2 * scale, b.y - yBot + 1.5 * scale);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(248, 250, 252, 0.62)';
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
      this.drawSmoothFloor(ctx, cols, rows, floorTheme.id, floorTheme.primaryColor, floorTheme.secondaryColor);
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

    // Subtle glazed ceramic surface finish even on retro checkerboard & build tiles
    if (floorTheme.id === 'floor_retro_checker') {
      this.overlayIsoFloorTexture(ctx, cols, rows, 'tex_ceramic_floor', 0.34);
    }
  }

  private drawSmoothFloor(
    ctx: CanvasRenderingContext2D,
    cols: number,
    rows: number,
    themeId: string,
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

    if (
      themeId === 'floor_honey_wood' ||
      themeId === 'floor_nordic_birch' ||
      themeId === 'floor_espresso_chestnut'
    ) {
      this.overlayIsoFloorTexture(ctx, cols, rows, 'tex_wood_floor', themeId === 'floor_nordic_birch' ? 0.45 : 0.82);
    } else if (themeId === 'floor_walnut_herringbone' || themeId === 'floor_sakura_tile') {
      this.overlayHerringbonePattern(ctx, cols, rows, secondary);
    } else {
      this.overlayIsoFloorTexture(ctx, cols, rows, 'tex_ceramic_floor', 0.56);
    }
  }

  private overlayHerringbonePattern(
    ctx: CanvasRenderingContext2D,
    cols: number,
    rows: number,
    seamColor: string,
  ): void {
    const key = `herringbone:${seamColor}`;
    let cached = this.patternCache.get(key);
    if (!cached) {
      const tile = document.createElement('canvas');
      tile.width = 64;
      tile.height = 64;
      const tctx = tile.getContext('2d');
      if (tctx) {
        tctx.strokeStyle = 'rgba(62, 34, 18, 0.24)';
        tctx.lineWidth = 1.2;
        for (let y = 0; y < 64; y += 16) {
          for (let x = 0; x < 64; x += 32) {
            tctx.fillStyle = (x + y) % 32 === 0 ? 'rgba(255,245,228,0.10)' : 'rgba(62,34,18,0.10)';
            tctx.fillRect(x, y, 24, 16);
            tctx.strokeRect(x, y, 24, 16);
            tctx.fillStyle = 'rgba(62,34,18,0.06)';
            tctx.fillRect(x + 24, y, 8, 24);
            tctx.strokeRect(x + 24, y, 8, 24);
          }
        }
        const pattern = ctx.createPattern(tile, 'repeat');
        if (pattern) {
          cached = { source: tile, pattern };
          this.patternCache.set(key, cached);
        }
      }
    }
    if (!cached) {
      this.overlayIsoFloorTexture(ctx, cols, rows, 'tex_wood_floor', 0.72);
      return;
    }
    const top = this.projector.gridToScreen(0, 0);
    const right = this.projector.gridToScreen(cols, 0);
    const bottom = this.projector.gridToScreen(cols, rows);
    const left = this.projector.gridToScreen(0, rows);
    const u = this.projector.gridToScreen(1, 0);
    const v = this.projector.gridToScreen(0, 1);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(right.x, right.y);
    ctx.lineTo(bottom.x, bottom.y);
    ctx.lineTo(left.x, left.y);
    ctx.closePath();
    ctx.clip();
    ctx.translate(top.x, top.y);
    ctx.transform((u.x - top.x) / 64, (u.y - top.y) / 64, (v.x - top.x) / 64, (v.y - top.y) / 64, 0, 0);
    ctx.fillStyle = cached.pattern;
    ctx.fillRect(0, 0, cols * 64, rows * 64);
    ctx.restore();
  }

  private overlayIsoFloorTexture(
    ctx: CanvasRenderingContext2D,
    cols: number,
    rows: number,
    textureId: string,
    alpha: number,
  ): void {
    const pattern = this.getCachedPattern(ctx, textureId);
    if (!pattern) return;

    const top = this.projector.gridToScreen(0, 0);
    const right = this.projector.gridToScreen(cols, 0);
    const bottom = this.projector.gridToScreen(cols, rows);
    const left = this.projector.gridToScreen(0, rows);
    const u = this.projector.gridToScreen(1, 0);
    const v = this.projector.gridToScreen(0, 1);

    const ux = (u.x - top.x) / 110;
    const uy = (u.y - top.y) / 110;
    const vx = (v.x - top.x) / 110;
    const vy = (v.y - top.y) / 110;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(right.x, right.y);
    ctx.lineTo(bottom.x, bottom.y);
    ctx.lineTo(left.x, left.y);
    ctx.closePath();
    ctx.clip();

    ctx.translate(top.x, top.y);
    ctx.transform(ux, uy, vx, vy, 0, 0);
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, cols * 110, rows * 110);
    ctx.restore();
  }

  private getCachedPattern(ctx: CanvasRenderingContext2D, textureId: string): CanvasPattern | null {
    const tex = this.spriteLoader.getMaterialTexture(textureId);
    if (!tex) return null;
    const existing = this.patternCache.get(textureId);
    if (existing && existing.source === tex) {
      return existing.pattern;
    }
    const pattern = ctx.createPattern(tex, 'repeat');
    if (pattern) {
      this.patternCache.set(textureId, { source: tex, pattern });
    }
    return pattern;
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
    const baseAlpha = this.rushHour.isActive ? 0.18 : 0.11;
    const alpha = this.cafeStatus.isOpen ? baseAlpha : baseAlpha * 0.55;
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

    if (this.cafeStatus.isOpen) {
      const doorRow = this.gridMap.entranceTile.row;
      const d1 = this.projector.gridToScreen(0, doorRow + 0.06);
      const d2 = this.projector.gridToScreen(0, doorRow + 0.94);
      const d3 = this.projector.gridToScreen(1.05, doorRow + 1.02);
      const d4 = this.projector.gridToScreen(1.05, doorRow + 0.16);
      ctx.fillStyle = 'rgba(255, 246, 204, 0.19)';
      ctx.beginPath();
      ctx.moveTo(d1.x, d1.y);
      ctx.lineTo(d2.x, d2.y);
      ctx.lineTo(d3.x, d3.y);
      ctx.lineTo(d4.x, d4.y);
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
    const isPlacingOrMoving = Boolean(
      this.buildService.selectedCatalogId ||
        this.buildService.movingInstanceId ||
        this.buildService.isCopyingGroup,
    );
    if (this.buildService.isBuildMode && isPlacingOrMoving) {
      const check = this.buildService.canPlaceAt(tile);
      const fill = check.valid ? 'rgba(34, 197, 94, 0.40)' : 'rgba(239, 68, 68, 0.44)';
      const stroke = check.valid ? '#16a34a' : '#dc2626';

      if (this.buildService.isCopyingGroup) {
        const preview = this.buildService.getCopyingGroupPreview(tile);
        for (const entry of preview) {
          const pCenter = this.projector.gridToScreen(entry.position.col + 0.5, entry.position.row + 0.5);
          IsoDrawHelpers.drawDiamond(
            ctx,
            pCenter,
            this.projector.tileWidth - 4,
            this.projector.tileHeight - 2,
            fill,
            stroke,
            2.4,
          );
        }
        return;
      }

      const activeId = this.buildService.selectedCatalogId
        ? this.buildService.selectedCatalogId
        : this.buildService.movingInstanceId
          ? this.gridMap.getFurnitureById(this.buildService.movingInstanceId)?.definitionId
          : undefined;
      const span = activeId
        ? this.gridMap.getItemFootprint(activeId, this.buildService.previewFacing)
        : { cols: 1, rows: 1 };

      if (span.cols > 1 || span.rows > 1) {
        const p00 = this.projector.gridToScreen(tile.col, tile.row);
        const pC0 = this.projector.gridToScreen(tile.col + span.cols, tile.row);
        const pCR = this.projector.gridToScreen(tile.col + span.cols, tile.row + span.rows);
        const p0R = this.projector.gridToScreen(tile.col, tile.row + span.rows);
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(p00.x, p00.y);
        ctx.lineTo(pC0.x, pC0.y);
        ctx.lineTo(pCR.x, pCR.y);
        ctx.lineTo(p0R.x, p0R.y);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();
        return;
      }

      IsoDrawHelpers.drawDiamond(
        ctx,
        center,
        this.projector.tileWidth - 4,
        this.projector.tileHeight - 2,
        fill,
        stroke,
        2.5,
      );
      return;
    }

    if (this.buildService.isBuildMode) {
      IsoDrawHelpers.drawDiamond(
        ctx,
        center,
        this.projector.tileWidth - 4,
        this.projector.tileHeight - 2,
        'rgba(255, 255, 255, 0.16)',
        'rgba(255, 255, 255, 0.5)',
        1.2,
      );
      return;
    }

    // Gameplay ground target reticle: compact & unobtrusive on open walkable floor only
    if (!this.gridMap.isWalkable(tile)) return;
    IsoDrawHelpers.drawDiamond(
      ctx,
      center,
      this.projector.tileWidth * 0.42,
      this.projector.tileHeight * 0.42,
      'rgba(255, 248, 225, 0.12)',
      'rgba(251, 191, 36, 0.55)',
      1.3,
    );
  }

  private drawEntranceMat(ctx: CanvasRenderingContext2D, scale: number): void {
    const tile = this.gridMap.entranceTile;
    const center = this.projector.gridToScreen(tile.col + 0.45, tile.row + 0.5);
    IsoDrawHelpers.drawDiamond(ctx, center, 58 * scale, 29 * scale, '#b84a39', '#7c2d12', 2 * scale);
    IsoDrawHelpers.drawDiamond(ctx, center, 44 * scale, 22 * scale, '#c95a47', '#f5ebe0', 1.4 * scale);
    IsoDrawHelpers.drawDiamond(ctx, center, 14 * scale, 7 * scale, 'rgba(245, 235, 224, 0.35)');
  }
}
