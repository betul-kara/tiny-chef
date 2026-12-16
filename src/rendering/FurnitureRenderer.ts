import { IEventBus } from '../core/interfaces/IEventBus';
import { IGridMap } from '../core/interfaces/IGridMap';
import { IFurnitureRepository } from '../core/interfaces/IRepositories';
import { IFurniturePreviewRenderer, IIsometricProjector, ILocalizationService } from '../core/interfaces/IServices';
import { ICookingService, ICustomerService } from '../core/interfaces/ISimulationServices';
import { ISpriteLoader } from '../core/interfaces/ISpriteLoader';
import { CookingStationType, FurnitureColorVariant, PlacedFurniture } from '../core/types/DomainModels';
import { FacingDirection, FurnitureCategory, StoveState } from '../core/types/GameEnums';
import { GridPoint, ScreenPoint } from '../core/types/GridPoint';
import { DishIconRenderer } from './DishIconRenderer';
import { FurnitureFootprintHelper } from './FurnitureFootprintHelper';
import { IsoDrawHelpers } from './IsoDrawHelpers';
import { CounterLayoutHelper } from './CounterLayoutHelper';
import { TableSeatLayout } from './TableSeatLayout';

interface SpriteLayoutConfig {
  readonly width: number;
  readonly bottomY: number;
  readonly shadowRx: number;
  readonly shadowRy: number;
}

const SPRITE_LAYOUTS: Readonly<Record<string, SpriteLayoutConfig>> = {
  espresso_machine: { width: 68, bottomY: 17, shadowRx: 32, shadowRy: 15 },
  bakery_oven: { width: 76, bottomY: 18, shadowRx: 35, shadowRy: 17 },
  stove: { width: 68, bottomY: 17, shadowRx: 33, shadowRy: 15 },
  pastry_display: { width: 72, bottomY: 18, shadowRx: 34, shadowRy: 16 },
  coffee_cart: { width: 70, bottomY: 16, shadowRx: 30, shadowRy: 14 },
  armchair: { width: 56, bottomY: 16, shadowRx: 26, shadowRy: 12 },
  cafe_sofa: { width: 86, bottomY: 18, shadowRx: 38, shadowRy: 17 },
  menu_easel: { width: 48, bottomY: 14, shadowRx: 22, shadowRy: 10 },
  bookshelf: { width: 58, bottomY: 16, shadowRx: 28, shadowRy: 13 },
  grandfather_clock: { width: 46, bottomY: 16, shadowRx: 24, shadowRy: 11 },
  plant: { width: 58, bottomY: 15, shadowRx: 24, shadowRy: 11 },
  flowerpot: { width: 56, bottomY: 15, shadowRx: 24, shadowRy: 11 },
  hedge_divider: { width: 70, bottomY: 16, shadowRx: 32, shadowRy: 14 },
  lamp: { width: 42, bottomY: 15, shadowRx: 18, shadowRy: 9 },
  aquarium: { width: 64, bottomY: 17, shadowRx: 30, shadowRy: 14 },
  cat_tree: { width: 64, bottomY: 16, shadowRx: 28, shadowRy: 13 },
  jukebox: { width: 58, bottomY: 16, shadowRx: 26, shadowRy: 12 },
  vintage_piano: { width: 72, bottomY: 17, shadowRx: 34, shadowRy: 15 },
  fountain: { width: 68, bottomY: 16, shadowRx: 32, shadowRy: 15 },
  gold_statue: { width: 44, bottomY: 15, shadowRx: 21, shadowRy: 10 },
  rug: { width: 82, bottomY: 22, shadowRx: 0, shadowRy: 0 },
  teal_rug: { width: 82, bottomY: 22, shadowRx: 0, shadowRy: 0 },
};

const BOUNCE_DURATION_MS = 240;
const FLAT_THUMB_IDS = new Set(['rug', 'teal_rug', 'checkered_rug']);
const TALL_THUMB_IDS = new Set(['bookshelf', 'grandfather_clock', 'lamp', 'jukebox', 'vintage_piano', 'cat_tree']);

/**
 * Draws detailed 3D isometric cartoon furniture with hybrid PNG sprite support
 * (falling back cleanly to procedural Canvas geometry when no external sprite is registered).
 */
export class FurnitureRenderer implements IFurniturePreviewRenderer {
  private readonly projector: IIsometricProjector;
  private readonly gridMap: IGridMap;
  private readonly furnitureRepo: IFurnitureRepository;
  private readonly cookingService: ICookingService;
  private readonly customerService: ICustomerService;
  private readonly spriteLoader: ISpriteLoader;
  private readonly i18n: ILocalizationService;
  private readonly bounceStartMs = new Map<string, number>();

  constructor(
    projector: IIsometricProjector,
    gridMap: IGridMap,
    furnitureRepo: IFurnitureRepository,
    cookingService: ICookingService,
    customerService: ICustomerService,
    spriteLoader: ISpriteLoader,
    i18n: ILocalizationService,
    eventBus: IEventBus,
  ) {
    this.projector = projector;
    this.gridMap = gridMap;
    this.furnitureRepo = furnitureRepo;
    this.cookingService = cookingService;
    this.customerService = customerService;
    this.spriteLoader = spriteLoader;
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

  public renderThumbnail(canvas: HTMLCanvasElement, definitionId: string, colorVariant?: string): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = 56;
    const cssH = 44;
    canvas.width = cssW * dpr;
    canvas.height = cssH * dpr;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, cssW, cssH);

    const isFlat = FLAT_THUMB_IDS.has(definitionId);
    const isTall = TALL_THUMB_IDS.has(definitionId);
    const scale = isFlat ? 0.23 : isTall ? 0.45 : 0.52;
    const originY = isFlat ? 13 : isTall ? 37 : 33;

    const dummyItem: PlacedFurniture = {
      instanceId: '__thumb__',
      definitionId,
      category: FurnitureCategory.Decor,
      position: new GridPoint(0, 0),
      facing: isFlat ? FacingDirection.West : FacingDirection.South,
      colorVariant,
    };

    ctx.save();
    ctx.translate(cssW * 0.5, originY);
    ctx.scale(scale, scale);
    if (definitionId === 'dining_chair') {
      this.renderDiningChair(ctx, dummyItem, false, true);
    } else {
      this.drawFurnitureGeometry(ctx, { x: 0, y: 0 }, dummyItem, 0);
    }
    ctx.restore();
  }

  public renderFurniture(ctx: CanvasRenderingContext2D, item: PlacedFurniture, timeSec: number, isGhost = false): void {
    const center = this.projector.gridToScreen(item.position.col + 0.5, item.position.row + 0.5);
    const scale = this.projector.tileWidth / 96;
    const bounce = this.computeBounceScale(item.instanceId);
    const isCounter = item.definitionId === 'counter';
    const isChair = item.definitionId === 'dining_chair';
    const isTable = item.definitionId === 'table';
    const isRug = FLAT_THUMB_IDS.has(item.definitionId);
    const flipX =
      isCounter || isChair || isTable || isRug
        ? 1
        : item.facing === FacingDirection.West || item.facing === FacingDirection.North
          ? -1
          : 1;

    ctx.save();
    ctx.translate(center.x, center.y);
    ctx.scale(scale * bounce.sx, scale * bounce.sy);
    if (isGhost) ctx.globalAlpha = 0.65;

    const origin: ScreenPoint = { x: 0, y: 0 };

    if (isCounter) {
      this.drawCounterBody(ctx, origin, item, isGhost);
    } else if (isChair) {
      this.renderDiningChair(ctx, item, isGhost, false);
    } else if (isRug) {
      this.drawMultiTileRug(ctx, item);
    } else if (this.tryDrawSprite(ctx, item)) {
      // Rendered via preloaded transparent PNG sprite
    } else {
      ctx.save();
      ctx.scale(flipX, 1);
      this.drawFurnitureGeometry(ctx, origin, item, timeSec);
      ctx.restore();
    }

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

  private tryDrawSprite(ctx: CanvasRenderingContext2D, item: PlacedFurniture, isThumb = false): boolean {
    const sprite = this.spriteLoader.getTintedSprite(item.definitionId, item.colorVariant);
    const layout = SPRITE_LAYOUTS[item.definitionId];
    if (!sprite || !layout) return false;

    const sw = sprite instanceof HTMLImageElement ? sprite.naturalWidth : sprite.width;
    const sh = sprite instanceof HTMLImageElement ? sprite.naturalHeight : sprite.height;
    if (sw <= 0 || sh <= 0) return false;

    const drawW = layout.width;
    const drawH = drawW * (sh / sw);
    const mirror = !isThumb && (item.facing === FacingDirection.South || item.facing === FacingDirection.East);

    ctx.save();
    if (layout.shadowRx > 0) {
      this.drawContactShadow(ctx, layout.shadowRx, layout.shadowRy, layout.bottomY - 4);
    }
    if (mirror) ctx.scale(-1, 1);
    ctx.drawImage(sprite, -drawW * 0.5, layout.bottomY - drawH, drawW, drawH);
    ctx.restore();
    return true;
  }

  private drawFurnitureGeometry(
    ctx: CanvasRenderingContext2D,
    origin: ScreenPoint,
    item: PlacedFurniture,
    timeSec: number,
  ): void {
    if (FLAT_THUMB_IDS.has(item.definitionId)) {
      this.drawMultiTileRug(ctx, item);
      return;
    }
    if (this.tryDrawSprite(ctx, item, item.instanceId === '__thumb__')) {
      return;
    }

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
        this.drawCounterBody(ctx, origin, item, true);
        break;
      case 'table':
        this.drawTableBody(ctx, origin, item);
        break;
      case 'coffee_cart':
        this.drawCoffeeCart(ctx, origin);
        break;
      case 'armchair':
        this.drawArmchair(ctx, origin, item.colorVariant);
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
      case 'pastry_display':
        this.drawPastryDisplay(ctx, origin);
        break;
      case 'menu_easel':
        this.drawMenuEasel(ctx, origin);
        break;
      case 'cafe_sofa':
        this.drawCafeSofa(ctx, origin, item.colorVariant);
        break;
      case 'grandfather_clock':
        this.drawGrandfatherClock(ctx, origin, timeSec);
        break;
      case 'aquarium':
        this.drawAquarium(ctx, origin, timeSec);
        break;
      case 'cat_tree':
        this.drawCatTree(ctx, origin, timeSec);
        break;
      case 'vintage_piano':
        this.drawVintagePiano(ctx, origin);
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
      case 'checkered_rug':
      case 'rug':
        this.drawMultiTileRug(ctx, item);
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
      this.drawCounterOverlay(ctx, origin, item, timeSec);
    } else if (item.definitionId === 'table') {
      const flipX = item.facing === FacingDirection.West || item.facing === FacingDirection.North ? -1 : 1;
      this.drawTableOverlay(ctx, origin, item.instanceId, timeSec, flipX);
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

  private hasCounterAt(col: number, row: number, ignoreInstanceId?: string): boolean {
    return CounterLayoutHelper.hasCounterAt(this.gridMap, col, row, ignoreInstanceId);
  }

  private drawCounterBody(
    ctx: CanvasRenderingContext2D,
    center: ScreenPoint,
    item: PlacedFurniture,
    skipNeighborMerge = false,
  ): void {
    const ignoreId = skipNeighborMerge ? item.instanceId : undefined;
    const canMerge = item.instanceId !== '__thumb__';
    const hasPrevCol = canMerge && this.hasCounterAt(item.position.col - 1, item.position.row, ignoreId);
    const hasNextCol = canMerge && this.hasCounterAt(item.position.col + 1, item.position.row, ignoreId);
    const hasPrevRow = canMerge && this.hasCounterAt(item.position.col, item.position.row - 1, ignoreId);
    const hasNextRow = canMerge && this.hasCounterAt(item.position.col, item.position.row + 1, ignoreId);
    const isCorner = canMerge && (hasPrevCol || hasNextCol) && (hasPrevRow || hasNextRow);

    const pt = (uCol: number, uRow: number, z: number): ScreenPoint => ({
      x: center.x + (uCol - uRow) * 48,
      y: center.y + (uCol + uRow) * 24 - z,
    });

    const c0 = hasPrevCol ? -0.505 : -0.345;
    const c1 = hasNextCol ? 0.505 : 0.345;
    const r0 = hasPrevRow ? -0.505 : -0.345;
    const r1 = hasNextRow ? 0.505 : 0.345;

    const tc0 = hasPrevCol ? -0.505 : -0.36;
    const tc1 = hasNextCol ? 0.505 : 0.36;
    const tr0 = hasPrevRow ? -0.505 : -0.36;
    const tr1 = hasNextRow ? 0.505 : 0.36;

    // Contact shadow along dining floor
    ctx.save();
    ctx.fillStyle = 'rgba(42, 26, 14, 0.14)';
    ctx.beginPath();
    ctx.moveTo(pt(c0, r0, -4).x, pt(c0, r0, -4).y);
    ctx.lineTo(pt(c1, r0, -4).x, pt(c1, r0, -4).y);
    ctx.lineTo(pt(c1, r1, -4).x, pt(c1, r1, -4).y);
    ctx.lineTo(pt(c0, r1, -4).x, pt(c0, r1, -4).y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    const fillPoly = (pts: readonly ScreenPoint[], fill: string): void => {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    };

    const drawSeg = (a: ScreenPoint, b: ScreenPoint, color = '#4a2e1b', width = 1.4): void => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    };

    // Harmonized honey-oak cabinet base faces matching Nano Banana wood palette
    if (!hasNextRow) {
      fillPoly([pt(c0, r1, 0), pt(c1, r1, 0), pt(c1, r1, 27), pt(c0, r1, 27)], '#c48f5a');
    }
    if (!hasNextCol) {
      fillPoly([pt(c1, r0, 0), pt(c1, r1, 0), pt(c1, r1, 27), pt(c1, r0, 27)], '#9e6c3d');
    }

    // Continuous cream marble countertop & honey-oak edge rims
    fillPoly([pt(tc0, tr0, 31), pt(tc1, tr0, 31), pt(tc1, tr1, 31), pt(tc0, tr1, 31)], '#fdf6eb');
    if (!hasNextRow) {
      fillPoly([pt(tc0, tr1, 27), pt(tc1, tr1, 27), pt(tc1, tr1, 31), pt(tc0, tr1, 31)], '#d8a573');
    }
    if (!hasNextCol) {
      fillPoly([pt(tc1, tr0, 27), pt(tc1, tr1, 27), pt(tc1, tr1, 31), pt(tc1, tr0, 31)], '#b47d4a');
    }

    // Outer perimeter outlines strictly on non-joined edges
    if (!hasPrevCol) drawSeg(pt(tc0, tr0, 31), pt(tc0, tr1, 31));
    if (!hasPrevRow) drawSeg(pt(tc0, tr0, 31), pt(tc1, tr0, 31));
    if (!hasNextRow) {
      drawSeg(pt(c0, r1, 0), pt(c1, r1, 0));
      drawSeg(pt(tc0, tr1, 27), pt(tc1, tr1, 27));
      drawSeg(pt(tc0, tr1, 31), pt(tc1, tr1, 31));
    }
    if (!hasNextCol) {
      drawSeg(pt(c1, r0, 0), pt(c1, r1, 0));
      drawSeg(pt(tc1, tr0, 27), pt(tc1, tr1, 27));
      drawSeg(pt(tc1, tr0, 31), pt(tc1, tr1, 31));
    }
    if (!hasPrevCol && !hasNextRow) {
      drawSeg(pt(c0, r1, 0), pt(c0, r1, 27));
      drawSeg(pt(tc0, tr1, 27), pt(tc0, tr1, 31));
    }
    if (!hasNextCol && !hasNextRow) {
      drawSeg(pt(c1, r1, 0), pt(c1, r1, 27));
      drawSeg(pt(tc1, tr1, 27), pt(tc1, tr1, 31));
    }
    if (!hasNextCol && !hasPrevRow) {
      drawSeg(pt(c1, r0, 0), pt(c1, r0, 27));
      drawSeg(pt(tc1, tr0, 27), pt(tc1, tr0, 31));
    }

    // Clean minimalist wood cabinetry with subtle recessed plinth strip at base (no busy squares/blue glass)
    if (!hasNextRow) {
      fillPoly([pt(c0, r1, 0), pt(c1, r1, 0), pt(c1, r1, 4), pt(c0, r1, 4)], '#8d5b34');
      drawSeg(pt(c0, r1, 4), pt(c1, r1, 4), '#734726', 1.0);
    }
    if (!hasNextCol) {
      fillPoly([pt(c1, r0, 0), pt(c1, r1, 0), pt(c1, r1, 4), pt(c1, r0, 4)], '#734726');
      drawSeg(pt(c1, r0, 4), pt(c1, r1, 4), '#5c341a', 1.0);
    }

    const counter = this.cookingService.getCounter(item.instanceId);
    if (isCorner && (!counter || counter.isEmpty)) {
      const cornerSprite = this.spriteLoader.getSprite('counter_corner_decor');
      if (cornerSprite) {
        const cw = cornerSprite instanceof HTMLImageElement ? cornerSprite.naturalWidth : cornerSprite.width;
        const ch = cornerSprite instanceof HTMLImageElement ? cornerSprite.naturalHeight : cornerSprite.height;
        const drawW = 46;
        const drawH = drawW * (ch / Math.max(1, cw));
        ctx.drawImage(cornerSprite, center.x - drawW * 0.5, center.y - 25 - drawH, drawW, drawH);
      }
      return;
    }

    if (!isCorner && counter && counter.isEmpty && !counter.assignedRecipeId) {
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
    item: PlacedFurniture,
    timeSec: number,
  ): void {
    const counter = this.cookingService.getCounter(item.instanceId);
    if (!counter) return;

    const isCorner = CounterLayoutHelper.isCornerCounterAt(this.gridMap, item.position);
    if (counter.stock && counter.stock.portions > 0) {
      const wantedRecipeId = counter.stock.recipeId;
      const isWantedByGuest = this.customerService
        .getWaitingCustomers()
        .some((c) => c.desiredRecipeId === wantedRecipeId);
      if (isWantedByGuest) {
        const pulse = 0.55 + Math.sin(timeSec * 6) * 0.35;
        ctx.strokeStyle = `rgba(245, 158, 11, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(center.x, center.y - 33, 21, 10.5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(center.x, center.y - 33, 16, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isWantedByGuest ? '#f59e0b' : '#cbd5e1';
      ctx.lineWidth = isWantedByGuest ? 2 : 1.5;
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

    if (isCorner) return;

    if (counter.assignedRecipeId) {
      const needsFirstStock = !this.cookingService.hasRecipeBeenStockedOnce(counter.assignedRecipeId);
      ctx.save();
      ctx.globalAlpha = needsFirstStock ? 0.58 : 0.45;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(center.x, center.y - 33, 15, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      DishIconRenderer.drawDish(ctx, counter.assignedRecipeId, center.x, center.y - 37, 0.92, false);
      ctx.restore();

      if (needsFirstStock) {
        const pulse = Math.sin(timeSec * 4) * 1.6;
        const badgeText = `🍳 ${this.i18n.t('counter.cookFirstBadge')}`;
        ctx.save();
        ctx.font = '800 10px system-ui, sans-serif';
        const pillW = Math.max(66, ctx.measureText(badgeText).width + 14);
        IsoDrawHelpers.drawRoundedPill(ctx, center.x, center.y - 52 + pulse, pillW, 18, 9, '#fef3c7', '#d97706');
        ctx.fillStyle = '#92400e';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(badgeText, center.x, center.y - 52 + pulse);
        ctx.restore();
      } else {
        IsoDrawHelpers.drawRoundedPill(ctx, center.x + 20, center.y - 49, 26, 17, 8, '#64748b', '#ffffff');
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 10.5px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('x0', center.x + 20, center.y - 49);
      }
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

  private resolveVariant(definitionId: string, colorVariant?: string): FurnitureColorVariant | undefined {
    const def = this.furnitureRepo.getById(definitionId);
    if (!def?.colorVariants?.length) return undefined;
    return (colorVariant ? def.colorVariants.find((v) => v.id === colorVariant) : undefined) ?? def.colorVariants[0];
  }

  private drawTableBody(ctx: CanvasRenderingContext2D, center: ScreenPoint, item: PlacedFurniture): void {
    const variant = this.resolveVariant(item.definitionId, item.colorVariant);
    this.drawContactShadow(ctx, 27, 13, 5);

    const tableSprite = this.spriteLoader.getTintedSprite('table_top', item.colorVariant);
    if (tableSprite) {
      const tw = tableSprite instanceof HTMLImageElement ? tableSprite.naturalWidth : tableSprite.width;
      const th = tableSprite instanceof HTMLImageElement ? tableSprite.naturalHeight : tableSprite.height;
      const drawW = 60;
      const drawH = drawW * (th / Math.max(1, tw));
      ctx.drawImage(tableSprite, center.x - drawW * 0.5, center.y + 13 - drawH, drawW, drawH);
      return;
    }

    IsoDrawHelpers.drawIsoBox(ctx, { x: center.x, y: center.y + 4 }, 22, 11, 3, '#a47549', '#784829', '#5c341a');
    IsoDrawHelpers.drawIsoBox(ctx, { x: center.x, y: center.y + 1 }, 12, 6, 18, '#8d5524', '#6f411a', '#593312');

    const runnerFill = variant?.primaryHex ?? '#e11d48';
    const runnerStroke = variant?.secondaryHex ?? '#be123c';
    const runnerCenter = variant?.cushionHex ?? '#fff1f2';
    IsoDrawHelpers.drawIsoBox(ctx, { x: center.x, y: center.y - 17 }, 52, 26, 6, '#fff7ed', '#e7c6a5', '#d4a373');
    IsoDrawHelpers.drawDiamond(ctx, { x: center.x, y: center.y - 23 }, 32, 14, runnerFill, runnerStroke, 1);
    IsoDrawHelpers.drawDiamond(ctx, { x: center.x, y: center.y - 23 }, 20, 8, runnerCenter);
  }

  private renderDiningChair(
    ctx: CanvasRenderingContext2D,
    item: PlacedFurniture,
    _isGhost: boolean,
    isThumb: boolean,
  ): void {
    const facing = isThumb ? FacingDirection.West : item.facing;
    const isBackView = TableSeatLayout.isBackViewFacing(facing);
    const mirror = facing === FacingDirection.South || facing === FacingDirection.East;
    const linkedTable = isThumb
      ? undefined
      : TableSeatLayout.findLinkedTableForChair(this.gridMap, item.position, facing);
    const tuck = linkedTable ? TableSeatLayout.getChairTuckOffset(facing) : { x: 0, y: 0 };

    const spriteKey = isBackView ? 'table_chair_back' : 'table_chair';
    const sprite = this.spriteLoader.getTintedSprite(spriteKey, item.colorVariant);

    ctx.save();
    ctx.translate(tuck.x, tuck.y);
    this.drawContactShadow(ctx, 14, 7, 10);

    if (sprite) {
      const cw = sprite instanceof HTMLImageElement ? sprite.naturalWidth : sprite.width;
      const ch = sprite instanceof HTMLImageElement ? sprite.naturalHeight : sprite.height;
      const drawW = isThumb ? 42 : 34;
      const drawH = drawW * (ch / Math.max(1, cw));
      ctx.save();
      ctx.translate(0, 14);
      if (mirror) ctx.scale(-1, 1);
      ctx.drawImage(sprite, -drawW * 0.5, -drawH, drawW, drawH);
      ctx.restore();
    } else {
      const variant = this.resolveVariant('dining_chair', item.colorVariant);
      ctx.save();
      if (mirror) ctx.scale(-1, 1);
      this.drawIsoChair(ctx, 0, 2, !isBackView, variant);
      ctx.restore();
    }
    ctx.restore();
  }

  public renderDiningChairBackrestOverlay(ctx: CanvasRenderingContext2D, item: PlacedFurniture): void {
    const overlay = this.spriteLoader.getChairBackrestOverlay(item.colorVariant);
    if (!overlay || !TableSeatLayout.isBackViewFacing(item.facing)) return;

    const center = this.projector.gridToScreen(item.position.col + 0.5, item.position.row + 0.5);
    const scale = this.projector.tileWidth / 96;
    const bounce = this.computeBounceScale(item.instanceId);
    const mirror = item.facing === FacingDirection.South || item.facing === FacingDirection.East;
    const linkedTable = TableSeatLayout.findLinkedTableForChair(this.gridMap, item.position, item.facing);
    const tuck = linkedTable ? TableSeatLayout.getChairTuckOffset(item.facing) : { x: 0, y: 0 };

    const cw = overlay instanceof HTMLImageElement ? overlay.naturalWidth : overlay.width;
    const ch = overlay instanceof HTMLImageElement ? overlay.naturalHeight : overlay.height;
    const drawW = 34;
    const drawH = drawW * (ch / Math.max(1, cw));

    ctx.save();
    ctx.translate(center.x, center.y);
    ctx.scale(scale * bounce.sx, scale * bounce.sy);
    ctx.translate(tuck.x, tuck.y + 14);
    if (mirror) ctx.scale(-1, 1);
    ctx.drawImage(overlay, -drawW * 0.5, -drawH, drawW, drawH);
    ctx.restore();
  }

  private drawIsoChair(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    isBackChair: boolean,
    variant?: FurnitureColorVariant,
  ): void {
    const cushionTop = variant?.cushionHex ?? '#fef3c7';
    IsoDrawHelpers.drawIsoPrism(ctx, x, y, 4.2, 4.2, 9, cushionTop, '#c89b6b', '#a47549');
    if (isBackChair) {
      IsoDrawHelpers.drawIsoPrism(ctx, x - 3.6, y - 10.8, 1.4, 4.2, 10, '#e7c6a5', '#9c6644', '#7f4f24');
    } else {
      IsoDrawHelpers.drawIsoPrism(ctx, x + 3.6, y - 7.2, 1.4, 4.2, 10, '#e7c6a5', '#9c6644', '#7f4f24');
    }
  }

  private drawTableOverlay(
    ctx: CanvasRenderingContext2D,
    center: ScreenPoint,
    instanceId: string,
    timeSec: number,
    flipX = 1,
  ): void {
    const table = this.customerService.getTable(instanceId);
    if (!table) return;

    const dish0 = table.seats[0].servedRecipeId;
    const dish1 = table.seats[1].servedRecipeId;
    if (dish0 && dish1) {
      DishIconRenderer.drawDish(ctx, dish0, center.x - 10 * flipX, center.y - 29, 0.78, true);
      DishIconRenderer.drawDish(ctx, dish1, center.x + 10 * flipX, center.y - 23, 0.78, true);
    } else if (dish0 || dish1) {
      const onlyDish = (dish0 ?? dish1) as string;
      const dx = dish0 ? -5 * flipX : 5 * flipX;
      DishIconRenderer.drawDish(ctx, onlyDish, center.x + dx, center.y - 27, 0.9, true);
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

    IsoDrawHelpers.drawIsoPrism(ctx, center.x, center.y, 13, 8, 22, '#fef3c7', '#b45309', '#92400e');
    // Handlebar on back-left
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(center.x - 24, center.y - 20);
    ctx.lineTo(center.x - 30, center.y - 28);
    ctx.stroke();

    // Striped bistro mini-canopy posts + roof
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(center.x - 16, center.y - 22);
    ctx.lineTo(center.x - 16, center.y - 44);
    ctx.moveTo(center.x + 16, center.y - 22);
    ctx.lineTo(center.x + 16, center.y - 44);
    ctx.stroke();
    IsoDrawHelpers.drawIsoPrism(ctx, center.x, center.y - 44, 13, 8, 4, '#ef4444', '#dc2626', '#b91c1c');

    ctx.fillStyle = '#dc2626';
    ctx.fillRect(center.x - 7, center.y - 32, 4.5, 9);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(center.x + 1, center.y - 30, 4.5, 8);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(center.x + 9, center.y - 31, 4.5, 9);
  }

  private drawArmchair(ctx: CanvasRenderingContext2D, center: ScreenPoint, colorVariant?: string): void {
    const v = this.resolveVariant('armchair', colorVariant);
    const main = v?.primaryHex ?? '#f472b6';
    const dark = v?.secondaryHex ?? '#be185d';
    const light = v?.cushionHex ?? '#fbcfe8';

    this.drawContactShadow(ctx, 24, 12, 4);

    for (const [fx, fy] of [
      [-18, -1],
      [18, 0],
      [0, -9],
      [0, 8],
    ]) {
      IsoDrawHelpers.drawIsoPrism(ctx, center.x + fx, center.y + fy, 1.5, 1.5, 3.5, '#78350f', '#5c2d0c', '#451a03');
    }

    IsoDrawHelpers.drawIsoPrism(ctx, center.x + 15.6, center.y - 10.8, 8.5, 2.2, 14, light, main, dark);
    IsoDrawHelpers.drawIsoPrism(ctx, center.x - 12.2, center.y - 9.2, 2.4, 10, 23, light, dark, main);
    IsoDrawHelpers.drawIsoPrism(ctx, center.x, center.y - 3, 8.5, 10, 8.5, main, dark, main);
    IsoDrawHelpers.drawIsoPrism(ctx, center.x + 2, center.y - 11.5, 6, 7.2, 3.5, light, main, dark);
    IsoDrawHelpers.drawIsoPrism(ctx, center.x - 5, center.y - 14.5, 2.2, 4.2, 7.5, '#fef3c7', '#fde68a', '#f59e0b');
    IsoDrawHelpers.drawIsoPrism(ctx, center.x - 15.6, center.y + 4.8, 8.5, 2.2, 14, light, main, dark);
  }

  private drawHedgeDivider(ctx: CanvasRenderingContext2D, center: ScreenPoint): void {
    this.drawContactShadow(ctx, 28, 14, 4);
    IsoDrawHelpers.drawIsoPrism(ctx, center.x, center.y, 14, 4.5, 11, '#e7c6a5', '#b07d4f', '#8d5b34');
    IsoDrawHelpers.drawIsoPrism(ctx, center.x, center.y - 11, 13, 3.6, 17, '#4bb55d', '#3c9d4e', '#2d7a3b');
    ctx.fillStyle = '#fef08a';
    for (const [dx, dy] of [
      [-12, -25],
      [2, -28],
      [14, -20],
    ]) {
      ctx.beginPath();
      ctx.arc(center.x + dx, center.y + dy, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawPastryDisplay(ctx: CanvasRenderingContext2D, center: ScreenPoint): void {
    this.drawContactShadow(ctx, 32, 16, 4);
    IsoDrawHelpers.drawIsoPrism(ctx, center.x, center.y, 14, 7.5, 18, '#fef3c7', '#b45309', '#92400e');
    // Glass display showcase sitting atop oak base
    IsoDrawHelpers.drawIsoPrism(
      ctx,
      center.x,
      center.y - 18,
      13,
      6.8,
      22,
      'rgba(224, 242, 254, 0.55)',
      'rgba(186, 230, 253, 0.42)',
      'rgba(125, 211, 252, 0.42)',
      '#0284c7',
      1.3,
    );
    // Golden shelf + miniature croissants & cupcakes inside glass
    IsoDrawHelpers.drawIsoPrism(ctx, center.x, center.y - 28, 11.5, 5.5, 1.5, '#fde68a', '#d97706', '#b45309');
    DishIconRenderer.drawDish(ctx, 'croissant', center.x - 8, center.y - 31, 0.65, false);
    DishIconRenderer.drawDish(ctx, 'cupcake', center.x + 8, center.y - 25, 0.65, false);
    DishIconRenderer.drawDish(ctx, 'croissant', center.x + 2, center.y - 20, 0.6, false);
  }

  private drawMenuEasel(ctx: CanvasRenderingContext2D, center: ScreenPoint): void {
    this.drawContactShadow(ctx, 18, 9, 3);
    // Warm cedar tripod easel legs
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(center.x - 12, center.y + 4);
    ctx.lineTo(center.x, center.y - 46);
    ctx.lineTo(center.x + 12, center.y + 5);
    ctx.moveTo(center.x, center.y - 46);
    ctx.lineTo(center.x - 2, center.y - 5);
    ctx.stroke();

    // Isometric chalkboard menu sign
    IsoDrawHelpers.drawIsoPrism(ctx, center.x, center.y - 12, 9, 2.2, 26, '#b45309', '#1e293b', '#0f172a', '#78350f', 1.6);
    // Crisp chalk text lines & coffee doodle
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(center.x + 4, center.y - 27);
    ctx.lineTo(center.x + 14, center.y - 22);
    ctx.moveTo(center.x + 4, center.y - 21);
    ctx.lineTo(center.x + 12, center.y - 17);
    ctx.moveTo(center.x + 4, center.y - 15);
    ctx.lineTo(center.x + 15, center.y - 10);
    ctx.stroke();
  }

  private drawCafeSofa(ctx: CanvasRenderingContext2D, center: ScreenPoint, colorVariant?: string): void {
    const v = this.resolveVariant('cafe_sofa', colorVariant);
    const main = v?.primaryHex ?? '#2dd4bf';
    const dark = v?.secondaryHex ?? '#0f766e';
    const light = v?.cushionHex ?? '#ccfbf1';

    this.drawContactShadow(ctx, 32, 15, 4);
    IsoDrawHelpers.drawIsoPrism(ctx, center.x + 20, center.y - 11, 8, 2.2, 13, light, main, dark);
    IsoDrawHelpers.drawIsoPrism(ctx, center.x - 11, center.y - 8, 2.5, 14, 22, light, dark, main);
    IsoDrawHelpers.drawIsoPrism(ctx, center.x, center.y - 2, 8, 14, 8, main, dark, main);
    IsoDrawHelpers.drawIsoPrism(ctx, center.x + 10, center.y - 13, 5.5, 6.2, 3.2, light, main, dark);
    IsoDrawHelpers.drawIsoPrism(ctx, center.x - 10, center.y - 3, 5.5, 6.2, 3.2, light, main, dark);
    IsoDrawHelpers.drawIsoPrism(ctx, center.x + 8, center.y - 16, 2, 3.5, 6.5, '#fef08a', '#facc15', '#eab308');
    IsoDrawHelpers.drawIsoPrism(ctx, center.x - 20, center.y + 9, 8, 2.2, 13, light, main, dark);
  }

  private drawGrandfatherClock(ctx: CanvasRenderingContext2D, center: ScreenPoint, timeSec: number): void {
    this.drawContactShadow(ctx, 20, 10, 4);
    // Stepped walnut base, tall column, glass pendulum door & crown pediment
    IsoDrawHelpers.drawIsoPrism(ctx, center.x, center.y, 7.5, 7.5, 10, '#a47549', '#78350f', '#5c2d0c');
    IsoDrawHelpers.drawIsoPrism(ctx, center.x, center.y - 10, 6.2, 6.2, 36, '#b45309', '#92400e', '#78350f');
    IsoDrawHelpers.drawIsoPrism(ctx, center.x, center.y - 46, 7.5, 7.5, 12, '#d97706', '#b45309', '#78350f');

    // Pendulum glass window & brass pendulum bob
    IsoDrawHelpers.drawRightFaceQuad(ctx, center, 25, 12.5, 0.22, 0.78, 14, 42, '#451a03', '#fef3c7', 1);
    const swing = Math.sin(timeSec * 3.1) * 2.2;
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(center.x + 6, center.y - 38);
    ctx.lineTo(center.x + 6 + swing, center.y - 22);
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(center.x + 6 + swing, center.y - 21, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Ivory circular clock dial & hands
    ctx.fillStyle = '#fffbeb';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(center.x + 6, center.y - 52, 5.5, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(center.x + 6, center.y - 52);
    ctx.lineTo(center.x + 6, center.y - 56);
    ctx.moveTo(center.x + 6, center.y - 52);
    ctx.lineTo(center.x + 9.5, center.y - 51);
    ctx.stroke();
  }

  private drawAquarium(ctx: CanvasRenderingContext2D, center: ScreenPoint, timeSec: number): void {
    this.drawContactShadow(ctx, 30, 15, 4);
    // Warm mahogany cabinet stand
    IsoDrawHelpers.drawIsoPrism(ctx, center.x, center.y, 13, 7, 15, '#92400e', '#78350f', '#5c2d0c');
    // Glowing cerulean glass water tank
    IsoDrawHelpers.drawIsoPrism(
      ctx,
      center.x,
      center.y - 15,
      12.2,
      6.4,
      24,
      '#bae6fd',
      '#38bdf8',
      '#0284c7',
      '#0369a1',
      1.3,
    );
    // Sandy bottom gravel & coral accent
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.arc(center.x - 4, center.y - 20, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Animated tropical fish + rising bubbles
    const swimX = Math.sin(timeSec * 2.1) * 7;
    const fx = center.x + 5 + swimX;
    const fy = center.y - 27 + Math.cos(timeSec * 3.2) * 2.5;
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.ellipse(fx, fy, 4.2, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();

    const bubbleY = ((timeSec * 14) % 14) + 19;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.beginPath();
    ctx.arc(center.x + 9, center.y - bubbleY, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Top hood
    IsoDrawHelpers.drawIsoPrism(ctx, center.x, center.y - 39, 12.6, 6.6, 3, '#334155', '#1e293b', '#0f172a');
  }

  private drawCatTree(ctx: CanvasRenderingContext2D, center: ScreenPoint, timeSec: number): void {
    this.drawContactShadow(ctx, 24, 12, 4);
    // Plush cream base platform
    IsoDrawHelpers.drawIsoPrism(ctx, center.x, center.y, 10, 10, 4, '#fef3c7', '#fde68a', '#f59e0b');
    // Sisal scratching posts
    IsoDrawHelpers.drawIsoPrism(ctx, center.x - 8, center.y - 4, 2.2, 2.2, 22, '#e7c6a5', '#d4a373', '#b07d4f');
    IsoDrawHelpers.drawIsoPrism(ctx, center.x + 7, center.y - 4, 2.2, 2.2, 34, '#e7c6a5', '#d4a373', '#b07d4f');
    // Mid hammock platform & top cozy perch
    IsoDrawHelpers.drawIsoPrism(ctx, center.x - 8, center.y - 26, 6.5, 6.5, 3, '#fed7aa', '#fdba74', '#fb923c');
    IsoDrawHelpers.drawIsoPrism(ctx, center.x + 7, center.y - 38, 7.2, 7.2, 4, '#fef3c7', '#fde68a', '#f59e0b');

    // Curled-up ginger cat sleeping on top perch (ear twitch)
    const earBob = Math.sin(timeSec * 3) > 0.92 ? -1 : 0;
    const cx = center.x + 7;
    const cy = center.y - 45;
    ctx.fillStyle = '#ea580c';
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 1, 7, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx - 4, cy - 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Pointed ears
    ctx.beginPath();
    ctx.moveTo(cx - 7, cy - 4);
    ctx.lineTo(cx - 6, cy - 9 + earBob);
    ctx.lineTo(cx - 3.5, cy - 5);
    ctx.moveTo(cx - 3, cy - 5);
    ctx.lineTo(cx - 1.5, cy - 9 + earBob);
    ctx.lineTo(cx - 0.5, cy - 4);
    ctx.fill();
  }

  private drawVintagePiano(ctx: CanvasRenderingContext2D, center: ScreenPoint): void {
    this.drawContactShadow(ctx, 32, 16, 4);
    // Polished mahogany upright piano body + upper soundboard
    IsoDrawHelpers.drawIsoPrism(ctx, center.x - 4, center.y - 2, 7, 13, 18, '#b45309', '#78350f', '#5c2d0c');
    IsoDrawHelpers.drawIsoPrism(ctx, center.x - 8, center.y - 20, 4, 13, 24, '#d97706', '#92400e', '#78350f');
    // Sheet music stand
    IsoDrawHelpers.drawIsoPrism(ctx, center.x - 2, center.y - 32, 1.2, 6, 8, '#fffbeb', '#fef3c7', '#e2e8f0', '#94a3b8');

    // Keyboard bed + crisp white keys + black sharps
    IsoDrawHelpers.drawIsoPrism(ctx, center.x + 4, center.y - 16, 4.2, 12.5, 3, '#f8fafc', '#cbd5e1', '#94a3b8');
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    for (let k = -4; k <= 4; k += 2) {
      const kx = center.x + 2 - k * 2.2;
      const ky = center.y - 19 + k * 1.1;
      ctx.beginPath();
      ctx.moveTo(kx, ky);
      ctx.lineTo(kx + 4, ky + 2);
      ctx.stroke();
    }

    // Matching padded piano bench tucked in front-right
    IsoDrawHelpers.drawIsoPrism(ctx, center.x + 15, center.y + 7, 4, 7, 9, '#991b1b', '#78350f', '#5c2d0c');
  }

  private drawMultiTileRug(ctx: CanvasRenderingContext2D, item: PlacedFurniture): void {
    const def = this.furnitureRepo.getById(item.definitionId);
    const { cols, rows } = FurnitureFootprintHelper.getDimensions(def, item.facing);
    const pt = (c: number, r: number): ScreenPoint => ({
      x: (c - 0.5 - (r - 0.5)) * 48,
      y: (c - 0.5 + (r - 0.5)) * 24,
    });
    const traceQuad = (c0: number, r0: number, c1: number, r1: number): void => {
      const a = pt(c0, r0);
      const b = pt(c1, r0);
      const c = pt(c1, r1);
      const d = pt(c0, r1);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(c.x, c.y);
      ctx.lineTo(d.x, d.y);
      ctx.closePath();
    };

    const pad = 0.08;
    const c0 = pad;
    const r0 = pad;
    const c1 = cols - pad;
    const r1 = rows - pad;

    // Soft ambient shadow & woven fringes along the two short ends
    ctx.save();
    ctx.strokeStyle = '#f5ebe0';
    ctx.lineWidth = 2.2;
    const alongColsEnds = cols <= rows;
    const fringeCount = 12;
    for (let i = 0; i <= fringeCount; i += 1) {
      const frac = i / fringeCount;
      if (alongColsEnds) {
        const fc = c0 + 0.06 + frac * (c1 - c0 - 0.12);
        const s1 = pt(fc, r0);
        const e1 = pt(fc, r0 - 0.09);
        const s2 = pt(fc, r1);
        const e2 = pt(fc, r1 + 0.09);
        ctx.beginPath();
        ctx.moveTo(s1.x, s1.y);
        ctx.lineTo(e1.x, e1.y);
        ctx.moveTo(s2.x, s2.y);
        ctx.lineTo(e2.x, e2.y);
        ctx.stroke();
      } else {
        const fr = r0 + 0.06 + frac * (r1 - r0 - 0.12);
        const s1 = pt(c0, fr);
        const e1 = pt(c0 - 0.09, fr);
        const s2 = pt(c1, fr);
        const e2 = pt(c1 + 0.09, fr);
        ctx.beginPath();
        ctx.moveTo(s1.x, s1.y);
        ctx.lineTo(e1.x, e1.y);
        ctx.moveTo(s2.x, s2.y);
        ctx.lineTo(e2.x, e2.y);
        ctx.stroke();
      }
    }

    if (item.definitionId === 'checkered_rug') {
      traceQuad(c0, r0, c1, r1);
      ctx.fillStyle = '#fdf6eb';
      ctx.fill();
      ctx.strokeStyle = '#3f6e49';
      ctx.lineWidth = 3;
      ctx.stroke();

      const stepsC = cols * 2;
      const stepsR = rows * 2;
      const stepW = (c1 - c0 - 0.16) / stepsC;
      const stepH = (r1 - r0 - 0.16) / stepsR;
      for (let ic = 0; ic < stepsC; ic += 1) {
        for (let ir = 0; ir < stepsR; ir += 1) {
          if ((ic + ir) % 2 !== 0) continue;
          const x0 = c0 + 0.08 + ic * stepW;
          const y0 = r0 + 0.08 + ir * stepH;
          traceQuad(x0, y0, x0 + stepW, y0 + stepH);
          ctx.fillStyle = '#84b889';
          ctx.fill();
        }
      }
      traceQuad(c0 + 0.08, r0 + 0.08, c1 - 0.08, r1 - 0.08);
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
      return;
    }

    const isTeal = item.definitionId === 'teal_rug';
    const outerFill = isTeal ? '#0e7490' : '#b8402e';
    const borderStroke = isTeal ? '#164e63' : '#7c2d12';
    const innerBand = isTeal ? '#bae6fd' : '#fde68a';
    const centerField = isTeal ? '#0284c7' : '#d65a40';

    traceQuad(c0, r0, c1, r1);
    ctx.fillStyle = outerFill;
    ctx.fill();
    ctx.strokeStyle = borderStroke;
    ctx.lineWidth = 2.8;
    ctx.stroke();

    traceQuad(c0 + 0.18, r0 + 0.18, c1 - 0.18, r1 - 0.18);
    ctx.fillStyle = centerField;
    ctx.fill();
    ctx.strokeStyle = innerBand;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Inner ornamental bistro diamond medallion
    const mc = cols * 0.5;
    const mr = rows * 0.5;
    const medSpanC = cols * 0.26;
    const medSpanR = rows * 0.26;
    const mTop = pt(mc, mr - medSpanR);
    const mRight = pt(mc + medSpanC, mr);
    const mBot = pt(mc, mr + medSpanR);
    const mLeft = pt(mc - medSpanC, mr);
    ctx.beginPath();
    ctx.moveTo(mTop.x, mTop.y);
    ctx.lineTo(mRight.x, mRight.y);
    ctx.lineTo(mBot.x, mBot.y);
    ctx.lineTo(mLeft.x, mLeft.y);
    ctx.closePath();
    ctx.fillStyle = isTeal ? 'rgba(224, 242, 254, 0.35)' : 'rgba(254, 243, 199, 0.32)';
    ctx.fill();
    ctx.strokeStyle = innerBand;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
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
