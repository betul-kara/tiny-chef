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
