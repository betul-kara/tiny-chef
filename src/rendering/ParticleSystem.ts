import { IEventBus } from '../core/interfaces/IEventBus';
import { IIsometricProjector, IUpdatable } from '../core/interfaces/IServices';

interface FloatingText {
  col: number;
  row: number;
  text: string;
  color: string;
  age: number;
  duration: number;
}

interface DotParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  kind: 'sparkle' | 'confetti' | 'steam';
  age: number;
  duration: number;
}

const CONFETTI_COLORS = ['#f97316', '#22c55e', '#3b82f6', '#eab308', '#ec4899'];

/**
 * Multi-effect VFX particle engine: floating revenue text, cooking steam, sparkles, and celebration confetti.
 */
export class ParticleSystem implements IUpdatable {
  private readonly texts: FloatingText[] = [];
  private readonly dots: DotParticle[] = [];
  private readonly projector: IIsometricProjector;

  constructor(projector: IIsometricProjector, eventBus: IEventBus) {
    this.projector = projector;
    eventBus.on('vfx:floatingText', ({ col, row, text, color }) => {
      this.texts.push({ col, row, text, color, age: 0, duration: 1.25 });
    });
    eventBus.on('vfx:burst', ({ col, row, kind }) => {
      this.spawnBurst(col, row, kind);
    });
    eventBus.on('economy:levelUp', () => this.spawnBurst(3, 3, 'confetti'));
    eventBus.on('mission:claimed', () => this.spawnBurst(2, 2, 'confetti'));
  }

  public update(deltaSeconds: number): void {
    for (let i = this.texts.length - 1; i >= 0; i -= 1) {
      this.texts[i].age += deltaSeconds;
      if (this.texts[i].age >= this.texts[i].duration) {
        this.texts.splice(i, 1);
      }
    }

    for (let i = this.dots.length - 1; i >= 0; i -= 1) {
      const p = this.dots[i];
      p.age += deltaSeconds;
      p.x += p.vx * deltaSeconds;
      p.y += p.vy * deltaSeconds;
      if (p.kind === 'confetti') p.vy += 180 * deltaSeconds;
      if (p.age >= p.duration) {
        this.dots.splice(i, 1);
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    this.renderDots(ctx);
    this.renderTexts(ctx);
  }

  private spawnBurst(col: number, row: number, kind: 'sparkle' | 'confetti' | 'steam'): void {
    const base = this.projector.gridToScreen(col + 0.5, row + 0.5);
    if (kind === 'steam') {
      this.dots.push({
        x: base.x + (Math.random() - 0.5) * 16,
        y: base.y - 36,
        vx: (Math.random() - 0.5) * 10,
        vy: -26 - Math.random() * 14,
        size: 6 + Math.random() * 5,
        color: 'rgba(255, 255, 255, 0.72)',
        kind: 'steam',
        age: 0,
        duration: 1.0,
      });
      return;
    }

    const count = kind === 'confetti' ? 24 : 9;
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = kind === 'confetti' ? 75 + Math.random() * 105 : 35 + Math.random() * 45;
      this.dots.push({
        x: base.x,
        y: base.y - 40,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (kind === 'confetti' ? 95 : 22),
        size: kind === 'confetti' ? 5.5 : 4.2,
        color:
          kind === 'confetti'
            ? CONFETTI_COLORS[i % CONFETTI_COLORS.length]
            : i % 2 === 0
              ? '#fbbf24'
              : '#fffbeb',
        kind,
        age: 0,
        duration: kind === 'confetti' ? 1.3 : 0.7,
      });
    }
  }

  private renderDots(ctx: CanvasRenderingContext2D): void {
    for (const p of this.dots) {
      const alpha = Math.max(0, 1 - p.age / p.duration);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;

      if (p.kind === 'steam') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.8 + (p.age / p.duration) * 0.8), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'confetti') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.age * 8);
        ctx.fillRect(-p.size * 0.5, -p.size * 0.35, p.size, p.size * 0.7);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private renderTexts(ctx: CanvasRenderingContext2D): void {
    for (const item of this.texts) {
      const t = item.age / item.duration;
      const popScale = t < 0.15 ? 0.75 + (t / 0.15) * 0.4 : 1.15 - (t - 0.15) * 0.15;
      const pos = this.projector.gridToScreen(item.col + 0.5, item.row + 0.5);
      const y = pos.y - 54 - t * 40;

      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.translate(pos.x, y);
      ctx.scale(popScale, popScale);
      ctx.font = '800 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.strokeText(item.text, 0, 0);
      ctx.fillStyle = item.color;
      ctx.fillText(item.text, 0, 0);
      ctx.restore();
    }
  }
}
