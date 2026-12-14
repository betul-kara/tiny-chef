import { buildExteriorLayout, ExteriorSceneLayout } from '../data/ExteriorLayoutConfig';
import { TrafficController, TrafficVehicleState } from './TrafficController';
import { IBranchService } from '../core/interfaces/IBranchServices';
import { IGridMap } from '../core/interfaces/IGridMap';
import { IIsometricProjector } from '../core/interfaces/IServices';
import { ISpriteLoader } from '../core/interfaces/ISpriteLoader';
import { BranchId } from '../core/types/DomainModels';
import { CharacterAppearance } from '../entities/CustomerEntity';
import { CharacterRigRenderer } from './CharacterRigRenderer';
import { IsoDrawHelpers } from './IsoDrawHelpers';

const PEDESTRIAN_LOOKS: readonly CharacterAppearance[] = [
  {
    presetId: 'maya',
    gender: 'female',
    skinColor: '#fbd8be',
    hairColor: '#6d3b22',
    shirtColor: '#e76f51',
    pantsColor: '#475569',
    shoeColor: '#92400e',
    accentColor: '#fbbf24',
    hairStyle: 'waves',
  },
  {
    presetId: 'chloe',
    gender: 'female',
    skinColor: '#fde6d6',
    hairColor: '#d99b26',
    shirtColor: '#2a9d8f',
    pantsColor: '#f5ebe0',
    shoeColor: '#be185d',
    accentColor: '#f472b6',
    hairStyle: 'ponytail',
  },
  {
    presetId: 'leo',
    gender: 'male',
    skinColor: '#e9b38c',
    hairColor: '#1f2421',
    shirtColor: '#3b82f6',
    pantsColor: '#d4a373',
    shoeColor: '#f8fafc',
    accentColor: '#bae6fd',
    hairStyle: 'glasses',
  },
  {
    presetId: 'mert',
    gender: 'male',
    skinColor: '#d49a73',
    hairColor: '#231917',
    shirtColor: '#c2410c',
    pantsColor: '#1e3a8a',
    shoeColor: '#451a03',
    accentColor: '#f59e0b',
    hairStyle: 'beanie',
  },
];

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
    bgTop: '#96cf6e',
    bgMid: '#82be5b',
    bgBot: '#6fa94a',
    roadFill: '#67707d',
    roadStroke: '#4d5561',
    sidewalkFill: '#ecdcc8',
    sidewalkStroke: '#c2ab93',
    patioFill: '#f1dfcb',
    patioStroke: '#c7ad94',
    plazaFill: '#e8d7c3',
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
  private readonly spriteLoader: ISpriteLoader;
  private readonly traffic = new TrafficController();
  private grassPatternCache: { source: CanvasImageSource; pattern: CanvasPattern } | null = null;

  constructor(
    gridMap: IGridMap,
    projector: IIsometricProjector,
    branchService: IBranchService,
    spriteLoader: ISpriteLoader,
  ) {
    this.gridMap = gridMap;
    this.projector = projector;
    this.branchService = branchService;
    this.spriteLoader = spriteLoader;
  }

  public renderBackground(ctx: CanvasRenderingContext2D, width: number, height: number, timeSec: number): void {
    const branchId = this.branchService.activeBranchId;
    const palette = EXTERIOR_PALETTES[branchId];
    const { cols, rows } = this.gridMap;
    const scale = this.projector.tileWidth / 96;
    const layout = buildExteriorLayout(cols, rows);

    this.drawBackdropGround(ctx, width, height, scale, palette);
    if (branchId === 'shop_trattoria') {
      this.drawMediterraneanSea(ctx, timeSec, scale);
    }
    this.drawRoadsAndPatio(ctx, scale, palette, layout);
    this.drawAcrossStreetBuildings(ctx, scale, branchId, layout);
    this.drawUpperAndFarNature(ctx, timeSec, scale, branchId, layout);
    for (const lamp of layout.lamps.slice(0, 2)) {
      this.drawLightFixtureAt(ctx, lamp.col, lamp.row, timeSec, scale, branchId);
    }
    this.drawBackLeftPatioProps(ctx, scale);
    this.drawPassingVehicles(ctx, timeSec, scale, branchId);

    const colLoop = cols + 10;
    const p2Col = colLoop - ((timeSec * 0.5 + 3) % colLoop) - 4.2;
    this.drawPedestrian(ctx, p2Col, -4.45, 2, timeSec + 1.2, scale, -1, 0);

    const rowLoop = rows + 10;
    const p1Row = ((timeSec * 0.55) % rowLoop) - 4.2;
    this.drawPedestrian(ctx, -4.45, p1Row, 0, timeSec, scale, 0, 1);

    this.drawAmbientShopVisitors(ctx, timeSec, scale, layout);
  }

  public renderForeground(ctx: CanvasRenderingContext2D, width: number, timeSec: number): void {
    const branchId = this.branchService.activeBranchId;
    const { cols, rows } = this.gridMap;
    const scale = this.projector.tileWidth / 96;
    const sway = Math.sin(timeSec * 1.6) * 1.4 * scale;
    const layout = buildExteriorLayout(cols, rows);

    this.drawFrontPatioProps(ctx, scale, layout);

    const flLoop = cols + 5;
    const fl1 = ((timeSec * 0.62 + 1.2) % flLoop) - 1.8;
    const fl2 = flLoop - ((timeSec * 0.5 + 3.4) % flLoop) - 1.8;
    this.drawPedestrian(ctx, fl1, rows + 1.56, 3, timeSec, scale, 1, 0);
    this.drawPedestrian(ctx, fl2, rows + 1.74, 1, timeSec + 0.7, scale, -1, 0);

    const frLoop = rows + 5;
    const fr1 = ((timeSec * 0.56 + 0.5) % frLoop) - 1.8;
    const fr2 = frLoop - ((timeSec * 0.48 + 2.8) % frLoop) - 1.8;
    this.drawPedestrian(ctx, cols + 1.56, fr1, 0, timeSec + 1.1, scale, 0, 1);
    this.drawPedestrian(ctx, cols + 1.74, fr2, 2, timeSec + 1.9, scale, 0, -1);
    for (const pt of layout.planterTrees) {
      this.drawPlanterTreeAt(ctx, pt.col, pt.row, timeSec, scale, branchId);
    }

    for (const lamp of layout.lamps.slice(2)) {
      this.drawLightFixtureAt(ctx, lamp.col, lamp.row, timeSec, scale, branchId);
    }

    this.drawOuterLandscaping(ctx, timeSec, sway, scale, branchId, layout);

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

    const grassTex = this.spriteLoader.getMaterialTexture('tex_meadow_grass');
    if (grassTex) {
      if (!this.grassPatternCache || this.grassPatternCache.source !== grassTex) {
        const pattern = ctx.createPattern(grassTex, 'repeat');
        if (pattern) {
          this.grassPatternCache = { source: grassTex, pattern };
        }
      }
      if (this.grassPatternCache) {
        ctx.save();
        ctx.globalAlpha = 0.42;
        ctx.fillStyle = this.grassPatternCache.pattern;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }
    }

    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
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

  private drawRoadsAndPatio(
    ctx: CanvasRenderingContext2D,
    scale: number,
    palette: ExteriorPalette,
    layout: ExteriorSceneLayout,
  ): void {
    const { cols, rows } = this.gridMap;
    const roadExtent = Math.max(cols, rows) + 18;

    // Deeper cohesive stone shopfront plazas behind across-street sidewalks so large shops stay grounded
    this.drawIsoStrip(ctx, -1.65, roadExtent, -9.8, -5.05, palette.plazaFill, palette.sidewalkStroke);
    this.drawIsoStrip(ctx, -9.8, -5.05, -1.65, roadExtent, palette.plazaFill, palette.sidewalkStroke);
    for (const shop of layout.shops) {
      const w = 2.6;
      const h = 2.4;
      this.drawIsoStrip(ctx, shop.col - w * 0.5, shop.col + w * 0.5, shop.row - h * 0.45, shop.row + h * 0.45, palette.patioFill, palette.sidewalkStroke);
    }

    // Across-street sidewalks split cleanly at road intersection edges (never crossing asphalt!)
    this.drawIsoStrip(ctx, -18, -4.15, -5.05, -4.15, palette.sidewalkFill, palette.sidewalkStroke);
    this.drawIsoStrip(ctx, -1.65, roadExtent, -5.05, -4.15, palette.sidewalkFill, palette.sidewalkStroke);
    this.drawIsoStrip(ctx, -5.05, -4.15, -18, -4.15, palette.sidewalkFill, palette.sidewalkStroke);
    this.drawIsoStrip(ctx, -5.05, -4.15, -1.65, roadExtent, palette.sidewalkFill, palette.sidewalkStroke);

    // Asphalt streets + crisp intersection square drawn OVER everything else
    this.drawIsoStrip(ctx, -18, roadExtent, -4.15, -1.65, palette.roadFill, palette.roadStroke);
    this.drawIsoStrip(ctx, -4.15, -1.65, -18, roadExtent, palette.roadFill, palette.roadStroke);
    this.drawIsoStrip(ctx, -4.15, -1.65, -4.15, -1.65, palette.roadFill, palette.roadFill);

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

  private drawAcrossStreetBuildings(
    ctx: CanvasRenderingContext2D,
    scale: number,
    branchId: BranchId,
    layout: ExteriorSceneLayout,
  ): void {
    if (branchId === 'shop_bistro') {
      let drewAny = false;
      for (const shop of layout.shops) {
        if (this.drawShopSprite(ctx, shop.col, shop.row, shop.spriteId, shop.width, scale)) {
          drewAny = true;
        }
      }
      if (drewAny) return;
    }

    for (const shop of layout.shops) {
      this.drawShopfrontBuilding(ctx, shop.col, shop.row, '#fef3c7', '#e7c6a5', '#c2410c', '#dc2626', scale, false);
    }
  }

  private drawShopSprite(
    ctx: CanvasRenderingContext2D,
    col: number,
    row: number,
    spriteId: string,
    drawW: number,
    scale: number,
  ): boolean {
    const sprite = this.spriteLoader.getExteriorSprite(spriteId);
    if (!sprite) return false;
    const p = this.projector.gridToScreen(col, row);
    const sw = sprite instanceof HTMLImageElement ? sprite.naturalWidth : sprite.width;
    const sh = sprite instanceof HTMLImageElement ? sprite.naturalHeight : sprite.height;
    if (sw <= 0 || sh <= 0) return false;

    const drawH = drawW * (sh / sw);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(scale, scale);
    ctx.fillStyle = 'rgba(42, 26, 14, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 6, drawW * 0.46, drawW * 0.21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(sprite, -drawW * 0.5, 22 - drawH, drawW, drawH);
    ctx.restore();
    return true;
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
    layout: ExteriorSceneLayout,
  ): void {
    const sway = Math.sin(timeSec * 1.6) * 1.4 * scale;
    for (const bush of layout.flowerBushes.filter((b) => b.row < 0 || b.col < 0)) {
      this.drawFlowerBush(ctx, bush.col, bush.row, bush.color ?? '#f472b6', scale);
    }
    for (const tree of layout.trees.filter((t) => t.row < 0 && t.col < 0)) {
      this.drawBranchTree(ctx, tree.col, tree.row, sway, scale, branchId);
    }
    for (const tree of layout.trees.filter((t) => t.row < 0 && t.col >= 0)) {
      this.drawBranchTree(ctx, tree.col, tree.row, -sway, scale, branchId);
    }
  }

  private drawBackLeftPatioProps(ctx: CanvasRenderingContext2D, scale: number): void {
    const doorRow = this.gridMap.entranceTile.row;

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

  private drawFrontPatioProps(ctx: CanvasRenderingContext2D, scale: number, layout: ExteriorSceneLayout): void {
    for (const bench of layout.benches) {
      this.drawIsoBench(ctx, bench.col, bench.row, scale, bench.orientation);
    }
    for (const box of layout.flowerBoxes) {
      this.drawPatioFlowerBox(ctx, box.col, box.row, scale, box.color ?? '#f472b6');
    }
  }

  private drawOuterLandscaping(
    ctx: CanvasRenderingContext2D,
    timeSec: number,
    sway: number,
    scale: number,
    branchId: BranchId,
    layout: ExteriorSceneLayout,
  ): void {
    const palette = EXTERIOR_PALETTES[branchId];

    if (branchId !== 'shop_trattoria') {
      const plazaP = this.projector.gridToScreen(layout.fountainPos.col, layout.fountainPos.row);
      ctx.save();
      ctx.translate(plazaP.x, plazaP.y);
      ctx.scale(scale, scale);
      IsoDrawHelpers.drawDiamond(ctx, { x: 0, y: 0 }, 96, 48, palette.plazaFill, '#b89f87', 1.6);
      const fountainSprite = this.spriteLoader.getExteriorSprite('ext_plaza_fountain');
      if (fountainSprite) {
        const sw = fountainSprite instanceof HTMLImageElement ? fountainSprite.naturalWidth : fountainSprite.width;
        const sh = fountainSprite instanceof HTMLImageElement ? fountainSprite.naturalHeight : fountainSprite.height;
        const dw = 84;
        const dh = dw * (sh / Math.max(1, sw));
        ctx.drawImage(fountainSprite, -dw * 0.5, 18 - dh, dw, dh);
      } else {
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
      }
      ctx.restore();
    }

    for (const bush of layout.flowerBushes.filter((b) => b.row >= 0 && b.col >= 0)) {
      this.drawFlowerBush(ctx, bush.col, bush.row, bush.color ?? '#f472b6', scale);
    }
    for (const tree of layout.trees.filter((t) => t.row >= 0)) {
      this.drawBranchTree(ctx, tree.col, tree.row, sway, scale, branchId);
    }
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

    if (branchId === 'shop_bistro') {
      const sprite = this.spriteLoader.getExteriorSprite('ext_planter_tree');
      if (sprite) {
        const sw = sprite instanceof HTMLImageElement ? sprite.naturalWidth : sprite.width;
        const sh = sprite instanceof HTMLImageElement ? sprite.naturalHeight : sprite.height;
        const dw = 56;
        const dh = dw * (sh / Math.max(1, sw));
        ctx.fillStyle = 'rgba(30, 58, 26, 0.2)';
        ctx.beginPath();
        ctx.ellipse(2, 5, 22, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(sprite, -dw * 0.5, 10 - dh, dw, dh);
        ctx.restore();
        return;
      }
    }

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
    ctx.ellipse(4, 4, 26, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    if (branchId === 'shop_bistro') {
      const sprite = this.spriteLoader.getExteriorSprite('ext_tree');
      if (sprite) {
        const sw = sprite instanceof HTMLImageElement ? sprite.naturalWidth : sprite.width;
        const sh = sprite instanceof HTMLImageElement ? sprite.naturalHeight : sprite.height;
        const dw = 92;
        const dh = dw * (sh / Math.max(1, sw));
        ctx.drawImage(sprite, -dw * 0.5 + sway * 0.35, 8 - dh, dw, dh);
        ctx.restore();
        return;
      }
    }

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

    ctx.fillStyle = 'rgba(42, 26, 14, 0.20)';
    ctx.beginPath();
    ctx.ellipse(0, 3, 24, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    const benchSprite = this.spriteLoader.getExteriorSprite('ext_bench');
    if (benchSprite) {
      const sw = benchSprite instanceof HTMLImageElement ? benchSprite.naturalWidth : benchSprite.width;
      const sh = benchSprite instanceof HTMLImageElement ? benchSprite.naturalHeight : benchSprite.height;
      const dw = 54;
      const dh = dw * (sh / Math.max(1, sw));
      ctx.save();
      if (orientation === 'frontRight' || orientation === 'backLeft') {
        ctx.scale(-1, 1);
      }
      ctx.drawImage(benchSprite, -dw * 0.5, 11 - dh, dw, dh);
      ctx.restore();
      ctx.restore();
      return;
    }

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

    const sprite = this.spriteLoader.getExteriorSprite('ext_flower_box');
    if (sprite) {
      const sw = sprite instanceof HTMLImageElement ? sprite.naturalWidth : sprite.width;
      const sh = sprite instanceof HTMLImageElement ? sprite.naturalHeight : sprite.height;
      const dw = 46;
      const dh = dw * (sh / Math.max(1, sw));
      ctx.fillStyle = 'rgba(42, 26, 14, 0.16)';
      ctx.beginPath();
      ctx.ellipse(0, 3, 20, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(sprite, -dw * 0.5, 8 - dh, dw, dh);
      ctx.restore();
      return;
    }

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

    ctx.fillStyle = 'rgba(30, 35, 42, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 8.5, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    const lampSprite = this.spriteLoader.getExteriorSprite('ext_lamp');
    if (lampSprite) {
      const sw = lampSprite instanceof HTMLImageElement ? lampSprite.naturalWidth : lampSprite.width;
      const sh = lampSprite instanceof HTMLImageElement ? lampSprite.naturalHeight : lampSprite.height;
      const dw = 20;
      const dh = dw * (sh / Math.max(1, sw));
      const glow = 0.22 + Math.sin(timeSec * 2.5 + phase) * 0.05;
      ctx.fillStyle = `rgba(254, 240, 138, ${glow.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(0, 6 - dh * 0.78, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(lampSprite, -dw * 0.5, 6 - dh, dw, dh);
      ctx.restore();
      return;
    }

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
    lookIndex: number,
    timeSec: number,
    scale: number,
    walkDCol = 0,
    walkDRow = 1,
  ): void {
    const p = this.projector.gridToScreen(col, row);
    const look = PEDESTRIAN_LOOKS[lookIndex % PEDESTRIAN_LOOKS.length];
    const walkPhase = timeSec * 11 + lookIndex * 1.4;
    const isBackView = walkDCol + walkDRow < -0.15;
    const screenX: 1 | -1 = walkDCol - walkDRow >= 0 ? 1 : -1;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(scale * 0.80, scale * 0.80);
    CharacterRigRenderer.drawCharacter(ctx, { x: 0, y: 0 }, look, {
      isMoving: true,
      isSeated: false,
      isBackView,
      isEating: false,
      walkPhase,
      peekDir: screenX,
      carryingTray: false,
      drawShadow: true,
    });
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

  private drawAmbientShopVisitors(
    ctx: CanvasRenderingContext2D,
    timeSec: number,
    scale: number,
    layout: ExteriorSceneLayout,
  ): void {
    const trShop = layout.shops.find((s) => s.id === 'across_bakery_tr');
    if (trShop) {
      // 14s loop: approach along sidewalk -> turn into bakery doorway -> browse inside -> exit
      const cycle = ((timeSec + 2.0) % 14) / 14;
      let col = trShop.entryCol;
      let row = -4.55;
      let dCol = 1;
      let dRow = 0;
      let alpha = 1;
      if (cycle < 0.30) {
        col = trShop.entryCol - 2.6 + (cycle / 0.30) * 2.6;
        dCol = 1;
        dRow = 0;
      } else if (cycle < 0.42) {
        const k = (cycle - 0.30) / 0.12;
        row = -4.55 + k * (trShop.entryRow - -4.55);
        dCol = 0;
        dRow = -1;
        alpha = 1 - k * 0.9;
      } else if (cycle < 0.64) {
        alpha = 0;
      } else if (cycle < 0.76) {
        const k = (cycle - 0.64) / 0.12;
        row = trShop.entryRow + k * (-4.55 - trShop.entryRow);
        dCol = 0;
        dRow = 1;
        alpha = 0.1 + k * 0.9;
      } else {
        col = trShop.entryCol + ((cycle - 0.76) / 0.24) * 2.8;
        dCol = 1;
        dRow = 0;
      }
      if (alpha > 0.04) {
        ctx.save();
        ctx.globalAlpha = alpha;
        this.drawPedestrian(ctx, col, row, 1, timeSec, scale, dCol, dRow);
        ctx.restore();
      }
    }

    const tlShop = layout.shops.find((s) => s.id === 'across_florist_tl');
    if (tlShop) {
      const cycle = ((timeSec + 7.5) % 16) / 16;
      let col = -4.55;
      let row = tlShop.entryRow;
      let dCol = 0;
      let dRow = -1;
      let alpha = 1;
      if (cycle < 0.30) {
        row = tlShop.entryRow + 2.4 - (cycle / 0.30) * 2.4;
        dCol = 0;
        dRow = -1;
      } else if (cycle < 0.42) {
        const k = (cycle - 0.30) / 0.12;
        col = -4.55 + k * (tlShop.entryCol - -4.55);
        dCol = -1;
        dRow = 0;
        alpha = 1 - k * 0.9;
      } else if (cycle < 0.64) {
        alpha = 0;
      } else if (cycle < 0.76) {
        const k = (cycle - 0.64) / 0.12;
        col = tlShop.entryCol + k * (-4.55 - tlShop.entryCol);
        dCol = 1;
        dRow = 0;
        alpha = 0.1 + k * 0.9;
      } else {
        row = tlShop.entryRow - ((cycle - 0.76) / 0.24) * 2.4;
        dCol = 0;
        dRow = -1;
      }
      if (alpha > 0.04) {
        ctx.save();
        ctx.globalAlpha = alpha;
        this.drawPedestrian(ctx, col, row, 3, timeSec + 0.9, scale, dCol, dRow);
        ctx.restore();
      }
    }
  }

  private drawPassingVehicles(
    ctx: CanvasRenderingContext2D,
    timeSec: number,
    scale: number,
    branchId: BranchId,
  ): void {
    const { cols, rows } = this.gridMap;
    const vehicles = this.traffic.update(timeSec, cols, rows);

    // Painter's depth order (col + row) so overlapping lanes sort cleanly
    const sorted = [...vehicles].sort((a, b) => {
      const aDepth = a.axis === 'col' ? a.pos + a.laneOffset : a.laneOffset + a.pos;
      const bDepth = b.axis === 'col' ? b.pos + b.laneOffset : b.laneOffset + b.pos;
      return aDepth - bDepth;
    });

    for (const car of sorted) {
      const col = car.axis === 'col' ? car.pos : car.laneOffset;
      const row = car.axis === 'row' ? car.pos : car.laneOffset;
      void branchId;
      this.drawCuteCar(ctx, col, row, car, timeSec, scale);
    }
  }

  private drawCuteCar(
    ctx: CanvasRenderingContext2D,
    col: number,
    row: number,
    car: TrafficVehicleState,
    timeSec: number,
    scale: number,
  ): void {
    const p = this.projector.gridToScreen(col, row);

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(scale, scale);

    // Subtle moving exhaust puffs behind rear tailpipe
    if (car.speed > 0.25) {
      const backSignX = car.axis === 'col' ? -car.dir : car.dir;
      const backSignY = -car.dir * 0.5;
      for (let i = 0; i < 2; i += 1) {
        const life = (timeSec * 1.4 + car.seed + i * 0.5) % 1;
        const ex = backSignX * (26 + life * 16);
        const ey = -4 + backSignY * (10 + life * 8) - life * 5;
        ctx.fillStyle = `rgba(241, 245, 249, ${((1 - life) * 0.34).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(ex, ey, 2.5 + life * 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const carSprite = this.spriteLoader.getExteriorSprite(car.spriteId, car.colorVariant);
    if (carSprite) {
      const sw = carSprite instanceof HTMLImageElement ? carSprite.naturalWidth : carSprite.width;
      const sh = carSprite instanceof HTMLImageElement ? carSprite.naturalHeight : carSprite.height;
      const dw = 84;
      const dh = dw * (sh / Math.max(1, sw));
      const baseY = 8;

      ctx.save();
      if (car.flipX) ctx.scale(-1, 1);

      // 1. Tight soft underbody ambient shadow tucked strictly under the car sills (no protruding gap)
      ctx.fillStyle = 'rgba(12, 16, 22, 0.34)';
      ctx.beginPath();
      ctx.moveTo(-dw * 0.39, baseY - dh * 0.32);
      ctx.lineTo(dw * 0.04, baseY - 3.5);
      ctx.lineTo(dw * 0.42, baseY - dh * 0.22);
      ctx.lineTo(-dw * 0.02, baseY - dh * 0.46);
      ctx.closePath();
      ctx.fill();

      // 2. Crisp small tire-to-asphalt contact patches seated right under each visible tire tread
      ctx.fillStyle = 'rgba(8, 10, 14, 0.62)';
      for (const [tx, ty] of [
        [-dw * 0.35, baseY - dh * 0.32],
        [dw * 0.04, baseY - 3.6],
        [dw * 0.40, baseY - dh * 0.21],
      ]) {
        ctx.beginPath();
        ctx.ellipse(tx, ty, 7.2, 3.0, 0.42, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Car sprite planted firmly on asphalt with zero vertical lift
      ctx.drawImage(carSprite, -dw * 0.5, baseY - dh, dw, dh);

      // 4. Spinning wheel spoke highlights dead-center on measured tire rims
      const wheelPositions: readonly [number, number][] =
        car.dir === -1
          ? [[-dw * 0.395, baseY - dh * 0.42], [dw * 0.035, baseY - dh * 0.155]] // rear-view wheel hubs
          : [[-dw * 0.385, baseY - dh * 0.40], [dw * 0.045, baseY - dh * 0.145]]; // front-view wheel hubs
      ctx.strokeStyle = 'rgba(92, 68, 48, 0.48)';
      ctx.lineWidth = 1.4;
      for (const [wx, wy] of wheelPositions) {
        for (let s = 0; s < 2; s += 1) {
          const ang = car.wheelAngle * car.dir + s * (Math.PI * 0.5);
          ctx.beginPath();
          ctx.moveTo(wx - Math.cos(ang) * 3.4, wy - Math.sin(ang) * 4.0);
          ctx.lineTo(wx + Math.cos(ang) * 3.4, wy + Math.sin(ang) * 4.0);
          ctx.stroke();
        }
      }

      // Warm red brake-light glow when yielding at intersection
      if (car.isBraking && car.dir === -1) {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.52)';
        ctx.beginPath();
        ctx.arc(dw * 0.16, baseY - dh * 0.32, 5.5, 0, Math.PI * 2);
        ctx.arc(dw * 0.45, baseY - dh * 0.44, 5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
      ctx.restore();
      return;
    }

    ctx.fillStyle = car.fallbackBodyColor;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-17, -12, 34, 15, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = car.fallbackRoofColor;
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
    ctx.ellipse(0, 4, 20, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();

    const bushSprite = this.spriteLoader.getExteriorSprite('ext_flower_bush');
    if (bushSprite) {
      const sw = bushSprite instanceof HTMLImageElement ? bushSprite.naturalWidth : bushSprite.width;
      const sh = bushSprite instanceof HTMLImageElement ? bushSprite.naturalHeight : bushSprite.height;
      const dw = 44;
      const dh = dw * (sh / Math.max(1, sw));
      ctx.drawImage(bushSprite, -dw * 0.5, 8 - dh, dw, dh);
      ctx.restore();
      return;
    }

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
