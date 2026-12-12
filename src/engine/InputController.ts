import { IChefActorService } from '../core/interfaces/ICafeSoulServices';
import { IGridMap } from '../core/interfaces/IGridMap';
import { IBuildService, IIsometricProjector } from '../core/interfaces/IServices';
import { ICookingService, ICustomerService } from '../core/interfaces/ISimulationServices';
import { FurnitureCategory, StoveState } from '../core/types/GameEnums';
import { GridPoint } from '../core/types/GridPoint';
import { CafeSceneRenderer } from '../rendering/CafeSceneRenderer';

/**
 * Single-responsibility input adapter mapping canvas pointer & keyboard events to domain services.
 */
export class InputController {
  private readonly canvas: HTMLCanvasElement;
  private readonly projector: IIsometricProjector;
  private readonly gridMap: IGridMap;
  private readonly buildService: IBuildService;
  private readonly cookingService: ICookingService;
  private readonly customerService: ICustomerService;
  private readonly chefActor: IChefActorService;
  private readonly renderer: CafeSceneRenderer;
  private downPos: { x: number; y: number } | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    projector: IIsometricProjector,
    gridMap: IGridMap,
    buildService: IBuildService,
    cookingService: ICookingService,
    customerService: ICustomerService,
    chefActor: IChefActorService,
    renderer: CafeSceneRenderer,
  ) {
    this.canvas = canvas;
    this.projector = projector;
    this.gridMap = gridMap;
    this.buildService = buildService;
    this.cookingService = cookingService;
    this.customerService = customerService;
    this.chefActor = chefActor;
    this.renderer = renderer;
  }

  public attach(): void {
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerleave', this.handlePointerLeave);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('click', this.handleClick);
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('resize', this.handleResize);
  }

  private readonly handleContextMenu = (event: MouseEvent): void => {
    event.preventDefault();
    if (this.buildService.isBuildMode) {
      this.buildService.rotatePreview();
      return;
    }
    const tile = this.pointerToGrid(event);
    if (!this.gridMap.isInsideBounds(tile)) return;
    const item = this.gridMap.getFurnitureAt(tile);
    if (item && item.category === FurnitureCategory.Counter) {
      this.cookingService.handleCounterClick(item.instanceId);
    }
  };

  private readonly handleResize = (): void => {
    this.renderer.resize();
  };

  private readonly handlePointerMove = (event: PointerEvent): void => {
    const tile = this.pointerToGrid(event);
    const hovered = this.gridMap.isInsideBounds(tile) ? tile : null;
    this.renderer.setHoveredTile(hovered);
    this.buildService.updateHoverTile(hovered);
  };

  private readonly handlePointerLeave = (): void => {
    this.renderer.setHoveredTile(null);
    this.buildService.updateHoverTile(null);
  };

  private readonly handlePointerDown = (event: PointerEvent): void => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    this.downPos = { x: event.clientX, y: event.clientY };
  };

  private readonly handleClick = (event: MouseEvent): void => {
    if (event.button !== 0) return;
    if (this.downPos) {
      const dist = Math.hypot(event.clientX - this.downPos.x, event.clientY - this.downPos.y);
      this.downPos = null;
      if (dist > 14) return;
    }

    const tile = this.pointerToGrid(event);
    if (!this.gridMap.isInsideBounds(tile)) return;

    if (this.buildService.isBuildMode) {
      this.handleBuildModeClick(tile);
      return;
    }

    this.handleGameplayClick(tile);
  };

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (!this.buildService.isBuildMode) return;
    if (event.key === 'r' || event.key === 'R') {
      this.buildService.rotatePreview();
    } else if (event.key === 'Escape') {
      this.buildService.cancelSelection();
    }
  };

  private handleBuildModeClick(tile: GridPoint): void {
    if (this.buildService.selectedCatalogId || this.buildService.movingInstanceId) {
      this.buildService.tryPlaceAt(tile);
      return;
    }

    const existing = this.gridMap.getFurnitureAt(tile);
    if (existing) {
      this.buildService.startMovingItem(existing.instanceId);
    }
  }

  private handleGameplayClick(tile: GridPoint): void {
    const item = this.gridMap.getFurnitureAt(tile);
    if (item && item.category !== FurnitureCategory.Decor) {
      if (item.category === FurnitureCategory.Stove) {
        const stove = this.cookingService.getStove(item.instanceId);
        if (stove?.state === StoveState.Idle) {
          this.cookingService.handleStoveClick(item.instanceId);
        } else if (stove?.isReady) {
          this.chefActor.enqueueCollectStove(item.instanceId);
        }
        return;
      }
      if (item.category === FurnitureCategory.Counter) {
        const counter = this.cookingService.getCounter(item.instanceId);
        if (
          counter &&
          (!counter.isEmpty || (counter.assignedRecipeId && this.chefActor.hasCarriedRecipe(counter.assignedRecipeId)))
        ) {
          this.chefActor.enqueuePickupFromCounter(item.instanceId);
        } else {
          this.cookingService.handleCounterClick(item.instanceId);
        }
        return;
      }
      if (item.category === FurnitureCategory.Table) {
        this.chefActor.enqueueServeOrCleanTable(item.instanceId);
        return;
      }
      return;
    }

    const customerOnTile = this.customerService
      .getCustomers()
      .find((c) => c.mover.currentGridPoint.equals(tile));
    if (customerOnTile) {
      this.chefActor.enqueueServeOrCleanTable(customerOnTile.tableId);
      return;
    }

    if (this.gridMap.isWalkable(tile)) {
      this.chefActor.moveToTile(tile);
    }
  }

  private pointerToGrid(event: { clientX: number; clientY: number }): GridPoint {
    const rect = this.canvas.getBoundingClientRect();
    return this.projector.screenToGrid(event.clientX - rect.left, event.clientY - rect.top);
  }
}
