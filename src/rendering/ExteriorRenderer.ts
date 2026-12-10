import { IGridMap } from '../core/interfaces/IGridMap';
import { IIsometricProjector } from '../core/interfaces/IServices';

/**
 * Renders the cozy outdoor neighborhood around the cafe:
 * sunlit lawn, isometric sidewalk, street with lane dashes, passing pastel cars, trees & flowerbeds.
 */
export class ExteriorRenderer {
  private readonly gridMap: IGridMap;
  private readonly projector: IIsometricProjector;

  constructor(gridMap: IGridMap, projector: IIsometricProjector) {
    this.gridMap = gridMap;
    this.projector = projector;
  }

  public render(ctx: CanvasRenderingContext2D, width: number, height: number, timeSec: number): void {
    this.drawSunlitLawn(ctx, width, height);
    this.drawBackRoadAndSidewalk(ctx);
    this.drawPassingVehicles(ctx, timeSec);
    this.drawOutdoorNature(ctx, timeSec);
  }

  private drawSunlitLawn(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    const grad = ctx.createLinearGradient(0, 0, width * 0.6, height);
    grad.addColorStop(0, '#9bd66e');
    grad.addColorStop(0.5, '#86c95b');
    grad.addColorStop(1, '#6eb449');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  private drawBackRoadAndSidewalk(ctx: CanvasRenderingContext2D): void {
    const span = this.gridMap.cols + 8;
    // Paved sidewalk strip along right-back (row = -1.4 .. 0)
    this.drawIsoStrip(ctx, -4, span, -1.5, 0, '#e5dfd5', '#c9bfb0');
    // Asphalt street behind sidewalk (row = -3.6 .. -1.5)
    this.drawIsoStrip(ctx, -5, span + 1, -3.7, -1.5, '#4c5460', '#39404a');

    // Road center lane dashes
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 245, 210, 0.72)';
    ctx.lineWidth = 3;
    ctx.setLineDash([16, 14]);
    const laneStart = this.projector.gridToScreen(-4, -2.6);
    const laneEnd = this.projector.gridToScreen(span, -2.6);
    ctx.beginPath();
    ctx.moveTo(laneStart.x, laneStart.y);
    ctx.lineTo(laneEnd.x, laneEnd.y);
    ctx.stroke();
    ctx.restore();

    // Front welcome walkway leading to the cafe entrance
    const doorCol = this.gridMap.entranceTile.col;
    const rows = this.gridMap.rows;
    this.drawIsoStrip(ctx, doorCol - 0.15, doorCol + 1.15, rows, rows + 3.5, '#e8dfd1', '#cbbca6');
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
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  private drawPassingVehicles(ctx: CanvasRenderingContext2D, timeSec: number): void {
    const loopLen = this.gridMap.cols + 14;
    const t1 = ((timeSec * 1.15) % loopLen) - 5;
    this.drawCuteCar(ctx, t1, -2.95, '#f472b6', '#fce7f3');

    const t2 = loopLen - ((timeSec * 0.9 + 6) % loopLen) - 5;
    this.drawCuteCar(ctx, t2, -2.1, '#38bdf8', '#e0f2fe');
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
    // Soft car shadow
    ctx.fillStyle = 'rgba(20, 24, 30, 0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 5, 22, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Car body
    ctx.fillStyle = bodyColor;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(p.x - 19, p.y - 12, 38, 16, 6);
    ctx.fill();
    ctx.stroke();

    // Car roof
    ctx.fillStyle = roofColor;
    ctx.beginPath();
    ctx.roundRect(p.x - 11, p.y - 20, 22, 10, 4);
    ctx.fill();
    ctx.stroke();

    // Wheels
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(p.x - 10, p.y + 4, 4, 0, Math.PI * 2);
    ctx.arc(p.x + 10, p.y + 4, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawOutdoorNature(ctx: CanvasRenderingContext2D, timeSec: number): void {
    const { cols, rows } = this.gridMap;
    const sway = Math.sin(timeSec * 1.6) * 1.5;

    // Trees framing the cafe yard
    this.drawTree(ctx, -1.6, 1.2, sway);
    this.drawTree(ctx, -1.5, rows - 0.8, -sway);
    this.drawTree(ctx, cols + 1.3, 1.0, sway);
    this.drawTree(ctx, cols + 1.1, rows - 0.5, -sway);

    // Flowering bushes near front lawn
    this.drawFlowerBush(ctx, -0.9, rows + 0.7, '#f472b6');
    this.drawFlowerBush(ctx, cols + 0.7, rows + 0.4, '#fbbf24');
    this.drawFlowerBush(ctx, cols - 1.2, rows + 1.1, '#fb7185');
  }

  private drawTree(ctx: CanvasRenderingContext2D, col: number, row: number, sway: number): void {
    const p = this.projector.gridToScreen(col, row);
    // Ground shadow
    ctx.fillStyle = 'rgba(30, 58, 26, 0.24)';
    ctx.beginPath();
    ctx.ellipse(p.x + 6, p.y + 4, 24, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Trunk
    ctx.fillStyle = '#8b5a2b';
    ctx.strokeStyle = '#5c3a1d';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(p.x - 5, p.y - 26, 10, 28, 3);
    ctx.fill();
    ctx.stroke();

    // Layered foliage puffs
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
