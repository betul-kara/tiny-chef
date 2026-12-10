import { IGridMap } from '../core/interfaces/IGridMap';
import { IDayCycleService } from '../core/interfaces/IPhase4Services';
import { IIsometricProjector } from '../core/interfaces/IServices';

/**
 * Renders the Goodgame-Cafe-inspired intersecting twin-avenue neighborhood:
 * two perpendicular isometric roads meeting behind the cafe corner, wraparound sidewalks,
 * crosswalk stripes, glowing streetlamps, strolling pedestrians, passing cars,
 * and lush upper & front park areas with zero wall overlap.
 */
export class ExteriorRenderer {
  private readonly gridMap: IGridMap;
  private readonly projector: IIsometricProjector;
  private readonly dayCycle: IDayCycleService;

  constructor(gridMap: IGridMap, projector: IIsometricProjector, dayCycle: IDayCycleService) {
    this.gridMap = gridMap;
    this.projector = projector;
    this.dayCycle = dayCycle;
  }

  public render(ctx: CanvasRenderingContext2D, width: number, height: number, timeSec: number): void {
    this.drawSunlitLawn(ctx, width, height);
    this.drawIntersectingRoadsAndSidewalks(ctx);
    this.drawUpperParkProps(ctx, timeSec);
    this.drawStreetLamps(ctx, timeSec);
    this.drawPassingVehicles(ctx, timeSec);
    this.drawStrollingPedestrians(ctx, timeSec);
    this.drawFrontYardNature(ctx, timeSec);
  }

  private drawSunlitLawn(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    const grad = ctx.createLinearGradient(0, 0, width * 0.6, height);
    grad.addColorStop(0, '#9bd66e');
    grad.addColorStop(0.5, '#86c95b');
    grad.addColorStop(1, '#6eb449');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  private drawIntersectingRoadsAndSidewalks(ctx: CanvasRenderingContext2D): void {
    const colSpan = this.gridMap.cols + 18;
    const rowSpan = this.gridMap.rows + 18;

    // Wraparound sidewalks hugging BOTH back walls
    this.drawIsoStrip(ctx, -1.5, colSpan, -1.5, 0, '#e5dfd5', '#c9bfb0');
    this.drawIsoStrip(ctx, -1.5, 0, -1.5, rowSpan, '#e5dfd5', '#c9bfb0');

    // Outer sidewalk strips extending cleanly off-screen across both roads
    this.drawIsoStrip(ctx, -18, colSpan + 1, -4.6, -3.7, '#ddd5c9', '#c2b6a6');
    this.drawIsoStrip(ctx, -4.6, -3.7, -18, rowSpan + 1, '#ddd5c9', '#c2b6a6');

    // Avenue 1 (top-left -> bottom-right)
    this.drawIsoStrip(ctx, -18, colSpan + 1, -3.7, -1.5, '#4c5460', '#39404a');
    // Avenue 2 (top-right -> bottom-left)
    this.drawIsoStrip(ctx, -3.7, -1.5, -18, rowSpan + 1, '#4c5460', '#39404a');

    // Seamless intersection square
    this.drawIsoStrip(ctx, -3.7, -1.5, -3.7, -1.5, '#4c5460', '#4c5460');

    this.drawLaneDash(ctx, -18, -2.6, -4.0, -2.6);
    this.drawLaneDash(ctx, -1.2, -2.6, colSpan, -2.6);
    this.drawLaneDash(ctx, -2.6, -18, -2.6, -4.0);
    this.drawLaneDash(ctx, -2.6, -1.2, -2.6, rowSpan);

    this.drawCrosswalk(ctx, -1.35, -3.45, -1.35, -1.75, true);
    this.drawCrosswalk(ctx, -3.45, -1.35, -1.75, -1.35, false);

    // Front welcome walkway leading to the cafe entrance
    const doorCol = this.gridMap.entranceTile.col;
    const rows = this.gridMap.rows;
    this.drawIsoStrip(ctx, doorCol - 0.15, doorCol + 1.15, rows, rows + 3.5, '#e8dfd1', '#cbbca6');
  }

  private drawUpperParkProps(ctx: CanvasRenderingContext2D, timeSec: number): void {
    const { cols, rows } = this.gridMap;
    const sway = Math.sin(timeSec * 1.6) * 1.4;

    // Upper park corner behind the intersection (kept well inside viewport)
    this.drawParkBench(ctx, -5.2, -5.0);
    this.drawTree(ctx, -4.8, -6.1, sway);
    this.drawFlowerBush(ctx, -5.8, -4.9, '#f472b6');

    // Far-side lawn across Avenue 1 (row = -5.6)
    this.drawTree(ctx, 1.2, -5.5, -sway);
    this.drawFlowerBush(ctx, 2.8, -5.1, '#fbbf24');
    this.drawTree(ctx, cols - 0.8, -5.6, sway);
    this.drawFlowerBush(ctx, cols + 1.2, -5.1, '#fb7185');

    // Far-side lawn across Avenue 2 (col = -5.6)
    this.drawTree(ctx, -5.6, 1.6, sway);
    this.drawFlowerBush(ctx, -5.1, 3.2, '#f472b6');
    this.drawFlowerBush(ctx, -5.2, rows - 0.5, '#a855f7');
  }

  private drawStrollingPedestrians(ctx: CanvasRenderingContext2D, timeSec: number): void {
    const colLoop = this.gridMap.cols + 8;
    const p1Col = ((timeSec * 0.55) % colLoop) - 1.2;
    this.drawPedestrian(ctx, p1Col, -0.75, '#f43f5e', '#1e293b', timeSec);

    const rowLoop = this.gridMap.rows + 8;
    const p2Row = rowLoop - ((timeSec * 0.5 + 2) % rowLoop) - 1.2;
    this.drawPedestrian(ctx, -0.75, p2Row, '#0ea5e9', '#78350f', timeSec + 1.5);
  }

  private drawPedestrian(
    ctx: CanvasRenderingContext2D,
    col: number,
    row: number,
    shirtColor: string,
    hairColor: string,
    timeSec: number,
  ): void {
    const p = this.projector.gridToScreen(col, row);
    const stepBob = Math.abs(Math.sin(timeSec * 8)) * -2.2;
    ctx.save();
    ctx.fillStyle = 'rgba(20, 24, 30, 0.22)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 1, 7, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = shirtColor;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(p.x - 5, p.y - 13 + stepBob, 10, 12, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fbd8be';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 18 + stepBob, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = hairColor;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 19.5 + stepBob, 6, Math.PI, 0);
    ctx.fill();
    ctx.restore();
  }

  private drawParkBench(ctx: CanvasRenderingContext2D, col: number, row: number): void {
    const p = this.projector.gridToScreen(col, row);
    ctx.fillStyle = 'rgba(20, 40, 18, 0.22)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 3, 18, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#92400e';
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(p.x - 14, p.y - 11, 28, 7, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.roundRect(p.x - 14, p.y - 19, 28, 6, 2);
    ctx.fill();
    ctx.stroke();
  }

  private drawLaneDash(
    ctx: CanvasRenderingContext2D,
    c1: number,
    r1: number,
    c2: number,
    r2: number,
  ): void {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 245, 210, 0.72)';
    ctx.lineWidth = 3;
    ctx.setLineDash([16, 14]);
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
  ): void {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 4;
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

  private drawStreetLamps(ctx: CanvasRenderingContext2D, timeSec: number): void {
    const { cols, rows } = this.gridMap;
    const spots: readonly [number, number][] = [
      [-1.05, -1.05],
      [cols * 0.6, -1.05],
      [-1.05, rows * 0.65],
    ];
    for (const [col, row] of spots) {
      const p = this.projector.gridToScreen(col, row);
      ctx.fillStyle = 'rgba(30, 35, 42, 0.25)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 2, 8, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x, p.y - 36);
      ctx.stroke();

      const glow = 0.2 + this.dayCycle.eveningGlowStrength * 0.35 + Math.sin(timeSec * 2.5 + col) * 0.05;
      ctx.fillStyle = `rgba(254, 240, 138, ${glow.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 38, 16 + this.dayCycle.eveningGlowStrength * 14, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 38, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  private drawPassingVehicles(ctx: CanvasRenderingContext2D, timeSec: number): void {
    const colLoop = this.gridMap.cols + 15;
    const rowLoop = this.gridMap.rows + 15;

    const c1 = ((timeSec * 1.1) % colLoop) - 6;
    this.drawCuteCar(ctx, c1, -2.95, '#f472b6', '#fce7f3');

    const c2 = colLoop - ((timeSec * 0.85 + 7) % colLoop) - 6;
    this.drawCuteCar(ctx, c2, -2.1, '#38bdf8', '#e0f2fe');

    const r1 = ((timeSec * 0.95 + 3) % rowLoop) - 6;
    this.drawCuteCar(ctx, -2.2, r1, '#fbbf24', '#fef3c7');
  }

  private drawCuteCar(
    ctx: CanvasRenderingContext2D,
    col: number,
    row: number,
    bodyColor: string,
    roofColor: string,
  ): void {
    const p = this.projector.gridToScreen(col, row);
    ctx.save();
    ctx.fillStyle = 'rgba(20, 24, 30, 0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 5, 21, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = bodyColor;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(p.x - 18, p.y - 12, 36, 15, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = roofColor;
    ctx.beginPath();
    ctx.roundRect(p.x - 10, p.y - 19, 20, 9, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(p.x - 9, p.y + 4, 3.8, 0, Math.PI * 2);
    ctx.arc(p.x + 9, p.y + 4, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawFrontYardNature(ctx: CanvasRenderingContext2D, timeSec: number): void {
    const { cols, rows } = this.gridMap;
    const sway = Math.sin(timeSec * 1.6) * 1.5;

    // Safely spaced outside building perimeter so ZERO trees clip into walls at 6x6, 8x8, or 10x10
    this.drawTree(ctx, cols + 2.0, 1.4, sway);
    this.drawTree(ctx, cols + 1.9, rows - 0.1, -sway);
    this.drawTree(ctx, 0.4, rows + 2.0, sway);

    // Flowering bushes along front lawn
    this.drawFlowerBush(ctx, 1.3, rows + 0.9, '#f472b6');
    this.drawFlowerBush(ctx, cols + 0.75, rows + 0.55, '#fbbf24');
    this.drawFlowerBush(ctx, cols - 1.1, rows + 1.15, '#fb7185');
  }

  private drawTree(ctx: CanvasRenderingContext2D, col: number, row: number, sway: number): void {
    const p = this.projector.gridToScreen(col, row);
    ctx.fillStyle = 'rgba(30, 58, 26, 0.24)';
    ctx.beginPath();
    ctx.ellipse(p.x + 6, p.y + 4, 24, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#8b5a2b';
    ctx.strokeStyle = '#5c3a1d';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(p.x - 5, p.y - 26, 10, 28, 3);
    ctx.fill();
    ctx.stroke();

    const puffs: readonly [number, number, number, string][] = [
      [p.x - 13 + sway, p.y - 36, 16, '#3c9d4e'],
      [p.x + 13 + sway, p.y - 34, 15, '#348c44'],
      [p.x + sway, p.y - 48, 20, '#4bb55d'],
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
  }

  private drawFlowerBush(ctx: CanvasRenderingContext2D, col: number, row: number, petalColor: string): void {
    const p = this.projector.gridToScreen(col, row);
    ctx.fillStyle = 'rgba(30, 58, 26, 0.2)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 3, 18, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#3ea353';
    ctx.strokeStyle = '#276d35';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(p.x - 7, p.y - 4, 9, 0, Math.PI * 2);
    ctx.arc(p.x + 7, p.y - 4, 9, 0, Math.PI * 2);
    ctx.arc(p.x, p.y - 9, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = petalColor;
    for (const [dx, dy] of [
      [-6, -6],
      [5, -8],
      [0, -2],
    ]) {
      ctx.beginPath();
      ctx.arc(p.x + dx, p.y + dy, 2.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
