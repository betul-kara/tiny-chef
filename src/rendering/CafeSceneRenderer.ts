import { ICafeStatusService, IChefActorService } from '../core/interfaces/ICafeSoulServices';
import { IGridMap } from '../core/interfaces/IGridMap';
import { IFurnitureRepository } from '../core/interfaces/IRepositories';
import { IBuildService } from '../core/interfaces/IServices';
import { ICookingService, ICustomerService, IStaffService } from '../core/interfaces/ISimulationServices';
import { PlacedFurniture } from '../core/types/DomainModels';
import { StoveState } from '../core/types/GameEnums';
import { GridPoint } from '../core/types/GridPoint';
import { IsometricProjector } from '../engine/IsometricProjector';
import { CharacterRenderer } from './CharacterRenderer';
import { ExteriorRenderer } from './ExteriorRenderer';
import { FurnitureRenderer } from './FurnitureRenderer';
import { IsoTileRenderer } from './IsoTileRenderer';
import { ParticleSystem } from './ParticleSystem';

interface DepthRenderable {
  readonly depth: number;
  readonly draw: (ctx: CanvasRenderingContext2D) => void;
}

/**
 * Coordinates full-frame isometric scene rendering with responsive scaling for room expansions.
 */
export class CafeSceneRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly gridMap: IGridMap;
  private readonly projector: IsometricProjector;
  private readonly furnitureRepo: IFurnitureRepository;
  private readonly buildService: IBuildService;
  private readonly cookingService: ICookingService;
  private readonly customerService: ICustomerService;
  private readonly staffService: IStaffService;
  private readonly chefActor: IChefActorService;
  private readonly cafeStatus: ICafeStatusService;
  private readonly exteriorRenderer: ExteriorRenderer;
  private readonly tileRenderer: IsoTileRenderer;
  private readonly furnitureRenderer: FurnitureRenderer;
  private readonly characterRenderer: CharacterRenderer;
  private readonly particles: ParticleSystem;

  private hoveredTile: GridPoint | null = null;
  private elapsedSec = 0;

  constructor(
    canvas: HTMLCanvasElement,
    gridMap: IGridMap,
    projector: IsometricProjector,
    furnitureRepo: IFurnitureRepository,
    buildService: IBuildService,
    cookingService: ICookingService,
    customerService: ICustomerService,
    staffService: IStaffService,
    chefActor: IChefActorService,
    cafeStatus: ICafeStatusService,
    exteriorRenderer: ExteriorRenderer,
    tileRenderer: IsoTileRenderer,
    furnitureRenderer: FurnitureRenderer,
    characterRenderer: CharacterRenderer,
    particles: ParticleSystem,
  ) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context is unavailable.');

    this.canvas = canvas;
    this.ctx = ctx;
    this.gridMap = gridMap;
    this.projector = projector;
    this.furnitureRepo = furnitureRepo;
    this.buildService = buildService;
    this.cookingService = cookingService;
    this.customerService = customerService;
    this.staffService = staffService;
    this.chefActor = chefActor;
    this.cafeStatus = cafeStatus;
    this.exteriorRenderer = exteriorRenderer;
    this.tileRenderer = tileRenderer;
    this.furnitureRenderer = furnitureRenderer;
    this.characterRenderer = characterRenderer;
    this.particles = particles;

    this.resize();
  }

  public setHoveredTile(tile: GridPoint | null): void {
    this.hoveredTile = tile;
  }

  public resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.updateCameraScaleAndOrigin(width, height);
  }

  public render(): void {
    this.elapsedSec = performance.now() / 1000;
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.updateCameraScaleAndOrigin(width, height);

    this.exteriorRenderer.renderBackground(this.ctx, width, height, this.elapsedSec);
    this.tileRenderer.renderRoomShell(this.ctx, this.hoveredTile);
    this.renderClickRipple();
    this.renderWalkableFloorDecor();
    this.renderDepthSortedWorld();
    this.exteriorRenderer.renderForeground(this.ctx, this.elapsedSec);
    this.renderChefTaskQueue();
    this.renderGrandOpeningArrow();
    this.renderBuildGhost();
    this.particles.render(this.ctx);
  }

  private renderGrandOpeningArrow(): void {
    if (this.buildService.isBuildMode || this.cafeStatus.servedEverCount >= 1) return;

    const target = this.resolveGrandOpeningTarget();
    if (!target) return;

    const p = this.projector.gridToScreen(target.col + 0.5, target.row + 0.5);
    const scale = this.projector.tileWidth / 96;
    const bounce = Math.sin(this.elapsedSec * 6) * 5.5 * scale;
    const pulse = 0.55 + Math.sin(this.elapsedSec * 5) * 0.25;

    this.ctx.save();
    // Pulsing golden tile halo
    this.ctx.strokeStyle = `rgba(245, 158, 11, ${pulse.toFixed(2)})`;
    this.ctx.lineWidth = 3 * scale;
    this.ctx.beginPath();
    this.ctx.ellipse(p.x, p.y + 2 * scale, 26 * scale, 13 * scale, 0, 0, Math.PI * 2);
    this.ctx.stroke();

    // Crisp bouncing golden vector down-arrow
    const tipY = p.y - 78 * scale + bounce;
    const topY = tipY - 26 * scale;
    const hw = 7 * scale;
    const headW = 14 * scale;
    const headY = tipY - 12 * scale;

    this.ctx.fillStyle = '#fbbf24';
    this.ctx.strokeStyle = '#78350f';
    this.ctx.lineWidth = 2.2 * scale;
    this.ctx.beginPath();
    this.ctx.moveTo(p.x, tipY);
    this.ctx.lineTo(p.x - headW, headY);
    this.ctx.lineTo(p.x - hw, headY);
    this.ctx.lineTo(p.x - hw, topY);
    this.ctx.lineTo(p.x + hw, topY);
    this.ctx.lineTo(p.x + hw, headY);
    this.ctx.lineTo(p.x + headW, headY);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.stroke();
    this.ctx.restore();
  }

  private resolveGrandOpeningTarget(): { col: number; row: number } | null {
    const hasFood = Boolean(this.cookingService.findCounterWithFood());
    if (!hasFood) {
      const espresso = this.cookingService.getStove('espresso_1') ?? this.cookingService.getStoves()[0];
      if (!espresso || (espresso.state !== StoveState.Idle && !espresso.isReady)) return null;
      return this.gridMap.getFurnitureById(espresso.furnitureId)?.position ?? null;
    }

    if (this.cafeStatus.isOpen) {
      const waiting = this.customerService.findWaitingCustomer();
      if (waiting) {
        if (!this.chefActor.hasCarriedRecipe(waiting.desiredRecipeId)) {
          const counter = this.cookingService.findCounterWithExactRecipe(waiting.desiredRecipeId);
          if (counter) {
            return this.gridMap.getFurnitureById(counter.furnitureId)?.position ?? null;
          }
        }
        return waiting.mover.position;
      }
    }

    return null;
  }

  private renderChefTaskQueue(): void {
    if (this.buildService.isBuildMode) return;
    const previews = this.chefActor.queuedPreviews;
    if (previews.length === 0) return;

    this.ctx.save();
    this.ctx.font = '800 11px system-ui, sans-serif';
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    for (const item of previews) {
      const p = this.projector.gridToScreen(item.col + 0.5, item.row + 0.5);
      this.ctx.fillStyle = '#f59e0b';
      this.ctx.strokeStyle = '#ffffff';
      this.ctx.lineWidth = 2;
      this.ctx.beginPath();
      this.ctx.arc(p.x, p.y - 4, 9.5, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.stroke();
      this.ctx.fillStyle = '#ffffff';
      this.ctx.fillText(`${item.stepNumber}`, p.x, p.y - 3.5);
    }
    this.ctx.restore();
  }

  private renderClickRipple(): void {
    const ripple = this.chefActor.lastClickRipple;
    if (!ripple) return;
    const t = Math.min(1, ripple.age / 0.45);
    const center = this.projector.gridToScreen(ripple.col + 0.5, ripple.row + 0.5);
    const rx = (10 + t * 24) * (this.projector.tileWidth / 96);
    const ry = rx * 0.5;

    this.ctx.save();
    this.ctx.globalAlpha = 1 - t;
    this.ctx.strokeStyle = '#f59e0b';
    this.ctx.lineWidth = 2.5;
    this.ctx.beginPath();
    this.ctx.ellipse(center.x, center.y, rx, ry, 0, 0, Math.PI * 2);
    this.ctx.stroke();
    this.ctx.restore();
  }

  private updateCameraScaleAndOrigin(width: number, height: number): void {
    const span = this.gridMap.cols + this.gridMap.rows;
    const isBuild = this.buildService.isBuildMode;
    const topMargin = 58;
    let bottomReserve = 96;
    if (isBuild) {
      const dockRect = document.querySelector('.bottom-dock')?.getBoundingClientRect();
      bottomReserve = dockRect && dockRect.height > 0 ? Math.max(248, height - dockRect.top + 24) : 268;
    }

    const availTotalH = Math.max(180, height - topMargin - bottomReserve);
    const maxTileWByWidth = Math.min(96, Math.floor((width * 0.82) / (span * 0.5)));
    const maxTileWByHeight = Math.min(96, Math.floor((availTotalH - 16) / (1 + span * 0.25)));
    const tileW = Math.max(32, Math.min(maxTileWByWidth, maxTileWByHeight));
    this.projector.setTileSize(tileW, tileW * 0.5);

    const wallH = tileW;
    const floorH = span * (this.projector.tileHeight * 0.5);
    const totalUsedH = wallH + floorH + 16;
    const originY = topMargin + wallH + Math.max(0, (availTotalH - totalUsedH) * 0.5);
    this.projector.setOrigin(width * 0.5, originY);
  }

  private renderWalkableFloorDecor(): void {
    for (const item of this.gridMap.getAllFurniture()) {
      const def = this.furnitureRepo.getById(item.definitionId);
      if (def?.walkable) {
        this.furnitureRenderer.renderFurniture(this.ctx, item, this.elapsedSec);
      }
    }
  }

  private renderDepthSortedWorld(): void {
    const queue: DepthRenderable[] = [];

    for (const item of this.gridMap.getAllFurniture()) {
      const def = this.furnitureRepo.getById(item.definitionId);
      if (def?.walkable) continue;
      if (item.instanceId === this.buildService.movingInstanceId) continue;

      queue.push({
        depth: item.position.col + item.position.row,
        draw: (c) => this.furnitureRenderer.renderFurniture(c, item, this.elapsedSec),
      });
    }

    if (!this.buildService.isBuildMode) {
      // Live moving Tiny Chef avatar, guests, and staff are hidden cleanly while decorating
      queue.push({
        depth: this.chefActor.position.col + this.chefActor.position.row + 0.12,
        draw: (c) => this.characterRenderer.renderChef(c, this.elapsedSec),
      });

      for (const customer of this.customerService.getCustomers()) {
        queue.push({
          depth: customer.mover.position.col + customer.mover.position.row + 0.1,
          draw: (c) => this.characterRenderer.renderCustomer(c, customer, this.elapsedSec),
        });
      }

      for (const waiter of this.staffService.getWaiters()) {
        queue.push({
          depth: waiter.mover.position.col + waiter.mover.position.row + 0.12,
          draw: (c) => this.characterRenderer.renderWaiter(c, waiter, this.elapsedSec),
        });
      }
    }

    queue.sort((a, b) => a.depth - b.depth);
    for (const entry of queue) {
      entry.draw(this.ctx);
    }
  }

  private renderBuildGhost(): void {
    if (!this.buildService.isBuildMode || !this.hoveredTile) return;
    if (!this.gridMap.isInsideBounds(this.hoveredTile)) return;

    const defId =
      this.buildService.selectedCatalogId ??
      (this.buildService.movingInstanceId
        ? this.gridMap.getFurnitureById(this.buildService.movingInstanceId)?.definitionId
        : undefined);
    if (!defId) return;

    const def = this.furnitureRepo.getById(defId);
    if (!def) return;

    const ghostItem: PlacedFurniture = {
      instanceId: '__ghost__',
      definitionId: def.id,
      category: def.category,
      position: this.hoveredTile,
      facing: this.buildService.previewFacing,
    };
    this.furnitureRenderer.renderFurniture(this.ctx, ghostItem, this.elapsedSec, true);
  }
}
