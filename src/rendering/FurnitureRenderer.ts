import { IRecipeRepository } from '../core/interfaces/IRepositories';
import { IIsometricProjector } from '../core/interfaces/IServices';
import { ICookingService, ICustomerService } from '../core/interfaces/ISimulationServices';
import { PlacedFurniture } from '../core/types/DomainModels';
import { FurnitureCategory, StoveState } from '../core/types/GameEnums';
import { ScreenPoint } from '../core/types/GridPoint';
import { IsoDrawHelpers } from './IsoDrawHelpers';

/**
 * Draws isometric cartoon furniture & station status overlays (cook rings, counter portions, dirty tables).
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
    ctx.save();
    if (isGhost) ctx.globalAlpha = 0.6;

    switch (item.definitionId) {
      case 'stove':
        this.drawStove(ctx, center, item.instanceId, timeSec, isGhost);
        break;
      case 'counter':
        this.drawCounter(ctx, center, item.instanceId, isGhost);
        break;
      case 'table':
        this.drawTable(ctx, center, item.instanceId, timeSec, isGhost);
        break;
      case 'plant':
        this.drawPlant(ctx, center);
        break;
      case 'lamp':
        this.drawLamp(ctx, center, timeSec);
        break;
      case 'rug':
        this.drawRug(ctx, center);
        break;
      default:
        if (item.category === FurnitureCategory.Decor) {
          this.drawPlant(ctx, center);
        }
    }
    ctx.restore();
  }

  private drawStove(
    ctx: CanvasRenderingContext2D,
    center: ScreenPoint,
    instanceId: string,
    timeSec: number,
    isGhost: boolean,
  ): void {
    IsoDrawHelpers.drawIsoBox(ctx, center, 66, 33, 34, '#fffaf5', '#e8dfd5', '#d6c8ba');

    // Stove burners
    ctx.fillStyle = '#333840';
    ctx.beginPath();
    ctx.ellipse(center.x - 10, center.y - 35, 9, 4.5, 0, 0, Math.PI * 2);
    ctx.ellipse(center.x + 11, center.y - 32, 9, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Oven window on right side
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
    IsoDrawHelpers.drawIsoBox(ctx, center, 68, 34, 30, '#f4f8fb', '#5fa8d3', '#3f84ad');

    if (isGhost) return;
    const counter = this.cookingService.getCounters().find((c) => c.furnitureId === instanceId);
    if (!counter?.stock) return;

    const recipe = this.recipeRepo.getById(counter.stock.recipeId);
    const icon = recipe?.icon ?? '🍽️';

    // Plate on counter top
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

    // Portion count badge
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
    // Table pedestal shadow
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.beginPath();
    ctx.ellipse(center.x, center.y + 4, 22, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Leg
    IsoDrawHelpers.drawIsoBox(ctx, { x: center.x, y: center.y + 4 }, 14, 7, 20, '#8d5524', '#6f411a', '#593312');
    // Tabletop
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

  private drawLamp(ctx: CanvasRenderingContext2D, center: ScreenPoint, timeSec: number): void {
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

    // Warm glow halo
    const glowAlpha = 0.18 + Math.sin(timeSec * 3) * 0.04;
    ctx.fillStyle = `rgba(255, 214, 102, ${glowAlpha})`;
    ctx.beginPath();
    ctx.arc(center.x, center.y - 48, 26, 0, Math.PI * 2);
    ctx.fill();

    // Lampshade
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

  private drawRug(ctx: CanvasRenderingContext2D, center: ScreenPoint): void {
    IsoDrawHelpers.drawDiamond(ctx, center, 76, 38, '#d95d39', '#f4d35e', 2.5);
    IsoDrawHelpers.drawDiamond(ctx, center, 52, 26, '#e07a5f', '#fff3b0', 1.5);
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
