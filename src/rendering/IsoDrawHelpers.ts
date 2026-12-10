import { ScreenPoint } from '../core/types/GridPoint';

/**
 * Pure isometric polygon drawing helpers (DRY graphics primitives).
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
    ctx.lineWidth = 1.5;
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
