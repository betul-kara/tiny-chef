import { DayPhase, IDayCycleService } from '../core/interfaces/IPhase4Services';

const CYCLE_DURATION_SECONDS = 180;

/**
 * Smooth ambient Day -> Golden Sunset -> Warm Cozy Evening cycle (180s full loop).
 */
export class DayCycleService implements IDayCycleService {
  private _normalizedTime = 0.14;

  public get normalizedTime(): number {
    return this._normalizedTime;
  }

  public get phase(): DayPhase {
    if (this._normalizedTime < 0.55) return 'day';
    if (this._normalizedTime < 0.78) return 'sunset';
    return 'evening';
  }

  public get eveningGlowStrength(): number {
    const t = this._normalizedTime;
    if (t < 0.55) return 0;
    if (t < 0.72) return (t - 0.55) / 0.17;
    if (t < 0.92) return 1;
    return Math.max(0, 1 - (t - 0.92) / 0.08);
  }

  public getAmbientTint(): string | null {
    const t = this._normalizedTime;
    if (t < 0.55) return null;

    if (t < 0.78) {
      // Golden sunset warmth peaking around t=0.68
      const mid = (t - 0.55) / 0.23;
      const alpha = Math.sin(mid * Math.PI) * 0.14;
      return `rgba(251, 146, 60, ${alpha.toFixed(3)})`;
    }

    // Cozy evening twilight (never too dark so gameplay stays crystal clear)
    const night = (t - 0.78) / 0.22;
    const alpha = Math.sin(night * Math.PI) * 0.22;
    return `rgba(24, 34, 68, ${alpha.toFixed(3)})`;
  }

  public update(deltaSeconds: number): void {
    this._normalizedTime = (this._normalizedTime + deltaSeconds / CYCLE_DURATION_SECONDS) % 1;
  }
}
