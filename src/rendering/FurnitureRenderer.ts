import { IRecipeRepository } from '../core/interfaces/IRepositories';
import { IIsometricProjector } from '../core/interfaces/IServices';
import { ICookingService, ICustomerService } from '../core/interfaces/ISimulationServices';
import { PlacedFurniture } from '../core/types/DomainModels';
import { StoveState } from '../core/types/GameEnums';
import { ScreenPoint } from '../core/types/GridPoint';
import { IsoDrawHelpers } from './IsoDrawHelpers';

/**
 * Draws isometric cartoon furniture & station status overlays with soft contact shadows.
 */
export class FurnitureRenderer {
  private readonly projector: IIsometricProjector;
  private readonly cookingService: ICookingService;
  private readonly customerService: ICustomerService;
  private readonly recipeRepo: IRecipeRepository;

  constructor(
    projector: IIsometricProjector,
    cookingService: ICookingService,
    customerService: ICustomerService,
    recipeRepo: IRecipeRepository,
  ) {
    this.projector = projector;
    this.cookingService = cookingService;
    this.customerService = customerService;
    this.recipeRepo = recipeRepo;
  }

  public renderFurniture(ctx: CanvasRenderingContext2D, item: PlacedFurniture, timeSec: number, isGhost = false): void {
    const center = this.projector.gridToScreen(item.position.col + 0.5, item.position.row + 0.5);
    const scale = this.projector.tileWidth / 96;

    ctx.save();
    ctx.translate(center.x, center.y);
    ctx.scale(scale, scale);
    if (isGhost) ctx.globalAlpha = 0.6;

    const origin: ScreenPoint = { x: 0, y: 0 };

    switch (item.definitionId) {
      case 'stove':
        this.drawStove(ctx, origin, item.instanceId, timeSec, isGhost);
        break;
      case 'counter':
        this.drawCounter(ctx, origin, item.instanceId, isGhost);
        break;
      case 'table':
        this.drawTable(ctx, origin, item.instanceId, timeSec, isGhost);
        break;
      case 'plant':
        this.drawPlant(ctx, origin);
        break;
      case 'flowerpot':
        this.drawFlowerPot(ctx, origin);
        break;
      case 'lamp':
        this.drawLamp(ctx, origin, timeSec);
        break;
      case 'bookshelf':
        this.drawBookshelf(ctx, origin);
        break;
      case 'jukebox':
        this.drawJukebox(ctx, origin, timeSec);
        break;
      case 'fountain':
        this.drawFountain(ctx, origin, timeSec);
        break;
      case 'gold_statue':
        this.drawGoldStatue(ctx, origin, timeSec);
        break;
      case 'teal_rug':
        this.drawRug(ctx, origin, '#0284c7', '#7dd3fc', '#38bdf8');
        break;
      case 'rug':
        this.drawRug(ctx, origin, '#d95d39', '#f4d35e', '#e07a5f');
        break;
      default:
        this.drawPlant(ctx, origin);
    }

    ctx.restore();
  }

  private drawContactShadow(ctx: CanvasRenderingContext2D, rx: number, ry: number, yOffset = 6): void {
    ctx.fillStyle = 'rgba(42, 26, 14, 0.18)';
    ctx.beginPath();
    ctx.ellipse(0, yOffset, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawStove(
    ctx: CanvasRenderingContext2D,
    center: ScreenPoint,
    instanceId: string,
    timeSec: number,
    isGhost: boolean,
  ): void {
    this.drawContactShadow(ctx, 35, 17, 5);
    IsoDrawHelpers.drawIsoBox(ctx, center, 66, 33, 34, '#fffaf5', '#e8dfd5', '#d6c8ba');

    ctx.fillStyle = '#333840';
    ctx.beginPath();
    ctx.ellipse(center.x - 10, center.y - 35, 9, 4.5, 0, 0, Math.PI * 2);
    ctx.ellipse(center.x + 11, center.y - 32, 9, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.moveTo(center.x + 6, center.y - 14);
    ctx.lineTo(center.x + 26, center.y - 24);
    ctx.lineTo(center.x + 26, center.y - 8);
    ctx.lineTo(center.x + 6, center.y + 2);
    ctx.closePath();
    ctx.fill();

    if (isGhost) return;
    const stove = this.cookingService.getStove(instanceId);
    if (!stove) return;

    if (stove.state === StoveState.Idle) {
      const pulse = 0.85 + Math.sin(timeSec * 4) * 0.15;
      ctx.save();
      ctx.globalAlpha = pulse;
      IsoDrawHelpers.drawRoundedPill(ctx, center.x, center.y - 62, 34, 24, 12, '#fff7ed', '#f97316');
      ctx.font = '15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🍳', center.x, center.y - 61);
      ctx.restore();
      return;
    }

    const recipe = stove.activeRecipeId ? this.recipeRepo.getById(stove.activeRecipeId) : undefined;
    const icon = recipe?.icon ?? '🍲';

    if (stove.state === StoveState.Cooking) {
      // Warm glow under burner while cooking
      ctx.fillStyle = 'rgba(249, 115, 22, 0.35)';
      ctx.beginPath();
      ctx.ellipse(center.x, center.y - 34, 16, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      this.drawProgressRing(ctx, center.x, center.y - 60, stove.progress, '#f97316', icon);
    } else {
      const bob = Math.sin(timeSec * 6) * 4;
      const borderColor = stove.isFresh ? '#f59e0b' : '#22c55e';
      const fillColor = stove.isFresh ? '#fef3c7' : '#dcfce7';
      IsoDrawHelpers.drawRoundedPill(ctx, center.x, center.y - 66 + bob, 44, 30, 15, fillColor, borderColor);
      ctx.font = '18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(icon, center.x, center.y - 65 + bob);
    }
  }

  private drawCounter(
    ctx: CanvasRenderingContext2D,
    center: ScreenPoint,
    instanceId: string,
    isGhost: boolean,
  ): void {
    this.drawContactShadow(ctx, 36, 18, 5);
    IsoDrawHelpers.drawIsoBox(ctx, center, 68, 34, 30, '#f4f8fb', '#5fa8d3', '#3f84ad');

    if (isGhost) return;
    const counter = this.cookingService.getCounters().find((c) => c.furnitureId === instanceId);
    if (!counter?.stock) return;

    const recipe = this.recipeRepo.getById(counter.stock.recipeId);
    const icon = recipe?.icon ?? '🍽️';

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(center.x, center.y - 32, 16, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = '20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(icon, center.x, center.y - 40);

    const badgeColor = counter.stock.isFresh ? '#f59e0b' : '#2563eb';
    IsoDrawHelpers.drawRoundedPill(ctx, center.x + 20, center.y - 48, 28, 18, 9, badgeColor, '#ffffff');
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText(`x${counter.stock.portions}`, center.x + 20, center.y - 48);
  }

  private drawTable(
    ctx: CanvasRenderingContext2D,
    center: ScreenPoint,
    instanceId: string,
    timeSec: number,
    isGhost: boolean,
  ): void {
    this.drawContactShadow(ctx, 24, 12, 4);
    IsoDrawHelpers.drawIsoBox(ctx, { x: center.x, y: center.y + 4 }, 14, 7, 20, '#8d5524', '#6f411a', '#593312');
    IsoDrawHelpers.drawIsoBox(ctx, { x: center.x, y: center.y - 16 }, 56, 28, 7, '#fff7ed', '#e7c6a5', '#d4a373');

    if (isGhost) return;
    const table = this.customerService.getTable(instanceId);
    if (!table) return;

    if (table.servedRecipeId) {
      const recipe = this.recipeRepo.getById(table.servedRecipeId);
      ctx.font = '18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(recipe?.icon ?? '🍽️', center.x, center.y - 26);
    } else if (table.isDirty) {
      const bob = Math.sin(timeSec * 5) * 2.5;
      IsoDrawHelpers.drawRoundedPill(ctx, center.x, center.y - 44 + bob, 36, 24, 12, '#fef2f2', '#ef4444');
      ctx.font = '15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🧽', center.x, center.y - 43 + bob);
    }
  }

  private drawPlant(ctx: CanvasRenderingContext2D, center: ScreenPoint): void {
    this.drawContactShadow(ctx, 18, 9, 4);
    IsoDrawHelpers.drawIsoBox(ctx, center, 28, 14, 18, '#c96f49', '#b55d3a', '#93482b');
    const clusters: readonly [number, number, number][] = [
      [center.x - 10, center.y - 26, 10],
      [center.x + 10, center.y - 26, 10],
      [center.x, center.y - 32, 13],
    ];
    for (const [cx, cy, r] of clusters) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = '#2d936c';
      ctx.fill();
      ctx.strokeStyle = '#1d6b4d';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  private drawFlowerPot(ctx: CanvasRenderingContext2D, center: ScreenPoint): void {
    this.drawPlant(ctx, center);
    const blossoms: readonly [number, number, string][] = [
      [-9, -28, '#f472b6'],
      [8, -26, '#fbbf24'],
      [0, -37, '#fb7185'],
    ];
    for (const [dx, dy, color] of blossoms) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(center.x + dx, center.y + dy, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawLamp(ctx: CanvasRenderingContext2D, center: ScreenPoint, timeSec: number): void {
    this.drawContactShadow(ctx, 15, 7, 2);
    ctx.fillStyle = '#6c584c';
    ctx.beginPath();
    ctx.ellipse(center.x, center.y, 12, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6c584c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(center.x, center.y);
    ctx.lineTo(center.x, center.y - 46);
    ctx.stroke();

    const glowAlpha = 0.22 + Math.sin(timeSec * 3) * 0.05;
    ctx.fillStyle = `rgba(255, 214, 102, ${glowAlpha})`;
    ctx.beginPath();
    ctx.arc(center.x, center.y - 48, 30, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f4a261';
    ctx.beginPath();
    ctx.moveTo(center.x - 13, center.y - 42);
    ctx.lineTo(center.x + 13, center.y - 42);
    ctx.lineTo(center.x + 8, center.y - 58);
    ctx.lineTo(center.x - 8, center.y - 58);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#9c5a25';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  private drawBookshelf(ctx: CanvasRenderingContext2D, center: ScreenPoint): void {
    this.drawContactShadow(ctx, 30, 15, 4);
    IsoDrawHelpers.drawIsoBox(ctx, center, 52, 24, 48, '#b07d4f', '#8d5b34', '#704523');
    // Colorful book spines
    const colors = ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b'];
    for (let i = 0; i < 4; i += 1) {
      ctx.fillStyle = colors[i];
      ctx.fillRect(center.x + 4 + i * 5, center.y - 34 + i * 2, 4, 12);
    }
  }

  private drawJukebox(ctx: CanvasRenderingContext2D, center: ScreenPoint, timeSec: number): void {
    this.drawContactShadow(ctx, 26, 13, 4);
    IsoDrawHelpers.drawIsoBox(ctx, center, 44, 22, 42, '#ef4444', '#b91c1c', '#991b1b');
    const pulse = 0.7 + Math.sin(timeSec * 6) * 0.3;
    ctx.fillStyle = `rgba(253, 224, 71, ${pulse})`;
    ctx.beginPath();
    ctx.arc(center.x, center.y - 44, 15, Math.PI, 0);
    ctx.fill();
    ctx.font = '14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🎵', center.x, center.y - 58 + Math.sin(timeSec * 5) * 3);
  }

  private drawFountain(ctx: CanvasRenderingContext2D, center: ScreenPoint, timeSec: number): void {
    this.drawContactShadow(ctx, 30, 15, 4);
    IsoDrawHelpers.drawIsoBox(ctx, center, 54, 27, 16, '#e2e8f0', '#cbd5e1', '#94a3b8');
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.ellipse(center.x, center.y - 16, 20, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    const spray = Math.sin(timeSec * 8) * 3;
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(center.x, center.y - 16);
    ctx.lineTo(center.x, center.y - 38 + spray);
    ctx.stroke();
  }

  private drawGoldStatue(ctx: CanvasRenderingContext2D, center: ScreenPoint, timeSec: number): void {
    this.drawContactShadow(ctx, 22, 11, 4);
    IsoDrawHelpers.drawIsoBox(ctx, center, 34, 17, 18, '#fde68a', '#f59e0b', '#b45309');
    ctx.font = '24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🏆', center.x, center.y - 34 + Math.sin(timeSec * 3) * 1.5);
  }

  private drawRug(
    ctx: CanvasRenderingContext2D,
    center: ScreenPoint,
    outerFill: string,
    outerStroke: string,
    innerFill: string,
  ): void {
    IsoDrawHelpers.drawDiamond(ctx, center, 76, 38, outerFill, outerStroke, 2.5);
    IsoDrawHelpers.drawDiamond(ctx, center, 52, 26, innerFill, '#fff3b0', 1.5);
  }

  private drawProgressRing(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    progress: number,
    color: string,
    icon: string,
  ): void {
    const radius = 18;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, radius, -Math.PI * 0.5, -Math.PI * 0.5 + progress * Math.PI * 2);
    ctx.stroke();

    ctx.font = '16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(icon, x, y + 1);
  }
}
