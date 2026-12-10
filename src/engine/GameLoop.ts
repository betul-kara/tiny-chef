import { IUpdatable } from '../core/interfaces/IServices';

const MAX_DELTA_SECONDS = 0.1;

/**
 * Single-responsibility animation frame loop coordinator.
 */
export class GameLoop {
  private readonly updatables: readonly IUpdatable[];
  private readonly onRender: () => void;
  private rafId: number | null = null;
  private lastTimestamp = 0;

  constructor(updatables: readonly IUpdatable[], onRender: () => void) {
    this.updatables = updatables;
    this.onRender = onRender;
  }

  public start(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  public stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private readonly tick = (timestamp: number): void => {
    const rawDelta = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const deltaSeconds = Math.min(Math.max(rawDelta, 0), MAX_DELTA_SECONDS);

    for (const system of this.updatables) {
      system.update(deltaSeconds);
    }
    this.onRender();

    this.rafId = requestAnimationFrame(this.tick);
  };
}
