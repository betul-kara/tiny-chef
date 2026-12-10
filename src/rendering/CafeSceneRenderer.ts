import { IGridMap } from '../core/interfaces/IGridMap';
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
    this.renderWalkableFloorDecor();
    this.renderDepthSortedWorld();
    this.renderBuildGhost();
    this.particles.render(this.ctx);
  }

  private updateCameraScaleAndOrigin(width: number, height: number): void {
    const span = this.gridMap.cols + this.gridMap.rows;
    const maxTileW = Math.min(96, Math.floor((width * 0.82) / (span * 0.5)));
    const maxTileH = Math.min(48, Math.floor(((height - 230) * 0.88) / (span * 0.5)));
    const tileW = Math.max(54, Math.min(maxTileW, maxTileH * 2));
    this.projector.setTileSize(tileW, tileW * 0.5);

    const gridPixelHeight = span * (this.projector.tileHeight * 0.5);
    const buildOffset = this.buildService.isBuildMode ? -42 : 16;
    const originY = Math.max(120, (height - gridPixelHeight) * 0.5 + buildOffset);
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

    // Tiny Chef avatar standing proudly in the kitchen zone
    queue.push({
      depth: 1.15 + 1.15,
      draw: (c) => this.characterRenderer.renderChef(c, 1.1, 1.1, this.elapsedSec),
    });

    // Visual Sous-Chef & Busboy NPCs when hired
    for (let i = 0; i < this.staffService.sousChefCount; i += 1) {
      const row = 2.0 + i * 0.9;
      queue.push({
        depth: 0.9 + row,
        draw: (c) => this.characterRenderer.renderHelperNpc(c, 0.9, row, this.elapsedSec, 'sousChef'),
      });
    }
    for (let i = 0; i < this.staffService.busboyCount; i += 1) {
      const col = this.gridMap.cols - 1.2;
      const row = 1.2 + i * 1.1;
      queue.push({
        depth: col + row,
        draw: (c) => this.characterRenderer.renderHelperNpc(c, col, row, this.elapsedSec, 'busboy'),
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
