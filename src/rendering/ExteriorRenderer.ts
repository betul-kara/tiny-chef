import { IGridMap } from '../core/interfaces/IGridMap';
import { IIsometricProjector } from '../core/interfaces/IServices';
import { IsoDrawHelpers } from './IsoDrawHelpers';

/**
 * Renders the cozy bistro neighborhood inspired by classic isometric cafes:
 * sunlit striped lawn, wraparound terracotta-cream paved patio with benches,
 * stone-planter trees, classic streetlamps, twin intersecting asphalt avenues,
 * crosswalks, strolling pedestrians, and passing cars.
 */
export class ExteriorRenderer {
  private readonly gridMap: IGridMap;
  private readonly projector: IIsometricProjector;

  constructor(gridMap: IGridMap, projector: IIsometricProjector) {
    this.gridMap = gridMap;
    this.projector = projector;
  }

  public renderBackground(ctx: CanvasRenderingContext2D, width: number, height: number, timeSec: number): void {
    const { cols, rows } = this.gridMap;
    const scale = this.projector.tileWidth / 96;
    this.drawSunlitLawn(ctx, width, height, scale);
    this.drawRoadsAndPatio(ctx, scale);
    this.drawAcrossStreetBuildings(ctx, scale);
    this.drawUpperAndFarNature(ctx, timeSec, scale);
    this.drawStreetLampAt(ctx, -4.55, -0.4, timeSec, scale);
    this.drawStreetLampAt(ctx, 1.8, -4.55, timeSec, scale);
    this.drawBackLeftPatioProps(ctx, scale);
    this.drawPassingVehicles(ctx, timeSec, scale);

    // Pedestrians on upper-right & upper-left avenue sidewalks behind cafe walls
    const colLoop = cols + 8;
    const p2Col = colLoop - ((timeSec * 0.5 + 3) % colLoop) - 1.5;
    this.drawPedestrian(ctx, p2Col, -1.05, '#0ea5e9', '#1e293b', timeSec + 1.2, scale);

    const rowLoop = rows + 8;
    const p1Row = ((timeSec * 0.55) % rowLoop) - 1.5;
    if (p1Row < rows) {
      this.drawPedestrian(ctx, -1.05, p1Row, '#f43f5e', '#451a03', timeSec, scale);
    }
  }

  public renderForeground(ctx: CanvasRenderingContext2D, _width: number, timeSec: number): void {
    const { cols, rows } = this.gridMap;
    const scale = this.projector.tileWidth / 96;
    const sway = Math.sin(timeSec * 1.6) * 1.4 * scale;

    // Strolling pedestrians walking along true 30° isometric front sidewalks (inner lane)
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

    // Patio props first, then outer-curb planter trees & streetlamps in correct painter order
    this.drawFrontPatioProps(ctx, scale);
    this.drawPlanterTreeAt(ctx, -0.75, rows + 2.1, timeSec, scale);
    this.drawPlanterTreeAt(ctx, cols + 2.1, 0.55, timeSec, scale);

    const frontLamps: readonly [number, number][] = [
      [0.45, rows + 2.25],
      [cols + 2.25, rows * 0.52],
    ];
    for (const [col, row] of frontLamps) {
      this.drawStreetLampAt(ctx, col, row, timeSec, scale);
    }

    // Lush park corners & well-spaced round trees on outer green lawn
    this.drawParkGardenCorners(ctx, timeSec, sway, scale);
  }

  private drawSunlitLawn(ctx: CanvasRenderingContext2D, width: number, height: number, scale: number): void {
    const grad = ctx.createLinearGradient(0, 0, width * 0.7, height);
    grad.addColorStop(0, '#9bd86c');
    grad.addColorStop(0.55, '#85c858');
    grad.addColorStop(1, '#6eb447');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Subtle sunlit diagonal lawn stripes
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

  private drawRoadsAndPatio(ctx: CanvasRenderingContext2D, scale: number): void {
    const { cols, rows } = this.gridMap;
    const roadExtent = Math.max(cols, rows) + 18;

    // Intersecting asphalt avenues (Left entrance avenue + Back-right avenue)
    this.drawIsoStrip(ctx, -18, roadExtent, -4.15, -1.65, '#646d7a', '#4d5561');
    this.drawIsoStrip(ctx, -4.15, -1.65, -18, roadExtent, '#646d7a', '#4d5561');
    this.drawIsoStrip(ctx, -4.15, -1.65, -4.15, -1.65, '#646d7a', '#646d7a');

    // Curb edging & outer avenue sidewalks along far side of streets
    this.drawIsoStrip(ctx, -18, roadExtent, -5.05, -4.15, '#e6d5c3', '#bfa891');
    this.drawIsoStrip(ctx, -5.05, -4.15, -18, roadExtent, '#e6d5c3', '#bfa891');

    // Center road dashes & zebra crosswalks near entrance avenue
    this.drawLaneDash(ctx, -18, -2.9, -4.5, -2.9, scale);
    this.drawLaneDash(ctx, -1.3, -2.9, roadExtent, -2.9, scale);
    this.drawLaneDash(ctx, -2.9, -18, -2.9, -4.5, scale);
    this.drawLaneDash(ctx, -2.9, -1.3, -2.9, roadExtent, scale);

    this.drawCrosswalk(ctx, -1.5, -3.85, -1.5, -1.95, true, scale);
    this.drawCrosswalk(ctx, -3.85, -1.5, -1.95, -1.5, false, scale);

    // True 30° isometric front-left & front-right outer sandstone pedestrian sidewalks
    this.drawIsoStrip(ctx, -1.65, cols + 2.45, rows + 1.35, rows + 2.45, '#e6d5c3', '#bfa891');
    this.drawIsoStrip(ctx, cols + 1.35, cols + 2.45, -1.65, rows + 1.35, '#e6d5c3', '#bfa891');

    // Wraparound warm terracotta-cream tiled patio terrace hugging all 4 sides
    this.drawIsoStrip(ctx, -1.65, cols + 1.35, -1.65, rows + 1.35, '#edd9c7', '#c5aa92');

    // Subtle isometric paver lines on terrace & front sidewalks
    ctx.save();
    ctx.strokeStyle = 'rgba(186, 140, 114, 0.25)';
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

  private drawAcrossStreetBuildings(ctx: CanvasRenderingContext2D, scale: number): void {
    const { cols } = this.gridMap;

    // Cozy pastel town shopfronts across the upper-right avenue (street-facing at row = -6.1)
    this.drawShopfrontBuilding(ctx, 0.2, -6.3, '#fef3c7', '#e7c6a5', '#c2410c', '#dc2626', scale);
    this.drawShopfrontBuilding(ctx, 3.6, -6.3, '#d1fae5', '#a7f3d0', '#047857', '#16a34a', scale);
    this.drawShopfrontBuilding(ctx, cols + 0.9, -6.3, '#ffedd5', '#fed7aa', '#9a3412', '#2563eb', scale);

    // Cozy European townhouses across the upper-left avenue (street-facing at col = -6.1)
    this.drawShopfrontBuilding(ctx, -6.3, 0.4, '#ede9fe', '#ddd6fe', '#6d28d9', '#ec4899', scale);
    this.drawShopfrontBuilding(ctx, -6.3, 3.7, '#e0f2fe', '#bae6fd', '#0369a1', '#f59e0b', scale);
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
  ): void {
    const p = this.projector.gridToScreen(col, row);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(scale, scale);

    // Compact low-profile 2:1 isometric townhouse shopfront + terracotta/slate roof cap
    const w = 68;
    const d = 34;
    const h = 48;
    IsoDrawHelpers.drawIsoBox(ctx, { x: 0, y: 0 }, w, d, h, topColor, wallLeft, '#f5ebe0', '#5c3a21');
    IsoDrawHelpers.drawIsoBox(ctx, { x: 0, y: -h }, w + 6, d + 3, 7, roofTrim, roofTrim, '#7c2d12', '#451a03');

    // Face-aligned isometric windows, doorway & cafe awning flush on walls
    IsoDrawHelpers.drawLeftFaceQuad(ctx, { x: 0, y: 0 }, w, d, 0.22, 0.78, 27, 41, '#bae6fd', '#ffffff', 1.4);
    IsoDrawHelpers.drawLeftFaceQuad(ctx, { x: 0, y: 0 }, w, d, 0.2, 0.8, 17, 24, awningColor, '#78350f', 1.2);
    IsoDrawHelpers.drawLeftFaceQuad(ctx, { x: 0, y: 0 }, w, d, 0.34, 0.66, 0, 17, '#9a5b32', '#5c3a21', 1.2);

    IsoDrawHelpers.drawRightFaceQuad(ctx, { x: 0, y: 0 }, w, d, 0.22, 0.78, 27, 41, '#bae6fd', '#ffffff', 1.4);
    IsoDrawHelpers.drawRightFaceQuad(ctx, { x: 0, y: 0 }, w, d, 0.2, 0.8, 17, 24, '#fffbeb', '#78350f', 1.2);
    IsoDrawHelpers.drawRightFaceQuad(ctx, { x: 0, y: 0 }, w, d, 0.34, 0.66, 0, 17, '#d97706', '#5c3a21', 1.2);
    ctx.restore();
  }

  private drawUpperAndFarNature(ctx: CanvasRenderingContext2D, timeSec: number, scale: number): void {
    const { cols, rows } = this.gridMap;
    const sway = Math.sin(timeSec * 1.6) * 1.4 * scale;

    this.drawFlowerBush(ctx, -5.2, -4.9, '#f472b6', scale);
    this.drawFlowerBush(ctx, 1.5, -5.1, '#fbbf24', scale);
    this.drawFlowerBush(ctx, cols + 1.8, -5.0, '#fb7185', scale);
    this.drawFlowerBush(ctx, -5.1, 2.2, '#f472b6', scale);
    this.drawFlowerBush(ctx, -5.1, rows - 0.3, '#a855f7', scale);

    this.drawRoundTree(ctx, -5.2, -5.9, sway, scale);
  }

  private drawBackLeftPatioProps(ctx: CanvasRenderingContext2D, scale: number): void {
    const { rows } = this.gridMap;
    const doorRow = this.gridMap.entranceTile.row;

    // Bench & welcome chalkboard outside back-left wall render behind the room shell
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

    // 3 strictly proportional patio benches (2 front-left, 1 front-right) + upper-right flower troughs
    this.drawIsoBench(ctx, Math.max(1.2, cols * 0.24), rows + 0.68, scale, 'frontLeft');
    this.drawIsoBench(ctx, Math.min(cols - 0.9, cols * 0.72), rows + 0.68, scale, 'frontLeft');
    this.drawIsoBench(ctx, cols + 0.68, Math.min(rows - 0.9, rows * 0.72), scale, 'frontRight');

    this.drawPatioFlowerBox(ctx, cols + 0.62, rows * 0.22, scale, '#f472b6');
    this.drawPatioFlowerBox(ctx, cols + 0.62, rows * 0.44, scale, '#fbbf24');
  }

  private drawParkGardenCorners(
    ctx: CanvasRenderingContext2D,
    timeSec: number,
    sway: number,
    scale: number,
  ): void {
    const { cols, rows } = this.gridMap;

    // Mini stone courtyard fountain out in the bottom park lawn
    const plazaP = this.projector.gridToScreen(cols + 3.8, rows + 3.6);
    ctx.save();
    ctx.translate(plazaP.x, plazaP.y);
    ctx.scale(scale, scale);
    IsoDrawHelpers.drawDiamond(ctx, { x: 0, y: 0 }, 94, 47, '#e2d5c7', '#b89f87', 1.6);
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

    // Well-spaced flower bushes & round park trees with zero overlap
    this.drawFlowerBush(ctx, 1.2, rows + 3.2, '#f472b6', scale);
    this.drawFlowerBush(ctx, cols + 3.1, rows + 2.2, '#fbbf24', scale);
    this.drawFlowerBush(ctx, cols + 3.4, 0.4, '#fb7185', scale);
    this.drawRoundTree(ctx, -3.1, rows + 3.6, sway, scale);
    this.drawRoundTree(ctx, 1.9, rows + 4.4, -sway, scale);
    this.drawRoundTree(ctx, cols + 4.5, 2.3, -sway, scale);
  }

  private drawPlanterTreeAt(
    ctx: CanvasRenderingContext2D,
    col: number,
    row: number,
    timeSec: number,
    scale: number,
  ): void {
    const sway = Math.sin(timeSec * 1.5) * 1.2 * scale;
    const p = this.projector.gridToScreen(col, row);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(scale, scale);

    // Cream stone planter box + soil diamond
    IsoDrawHelpers.drawIsoBox(ctx, { x: 0, y: 0 }, 34, 17, 11, '#f5ebe0', '#d6c8ba', '#bfa996', '#785a40');
    IsoDrawHelpers.drawDiamond(ctx, { x: 0, y: -11 }, 24, 12, '#784829');

    // Trunk + lush 3-puff crown
    ctx.fillStyle = '#7c4d2b';
    ctx.strokeStyle = '#4a2e1b';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-4, -36, 8, 25, 2);
    ctx.fill();
    ctx.stroke();

    const puffs: readonly [number, number, number, string][] = [
      [-11 + sway, -43, 14, '#3c9d4e'],
      [11 + sway, -41, 13, '#348c44'],
      [sway, -53, 17, '#4bb55d'],
    ];
    for (const [cx, cy, r, color] of puffs) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = '#256b32';
      ctx.lineWidth = 1.4;
      ctx.stroke();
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

  private drawStreetLampAt(
    ctx: CanvasRenderingContext2D,
    col: number,
    row: number,
    timeSec: number,
    scale: number,
  ): void {
    const p = this.projector.gridToScreen(col, row);
    this.drawLampGraphicAtScreen(ctx, p.x, p.y, timeSec, scale, col);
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

  private drawPassingVehicles(ctx: CanvasRenderingContext2D, timeSec: number, scale: number): void {
    const colLoop = this.gridMap.cols + 15;
    const rowLoop = this.gridMap.rows + 15;

    const c1 = ((timeSec * 1.1) % colLoop) - 6;
    this.drawCuteCar(ctx, c1, -3.35, '#f472b6', '#fce7f3', scale);

    const c2 = colLoop - ((timeSec * 0.85 + 7) % colLoop) - 6;
    this.drawCuteCar(ctx, c2, -2.4, '#38bdf8', '#e0f2fe', scale);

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

  private drawRoundTree(
    ctx: CanvasRenderingContext2D,
    col: number,
    row: number,
    sway: number,
    scale: number,
  ): void {
    const p = this.projector.gridToScreen(col, row);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(scale, scale);

    ctx.fillStyle = 'rgba(30, 58, 26, 0.22)';
    ctx.beginPath();
    ctx.ellipse(6, 4, 22, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#8b5a2b';
    ctx.strokeStyle = '#5c3a1d';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-5, -26, 10, 28, 3);
    ctx.fill();
    ctx.stroke();

    const puffs: readonly [number, number, number, string][] = [
      [-12 + sway, -36, 15, '#3c9d4e'],
      [12 + sway, -34, 14, '#348c44'],
      [sway, -47, 19, '#4bb55d'],
    ];
    for (const [cx, cy, r, color] of puffs) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = '#256b32';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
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
