import { IEventBus } from '../core/interfaces/IEventBus';
import { IRecipeRepository } from '../core/interfaces/IRepositories';
import { IIsometricProjector } from '../core/interfaces/IServices';
import { ICookingService, ICustomerService } from '../core/interfaces/ISimulationServices';
import { PlacedFurniture } from '../core/types/DomainModels';
import { FacingDirection, StoveState } from '../core/types/GameEnums';
import { ScreenPoint } from '../core/types/GridPoint';
import { IsoDrawHelpers } from './IsoDrawHelpers';

const BOUNCE_DURATION_MS = 240;

/**
 * Draws isometric cartoon furniture with real directional rotation (FacingDirection),
 * click squash-and-stretch bounce feedback, and station status overlays.
 */
export class FurnitureRenderer {
  private readonly projector: IIsometricProjector;
  private readonly cookingService: ICookingService;
  private readonly customerService: ICustomerService;
  private readonly recipeRepo: IRecipeRepository;
  private readonly bounceStartMs = new Map<string, number>();

  constructor(
    projector: IIsometricProjector,
    cookingService: ICookingService,
    customerService: ICustomerService,
    recipeRepo: IRecipeRepository,
    eventBus: IEventBus,
  ) {
    this.projector = projector;
    this.cookingService = cookingService;
    this.customerService = customerService;
    this.recipeRepo = recipeRepo;

    eventBus.on('vfx:bounce', ({ instanceId }) => {
      this.bounceStartMs.set(instanceId, performance.now());
    });
    eventBus.on('customer:served', ({ tableId }) => {
      this.bounceStartMs.set(tableId, performance.now());
    });
    eventBus.on('table:cleaned', ({ tableId }) => {
      this.bounceStartMs.set(tableId, performance.now());
    });
  }

  public renderFurniture(ctx: CanvasRenderingContext2D, item: PlacedFurniture, timeSec: number, isGhost = false): void {
    const center = this.projector.gridToScreen(item.position.col + 0.5, item.position.row + 0.5);
    const scale = this.projector.tileWidth / 96;
    const bounce = this.computeBounceScale(item.instanceId);
    const flipX = item.facing === FacingDirection.West || item.facing === FacingDirection.North ? -1 : 1;

    ctx.save();
    ctx.translate(center.x, center.y);
    ctx.scale(scale * bounce.sx, scale * bounce.sy);
    if (isGhost) ctx.globalAlpha = 0.65;

    const origin: ScreenPoint = { x: 0, y: 0 };

    // Draw directional furniture body (mirrored cleanly when rotated 90 deg)
    ctx.save();
    ctx.scale(flipX, 1);
    this.drawFurnitureGeometry(ctx, origin, item, timeSec);
    ctx.restore();

    // Draw un-mirrored crisp overlays (icons, portion badges, cook rings, direction arrow)
    if (isGhost) {
      this.drawFacingArrow(ctx, item.facing);
    } else {
      this.drawStationOverlay(ctx, origin, item, timeSec);
    }

    ctx.restore();
  }

  private computeBounceScale(instanceId: string): { sx: number; sy: number } {
    const start = this.bounceStartMs.get(instanceId);
    if (!start) return { sx: 1, sy: 1 };
    const elapsed = performance.now() - start;
    if (elapsed >= BOUNCE_DURATION_MS) {
      this.bounceStartMs.delete(instanceId);
      return { sx: 1, sy: 1 };
    }
    const wave = Math.sin((elapsed / BOUNCE_DURATION_MS) * Math.PI);
    return { sx: 1 + wave * 0.1, sy: 1 - wave * 0.08 };
  }

  private drawFurnitureGeometry(
    ctx: CanvasRenderingContext2D,
    origin: ScreenPoint,
    item: PlacedFurniture,
    timeSec: number,
  ): void {
    switch (item.definitionId) {
      case 'stove':
        this.drawStoveBody(ctx, origin, item.instanceId);
        break;
      case 'counter':
        this.drawCounterBody(ctx, origin);
        break;
      case 'table':
        this.drawTableBody(ctx, origin, item.facing);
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
  }

  private drawStationOverlay(
    ctx: CanvasRenderingContext2D,
    origin: ScreenPoint,
    item: PlacedFurniture,
    timeSec: number,
  ): void {
    if (item.definitionId === 'stove') {
      this.drawStoveOverlay(ctx, origin, item.instanceId, timeSec);
    } else if (item.definitionId === 'counter') {
      this.drawCounterOverlay(ctx, origin, item.instanceId);
    } else if (item.definitionId === 'table') {
      this.drawTableOverlay(ctx, origin, item.instanceId, timeSec);
    } else if (item.definitionId === 'jukebox') {
      ctx.font = '14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🎵', origin.x, origin.y - 58 + Math.sin(timeSec * 5) * 3);
    } else if (item.definitionId === 'gold_statue') {
      ctx.font = '24px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏆', origin.x, origin.y - 34 + Math.sin(timeSec * 3) * 1.5);
    }
  }

  private drawFacingArrow(ctx: CanvasRenderingContext2D, facing: FacingDirection): void {
    const vectors: Record<FacingDirection, [number, number]> = {
      [FacingDirection.South]: [22, 11],
      [FacingDirection.West]: [-22, 11],
      [FacingDirection.North]: [-22, -11],
      [FacingDirection.East]: [22, -11],
    };
    const [dx, dy] = vectors[facing];
    ctx.save();
    ctx.strokeStyle = '#f59e0b';
    ctx.fillStyle = '#fef3c7';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -48);
    ctx.lineTo(dx, -48 + dy);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(dx, -48 + dy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawContactShadow(ctx: CanvasRenderingContext2D, rx: number, ry: number, yOffset = 6): void {
    ctx.fillStyle = 'rgba(42, 26, 14, 0.18)';
    ctx.beginPath();
    ctx.ellipse(0, yOffset, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawStoveBody(ctx: CanvasRenderingContext2D, center: ScreenPoint, instanceId: string): void {
    this.drawContactShadow(ctx, 35, 17, 5);
    IsoDrawHelpers.drawIsoBox(ctx, center, 66, 33, 34, '#fffaf5', '#e8dfd5', '#d6c8ba');

    ctx.fillStyle = '#333840';
    ctx.beginPath();
    ctx.ellipse(center.x - 10, center.y - 35, 9, 4.5, 0, 0, Math.PI * 2);
    ctx.ellipse(center.x + 11, center.y - 32, 9, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Oven window + chrome handle on front-right face (flips when rotated!)
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.moveTo(center.x + 6, center.y - 14);
    ctx.lineTo(center.x + 26, center.y - 24);
    ctx.lineTo(center.x + 26, center.y - 8);
    ctx.lineTo(center.x + 6, center.y + 2);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(center.x + 8, center.y - 17);
    ctx.lineTo(center.x + 24, center.y - 25);
    ctx.stroke();

    const stove = this.cookingService.getStove(instanceId);
    if (stove?.state === StoveState.Cooking) {
      ctx.fillStyle = 'rgba(249, 115, 22, 0.35)';
      ctx.beginPath();
      ctx.ellipse(center.x, center.y - 34, 16, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawStoveOverlay(ctx: CanvasRenderingContext2D, center: ScreenPoint, instanceId: string, timeSec: number): void {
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

  private drawCounterBody(ctx: CanvasRenderingContext2D, center: ScreenPoint): void {
    this.drawContactShadow(ctx, 36, 18, 5);
    IsoDrawHelpers.drawIsoBox(ctx, center, 68, 34, 30, '#f4f8fb', '#5fa8d3', '#3f84ad');
    // Glass display trim on front face (visibly flips when rotated!)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.beginPath();
    ctx.moveTo(center.x + 5, center.y - 20);
    ctx.lineTo(center.x + 28, center.y - 31);
    ctx.lineTo(center.x + 28, center.y - 17);
    ctx.lineTo(center.x + 5, center.y - 6);
    ctx.closePath();
    ctx.fill();
  }

  private drawCounterOverlay(ctx: CanvasRenderingContext2D, center: ScreenPoint, instanceId: string): void {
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

  private drawTableBody(ctx: CanvasRenderingContext2D, center: ScreenPoint, facing: FacingDirection): void {
    this.drawContactShadow(ctx, 26, 13, 5);
    // Cute side chairs positioned according to facing (clearly rotates with R!)
    const backChairOffset = facing === FacingDirection.North || facing === FacingDirection.East ? -1 : 1;
    IsoDrawHelpers.drawIsoBox(
      ctx,
      { x: center.x - 20 * backChairOffset, y: center.y - 6 },
      16,
      8,
      14,
      '#fff7ed',
      '#d4a373',
      '#b07d4f',
    );
    // Table leg & top
    IsoDrawHelpers.drawIsoBox(ctx, { x: center.x, y: center.y + 4 }, 14, 7, 20, '#8d5524', '#6f411a', '#593312');
    IsoDrawHelpers.drawIsoBox(ctx, { x: center.x, y: center.y - 16 }, 54, 27, 7, '#fff7ed', '#e7c6a5', '#d4a373');
    // Front chair
    IsoDrawHelpers.drawIsoBox(
      ctx,
      { x: center.x + 20 * backChairOffset, y: center.y + 8 },
      16,
      8,
      14,
      '#fff7ed',
      '#d4a373',
      '#b07d4f',
    );
  }

  private drawTableOverlay(ctx: CanvasRenderingContext2D, center: ScreenPoint, instanceId: string, timeSec: number): void {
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

  private drawGoldStatue(ctx: CanvasRenderingContext2D, center: ScreenPoint, _timeSec: number): void {
    this.drawContactShadow(ctx, 22, 11, 4);
    IsoDrawHelpers.drawIsoBox(ctx, center, 34, 17, 18, '#fde68a', '#f59e0b', '#b45309');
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
