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
    const isOpen = this.cafeStatus.isOpen;
    const leftEdge = this.projector.gridToScreen(0, doorRow + 1.02);
    const rightEdge = this.projector.gridToScreen(0, doorRow - 0.02);
    const doorH = 64 * scale;

    if (isOpen) {
      // Bright sunlit threshold + warm floor light spill + inward-swung 3D open door leaf
      const grad = ctx.createLinearGradient(leftEdge.x, leftEdge.y - doorH, rightEdge.x, rightEdge.y);
      grad.addColorStop(0, '#fef3c7');
      grad.addColorStop(1, '#bae6fd');
      this.fillWallPolygon(ctx, leftEdge, rightEdge, 0, doorH, grad);

      const s1 = this.projector.gridToScreen(0, doorRow + 0.06);
      const s2 = this.projector.gridToScreen(0, doorRow + 0.94);
      const s3 = this.projector.gridToScreen(0.95, doorRow + 1.05);
      const s4 = this.projector.gridToScreen(0.95, doorRow + 0.18);
      ctx.save();
      ctx.fillStyle = 'rgba(255, 244, 196, 0.22)';
      ctx.beginPath();
      ctx.moveTo(s1.x, s1.y);
      ctx.lineTo(s2.x, s2.y);
      ctx.lineTo(s3.x, s3.y);
      ctx.lineTo(s4.x, s4.y);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Inward-swung door leaf hinged at right jamb
      const hinge = this.projector.gridToScreen(0, doorRow + 0.02);
      const openTip = this.projector.gridToScreen(0.54, doorRow + 0.14);
      ctx.beginPath();
      ctx.moveTo(hinge.x, hinge.y);
      ctx.lineTo(openTip.x, openTip.y);
      ctx.lineTo(openTip.x, openTip.y - doorH);
      ctx.lineTo(hinge.x, hinge.y - doorH);
      ctx.closePath();
      ctx.fillStyle = '#b86b43';
      ctx.fill();
      ctx.strokeStyle = '#6e3c20';
      ctx.lineWidth = Math.max(1.5, 2.4 * scale);
      ctx.stroke();

      // Small glass window & brass knob inside swung leaf
      const gA = { x: hinge.x + (openTip.x - hinge.x) * 0.2, y: hinge.y + (openTip.y - hinge.y) * 0.2 };
      const gB = { x: hinge.x + (openTip.x - hinge.x) * 0.8, y: hinge.y + (openTip.y - hinge.y) * 0.8 };
      this.fillWallPolygon(ctx, gA, gB, 34 * scale, 54 * scale, '#e0f2fe', '#7c4d2b', Math.max(1, 1.5 * scale));
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc((gA.x + gB.x) * 0.5 + 3 * scale, (gA.y + gB.y) * 0.5 - 27 * scale, 2.3 * scale, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Closed rich walnut entrance door with recessed panel, frosted window, and hanging CLOSED sign
      this.fillWallPolygon(ctx, leftEdge, rightEdge, 0, doorH, '#9c5633', '#5c2d0c', Math.max(1.5, 2 * scale));
      const pA = this.projector.gridToScreen(0, doorRow + 0.86);
      const pB = this.projector.gridToScreen(0, doorRow + 0.14);
      this.fillWallPolygon(ctx, pA, pB, 6 * scale, 24 * scale, '#7c4223', '#5c2d0c', Math.max(1, 1.4 * scale));

      const wA = this.projector.gridToScreen(0, doorRow + 0.82);
      const wB = this.projector.gridToScreen(0, doorRow + 0.18);
      this.fillWallPolygon(ctx, wA, wB, 31 * scale, 55 * scale, '#cbd5e1', '#5c2d0c', Math.max(1.2, 1.6 * scale));

      // Brass doorknob
      const knobPt = this.projector.gridToScreen(0, doorRow + 0.24);
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(knobPt.x, knobPt.y - 27 * scale, 2.8 * scale, 0, Math.PI * 2);
      ctx.fill();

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

    // Crisp timber doorframe
    ctx.strokeStyle = '#7c4d2b';
    ctx.lineWidth = Math.max(2.2, 3.6 * scale);
    ctx.beginPath();
    ctx.moveTo(leftEdge.x, leftEdge.y);
    ctx.lineTo(leftEdge.x, leftEdge.y - doorH);
    ctx.lineTo(rightEdge.x, rightEdge.y - doorH);
    ctx.lineTo(rightEdge.x, rightEdge.y);
    ctx.stroke();

    // Cute striped mini bistro awning above door frame
    const awnStripes = 6;
    for (let i = 0; i < awnStripes; i += 1) {
      const r0 = doorRow + 1.08 - (i / awnStripes) * 1.16;
      const r1 = doorRow + 1.08 - ((i + 1) / awnStripes) * 1.16;
      const a0 = this.projector.gridToScreen(0, r0);
      const a1 = this.projector.gridToScreen(0, r1);
      const f0 = this.projector.gridToScreen(0.18, r0);
      const f1 = this.projector.gridToScreen(0.18, r1);
      const fill = i % 2 === 0 ? '#dc2626' : '#fffbeb';
      ctx.beginPath();
      ctx.moveTo(a0.x, a0.y - 72 * scale);
      ctx.lineTo(a1.x, a1.y - 72 * scale);
      ctx.lineTo(f1.x, f1.y - 64 * scale);
      ctx.lineTo(f0.x, f0.y - 64 * scale);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = Math.max(0.8, 1.1 * scale);
      ctx.stroke();
    }

    // Sleek framed espresso & gold signboard centered above awning with true upright isometric shear
    const signA = this.projector.gridToScreen(0, doorRow + 1.2);
    const signB = this.projector.gridToScreen(0, doorRow - 0.2);
    const signBot = 74 * scale;
    const signTop = 88 * scale;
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
    ctx.fillText(text, 0, 0);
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
