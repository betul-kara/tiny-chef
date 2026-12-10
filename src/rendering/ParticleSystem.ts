import { IEventBus } from '../core/interfaces/IEventBus';
import { IIsometricProjector, IUpdatable } from '../core/interfaces/IServices';

interface FloatingParticle {
  col: number;
  row: number;
  text: string;
  color: string;
  age: number;
  duration: number;
}

export class ParticleSystem implements IUpdatable {
  private readonly particles: FloatingParticle[] = [];
  private readonly projector: IIsometricProjector;

  constructor(projector: IIsometricProjector, eventBus: IEventBus) {
    this.projector = projector;
    eventBus.on('vfx:floatingText', ({ col, row, text, color }) => {
      this.particles.push({ col, row, text, color, age: 0, duration: 1.25 });
    });
  }

  public update(deltaSeconds: number): void {
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      this.particles[i].age += deltaSeconds;
      if (this.particles[i].age >= this.particles[i].duration) {
        this.particles.splice(i, 1);
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      const t = p.age / p.duration;
      const pos = this.projector.gridToScreen(p.col + 0.5, p.row + 0.5);
      const y = pos.y - 54 - t * 38;

      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.font = '800 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.strokeText(p.text, pos.x, y);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, pos.x, y);
      ctx.restore();
    }
  }
}
