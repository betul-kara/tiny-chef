import { IUpdatable } from '../core/interfaces/IServices';

const MAX_DELTA_SECONDS = 0.1;

/**
 * Single-responsibility animation frame loop coordinator.
 * Supports pausing simulation systems (e.g., while decorating) while keeping UI/VFX alive.
 */
export class GameLoop {
  private readonly simulationUpdatables: readonly IUpdatable[];
  private readonly alwaysUpdatables: readonly IUpdatable[];
  private readonly onRender: () => void;
  private readonly isSimulationPaused: () => boolean;
  private rafId: number | null = null;
  private lastTimestamp = 0;

  constructor(
    simulationUpdatables: readonly IUpdatable[],
    alwaysUpdatables: readonly IUpdatable[],
    onRender: () => void,
    isSimulationPaused: () => boolean = () => false,
  ) {
    this.simulationUpdatables = simulationUpdatables;
    this.alwaysUpdatables = alwaysUpdatables;
    this.onRender = onRender;
    this.isSimulationPaused = isSimulationPaused;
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

    if (!this.isSimulationPaused()) {
      for (const system of this.simulationUpdatables) {
        system.update(deltaSeconds);
      }
    }
    for (const system of this.alwaysUpdatables) {
      system.update(deltaSeconds);
    }
    this.onRender();

    this.rafId = requestAnimationFrame(this.tick);
  };
}
