import { ICameraController } from '../core/interfaces/IServices';

const MIN_ZOOM = 0.72;
const MAX_ZOOM = 1.85;

/**
 * Single-responsibility camera controller managing smooth zoom and panning bounds
 * so players can inspect corners or zoom close during Build & Decorate Mode.
 */
export class CameraController implements ICameraController {
  private _zoom = 1;
  private _panX = 0;
  private _panY = 0;

  public get zoom(): number {
    return this._zoom;
  }

  public get panX(): number {
    return this._panX;
  }

  public get panY(): number {
    return this._panY;
  }

  public zoomBy(delta: number, pivotX?: number, pivotY?: number, viewportW?: number, viewportH?: number): void {
    const prev = this._zoom;
    const next = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, prev + delta));
    if (Math.abs(next - prev) < 0.0001) return;

    if (pivotX !== undefined && pivotY !== undefined && viewportW && viewportH) {
      const ratio = next / prev;
      const cx = viewportW * 0.5;
      const cy = viewportH * 0.45;
      this._panX = pivotX - cx - (pivotX - cx - this._panX) * ratio;
      this._panY = pivotY - cy - (pivotY - cy - this._panY) * ratio;
    }

    this._zoom = next;
  }

  public panBy(dx: number, dy: number): void {
    this._panX += dx;
    this._panY += dy;
  }

  public clampToViewport(
    _viewportW: number,
    _viewportH: number,
    roomPixelW: number,
    roomPixelH: number,
    isBuildMode: boolean,
  ): void {
    const maxX = Math.max(160, roomPixelW * 0.55);
    const maxYTop = Math.max(140, roomPixelH * 0.5 + (isBuildMode ? 190 : 60));
    const maxYBottom = Math.max(120, roomPixelH * 0.45);

    this._panX = Math.max(-maxX, Math.min(maxX, this._panX));
    this._panY = Math.max(-maxYTop, Math.min(maxYBottom, this._panY));
  }

  public reset(): void {
    this._zoom = 1;
    this._panX = 0;
    this._panY = 0;
  }
}
