import { ICameraController } from '../core/interfaces/IServices';

const MIN_ZOOM = 0.85;
const MAX_ZOOM = 1.5;
const DEV_MIN_ZOOM = 0.4;
const DEV_MAX_ZOOM = 2.25;

/**
 * Single-responsibility camera controller managing smooth zoom and panning bounds
 * so players can inspect corners or zoom close during Build & Decorate Mode.
 */
export class CameraController implements ICameraController {
  private _zoom = 1;
  private _panX = 0;
  private _panY = 0;
  private _isDevFreeCamera = false;

  public get zoom(): number {
    return this._zoom;
  }

  public get panX(): number {
    return this._panX;
  }

  public get panY(): number {
    return this._panY;
  }

  public get isDevFreeCamera(): boolean {
    return this._isDevFreeCamera;
  }

  public setDevFreeCamera(enabled: boolean): void {
    this._isDevFreeCamera = enabled;
    if (!enabled) {
      this._zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, this._zoom));
    }
  }

  public zoomBy(delta: number, pivotX?: number, pivotY?: number, viewportW?: number, viewportH?: number): void {
    const minZoom = this._isDevFreeCamera ? DEV_MIN_ZOOM : MIN_ZOOM;
    const maxZoom = this._isDevFreeCamera ? DEV_MAX_ZOOM : MAX_ZOOM;
    const prev = this._zoom;
    const next = Math.max(minZoom, Math.min(maxZoom, prev + delta));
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
    const maxX = this._isDevFreeCamera
      ? Math.max(1300, roomPixelW * 2.4)
      : Math.max(90, roomPixelW * 0.34);
    const maxYTop = this._isDevFreeCamera
      ? Math.max(1000, roomPixelH * 2.4)
      : Math.max(85, roomPixelH * 0.32 + (isBuildMode ? 145 : 35));
    const maxYBottom = this._isDevFreeCamera
      ? Math.max(1000, roomPixelH * 2.4)
      : Math.max(70, roomPixelH * 0.28);

    this._panX = Math.max(-maxX, Math.min(maxX, this._panX));
    this._panY = Math.max(-maxYTop, Math.min(maxYBottom, this._panY));
  }

  public reset(): void {
    this._zoom = 1;
    this._panX = 0;
    this._panY = 0;
  }
}
