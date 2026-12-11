import { IEventBus } from '../core/interfaces/IEventBus';
import { IIsometricProjector, ILocalizationService } from '../core/interfaces/IServices';
import { ICookingService, ICustomerService } from '../core/interfaces/ISimulationServices';
import { CookingStationType, PlacedFurniture } from '../core/types/DomainModels';
import { FacingDirection, FurnitureCategory, StoveState } from '../core/types/GameEnums';
import { ScreenPoint } from '../core/types/GridPoint';
import { DishIconRenderer } from './DishIconRenderer';
import { IsoDrawHelpers } from './IsoDrawHelpers';

const BOUNCE_DURATION_MS = 240;

/**
 * Draws detailed 3D isometric cartoon furniture with perspective-aligned faces,
 * true 3D chairs & bookshelves, click squash-and-stretch bounce feedback, and station overlays.
 */
export class FurnitureRenderer {
  private readonly projector: IIsometricProjector;
  private readonly cookingService: ICookingService;
  private readonly customerService: ICustomerService;
  private readonly i18n: ILocalizationService;
  private readonly bounceStartMs = new Map<string, number>();

  constructor(
    projector: IIsometricProjector,
    cookingService: ICookingService,
    customerService: ICustomerService,
    i18n: ILocalizationService,
    eventBus: IEventBus,
  ) {
    this.projector = projector;
    this.cookingService = cookingService;
    this.customerService = customerService;
    this.i18n = i18n;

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
      case 'espresso_machine':
        this.drawEspressoMachineBody(ctx, origin, item.instanceId, timeSec);
        break;
      case 'bakery_oven':
        this.drawBakeryOvenBody(ctx, origin, item.instanceId);
        break;
      case 'stove':
        this.drawStoveBody(ctx, origin, item.instanceId);
        break;
      case 'counter':
        this.drawCounterBody(ctx, origin, item.instanceId);
        break;
      case 'table':
        this.drawTableBody(ctx, origin, item.instanceId);
        break;
      case 'coffee_cart':
        this.drawCoffeeCart(ctx, origin);
        break;
      case 'armchair':
        this.drawArmchair(ctx, origin);
        break;
      case 'hedge_divider':
        this.drawHedgeDivider(ctx, origin);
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
    if (item.category === FurnitureCategory.Stove) {
      this.drawStoveOverlay(ctx, origin, item.instanceId, item.definitionId, timeSec);
    } else if (item.definitionId === 'counter') {
      this.drawCounterOverlay(ctx, origin, item.instanceId, timeSec);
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

  private drawContactShadow(ctx: CanvasRenderingContext2D, rx: number, ry: number, yOffset = 5): void {
    ctx.fillStyle = 'rgba(42, 26, 14, 0.16)';
    ctx.beginPath();
    ctx.ellipse(0, yOffset, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawEspressoMachineBody(
    ctx: CanvasRenderingContext2D,
    center: ScreenPoint,
    instanceId: string,
    timeSec: number,
  ): void {
    this.drawContactShadow(ctx, 34, 17, 5);
    // Warm honey-oak cabinet base + cream countertop
    IsoDrawHelpers.drawIsoBox(ctx, center, 64, 32, 22, '#fff7ed', '#c89b6b', '#a47549');
    IsoDrawHelpers.drawRightFaceQuad(ctx, center, 64, 32, 0.12, 0.88, 3, 18, '#784829', '#4a2e1b', 1);

    // Glossy Italian crimson espresso machine housing
    const bodyBase = { x: center.x, y: center.y - 22 };
    IsoDrawHelpers.drawIsoBox(ctx, bodyBase, 46, 22, 22, '#e2e8f0', '#dc2626', '#b91c1c');
    // Brushed stainless steel drip grid & front panel
    IsoDrawHelpers.drawRightFaceQuad(ctx, bodyBase, 46, 22, 0.08, 0.92, 0, 5, '#cbd5e1', '#475569', 1);
    IsoDrawHelpers.drawRightFaceQuad(ctx, bodyBase, 46, 22, 0.14, 0.86, 12, 20, '#f1f5f9', '#64748b', 1);

    // Twin chrome group heads & portafilters
    for (const [gx, gy] of [
      [8, -32],
      [16, -36],
    ]) {
      ctx.fillStyle = '#334155';
      ctx.fillRect(center.x + gx, center.y + gy, 5, 4);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(center.x + gx + 2, center.y + gy + 3);
      ctx.lineTo(center.x + gx + 8, center.y + gy + 6);
      ctx.stroke();
    }

    // Stacked white espresso cups on top warmer tray
    for (const [cx, cy] of [
      [-6, -47],
      [2, -45],
    ]) {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(center.x + cx, center.y + cy, 6, 6, 1.5);
      ctx.fill();
      ctx.stroke();
    }

    const stove = this.cookingService.getStove(instanceId);
    if (stove?.state === StoveState.Cooking) {
      const pulse = 0.65 + Math.sin(timeSec * 10) * 0.25;
      ctx.fillStyle = `rgba(34, 197, 94, ${pulse})`;
      ctx.beginPath();
      ctx.arc(center.x + 12, center.y - 40, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawBakeryOvenBody(ctx: CanvasRenderingContext2D, center: ScreenPoint, instanceId: string): void {
    this.drawContactShadow(ctx, 35, 17, 5);
    IsoDrawHelpers.drawIsoBox(ctx, center, 64, 32, 38, '#fff7ed', '#d97706', '#b45309');

    const stove = this.cookingService.getStove(instanceId);
    const isCooking = stove?.state === StoveState.Cooking;

    // Perspective-aligned glass oven window on right face
    IsoDrawHelpers.drawRightFaceQuad(
      ctx,
      center,
      64,
      32,
      0.14,
      0.86,
      10,
      27,
      isCooking ? '#f97316' : '#334155',
      '#78350f',
      1.3,
    );
    if (isCooking) {
      IsoDrawHelpers.drawRightFaceQuad(ctx, center, 64, 32, 0.24, 0.76, 13, 23, 'rgba(253, 224, 71, 0.6)');
    }

    // Brass oven door handle & control panel aligned to iso slope
    IsoDrawHelpers.drawRightFaceQuad(ctx, center, 64, 32, 0.16, 0.84, 29, 31, '#fef3c7', '#78350f', 0.9);
    // Copper chimney cap on top back corner
    IsoDrawHelpers.drawIsoBox(ctx, { x: center.x - 10, y: center.y - 41 }, 14, 7, 10, '#cbd5e1', '#94a3b8', '#64748b');
  }

  private drawStoveBody(ctx: CanvasRenderingContext2D, center: ScreenPoint, instanceId: string): void {
    this.drawContactShadow(ctx, 35, 17, 5);
    IsoDrawHelpers.drawIsoBox(ctx, center, 66, 33, 34, '#f8fafc', '#cbd5e1', '#94a3b8');

    const stove = this.cookingService.getStove(instanceId);
    const isCooking = stove?.state === StoveState.Cooking;

    // Dark recessed stovetop surface + 4 isometric burners
    IsoDrawHelpers.drawDiamond(ctx, { x: center.x, y: center.y - 34 }, 52, 26, '#334155', '#1e293b', 1);
    const burners: readonly [number, number][] = [
      [-10, -34],
      [10, -34],
      [0, -40],
      [0, -28],
    ];
    for (const [bx, by] of burners) {
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(center.x + bx, center.y + by, 6.5, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    if (isCooking) {
      ctx.fillStyle = 'rgba(249, 115, 22, 0.5)';
      ctx.beginPath();
      ctx.ellipse(center.x, center.y - 34, 11, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Skillet with isometric handle
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(center.x, center.y - 37, 10, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(center.x + 9, center.y - 37);
      ctx.lineTo(center.x + 21, center.y - 42);
      ctx.stroke();
    }

    // Aligned oven window + handle + burner knobs
    IsoDrawHelpers.drawRightFaceQuad(
      ctx,
      center,
      66,
      33,
      0.14,
      0.86,
      5,
      23,
      isCooking ? '#ea580c' : '#334155',
      '#1e293b',
      1.2,
    );
    if (isCooking) {
      IsoDrawHelpers.drawRightFaceQuad(ctx, center, 66, 33, 0.24, 0.76, 8, 19, 'rgba(253, 224, 71, 0.55)');
    }
    IsoDrawHelpers.drawRightFaceQuad(ctx, center, 66, 33, 0.16, 0.84, 24.5, 26.5, '#f8fafc', '#475569', 0.8);
    for (let i = 0; i < 4; i += 1) {
      const u = 0.18 + i * 0.2;
      IsoDrawHelpers.drawRightFaceQuad(ctx, center, 66, 33, u, u + 0.08, 28, 31, '#334155');
    }
  }

  private drawStoveOverlay(
    ctx: CanvasRenderingContext2D,
    center: ScreenPoint,
    instanceId: string,
    definitionId: string,
    timeSec: number,
  ): void {
    const stove = this.cookingService.getStove(instanceId);
    if (!stove) return;

    if (stove.state === StoveState.Idle) {
      const stationType: CookingStationType =
        definitionId === 'espresso_machine' || definitionId === 'bakery_oven' || definitionId === 'stove'
          ? definitionId
          : 'stove';
      const uncooked = this.cookingService.getUncookedUnlockedRecipesForStation(stationType);
      if (uncooked.length > 0) {
        const bob = Math.sin(timeSec * 3.5) * 2.5;
        const newlyUnlocked = uncooked.find((r) => r.unlockLevel > 1);
        ctx.save();
        ctx.font = '800 10.5px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        if (newlyUnlocked) {
          const label = `✨ ${this.i18n.t('station.newTag')} ${newlyUnlocked.icon}`;
          const pillW = Math.max(70, ctx.measureText(label).width + 18);
          IsoDrawHelpers.drawRoundedPill(ctx, center.x, center.y - 68 + bob, pillW, 22, 11, '#ecfdf5', '#10b981');
          ctx.fillStyle = '#065f46';
          ctx.fillText(label, center.x, center.y - 68 + bob);
        } else {
          const starterLabel =
            stationType === 'espresso_machine'
              ? `☕ ${this.i18n.t('station.hintCoffee')}`
              : stationType === 'bakery_oven'
                ? `🥐 ${this.i18n.t('station.hintPastry')}`
                : `🍳 ${this.i18n.t('station.hintStove')}`;
          const pillW = Math.max(76, ctx.measureText(starterLabel).width + 18);
          IsoDrawHelpers.drawRoundedPill(ctx, center.x, center.y - 68 + bob, pillW, 22, 11, '#fff7ed', '#f97316');
          ctx.fillStyle = '#9a3412';
          ctx.fillText(starterLabel, center.x, center.y - 68 + bob);
        }
        ctx.restore();
        return;
      }

      const pulse = 0.85 + Math.sin(timeSec * 4) * 0.15;
      const idleIcon = definitionId === 'espresso_machine' ? '☕' : definitionId === 'bakery_oven' ? '🥐' : '🍳';
      ctx.save();
      ctx.globalAlpha = pulse;
      IsoDrawHelpers.drawRoundedPill(ctx, center.x, center.y - 64, 34, 24, 12, '#fff7ed', '#f97316');
      ctx.font = '15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(idleIcon, center.x, center.y - 63);
      ctx.restore();
      return;
    }

    if (stove.state === StoveState.Cooking) {
      this.drawProgressRing(ctx, center.x, center.y - 62, stove.progress, '#f97316', stove.activeRecipeId ?? 'espresso');
    } else {
      const bob = Math.sin(timeSec * 6) * 4;
      const borderColor = stove.isFresh ? '#f59e0b' : '#22c55e';
      const fillColor = stove.isFresh ? '#fef3c7' : '#dcfce7';
      IsoDrawHelpers.drawRoundedPill(ctx, center.x, center.y - 68 + bob, 44, 30, 15, fillColor, borderColor);
      DishIconRenderer.drawDish(ctx, stove.activeRecipeId ?? 'espresso', center.x, center.y - 68 + bob, 0.9, false);
    }
  }

  private drawCounterBody(ctx: CanvasRenderingContext2D, center: ScreenPoint, instanceId: string): void {
    this.drawContactShadow(ctx, 36, 18, 5);
    // Clean pastel bistro display counter with oak top & flush glass cabinet door
    IsoDrawHelpers.drawIsoBox(ctx, center, 66, 33, 27, '#fff7ed', '#6ea8cf', '#4f8db8');
    IsoDrawHelpers.drawIsoBox(ctx, { x: center.x, y: center.y - 27 }, 68, 34, 4, '#fffaf5', '#d4a373', '#b07d4f');
    IsoDrawHelpers.drawRightFaceQuad(
      ctx,
      center,
      66,
      33,
      0.12,
      0.88,
      6,
      23,
      'rgba(224, 242, 254, 0.45)',
      '#bae6fd',
      1.3,
    );

    const counter = this.cookingService.getCounter(instanceId);
    if (counter && counter.isEmpty && !counter.assignedRecipeId) {
      // Subtle translucent glass vitrine dome on unassigned counters
      IsoDrawHelpers.drawIsoBox(
        ctx,
        { x: center.x, y: center.y - 31 },
        44,
        22,
        14,
        'rgba(240, 249, 255, 0.48)',
        'rgba(186, 230, 253, 0.36)',
        'rgba(125, 211, 252, 0.36)',
        '#7dd3fc',
      );
    }
  }

  private drawCounterOverlay(
    ctx: CanvasRenderingContext2D,
    center: ScreenPoint,
    instanceId: string,
    timeSec: number,
  ): void {
    const counter = this.cookingService.getCounter(instanceId);
    if (!counter) return;

    if (counter.stock && counter.stock.portions > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(center.x, center.y - 33, 16, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      DishIconRenderer.drawDish(ctx, counter.stock.recipeId, center.x, center.y - 37, 1.0, false);

      const badgeColor = counter.stock.isFresh ? '#f59e0b' : '#2563eb';
      IsoDrawHelpers.drawRoundedPill(ctx, center.x + 20, center.y - 49, 28, 18, 9, badgeColor, '#ffffff');
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`x${counter.stock.portions}`, center.x + 20, center.y - 49);
      return;
    }

    if (counter.assignedRecipeId) {
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(center.x, center.y - 33, 15, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      DishIconRenderer.drawDish(ctx, counter.assignedRecipeId, center.x, center.y - 37, 0.92, false);
      ctx.restore();

      IsoDrawHelpers.drawRoundedPill(ctx, center.x + 20, center.y - 49, 26, 17, 8, '#64748b', '#ffffff');
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 10.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('x0', center.x + 20, center.y - 49);
      return;
    }

    const bob = Math.sin(timeSec * 3.5) * 2.5;
    IsoDrawHelpers.drawRoundedPill(ctx, center.x, center.y - 52 + bob, 44, 21, 10, '#eff6ff', '#3b82f6');
    ctx.fillStyle = '#1d4ed8';
    ctx.font = '800 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+ 🍽️', center.x, center.y - 52 + bob);
  }

  private drawTableBody(ctx: CanvasRenderingContext2D, center: ScreenPoint, instanceId: string): void {
    this.drawContactShadow(ctx, 29, 14, 5);

    // Back-left 3D isometric chair (drawn behind pedestal)
    this.drawIsoChair(ctx, center.x - 20, center.y - 6, true);

    // Pedestal base & central pillar
    IsoDrawHelpers.drawIsoBox(ctx, { x: center.x, y: center.y + 4 }, 22, 11, 3, '#a47549', '#784829', '#5c341a');
    IsoDrawHelpers.drawIsoBox(ctx, { x: center.x, y: center.y + 1 }, 12, 6, 18, '#8d5524', '#6f411a', '#593312');

    // Beveled tabletop + crimson bistro runner
    IsoDrawHelpers.drawIsoBox(ctx, { x: center.x, y: center.y - 17 }, 52, 26, 6, '#fff7ed', '#e7c6a5', '#d4a373');
    IsoDrawHelpers.drawDiamond(ctx, { x: center.x, y: center.y - 23 }, 32, 14, '#e11d48', '#be123c', 1);
    IsoDrawHelpers.drawDiamond(ctx, { x: center.x, y: center.y - 23 }, 20, 8, '#fff1f2');

    const table = this.customerService.getTable(instanceId);
    if (table && !table.servedRecipeId && !table.isDirty) {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(center.x - 2, center.y - 29, 4, 5);
      ctx.fillStyle = '#f472b6';
      ctx.beginPath();
      ctx.arc(center.x, center.y - 31, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Front-right 3D isometric chair
    this.drawIsoChair(ctx, center.x + 20, center.y + 8, false);
  }

  private drawIsoChair(ctx: CanvasRenderingContext2D, x: number, y: number, isBackChair: boolean): void {
    IsoDrawHelpers.drawIsoBox(ctx, { x, y }, 16, 8, 10, '#fef3c7', '#c89b6b', '#a47549');
    const backOffsetX = isBackChair ? -4 : 4;
    const backOffsetY = isBackChair ? -11 : -7;
    IsoDrawHelpers.drawIsoBox(
      ctx,
      { x: x + backOffsetX, y: y + backOffsetY },
      12,
      5,
      10,
      '#d4a373',
      '#9c6644',
      '#7f4f24',
    );
  }

  private drawTableOverlay(ctx: CanvasRenderingContext2D, center: ScreenPoint, instanceId: string, timeSec: number): void {
    const table = this.customerService.getTable(instanceId);
    if (!table) return;

    if (table.servedRecipeId) {
      DishIconRenderer.drawDish(ctx, table.servedRecipeId, center.x, center.y - 27, 0.9, true);
    } else if (table.isDirty) {
      const bob = Math.sin(timeSec * 5) * 2.5;
      IsoDrawHelpers.drawRoundedPill(ctx, center.x, center.y - 44 + bob, 36, 24, 12, '#fef2f2', '#ef4444');
      ctx.font = '15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🧽', center.x, center.y - 43 + bob);
    }
  }

  private drawBookshelf(ctx: CanvasRenderingContext2D, center: ScreenPoint): void {
    this.drawContactShadow(ctx, 30, 15, 4);
    // Warm walnut 3D cabinet
    IsoDrawHelpers.drawIsoBox(ctx, center, 54, 27, 54, '#d4a373', '#9c6644', '#7f4f24');

    const shelfBands: readonly [number, number][] = [
      [5, 17],
      [21, 33],
      [37, 49],
    ];
    const bookColors = ['#ef4444', '#2563eb', '#16a34a', '#f59e0b', '#9333ea', '#0891b2'];

    for (let s = 0; s < shelfBands.length; s += 1) {
      const [hb, ht] = shelfBands[s];
      // Recessed dark-oak alcove on the isometric right face
      IsoDrawHelpers.drawRightFaceQuad(ctx, center, 54, 27, 0.1, 0.9, hb, ht, '#3f2615', '#2a180d', 1);
      // Warm bottom shelf plank strip
      IsoDrawHelpers.drawRightFaceQuad(ctx, center, 54, 27, 0.1, 0.9, hb, hb + 2.2, '#b07d4f');

      // 6 strictly perspective-aligned books standing inside the shelf alcove
      for (let b = 0; b < 6; b += 1) {
        const u0 = 0.13 + b * 0.122;
        const u1 = u0 + 0.095;
        const bookTop = hb + 9.2 + ((s * 3 + b) % 3) * 1.0;
        const color = bookColors[(s * 2 + b) % bookColors.length];
        IsoDrawHelpers.drawRightFaceQuad(ctx, center, 54, 27, u0, u1, hb + 2, bookTop, color, '#1e293b', 0.8);
        // Thin cream page edge along book top
        IsoDrawHelpers.drawRightFaceQuad(ctx, center, 54, 27, u0 + 0.015, u1 - 0.015, bookTop - 1.3, bookTop, '#fef3c7');
      }
    }

    // Small potted ivy & brass bookends sitting neatly on top of the cabinet
    ctx.fillStyle = '#b45309';
    ctx.strokeStyle = '#5c2d0c';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.roundRect(center.x - 10, center.y - 61, 7, 7, 1.5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#2d936c';
    ctx.strokeStyle = '#1b5e3f';
    ctx.beginPath();
    ctx.arc(center.x + 6, center.y - 61, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  private drawJukebox(ctx: CanvasRenderingContext2D, center: ScreenPoint, timeSec: number): void {
    this.drawContactShadow(ctx, 27, 14, 4);
    IsoDrawHelpers.drawIsoBox(ctx, center, 46, 23, 38, '#d97706', '#92400e', '#78350f');

    const neonPulse = 0.78 + Math.sin(timeSec * 5) * 0.16;
    // Glowing neon vinyl arch dome centered cleanly on top
    ctx.fillStyle = `rgba(251, 146, 60, ${Math.min(1, neonPulse).toFixed(2)})`;
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(center.x, center.y - 42, 14, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(center.x, center.y - 42, 8.5, Math.PI, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(center.x, center.y - 44, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Flush isometric neon speaker grille & chrome bars
    IsoDrawHelpers.drawRightFaceQuad(ctx, center, 46, 23, 0.16, 0.84, 6, 30, '#451a03', '#fbbf24', 1.2);
    for (let i = 0; i < 3; i += 1) {
      const h = 10 + i * 6;
      IsoDrawHelpers.drawRightFaceQuad(ctx, center, 46, 23, 0.22, 0.78, h, h + 2, '#fde047');
    }
  }

  private drawCoffeeCart(ctx: CanvasRenderingContext2D, center: ScreenPoint): void {
    this.drawContactShadow(ctx, 30, 15, 5);
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(center.x - 15, center.y + 3, 4.5, 0, Math.PI * 2);
    ctx.arc(center.x + 14, center.y + 4, 4.5, 0, Math.PI * 2);
    ctx.fill();
    IsoDrawHelpers.drawIsoBox(ctx, center, 52, 26, 24, '#fef3c7', '#b45309', '#92400e');
    // Mini bistro striped canopy posts & syrup bottles
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(center.x - 22, center.y - 24);
    ctx.lineTo(center.x - 27, center.y - 33);
    ctx.stroke();

    ctx.fillStyle = '#dc2626';
    ctx.fillRect(center.x - 7, center.y - 34, 5, 9);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(center.x + 1, center.y - 32, 5, 8);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(center.x + 9, center.y - 33, 5, 9);
  }

  private drawArmchair(ctx: CanvasRenderingContext2D, center: ScreenPoint): void {
    this.drawContactShadow(ctx, 24, 12, 4);
    // True 3D plush velvet seat + tall backrest + twin armrests + throw pillow
    IsoDrawHelpers.drawIsoBox(ctx, center, 44, 22, 13, '#f472b6', '#db2777', '#be185d');
    IsoDrawHelpers.drawIsoBox(ctx, { x: center.x - 10, y: center.y - 11 }, 24, 10, 17, '#f9a8d4', '#be185d', '#9d174d');
    IsoDrawHelpers.drawIsoBox(ctx, { x: center.x - 14, y: center.y - 6 }, 12, 18, 9, '#f9a8d4', '#db2777', '#be185d');
    IsoDrawHelpers.drawIsoBox(ctx, { x: center.x + 14, y: center.y - 6 }, 12, 18, 9, '#f9a8d4', '#db2777', '#be185d');

    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.roundRect(center.x - 5, center.y - 21, 10, 9, 3);
    ctx.fill();
    ctx.stroke();
  }

  private drawHedgeDivider(ctx: CanvasRenderingContext2D, center: ScreenPoint): void {
    this.drawContactShadow(ctx, 28, 14, 4);
    IsoDrawHelpers.drawIsoBox(ctx, center, 56, 22, 12, '#d4a373', '#b07d4f', '#8d5b34');
    IsoDrawHelpers.drawIsoBox(ctx, { x: center.x, y: center.y - 12 }, 52, 18, 18, '#4bb55d', '#3c9d4e', '#2d7a3b');
    ctx.fillStyle = '#fef08a';
    for (const [dx, dy] of [
      [-12, -26],
      [4, -29],
      [14, -22],
    ]) {
      ctx.beginPath();
      ctx.arc(center.x + dx, center.y + dy, 2.5, 0, Math.PI * 2);
      ctx.fill();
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
    ctx.fillStyle = `rgba(255, 214, 102, ${glowAlpha.toFixed(2)})`;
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

  private drawFountain(ctx: CanvasRenderingContext2D, center: ScreenPoint, timeSec: number): void {
    this.drawContactShadow(ctx, 30, 15, 4);
    IsoDrawHelpers.drawIsoBox(ctx, center, 56, 28, 14, '#f1f5f9', '#cbd5e1', '#94a3b8');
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
    IsoDrawHelpers.drawIsoBox(ctx, center, 34, 17, 18, '#f8fafc', '#cbd5e1', '#94a3b8');
    IsoDrawHelpers.drawDiamond(ctx, { x: center.x, y: center.y - 18 }, 22, 11, '#dc2626', '#991b1b', 1.2);

    const shine = Math.sin(timeSec * 4) * 1.2;
    const baseY = center.y - 22 + shine;
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.4;
    ctx.fillRect(center.x - 5, baseY - 3, 10, 4);
    ctx.strokeRect(center.x - 5, baseY - 3, 10, 4);
    ctx.fillRect(center.x - 2, baseY - 10, 4, 7);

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
