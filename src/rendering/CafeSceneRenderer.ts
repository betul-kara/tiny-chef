import { IGridMap } from '../core/interfaces/IGridMap';
import { IFurnitureRepository } from '../core/interfaces/IRepositories';
import { IBuildService, IIsometricProjector } from '../core/interfaces/IServices';
import { ICustomerService, IStaffService } from '../core/interfaces/ISimulationServices';
import { PlacedFurniture } from '../core/types/DomainModels';
import { GridPoint } from '../core/types/GridPoint';
import { CharacterRenderer } from './CharacterRenderer';
import { FurnitureRenderer } from './FurnitureRenderer';
import { IsoTileRenderer } from './IsoTileRenderer';
import { ParticleSystem } from './ParticleSystem';

interface DepthRenderable {
  readonly depth: number;
  readonly draw: (ctx: CanvasRenderingContext2D) => void;
}

/**
 * Coordinates full-frame isometric scene rendering with proper painter's algorithm depth sorting.
 */
export class CafeSceneRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly gridMap: IGridMap;
  private readonly projector: IIsometricProjector;
  private readonly furnitureRepo: IFurnitureRepository;
  private readonly buildService: IBuildService;
  private readonly customerService: ICustomerService;
  private readonly staffService: IStaffService;
  private readonly tileRenderer: IsoTileRenderer;
  private readonly furnitureRenderer: FurnitureRenderer;
  private readonly characterRenderer: CharacterRenderer;
  private readonly particles: ParticleSystem;

  private hoveredTile: GridPoint | null = null;
  private elapsedSec = 0;

  constructor(
    canvas: HTMLCanvasElement,
    gridMap: IGridMap,
    projector: IIsometricProjector,
    furnitureRepo: IFurnitureRepository,
    buildService: IBuildService,
    customerService: ICustomerService,
    staffService: IStaffService,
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

    const gridPixelHeight = (this.gridMap.cols + this.gridMap.rows) * (this.projector.tileHeight * 0.5);
    this.projector.setOrigin(width * 0.5, Math.max(135, (height - gridPixelHeight) * 0.5 + 32));
  }

  public render(): void {
    this.elapsedSec = performance.now() / 1000;
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.updateCameraOrigin(width, height);

    this.drawOutdoorBackdrop(width, height);
    this.tileRenderer.renderRoomShell(this.ctx, this.hoveredTile);
    this.renderWalkableFloorDecor();
    this.renderDepthSortedWorld();
    this.renderBuildGhost();
    this.particles.render(this.ctx);
  }

  private updateCameraOrigin(width: number, height: number): void {
    const gridPixelHeight = (this.gridMap.cols + this.gridMap.rows) * (this.projector.tileHeight * 0.5);
    const buildOffset = this.buildService.isBuildMode ? -44 : 18;
    const originY = Math.max(115, (height - gridPixelHeight) * 0.5 + buildOffset);
    this.projector.setOrigin(width * 0.5, originY);
  }

  private drawOutdoorBackdrop(width: number, height: number): void {
    const grad = this.ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, '#a3d977');
    grad.addColorStop(1, '#7bc058');
    this.ctx.fillStyle = grad;
    this.ctx.fillRect(0, 0, width, height);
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

    // Tiny Chef avatar standing proudly in the kitchen zone
    queue.push({
      depth: 1.15 + 1.15,
      draw: (c) => this.characterRenderer.renderChef(c, 1.1, 1.1, this.elapsedSec),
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
