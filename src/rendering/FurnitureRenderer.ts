import { IEventBus } from '../core/interfaces/IEventBus';
import { IIsometricProjector } from '../core/interfaces/IServices';
import { ICookingService, ICustomerService } from '../core/interfaces/ISimulationServices';
import { PlacedFurniture } from '../core/types/DomainModels';
import { FacingDirection, StoveState } from '../core/types/GameEnums';
import { ScreenPoint } from '../core/types/GridPoint';
import { DishIconRenderer } from './DishIconRenderer';
import { IsoDrawHelpers } from './IsoDrawHelpers';

const BOUNCE_DURATION_MS = 240;

/**
 * Draws detailed isometric cartoon furniture with real directional rotation (FacingDirection),
 * click squash-and-stretch bounce feedback, and station status overlays.
 */
export class FurnitureRenderer {
  private readonly projector: IIsometricProjector;
  private readonly cookingService: ICookingService;
  private readonly customerService: ICustomerService;
  private readonly bounceStartMs = new Map<string, number>();

  constructor(
    projector: IIsometricProjector,
    cookingService: ICookingService,
    customerService: ICustomerService,
    eventBus: IEventBus,
  ) {
    this.projector = projector;
    this.cookingService = cookingService;
    this.customerService = customerService;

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

    ctx.save();
    ctx.scale(flipX, 1);
    this.drawFurnitureGeometry(ctx, origin, item, timeSec);
    ctx.restore();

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
        this.drawTableBody(ctx, origin, item.facing, item.instanceId);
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
      ctx.fillText('🎵', origin.x, origin.y - 62 + Math.sin(timeSec * 5) * 3);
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

    const stove = this.cookingService.getStove(instanceId);
    const isCooking = stove?.state === StoveState.Cooking;

    // 4 crisp stove burners + grates
    const burners: readonly [number, number][] = [
      [-11, -34],
      [11, -31],
      [-2, -41],
      [0, -26],
    ];
    for (const [bx, by] of burners) {
      ctx.fillStyle = '#333840';
      ctx.beginPath();
      ctx.ellipse(center.x + bx, center.y + by, 7, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Metallic skillet/pan sitting on burner while cooking
    if (isCooking) {
      ctx.fillStyle = 'rgba(249, 115, 22, 0.45)';
      ctx.beginPath();
      ctx.ellipse(center.x, center.y - 33, 14, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(center.x, center.y - 36, 11, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(center.x + 10, center.y - 36);
      ctx.lineTo(center.x + 22, center.y - 39);
      ctx.stroke();
    }

    // Control knobs along front lip
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.arc(center.x + 6 + i * 7, center.y - 24 - i * 3.2, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Oven door glass window + baking glow + chrome handle
    ctx.fillStyle = isCooking ? '#ea580c' : '#334155';
    ctx.beginPath();
    ctx.moveTo(center.x + 6, center.y - 14);
    ctx.lineTo(center.x + 26, center.y - 24);
    ctx.lineTo(center.x + 26, center.y - 8);
    ctx.lineTo(center.x + 6, center.y + 2);
    ctx.closePath();
    ctx.fill();

    if (isCooking) {
      ctx.fillStyle = 'rgba(253, 224, 71, 0.55)';
      ctx.beginPath();
      ctx.moveTo(center.x + 9, center.y - 11);
      ctx.lineTo(center.x + 23, center.y - 18);
      ctx.lineTo(center.x + 23, center.y - 11);
      ctx.lineTo(center.x + 9, center.y - 4);
      ctx.closePath();
      ctx.fill();
    }

    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(center.x + 8, center.y - 17);
    ctx.lineTo(center.x + 24, center.y - 25);
    ctx.stroke();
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

    if (stove.state === StoveState.Cooking) {
      this.drawProgressRing(ctx, center.x, center.y - 60, stove.progress, '#f97316', stove.activeRecipeId ?? 'espresso');
    } else {
      const bob = Math.sin(timeSec * 6) * 4;
      const borderColor = stove.isFresh ? '#f59e0b' : '#22c55e';
      const fillColor = stove.isFresh ? '#fef3c7' : '#dcfce7';
      IsoDrawHelpers.drawRoundedPill(ctx, center.x, center.y - 66 + bob, 44, 30, 15, fillColor, borderColor);
      DishIconRenderer.drawDish(ctx, stove.activeRecipeId ?? 'espresso', center.x, center.y - 66 + bob, 0.9, false);
    }
  }

  private drawCounterBody(ctx: CanvasRenderingContext2D, center: ScreenPoint): void {
    this.drawContactShadow(ctx, 36, 18, 5);
    IsoDrawHelpers.drawIsoBox(ctx, center, 68, 34, 30, '#fff7ed', '#5fa8d3', '#3f84ad');

    // Wood counter lip & recessed glass display sneeze-guard
    ctx.strokeStyle = '#b07d4f';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(center.x - 33, center.y - 30);
    ctx.lineTo(center.x, center.y - 13);
    ctx.lineTo(center.x + 33, center.y - 30);
    ctx.stroke();

    ctx.fillStyle = 'rgba(224, 242, 254, 0.48)';
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(center.x + 5, center.y - 22);
    ctx.lineTo(center.x + 28, center.y - 33);
    ctx.lineTo(center.x + 28, center.y - 15);
    ctx.lineTo(center.x + 5, center.y - 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  private drawCounterOverlay(ctx: CanvasRenderingContext2D, center: ScreenPoint, instanceId: string): void {
    const counter = this.cookingService.getCounters().find((c) => c.furnitureId === instanceId);
    if (!counter?.stock) return;

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(center.x, center.y - 32, 16, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Pass includePlate = false because the counter already draws its serving platter!
    DishIconRenderer.drawDish(ctx, counter.stock.recipeId, center.x, center.y - 36, 1.0, false);

    const badgeColor = counter.stock.isFresh ? '#f59e0b' : '#2563eb';
    IsoDrawHelpers.drawRoundedPill(ctx, center.x + 20, center.y - 48, 28, 18, 9, badgeColor, '#ffffff');
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`x${counter.stock.portions}`, center.x + 20, center.y - 48);
  }

  private drawTableBody(
    ctx: CanvasRenderingContext2D,
    center: ScreenPoint,
    facing: FacingDirection,
    instanceId: string,
  ): void {
    this.drawContactShadow(ctx, 27, 13, 5);
    const dir = facing === FacingDirection.North || facing === FacingDirection.East ? -1 : 1;

    // Back chair with cushion & backrest
    this.drawChair(ctx, center.x - 20 * dir, center.y - 7);
    // Table pedestal & wood tabletop
    IsoDrawHelpers.drawIsoBox(ctx, { x: center.x, y: center.y + 4 }, 14, 7, 20, '#8d5524', '#6f411a', '#593312');
    IsoDrawHelpers.drawIsoBox(ctx, { x: center.x, y: center.y - 16 }, 54, 27, 7, '#fff7ed', '#e7c6a5', '#d4a373');
    // Cozy bistro table runner
    IsoDrawHelpers.drawDiamond(ctx, { x: center.x, y: center.y - 23 }, 34, 15, '#ef4444', '#b91c1c', 1);
    IsoDrawHelpers.drawDiamond(ctx, { x: center.x, y: center.y - 23 }, 22, 9, '#fef2f2');

    // Tiny bud vase centerpiece when table has no served food
    const table = this.customerService.getTable(instanceId);
    if (table && !table.servedRecipeId && !table.isDirty) {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(center.x - 2, center.y - 29, 4, 5);
      ctx.fillStyle = '#f472b6';
      ctx.beginPath();
      ctx.arc(center.x, center.y - 31, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Front chair
    this.drawChair(ctx, center.x + 20 * dir, center.y + 8);
  }

  private drawChair(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    IsoDrawHelpers.drawIsoBox(ctx, { x, y }, 15, 7.5, 11, '#f8fafc', '#d4a373', '#b07d4f');
    // Upright chair backrest
    ctx.fillStyle = '#9c6644';
    ctx.strokeStyle = '#3a2a22';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(x - 6, y - 22, 12, 11, 2);
    ctx.fill();
    ctx.stroke();
  }

  private drawTableOverlay(ctx: CanvasRenderingContext2D, center: ScreenPoint, instanceId: string, timeSec: number): void {
    const table = this.customerService.getTable(instanceId);
    if (!table) return;

    if (table.servedRecipeId) {
      DishIconRenderer.drawDish(ctx, table.servedRecipeId, center.x, center.y - 26, 0.9, true);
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
    // Warm oak cabinet shell
    IsoDrawHelpers.drawIsoBox(ctx, center, 52, 24, 52, '#c89b6b', '#8d5b34', '#704523');

    // Three recessed dark shelf alcoves along the right-facing isometric panel
    const shelfOffsets = [-11, -24, -37];
    const bookColors = ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7'];

    for (let s = 0; s < shelfOffsets.length; s += 1) {
      const baseY = center.y + shelfOffsets[s];
      ctx.fillStyle = '#3f2615';
      ctx.beginPath();
      ctx.moveTo(center.x + 3, baseY);
      ctx.lineTo(center.x + 23, baseY - 10);
      ctx.lineTo(center.x + 23, baseY - 20);
      ctx.lineTo(center.x + 3, baseY - 10);
      ctx.closePath();
      ctx.fill();

      // Colorful upright books of varied heights on each shelf
      for (let b = 0; b < 4; b += 1) {
        const bx = center.x + 5 + b * 4.5;
        const by = baseY - 1 - b * 2.2;
        const bh = 7 + ((s + b) % 3) * 1.6;
        ctx.fillStyle = bookColors[(s * 2 + b) % bookColors.length];
        ctx.fillRect(bx, by - bh, 3.6, bh);
      }
    }

    // Cozy tiny ceramic mug & mini plant sitting on top of the bookshelf
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(center.x - 8, center.y - 59, 6, 6);
    ctx.fillStyle = '#2d936c';
    ctx.beginPath();
    ctx.arc(center.x + 7, center.y - 60, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawJukebox(ctx: CanvasRenderingContext2D, center: ScreenPoint, timeSec: number): void {
    this.drawContactShadow(ctx, 27, 14, 4);
    // Retro mahogany cabinet
    IsoDrawHelpers.drawIsoBox(ctx, center, 46, 23, 38, '#b45309', '#92400e', '#78350f');

    // Classic glowing neon arch dome
    const neonPulse = 0.78 + Math.sin(timeSec * 5) * 0.22;
    ctx.fillStyle = `rgba(251, 146, 60, ${neonPulse})`;
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(center.x, center.y - 40, 16, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner glass window showing a spinning black vinyl record!
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(center.x, center.y - 40, 10, Math.PI, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(center.x, center.y - 42, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Golden speaker grille bars on lower front-right face
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 3; i += 1) {
      const y = center.y - 10 - i * 6;
      ctx.beginPath();
      ctx.moveTo(center.x + 4, y);
      ctx.lineTo(center.x + 20, y - 8);
      ctx.stroke();
    }
  }

  private drawFountain(ctx: CanvasRenderingContext2D, center: ScreenPoint, timeSec: number): void {
    this.drawContactShadow(ctx, 30, 15, 4);
    IsoDrawHelpers.drawIsoBox(ctx, center, 56, 28, 14, '#f1f5f9', '#cbd5e1', '#94a3b8');
    // Turquoise basin water + animated ripple
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.ellipse(center.x, center.y - 14, 21, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    const ripple = (timeSec * 12) % 10;
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.75)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(center.x, center.y - 14, 6 + ripple, 3 + ripple * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Upper tier pedestal + dual sparkling water arcs
    IsoDrawHelpers.drawIsoBox(ctx, { x: center.x, y: center.y - 14 }, 20, 10, 14, '#e2e8f0', '#cbd5e1', '#94a3b8');
    const arcBob = Math.sin(timeSec * 8) * 2.5;
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 2;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(center.x, center.y - 28);
      ctx.quadraticCurveTo(center.x + dir * 10, center.y - 42 + arcBob, center.x + dir * 14, center.y - 16);
      ctx.stroke();
    }
  }

  private drawGoldStatue(ctx: CanvasRenderingContext2D, center: ScreenPoint, timeSec: number): void {
    this.drawContactShadow(ctx, 22, 11, 4);
    // Marble pedestal + red velvet cushion
    IsoDrawHelpers.drawIsoBox(ctx, center, 34, 17, 18, '#f8fafc', '#cbd5e1', '#94a3b8');
    IsoDrawHelpers.drawDiamond(ctx, { x: center.x, y: center.y - 18 }, 22, 11, '#dc2626', '#991b1b', 1.2);

    // Hand-crafted golden chalice trophy
    const shine = Math.sin(timeSec * 4) * 1.2;
    const baseY = center.y - 22 + shine;
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.4;
    ctx.fillRect(center.x - 5, baseY - 3, 10, 4);
    ctx.strokeRect(center.x - 5, baseY - 3, 10, 4);
    ctx.fillRect(center.x - 2, baseY - 10, 4, 7);

    // Chalice cup + handles
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(center.x - 9, baseY - 24);
    ctx.lineTo(center.x + 9, baseY - 24);
    ctx.quadraticCurveTo(center.x + 7, baseY - 10, center.x, baseY - 10);
    ctx.quadraticCurveTo(center.x - 7, baseY - 10, center.x - 9, baseY - 24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(center.x - 9, baseY - 18, 3.5, Math.PI * 0.5, Math.PI * 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(center.x + 9, baseY - 18, 3.5, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();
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
    recipeId: string,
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

    DishIconRenderer.drawDish(ctx, recipeId, x, y, 0.72, false);
  }
}
