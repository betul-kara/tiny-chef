import { IChefActorService } from '../core/interfaces/ICafeSoulServices';
import { IGridMap } from '../core/interfaces/IGridMap';
import { IDayCycleService } from '../core/interfaces/IPhase4Services';
import { IFurnitureRepository } from '../core/interfaces/IRepositories';
import { IBuildService } from '../core/interfaces/IServices';
import { ICustomerService, IStaffService } from '../core/interfaces/ISimulationServices';
import { PlacedFurniture } from '../core/types/DomainModels';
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
  private readonly customerService: ICustomerService;
  private readonly staffService: IStaffService;
  private readonly chefActor: IChefActorService;
  private readonly dayCycle: IDayCycleService;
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
    customerService: ICustomerService,
    staffService: IStaffService,
    chefActor: IChefActorService,
    dayCycle: IDayCycleService,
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
    this.customerService = customerService;
    this.staffService = staffService;
    this.chefActor = chefActor;
    this.dayCycle = dayCycle;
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

    this.exteriorRenderer.render(this.ctx, width, height, this.elapsedSec);
    this.tileRenderer.renderRoomShell(this.ctx, this.hoveredTile);
    this.renderClickRipple();
    this.renderWalkableFloorDecor();
    this.renderDepthSortedWorld();
    this.renderBuildGhost();
    const ambientTint = this.dayCycle.getAmbientTint();
    if (ambientTint) {
      this.ctx.fillStyle = ambientTint;
      this.ctx.fillRect(0, 0, width, height);
    }
    this.particles.render(this.ctx);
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
    const topReserve = isBuild ? 124 : 112;
    const bottomReserve = isBuild ? 214 : 96;
    const availH = Math.max(180, height - topReserve - bottomReserve);

    const maxTileW = Math.min(96, Math.floor((width * 0.8) / (span * 0.5)));
    const maxTileH = Math.min(48, Math.floor(availH / (span * 0.5)));
    const tileW = Math.max(46, Math.min(maxTileW, maxTileH * 2));
    this.projector.setTileSize(tileW, tileW * 0.5);

    const gridPixelHeight = span * (this.projector.tileHeight * 0.5);
    const originY = topReserve + Math.max(0, (availH - gridPixelHeight) * 0.5);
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

    // Live moving Tiny Chef avatar
    queue.push({
      depth: this.chefActor.position.col + this.chefActor.position.row + 0.12,
      draw: (c) => this.characterRenderer.renderChef(c, this.elapsedSec),
    });

    // Visual Sous-Chef NPCs near the kitchen when hired
    for (let i = 0; i < this.staffService.sousChefCount; i += 1) {
      const row = 2.0 + i * 0.9;
      queue.push({
        depth: 0.9 + row,
        draw: (c) => this.characterRenderer.renderHelperNpc(c, 0.9, row, this.elapsedSec),
      });
    }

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
