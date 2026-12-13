import { IBranchService } from '../core/interfaces/IBranchServices';
import { IGridMap } from '../core/interfaces/IGridMap';
import { IIsometricProjector } from '../core/interfaces/IServices';
import { BranchId } from '../core/types/DomainModels';
import { IsoDrawHelpers } from './IsoDrawHelpers';

interface ExteriorPalette {
  readonly bgTop: string;
  readonly bgMid: string;
  readonly bgBot: string;
  readonly roadFill: string;
  readonly roadStroke: string;
  readonly sidewalkFill: string;
  readonly sidewalkStroke: string;
  readonly patioFill: string;
  readonly patioStroke: string;
  readonly plazaFill: string;
}

const EXTERIOR_PALETTES: Record<BranchId, ExteriorPalette> = {
  shop_bistro: {
    bgTop: '#9bd86c',
    bgMid: '#85c858',
    bgBot: '#6eb447',
    roadFill: '#646d7a',
    roadStroke: '#4d5561',
    sidewalkFill: '#e6d5c3',
    sidewalkStroke: '#bfa891',
    patioFill: '#edd9c7',
    patioStroke: '#c5aa92',
    plazaFill: '#e2d5c7',
  },
  shop_trattoria: {
    bgTop: '#f3dfb9',
    bgMid: '#e8cb99',
    bgBot: '#d9b57d',
    roadFill: '#78716c',
    roadStroke: '#57534e',
    sidewalkFill: '#fef3c7',
    sidewalkStroke: '#d6b68c',
    patioFill: '#fde8cd',
    patioStroke: '#d4a373',
    plazaFill: '#fef3c7',
  },
  shop_sakura: {
    bgTop: '#b8e6b4',
    bgMid: '#94d396',
    bgBot: '#73ba7d',
    roadFill: '#525b66',
    roadStroke: '#3c434d',
    sidewalkFill: '#f2e8dc',
    sidewalkStroke: '#c7b29c',
    patioFill: '#f5ebe0',
    patioStroke: '#c7aa90',
    plazaFill: '#f2e8dc',
  },
};

/**
 * Renders branch-aware 2:1 isometric exteriors:
 * - Corner Bistro: sunlit green town square
 * - Coastal Italian Trattoria: Mediterranean turquoise sea, sailboats, limestone promenade & palms
 * - Sakura Sushi & Matcha House: cherry blossom trees, falling petals, stone lanterns & Kyoto machiya
 */
export class ExteriorRenderer {
  private readonly gridMap: IGridMap;
  private readonly projector: IIsometricProjector;
  private readonly branchService: IBranchService;

  constructor(gridMap: IGridMap, projector: IIsometricProjector, branchService: IBranchService) {
    this.gridMap = gridMap;
    this.projector = projector;
    this.branchService = branchService;
  }

  public renderBackground(ctx: CanvasRenderingContext2D, width: number, height: number, timeSec: number): void {
    const branchId = this.branchService.activeBranchId;
    const palette = EXTERIOR_PALETTES[branchId];
    const { cols, rows } = this.gridMap;
    const scale = this.projector.tileWidth / 96;

    this.drawBackdropGround(ctx, width, height, scale, palette);
    if (branchId === 'shop_trattoria') {
      this.drawMediterraneanSea(ctx, timeSec, scale);
    }
    this.drawRoadsAndPatio(ctx, scale, palette);
    this.drawAcrossStreetBuildings(ctx, scale, branchId);
    this.drawUpperAndFarNature(ctx, timeSec, scale, branchId);
    this.drawLightFixtureAt(ctx, -4.55, -0.4, timeSec, scale, branchId);
    this.drawLightFixtureAt(ctx, 1.8, -4.55, timeSec, scale, branchId);
    this.drawBackLeftPatioProps(ctx, scale);
    this.drawPassingVehicles(ctx, timeSec, scale, branchId);

    const colLoop = cols + 8;
    const p2Col = colLoop - ((timeSec * 0.5 + 3) % colLoop) - 1.5;
    this.drawPedestrian(ctx, p2Col, -1.05, '#0ea5e9', '#1e293b', timeSec + 1.2, scale);

    const rowLoop = rows + 8;
    const p1Row = ((timeSec * 0.55) % rowLoop) - 1.5;
    if (p1Row < rows) {
      this.drawPedestrian(ctx, -1.05, p1Row, '#f43f5e', '#451a03', timeSec, scale);
    }
  }

  public renderForeground(ctx: CanvasRenderingContext2D, width: number, timeSec: number): void {
    const branchId = this.branchService.activeBranchId;
    const { cols, rows } = this.gridMap;
    const scale = this.projector.tileWidth / 96;
    const sway = Math.sin(timeSec * 1.6) * 1.4 * scale;

    const flLoop = cols + 5;
    const fl1 = ((timeSec * 0.62 + 1.2) % flLoop) - 1.8;
    const fl2 = flLoop - ((timeSec * 0.5 + 3.4) % flLoop) - 1.8;
    this.drawPedestrian(ctx, fl1, rows + 1.56, '#3b82f6', '#451a03', timeSec, scale);
    this.drawPedestrian(ctx, fl2, rows + 1.74, '#ec4899', '#92400e', timeSec + 0.7, scale);

    const frLoop = rows + 5;
    const fr1 = ((timeSec * 0.56 + 0.5) % frLoop) - 1.8;
    const fr2 = frLoop - ((timeSec * 0.48 + 2.8) % frLoop) - 1.8;
    this.drawPedestrian(ctx, cols + 1.56, fr1, '#10b981', '#1e293b', timeSec + 1.1, scale);
    this.drawPedestrian(ctx, cols + 1.74, fr2, '#f59e0b', '#78350f', timeSec + 1.9, scale);

    this.drawFrontPatioProps(ctx, scale);
    this.drawPlanterTreeAt(ctx, -0.75, rows + 2.1, timeSec, scale, branchId);
    this.drawPlanterTreeAt(ctx, cols + 2.1, 0.55, timeSec, scale, branchId);

    const frontLamps: readonly [number, number][] = [
      [0.45, rows + 2.25],
      [cols + 2.25, rows * 0.52],
    ];
    for (const [col, row] of frontLamps) {
      this.drawLightFixtureAt(ctx, col, row, timeSec, scale, branchId);
    }

    this.drawOuterLandscaping(ctx, timeSec, sway, scale, branchId);

    if (branchId === 'shop_sakura') {
      this.drawFallingSakuraPetals(ctx, width, timeSec, scale);
    }
  }

  private drawBackdropGround(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    scale: number,
    palette: ExteriorPalette,
  ): void {
    const grad = ctx.createLinearGradient(0, 0, width * 0.7, height);
    grad.addColorStop(0, palette.bgTop);
    grad.addColorStop(0.55, palette.bgMid);
    grad.addColorStop(1, palette.bgBot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    const stripeW = Math.max(24, 42 * scale);
    for (let x = -height; x < width + height; x += stripeW * 2) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + stripeW, 0);
      ctx.lineTo(x + stripeW - height * 0.7, height);
      ctx.lineTo(x - height * 0.7, height);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  private drawMediterraneanSea(ctx: CanvasRenderingContext2D, timeSec: number, scale: number): void {
    const { cols, rows } = this.gridMap;
    const seaExtent = Math.max(cols, rows) + 18;

    this.drawIsoStrip(ctx, -18, seaExtent, rows + 2.5, seaExtent, '#0ea5b8', '#0284c7');
    this.drawIsoStrip(ctx, cols + 2.5, seaExtent, -18, rows + 2.5, '#0891b2', '#0369a1');
    this.drawIsoStrip(ctx, -18, cols + 2.75, rows + 2.45, rows + 2.75, '#f5e6cf', '#b08968');
    this.drawIsoStrip(ctx, cols + 2.45, cols + 2.75, -18, rows + 2.45, '#f5e6cf', '#b08968');

    ctx.save();
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
    ctx.lineWidth = Math.max(1.5, 2 * scale);
    for (let i = 0; i < 6; i += 1) {
      const waveShift = Math.sin(timeSec * 1.4 + i) * 0.25;
      const a = this.projector.gridToScreen(-3 + i * 2.4 + waveShift, rows + 3.6 + (i % 2) * 1.3);
      const b = this.projector.gridToScreen(-1.7 + i * 2.4 + waveShift, rows + 3.6 + (i % 2) * 1.3);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo((a.x + b.x) * 0.5, a.y - 3 * scale, b.x, b.y);
      ctx.stroke();
    }

    const boat1Col = ((timeSec * 0.35) % (cols + 8)) - 2;
    this.drawSailboat(ctx, boat1Col, rows + 4.3, timeSec, scale, '#ffffff', '#ef4444');
    const boat2Row = ((timeSec * 0.28 + 3) % (rows + 8)) - 2;
    this.drawSailboat(ctx, cols + 4.4, boat2Row, timeSec + 1.4, scale, '#fef3c7', '#2563eb');
    ctx.restore();
  }

  private drawSailboat(
    ctx: CanvasRenderingContext2D,
    col: number,
    row: number,
    timeSec: number,
    scale: number,
    hullColor: string,
    sailAccent: string,
  ): void {
    const p = this.projector.gridToScreen(col, row);
    const bob = Math.sin(timeSec * 2.4) * 2.2 * scale;
    ctx.save();
    ctx.translate(p.x, p.y + bob);
    ctx.scale(scale, scale);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 3, 22, 8, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = hullColor;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-17, -2);
    ctx.lineTo(17, -2);
    ctx.lineTo(11, 5);
    ctx.lineTo(-11, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.lineTo(0, -28);
    ctx.stroke();

    ctx.fillStyle = sailAccent;
    ctx.beginPath();
    ctx.moveTo(1, -27);
    ctx.lineTo(14, -6);
    ctx.lineTo(1, -5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawRoadsAndPatio(ctx: CanvasRenderingContext2D, scale: number, palette: ExteriorPalette): void {
    const { cols, rows } = this.gridMap;
    const roadExtent = Math.max(cols, rows) + 18;

    this.drawIsoStrip(ctx, -18, roadExtent, -4.15, -1.65, palette.roadFill, palette.roadStroke);
    this.drawIsoStrip(ctx, -4.15, -1.65, -18, roadExtent, palette.roadFill, palette.roadStroke);
    this.drawIsoStrip(ctx, -4.15, -1.65, -4.15, -1.65, palette.roadFill, palette.roadFill);

    this.drawIsoStrip(ctx, -18, roadExtent, -5.05, -4.15, palette.sidewalkFill, palette.sidewalkStroke);
    this.drawIsoStrip(ctx, -5.05, -4.15, -18, roadExtent, palette.sidewalkFill, palette.sidewalkStroke);

    this.drawLaneDash(ctx, -18, -2.9, -4.5, -2.9, scale);
    this.drawLaneDash(ctx, -1.3, -2.9, roadExtent, -2.9, scale);
    this.drawLaneDash(ctx, -2.9, -18, -2.9, -4.5, scale);
    this.drawLaneDash(ctx, -2.9, -1.3, -2.9, roadExtent, scale);

    this.drawCrosswalk(ctx, -1.5, -3.85, -1.5, -1.95, true, scale);
    this.drawCrosswalk(ctx, -3.85, -1.5, -1.95, -1.5, false, scale);

    this.drawIsoStrip(ctx, -1.65, cols + 2.45, rows + 1.35, rows + 2.45, palette.sidewalkFill, palette.sidewalkStroke);
    this.drawIsoStrip(ctx, cols + 1.35, cols + 2.45, -1.65, rows + 1.35, palette.sidewalkFill, palette.sidewalkStroke);
    this.drawIsoStrip(ctx, -1.65, cols + 1.35, -1.65, rows + 1.35, palette.patioFill, palette.patioStroke);

    ctx.save();
    ctx.strokeStyle = 'rgba(186, 140, 114, 0.24)';
    ctx.lineWidth = 1;
    for (let c = -1; c <= cols + 2; c += 0.7) {
      const a = this.projector.gridToScreen(c, -1.65);
      const b = this.projector.gridToScreen(c, rows + 2.45);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    for (let r = -1; r <= rows + 2; r += 0.7) {
      const a = this.projector.gridToScreen(-1.65, r);
      const b = this.projector.gridToScreen(cols + 2.45, r);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawAcrossStreetBuildings(ctx: CanvasRenderingContext2D, scale: number, branchId: BranchId): void {
    const { cols } = this.gridMap;

    if (branchId === 'shop_sakura') {
      this.drawShopfrontBuilding(ctx, 0.2, -6.3, '#f5ebe0', '#d6bfa8', '#1e293b', '#dc2626', scale, true);
      this.drawShopfrontBuilding(ctx, 3.6, -6.3, '#fef3c7', '#e7d5bc', '#0f172a', '#be123c', scale, true);
      this.drawShopfrontBuilding(ctx, cols + 0.9, -6.3, '#e2e8f0', '#cbd5e1', '#334155', '#0f766e', scale, true);
      this.drawShopfrontBuilding(ctx, -6.3, 0.4, '#f5ebe0', '#d6bfa8', '#1e293b', '#e11d48', scale, true);
      this.drawShopfrontBuilding(ctx, -6.3, 3.7, '#fdf2f8', '#fbcfe8', '#334155', '#db2777', scale, true);
      return;
    }

    if (branchId === 'shop_trattoria') {
      this.drawShopfrontBuilding(ctx, 0.2, -6.3, '#ffedd5', '#fed7aa', '#c2410c', '#0284c7', scale, false);
      this.drawShopfrontBuilding(ctx, 3.6, -6.3, '#fef9c3', '#fde68a', '#b45309', '#ea580c', scale, false);
      this.drawShopfrontBuilding(ctx, cols + 0.9, -6.3, '#fff7ed', '#ffedd5', '#9a3412', '#16a34a', scale, false);
      this.drawShopfrontBuilding(ctx, -6.3, 0.4, '#ffe4e6', '#fecdd3', '#c2410c', '#0ea5e9', scale, false);
      this.drawShopfrontBuilding(ctx, -6.3, 3.7, '#fef3c7', '#fde68a', '#b45309', '#dc2626', scale, false);
      return;
    }

    this.drawShopfrontBuilding(ctx, 0.2, -6.3, '#fef3c7', '#e7c6a5', '#c2410c', '#dc2626', scale, false);
    this.drawShopfrontBuilding(ctx, 3.6, -6.3, '#d1fae5', '#a7f3d0', '#047857', '#16a34a', scale, false);
    this.drawShopfrontBuilding(ctx, cols + 0.9, -6.3, '#ffedd5', '#fed7aa', '#9a3412', '#2563eb', scale, false);
    this.drawShopfrontBuilding(ctx, -6.3, 0.4, '#ede9fe', '#ddd6fe', '#6d28d9', '#ec4899', scale, false);
    this.drawShopfrontBuilding(ctx, -6.3, 3.7, '#e0f2fe', '#bae6fd', '#0369a1', '#f59e0b', scale, false);
  }

  private drawShopfrontBuilding(
    ctx: CanvasRenderingContext2D,
    col: number,
    row: number,
    topColor: string,
    wallLeft: string,
    roofTrim: string,
    awningColor: string,
    scale: number,
    japaneseStyle: boolean,
  ): void {
    const p = this.projector.gridToScreen(col, row);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(scale, scale);

    const w = 68;
    const d = 34;
    const h = 48;
    IsoDrawHelpers.drawIsoBox(ctx, { x: 0, y: 0 }, w, d, h, topColor, wallLeft, '#f5ebe0', '#5c3a21');
    IsoDrawHelpers.drawIsoBox(ctx, { x: 0, y: -h }, w + 8, d + 4, 7, roofTrim, roofTrim, '#1e293b', '#0f172a');

    const windowFill = japaneseStyle ? '#fef3c7' : '#bae6fd';
    IsoDrawHelpers.drawLeftFaceQuad(ctx, { x: 0, y: 0 }, w, d, 0.22, 0.78, 27, 41, windowFill, '#ffffff', 1.4);
    IsoDrawHelpers.drawLeftFaceQuad(ctx, { x: 0, y: 0 }, w, d, 0.2, 0.8, 17, 24, awningColor, '#78350f', 1.2);
    IsoDrawHelpers.drawLeftFaceQuad(ctx, { x: 0, y: 0 }, w, d, 0.34, 0.66, 0, 17, '#9a5b32', '#5c3a21', 1.2);

    IsoDrawHelpers.drawRightFaceQuad(ctx, { x: 0, y: 0 }, w, d, 0.22, 0.78, 27, 41, windowFill, '#ffffff', 1.4);
    IsoDrawHelpers.drawRightFaceQuad(ctx, { x: 0, y: 0 }, w, d, 0.2, 0.8, 17, 24, '#fffbeb', '#78350f', 1.2);
    IsoDrawHelpers.drawRightFaceQuad(ctx, { x: 0, y: 0 }, w, d, 0.34, 0.66, 0, 17, '#d97706', '#5c3a21', 1.2);
    ctx.restore();
  }

  private drawUpperAndFarNature(
    ctx: CanvasRenderingContext2D,
    timeSec: number,
    scale: number,
    branchId: BranchId,
  ): void {
    const { cols, rows } = this.gridMap;
    const sway = Math.sin(timeSec * 1.6) * 1.4 * scale;

    this.drawFlowerBush(ctx, -5.2, -4.9, branchId === 'shop_sakura' ? '#f9a8d4' : '#f472b6', scale);
    this.drawFlowerBush(ctx, 1.5, -5.1, '#fbbf24', scale);
    this.drawFlowerBush(ctx, cols + 1.8, -5.0, branchId === 'shop_sakura' ? '#f472b6' : '#fb7185', scale);
    this.drawFlowerBush(ctx, -5.1, 2.2, '#f472b6', scale);
    this.drawFlowerBush(ctx, -5.1, rows - 0.3, '#a855f7', scale);

    this.drawBranchTree(ctx, -5.2, -5.9, sway, scale, branchId);
  }

  private drawBackLeftPatioProps(ctx: CanvasRenderingContext2D, scale: number): void {
    const { rows } = this.gridMap;
    const doorRow = this.gridMap.entranceTile.row;

    this.drawIsoBench(ctx, -0.95, Math.min(rows - 0.35, doorRow + 1.75), scale, 'backLeft');

    const signP = this.projector.gridToScreen(-0.55, doorRow - 0.35);
    ctx.save();
    ctx.translate(signP.x, signP.y);
    ctx.scale(scale, scale);
    ctx.fillStyle = 'rgba(42, 26, 14, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 10, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-8, -20, 16, 20, 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-4, -14);
    ctx.lineTo(4, -14);
    ctx.moveTo(-4, -9);
    ctx.lineTo(3, -9);
    ctx.stroke();
    ctx.restore();
  }

  private drawFrontPatioProps(ctx: CanvasRenderingContext2D, scale: number): void {
    const { cols, rows } = this.gridMap;
    this.drawIsoBench(ctx, Math.max(1.2, cols * 0.24), rows + 0.68, scale, 'frontLeft');
    this.drawIsoBench(ctx, Math.min(cols - 0.9, cols * 0.72), rows + 0.68, scale, 'frontLeft');
    this.drawIsoBench(ctx, cols + 0.68, Math.min(rows - 0.9, rows * 0.72), scale, 'frontRight');

    this.drawPatioFlowerBox(ctx, cols + 0.62, rows * 0.22, scale, '#f472b6');
    this.drawPatioFlowerBox(ctx, cols + 0.62, rows * 0.44, scale, '#fbbf24');
  }

  private drawOuterLandscaping(
    ctx: CanvasRenderingContext2D,
    timeSec: number,
    sway: number,
    scale: number,
    branchId: BranchId,
  ): void {
    const { cols, rows } = this.gridMap;
    const palette = EXTERIOR_PALETTES[branchId];

    if (branchId !== 'shop_trattoria') {
      const plazaP = this.projector.gridToScreen(cols + 3.8, rows + 3.6);
      ctx.save();
      ctx.translate(plazaP.x, plazaP.y);
      ctx.scale(scale, scale);
      IsoDrawHelpers.drawDiamond(ctx, { x: 0, y: 0 }, 94, 47, palette.plazaFill, '#b89f87', 1.6);
      IsoDrawHelpers.drawIsoBox(ctx, { x: 0, y: 0 }, 42, 21, 10, '#f1f5f9', '#cbd5e1', '#94a3b8');
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.ellipse(0, -10, 15, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      const bob = Math.sin(timeSec * 6) * 2;
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.quadraticCurveTo(-6, -24 + bob, -9, -11);
      ctx.moveTo(0, -12);
      ctx.quadraticCurveTo(6, -24 + bob, 9, -11);
      ctx.stroke();
      ctx.restore();
    }

    if (branchId === 'shop_trattoria') {
      this.drawFlowerBush(ctx, 1.2, rows + 2.2, '#fb7185', scale);
      this.drawFlowerBush(ctx, cols + 2.2, 0.4, '#fbbf24', scale);
      this.drawBranchTree(ctx, -2.5, rows + 2.1, sway, scale, branchId);
      this.drawBranchTree(ctx, cols + 2.1, rows - 0.5, -sway, scale, branchId);
      return;
    }

    this.drawFlowerBush(ctx, 1.2, rows + 3.2, '#f472b6', scale);
    this.drawFlowerBush(ctx, cols + 3.1, rows + 2.2, '#fbbf24', scale);
    this.drawFlowerBush(ctx, cols + 3.4, 0.4, '#fb7185', scale);
    this.drawBranchTree(ctx, -3.1, rows + 3.6, sway, scale, branchId);
    this.drawBranchTree(ctx, 1.9, rows + 4.4, -sway, scale, branchId);
    this.drawBranchTree(ctx, cols + 4.5, 2.3, -sway, scale, branchId);
  }

  private drawPlanterTreeAt(
    ctx: CanvasRenderingContext2D,
    col: number,
    row: number,
    timeSec: number,
    scale: number,
    branchId: BranchId,
  ): void {
    const sway = Math.sin(timeSec * 1.5) * 1.2 * scale;
    const p = this.projector.gridToScreen(col, row);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(scale, scale);

    IsoDrawHelpers.drawIsoBox(ctx, { x: 0, y: 0 }, 34, 17, 11, '#f5ebe0', '#d6c8ba', '#bfa996', '#785a40');
    IsoDrawHelpers.drawDiamond(ctx, { x: 0, y: -11 }, 24, 12, '#784829');

    if (branchId === 'shop_trattoria') {
      this.drawPalmGraphic(ctx, sway, -11);
    } else if (branchId === 'shop_sakura') {
      this.drawCanopyGraphic(ctx, sway, -11, ['#f472b6', '#f9a8d4', '#fbcfe8'], '#be185d');
    } else {
      this.drawCanopyGraphic(ctx, sway, -11, ['#3c9d4e', '#348c44', '#4bb55d'], '#256b32');
    }
    ctx.restore();
  }

  private drawBranchTree(
    ctx: CanvasRenderingContext2D,
    col: number,
    row: number,
    sway: number,
    scale: number,
    branchId: BranchId,
  ): void {
    const p = this.projector.gridToScreen(col, row);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(scale, scale);

    ctx.fillStyle = 'rgba(30, 58, 26, 0.22)';
    ctx.beginPath();
    ctx.ellipse(6, 4, 22, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    if (branchId === 'shop_trattoria') {
      this.drawPalmGraphic(ctx, sway, 0);
    } else if (branchId === 'shop_sakura') {
      this.drawCanopyGraphic(ctx, sway, 0, ['#f472b6', '#f9a8d4', '#fbcfe8'], '#be185d');
    } else {
      this.drawCanopyGraphic(ctx, sway, 0, ['#3c9d4e', '#348c44', '#4bb55d'], '#256b32');
    }
    ctx.restore();
  }

  private drawCanopyGraphic(
    ctx: CanvasRenderingContext2D,
    sway: number,
    baseY: number,
    colors: readonly [string, string, string],
    stroke: string,
  ): void {
    ctx.fillStyle = '#7c4d2b';
    ctx.strokeStyle = '#4a2e1b';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-4.5, baseY - 26, 9, 27, 2);
    ctx.fill();
    ctx.stroke();

    const puffs: readonly [number, number, number, string][] = [
      [-11 + sway, baseY - 34, 14, colors[0]],
      [11 + sway, baseY - 32, 13, colors[1]],
      [sway, baseY - 45, 18, colors[2]],
    ];
    for (const [cx, cy, r, color] of puffs) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }

  private drawPalmGraphic(ctx: CanvasRenderingContext2D, sway: number, baseY: number): void {
    ctx.strokeStyle = '#8b5a2b';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, baseY);
    ctx.quadraticCurveTo(4 + sway * 0.4, baseY - 22, 1 + sway, baseY - 42);
    ctx.stroke();

    const topX = 1 + sway;
    const topY = baseY - 42;
    const fronds: readonly [number, number][] = [
      [-22, -10],
      [-18, 6],
      [-5, 13],
      [22, -8],
      [18, 7],
      [3, -15],
    ];
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = 4.2;
    for (const [dx, dy] of fronds) {
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.quadraticCurveTo(topX + dx * 0.55, topY + dy * 0.25 - 6, topX + dx, topY + dy);
      ctx.stroke();
    }
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.arc(topX - 2.5, topY + 2, 2.8, 0, Math.PI * 2);
    ctx.arc(topX + 2.5, topY + 2, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawFallingSakuraPetals(
    ctx: CanvasRenderingContext2D,
    width: number,
    timeSec: number,
    scale: number,
  ): void {
    ctx.save();
    for (let i = 0; i < 16; i += 1) {
      const px = ((i * 117 + timeSec * (26 + (i % 4) * 7)) % (width + 60)) - 30;
      const py = ((i * 83 + timeSec * (34 + (i % 3) * 9)) % 680) + 20;
      const rot = timeSec * 1.4 + i;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(249, 168, 212, 0.85)' : 'rgba(251, 207, 232, 0.9)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.5 * scale, 2.4 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  private drawIsoBench(
    ctx: CanvasRenderingContext2D,
    col: number,
    row: number,
    scale: number,
    orientation: 'frontLeft' | 'frontRight' | 'backLeft',
  ): void {
    const p = this.projector.gridToScreen(col, row);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(scale, scale);

    ctx.fillStyle = 'rgba(42, 26, 14, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 3, 22, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    if (orientation === 'frontLeft') {
      IsoDrawHelpers.drawIsoPrism(ctx, -9, -4.5, 1.6, 5.2, 5, '#334155', '#1e293b', '#0f172a', '#0f172a');
      IsoDrawHelpers.drawIsoPrism(ctx, 9, 4.5, 1.6, 5.2, 5, '#334155', '#1e293b', '#0f172a', '#0f172a');
      IsoDrawHelpers.drawIsoPrism(ctx, 0, -5, 14, 5.5, 3.5, '#e59838', '#c26d18', '#9a4e12', '#451a03');
      IsoDrawHelpers.drawIsoPrism(ctx, 3.8, -10.4, 14, 1.6, 8, '#d97706', '#b45309', '#78350f', '#451a03');
    } else if (orientation === 'frontRight') {
      IsoDrawHelpers.drawIsoPrism(ctx, 9, -4.5, 5.2, 1.6, 5, '#334155', '#1e293b', '#0f172a', '#0f172a');
      IsoDrawHelpers.drawIsoPrism(ctx, -9, 4.5, 5.2, 1.6, 5, '#334155', '#1e293b', '#0f172a', '#0f172a');
      IsoDrawHelpers.drawIsoPrism(ctx, 0, -5, 5.5, 14, 3.5, '#e59838', '#c26d18', '#9a4e12', '#451a03');
      IsoDrawHelpers.drawIsoPrism(ctx, -3.8, -10.4, 1.6, 14, 8, '#d97706', '#b45309', '#78350f', '#451a03');
    } else {
      IsoDrawHelpers.drawIsoPrism(ctx, 9, -4.5, 5.2, 1.6, 5, '#334155', '#1e293b', '#0f172a', '#0f172a');
      IsoDrawHelpers.drawIsoPrism(ctx, -9, 4.5, 5.2, 1.6, 5, '#334155', '#1e293b', '#0f172a', '#0f172a');
      IsoDrawHelpers.drawIsoPrism(ctx, 0, -5, 5.5, 14, 3.5, '#e59838', '#c26d18', '#9a4e12', '#451a03');
      IsoDrawHelpers.drawIsoPrism(ctx, 3.8, -6.6, 1.6, 14, 8, '#d97706', '#b45309', '#78350f', '#451a03');
    }

    ctx.restore();
  }

  private drawPatioFlowerBox(
    ctx: CanvasRenderingContext2D,
    col: number,
    row: number,
    scale: number,
    flowerColor: string,
  ): void {
    const p = this.projector.gridToScreen(col, row);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(scale, scale);

    IsoDrawHelpers.drawIsoPrism(ctx, 0, 0, 4.2, 10.5, 8, '#f5ebe0', '#d6a87c', '#b07d4f', '#5c3a21');
    IsoDrawHelpers.drawIsoPrism(ctx, 0, -8, 3.0, 9.0, 0.8, '#6b3e26', '#6b3e26', '#6b3e26', '#4a2a18');

    for (const t of [-3, -1, 1, 3]) {
      const dx = -t * 2;
      const dy = t - 10;
      ctx.fillStyle = '#2d936c';
      ctx.beginPath();
      ctx.arc(dx, dy + 1.5, 4.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = flowerColor;
      ctx.beginPath();
      ctx.arc(dx - 1.4, dy - 1.2, 2.3, 0, Math.PI * 2);
      ctx.arc(dx + 1.5, dy - 0.5, 2.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(dx, dy - 0.8, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawLightFixtureAt(
    ctx: CanvasRenderingContext2D,
    col: number,
    row: number,
    timeSec: number,
    scale: number,
    branchId: BranchId,
  ): void {
    const p = this.projector.gridToScreen(col, row);
    if (branchId === 'shop_sakura') {
      this.drawJapaneseLantern(ctx, p.x, p.y, timeSec, scale, col);
    } else {
      this.drawLampGraphicAtScreen(ctx, p.x, p.y, timeSec, scale, col);
    }
  }

  private drawJapaneseLantern(
    ctx: CanvasRenderingContext2D,
    screenX: number,
    screenY: number,
    timeSec: number,
    scale: number,
    phase: number,
  ): void {
    ctx.save();
    ctx.translate(screenX, screenY);
    ctx.scale(scale, scale);

    ctx.fillStyle = 'rgba(30, 35, 42, 0.24)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 10, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#94a3b8';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-7, -6, 14, 6, 2);
    ctx.roundRect(-3.5, -24, 7, 18, 1.5);
    ctx.fill();
    ctx.stroke();

    const glow = 0.26 + Math.sin(timeSec * 2.4 + phase) * 0.05;
    ctx.fillStyle = `rgba(251, 191, 36, ${glow.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(0, -30, 14, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fde68a';
    ctx.strokeStyle = '#78350f';
    ctx.beginPath();
    ctx.roundRect(-6.5, -37, 13, 13, 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    ctx.strokeStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(-12, -37);
    ctx.lineTo(12, -37);
    ctx.lineTo(0, -45);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawLampGraphicAtScreen(
    ctx: CanvasRenderingContext2D,
    screenX: number,
    screenY: number,
    timeSec: number,
    scale: number,
    phase = 0,
  ): void {
    ctx.save();
    ctx.translate(screenX, screenY);
    ctx.scale(scale, scale);

    ctx.fillStyle = 'rgba(30, 35, 42, 0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 7, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -44);
    ctx.stroke();

    const glow = 0.18 + Math.sin(timeSec * 2.5 + phase) * 0.04;
    ctx.fillStyle = `rgba(254, 240, 138, ${glow.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(0, -47, 13, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-4.5, -52, 9, 9, 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawPedestrian(
    ctx: CanvasRenderingContext2D,
    col: number,
    row: number,
    shirtColor: string,
    hairColor: string,
    timeSec: number,
    scale: number,
  ): void {
    const p = this.projector.gridToScreen(col, row);
    const stepBob = Math.abs(Math.sin(timeSec * 8)) * -2.2;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(scale, scale);

    ctx.fillStyle = 'rgba(20, 24, 30, 0.20)';
    ctx.beginPath();
    ctx.ellipse(0, 1, 7, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = shirtColor;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-5, -13 + stepBob, 10, 12, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fbd8be';
    ctx.beginPath();
    ctx.arc(0, -18 + stepBob, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = hairColor;
    ctx.beginPath();
    ctx.arc(0, -19.5 + stepBob, 6, Math.PI, 0);
    ctx.fill();
    ctx.restore();
  }

  private drawLaneDash(
    ctx: CanvasRenderingContext2D,
    c1: number,
    r1: number,
    c2: number,
    r2: number,
    scale: number,
  ): void {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 245, 210, 0.78)';
    ctx.lineWidth = Math.max(1.8, 3 * scale);
    ctx.setLineDash([16 * scale, 14 * scale]);
    const a = this.projector.gridToScreen(c1, r1);
    const b = this.projector.gridToScreen(c2, r2);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  }

  private drawCrosswalk(
    ctx: CanvasRenderingContext2D,
    c1: number,
    r1: number,
    c2: number,
    r2: number,
    vertical: boolean,
    scale: number,
  ): void {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.lineWidth = Math.max(2.2, 4 * scale);
    for (let i = 0; i < 4; i += 1) {
      const t = i / 3;
      const col = c1 + (c2 - c1) * t;
      const row = r1 + (r2 - r1) * t;
      const a = this.projector.gridToScreen(col, row);
      const b = vertical
        ? this.projector.gridToScreen(col + 0.55, row)
        : this.projector.gridToScreen(col, row + 0.55);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawIsoStrip(
    ctx: CanvasRenderingContext2D,
    colStart: number,
    colEnd: number,
    rowStart: number,
    rowEnd: number,
    fill: string,
    stroke: string,
  ): void {
    const a = this.projector.gridToScreen(colStart, rowStart);
    const b = this.projector.gridToScreen(colEnd, rowStart);
    const c = this.projector.gridToScreen(colEnd, rowEnd);
    const d = this.projector.gridToScreen(colStart, rowEnd);

    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  private drawPassingVehicles(
    ctx: CanvasRenderingContext2D,
    timeSec: number,
    scale: number,
    branchId: BranchId,
  ): void {
    const colLoop = this.gridMap.cols + 15;
    const rowLoop = this.gridMap.rows + 15;
    const body1 = branchId === 'shop_trattoria' ? '#ef4444' : branchId === 'shop_sakura' ? '#ec4899' : '#f472b6';
    const body2 = branchId === 'shop_trattoria' ? '#0ea5e9' : branchId === 'shop_sakura' ? '#ffffff' : '#38bdf8';

    const c1 = ((timeSec * 1.1) % colLoop) - 6;
    this.drawCuteCar(ctx, c1, -3.35, body1, '#fce7f3', scale);

    const c2 = colLoop - ((timeSec * 0.85 + 7) % colLoop) - 6;
    this.drawCuteCar(ctx, c2, -2.4, body2, '#e0f2fe', scale);

    const r1 = ((timeSec * 0.95 + 3) % rowLoop) - 6;
    this.drawCuteCar(ctx, -2.55, r1, '#fbbf24', '#fef3c7', scale);
  }

  private drawCuteCar(
    ctx: CanvasRenderingContext2D,
    col: number,
    row: number,
    bodyColor: string,
    roofColor: string,
    scale: number,
  ): void {
    const p = this.projector.gridToScreen(col, row);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(scale, scale);

    ctx.fillStyle = 'rgba(20, 24, 30, 0.24)';
    ctx.beginPath();
    ctx.ellipse(0, 5, 20, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = bodyColor;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-17, -12, 34, 15, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = roofColor;
    ctx.beginPath();
    ctx.roundRect(-9, -19, 18, 9, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(-8, 4, 3.6, 0, Math.PI * 2);
    ctx.arc(8, 4, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawFlowerBush(
    ctx: CanvasRenderingContext2D,
    col: number,
    row: number,
    petalColor: string,
    scale: number,
  ): void {
    const p = this.projector.gridToScreen(col, row);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(scale, scale);

    ctx.fillStyle = 'rgba(30, 58, 26, 0.18)';
    ctx.beginPath();
    ctx.ellipse(0, 3, 17, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#3ea353';
    ctx.strokeStyle = '#276d35';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(-7, -4, 8.5, 0, Math.PI * 2);
    ctx.arc(7, -4, 8.5, 0, Math.PI * 2);
    ctx.arc(0, -9, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = petalColor;
    for (const [dx, dy] of [
      [-6, -6],
      [5, -8],
      [0, -2],
    ]) {
      ctx.beginPath();
      ctx.arc(dx, dy, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
