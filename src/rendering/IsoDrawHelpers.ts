import { ScreenPoint } from '../core/types/GridPoint';

/**
 * Pure isometric polygon & face-aligned quad drawing helpers (DRY graphics primitives).
 */
export class IsoDrawHelpers {
  public static drawDiamond(
    ctx: CanvasRenderingContext2D,
    center: ScreenPoint,
    width: number,
    height: number,
    fill: string,
    stroke?: string,
    lineWidth = 1,
  ): void {
    const hw = width * 0.5;
    const hh = height * 0.5;
    ctx.beginPath();
    ctx.moveTo(center.x, center.y - hh);
    ctx.lineTo(center.x + hw, center.y);
    ctx.lineTo(center.x, center.y + hh);
    ctx.lineTo(center.x - hw, center.y);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  }

  public static drawIsoBox(
    ctx: CanvasRenderingContext2D,
    center: ScreenPoint,
    width: number,
    depth: number,
    height: number,
    topColor: string,
    leftColor: string,
    rightColor: string,
    strokeColor = '#3a2a22',
  ): void {
    const hw = width * 0.5;
    const hd = depth * 0.5;

    // Top face
    ctx.beginPath();
    ctx.moveTo(center.x, center.y - hd - height);
    ctx.lineTo(center.x + hw, center.y - height);
    ctx.lineTo(center.x, center.y + hd - height);
    ctx.lineTo(center.x - hw, center.y - height);
    ctx.closePath();
    ctx.fillStyle = topColor;
    ctx.fill();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Left face
    ctx.beginPath();
    ctx.moveTo(center.x - hw, center.y - height);
    ctx.lineTo(center.x, center.y + hd - height);
    ctx.lineTo(center.x, center.y + hd);
    ctx.lineTo(center.x - hw, center.y);
    ctx.closePath();
    ctx.fillStyle = leftColor;
    ctx.fill();
    ctx.stroke();

    // Right face
    ctx.beginPath();
    ctx.moveTo(center.x + hw, center.y - height);
    ctx.lineTo(center.x, center.y + hd - height);
    ctx.lineTo(center.x, center.y + hd);
    ctx.lineTo(center.x + hw, center.y);
    ctx.closePath();
    ctx.fillStyle = rightColor;
    ctx.fill();
    ctx.stroke();
  }

  /**
   * Draws an arbitrary 2:1 isometric rectangular prism centered at (cx, cy),
   * allowing crisp asymmetric furniture (sofas, armchairs, counters, pianos, troughs).
   */
  public static drawIsoPrism(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    lenRight: number,
    lenLeft: number,
    height: number,
    topFill: string,
    leftFill: string,
    rightFill: string,
    stroke = '#3a2a22',
    lineWidth = 1.2,
  ): void {
    const rx = lenRight * 2;
    const ry = lenRight;
    const lx = -lenLeft * 2;
    const ly = lenLeft;

    const top = { x: cx - (rx + lx) * 0.5, y: cy - (ry + ly) * 0.5 };
    const right = { x: top.x + rx, y: top.y + ry };
    const bottom = { x: right.x + lx, y: right.y + ly };
    const left = { x: top.x + lx, y: top.y + ly };

    const topT = { x: top.x, y: top.y - height };
    const rightT = { x: right.x, y: right.y - height };
    const bottomT = { x: bottom.x, y: bottom.y - height };
    const leftT = { x: left.x, y: left.y - height };

    const drawQuad = (pts: readonly ScreenPoint[], fill: string): void => {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      ctx.lineTo(pts[1].x, pts[1].y);
      ctx.lineTo(pts[2].x, pts[2].y);
      ctx.lineTo(pts[3].x, pts[3].y);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      if (lineWidth > 0) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lineWidth;
        ctx.lineJoin = 'round';
        ctx.stroke();
      }
    };

    drawQuad([leftT, bottomT, bottom, left], leftFill);
    drawQuad([bottomT, rightT, right, bottom], rightFill);
    drawQuad([topT, rightT, bottomT, leftT], topFill);
  }

  /**
   * Draws an isometric quad strictly flush on the FRONT-RIGHT face of an isoBox(center, width, depth, ...).
   * u spans 0 (front corner) to 1 (right corner); hBottom..hTop are pixel heights from center.y.
   */
  public static drawRightFaceQuad(
    ctx: CanvasRenderingContext2D,
    center: ScreenPoint,
    width: number,
    depth: number,
    u0: number,
    u1: number,
    hBottom: number,
    hTop: number,
    fill: string,
    stroke?: string,
    lineWidth = 1,
  ): void {
    const hw = width * 0.5;
    const hd = depth * 0.5;
    const x0 = center.x + u0 * hw;
    const y0 = center.y + (1 - u0) * hd;
    const x1 = center.x + u1 * hw;
    const y1 = center.y + (1 - u1) * hd;

    ctx.beginPath();
    ctx.moveTo(x0, y0 - hBottom);
    ctx.lineTo(x1, y1 - hBottom);
    ctx.lineTo(x1, y1 - hTop);
    ctx.lineTo(x0, y0 - hTop);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  }

  /**
   * Draws an isometric quad strictly flush on the FRONT-LEFT face of an isoBox(center, width, depth, ...).
   * u spans 0 (left corner) to 1 (front corner); hBottom..hTop are pixel heights from center.y.
   */
  public static drawLeftFaceQuad(
    ctx: CanvasRenderingContext2D,
    center: ScreenPoint,
    width: number,
    depth: number,
    u0: number,
    u1: number,
    hBottom: number,
    hTop: number,
    fill: string,
    stroke?: string,
    lineWidth = 1,
  ): void {
    const hw = width * 0.5;
    const hd = depth * 0.5;
    const x0 = center.x - (1 - u0) * hw;
    const y0 = center.y + u0 * hd;
    const x1 = center.x - (1 - u1) * hw;
    const y1 = center.y + u1 * hd;

    ctx.beginPath();
    ctx.moveTo(x0, y0 - hBottom);
    ctx.lineTo(x1, y1 - hBottom);
    ctx.lineTo(x1, y1 - hTop);
    ctx.lineTo(x0, y0 - hTop);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  }

  public static drawRoundedPill(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
    fill: string,
    stroke?: string,
  ): void {
    ctx.beginPath();
    ctx.roundRect(x - width * 0.5, y - height * 0.5, width, height, radius);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}
