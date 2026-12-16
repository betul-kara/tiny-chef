import { IChefActorService } from '../core/interfaces/ICafeSoulServices';
import { IGridMap } from '../core/interfaces/IGridMap';
import { IExpansionService } from '../core/interfaces/IFeatureServices';
import { IWallDecorService } from '../core/interfaces/IWallDecor';
import { IBuildService, ICameraController, IIsometricProjector } from '../core/interfaces/IServices';
import { ICookingService } from '../core/interfaces/ISimulationServices';
import { FurnitureCategory, StoveState } from '../core/types/GameEnums';
import { ExteriorEditorInputHandler } from '../dev/ExteriorEditorInputHandler';
import { CafeSceneRenderer } from '../rendering/CafeSceneRenderer';
import { IsometricHitTester } from '../rendering/IsometricHitTester';
import { IsoTileRenderer } from '../rendering/IsoTileRenderer';

/**
 * Single-responsibility input adapter mapping pointer, wheel, drag-pan & keyboard events
 * onto 3D station hit-testing, camera controls, and domain services.
 */
export class InputController {
  private readonly canvas: HTMLCanvasElement;
  private readonly projector: IIsometricProjector;
  private readonly gridMap: IGridMap;
  private readonly buildService: IBuildService;
  private readonly cookingService: ICookingService;
  private readonly chefActor: IChefActorService;
  private readonly wallDecor: IWallDecorService;
  private readonly expansion: IExpansionService;
  private readonly renderer: CafeSceneRenderer;
  private readonly tileRenderer: IsoTileRenderer;
  private readonly camera: ICameraController;
  private readonly hitTester: IsometricHitTester;
  private readonly devInput?: ExteriorEditorInputHandler;

  private dragStart: { x: number; y: number } | null = null;
  private lastDragPos: { x: number; y: number } | null = null;
  private isPanning = false;
  private panButton = -1;

  constructor(
    canvas: HTMLCanvasElement,
    projector: IIsometricProjector,
    gridMap: IGridMap,
    buildService: IBuildService,
    cookingService: ICookingService,
    chefActor: IChefActorService,
    wallDecor: IWallDecorService,
    expansion: IExpansionService,
    renderer: CafeSceneRenderer,
    tileRenderer: IsoTileRenderer,
    camera: ICameraController,
    hitTester: IsometricHitTester,
    devInput?: ExteriorEditorInputHandler,
  ) {
    this.canvas = canvas;
    this.projector = projector;
    this.gridMap = gridMap;
    this.buildService = buildService;
    this.cookingService = cookingService;
    this.chefActor = chefActor;
    this.wallDecor = wallDecor;
    this.expansion = expansion;
    this.renderer = renderer;
    this.tileRenderer = tileRenderer;
    this.camera = camera;
    this.hitTester = hitTester;
    this.devInput = devInput;
  }

  public attach(): void {
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerleave', this.handlePointerLeave);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('wheel', this.handleWheel, { passive: false });
    this.canvas.addEventListener('click', this.handleClick);
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('resize', this.handleResize);
  }

  private readonly handleWheel = (event: WheelEvent): void => {
    event.preventDefault();
    const rect = this.canvas.getBoundingClientRect();
    const delta = event.deltaY < 0 ? 0.14 : -0.14;
    this.camera.zoomBy(
      delta,
      event.clientX - rect.left,
      event.clientY - rect.top,
      window.innerWidth,
      window.innerHeight,
    );
  };

  private readonly handleContextMenu = (event: MouseEvent): void => {
    event.preventDefault();
    if (this.devInput?.handleContextMenu()) return;
    if (this.isPanning) return;
    if (this.buildService.isBuildMode) {
      this.buildService.rotatePreview();
      return;
    }
    const { x, y } = this.clientToCanvas(event);
    const item = this.hitTester.pickFurnitureAtScreen(x, y, false);
    if (item && item.category === FurnitureCategory.Counter) {
      this.cookingService.handleCounterClick(item.instanceId);
    }
  };

  private readonly handleResize = (): void => {
    this.renderer.resize();
  };

  private readonly handlePointerMove = (event: PointerEvent): void => {
    const { x, y } = this.clientToCanvas(event);
    if (this.devInput?.handlePointerMove(event, x, y)) {
      return;
    }

    if (this.dragStart && this.lastDragPos) {
      const totalDist = Math.hypot(event.clientX - this.dragStart.x, event.clientY - this.dragStart.y);
      if (this.panButton === 1 || this.panButton === 2 || totalDist > 8) {
        this.isPanning = true;
        this.camera.panBy(event.clientX - this.lastDragPos.x, event.clientY - this.lastDragPos.y);
        this.lastDragPos = { x: event.clientX, y: event.clientY };
        this.canvas.style.cursor = 'grabbing';
        return;
      }
    }

    const tile = this.projector.screenToGrid(x, y);
    const hovered = this.gridMap.isInsideBounds(tile) ? tile : null;
    this.renderer.setHoveredTile(hovered);
    this.buildService.updateHoverTile(hovered);

    if (!this.buildService.isBuildMode) {
      if (this.renderer.isPointInsideExpandSign(x, y)) {
        this.renderer.setHoveredFurnitureId(null);
        this.canvas.style.cursor = 'pointer';
        return;
      }
      const hitStation = this.hitTester.pickFurnitureAtScreen(x, y, false);
      const hitCustomer = this.hitTester.pickWaitingOrSeatedCustomerTable(x, y);
      const targetId = hitStation?.instanceId ?? hitCustomer?.tableId ?? null;
      this.renderer.setHoveredFurnitureId(targetId);
      this.canvas.style.cursor = targetId ? 'pointer' : 'default';
    } else {
      this.renderer.setHoveredFurnitureId(null);
      this.canvas.style.cursor = hovered ? 'pointer' : 'default';
    }
  };

  private readonly handlePointerLeave = (): void => {
    this.devInput?.handlePointerLeave();
    this.renderer.setHoveredTile(null);
    this.renderer.setHoveredFurnitureId(null);
    this.buildService.updateHoverTile(null);
  };

  private readonly handlePointerDown = (event: PointerEvent): void => {
    const { x, y } = this.clientToCanvas(event);
    if (this.devInput?.handlePointerDown(event, x, y)) {
      return;
    }
    if (event.button === 0 || event.button === 1 || event.button === 2) {
      this.dragStart = { x: event.clientX, y: event.clientY };
      this.lastDragPos = { x: event.clientX, y: event.clientY };
      this.panButton = event.button;
      this.isPanning = false;
    }
  };

  private readonly handlePointerUp = (): void => {
    if (this.devInput?.handlePointerUp()) {
      this.dragStart = null;
      this.lastDragPos = null;
      return;
    }
    this.dragStart = null;
    this.lastDragPos = null;
    this.canvas.style.cursor = 'default';
  };

  private readonly handleClick = (event: MouseEvent): void => {
    if (event.button !== 0) return;
    if (this.isPanning) {
      this.isPanning = false;
      return;
    }

    const { x, y } = this.clientToCanvas(event);

    if (this.devInput?.handleClick(event, x, y)) {
      return;
    }

    if (this.buildService.isBuildMode) {
      this.handleBuildModeClick(x, y);
      return;
    }

    this.handleGameplayClick(x, y);
  };

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    const tag = (event.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (document.querySelector('dialog[open]')) return;

    if (this.devInput?.handleKeyDown(event)) {
      return;
    }

    if (event.key === '+' || event.key === '=') {
      this.camera.zoomBy(0.16);
      return;
    }
    if (event.key === '-' || event.key === '_') {
      this.camera.zoomBy(-0.16);
      return;
    }
    if (event.key === '0') {
      this.camera.reset();
      return;
    }

    const panStep = 28;
    if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') this.camera.panBy(panStep, 0);
    else if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') this.camera.panBy(-panStep, 0);
    else if (event.key === 'ArrowUp' || event.key === 'w' || event.key === 'W') this.camera.panBy(0, panStep);
    else if (event.key === 'ArrowDown' || event.key === 's' || event.key === 'S') this.camera.panBy(0, -panStep);

    if (!this.buildService.isBuildMode) return;
    if (event.key === 'r' || event.key === 'R') {
      this.buildService.rotatePreview();
    } else if (event.key === 'Escape') {
      if (this.buildService.selectedCatalogId || this.buildService.movingInstanceId || this.wallDecor.selectedWallDecorId) {
        this.wallDecor.selectWallDecor(null);
        this.buildService.cancelSelection();
      } else {
        this.buildService.exitBuildMode();
      }
    }
  };

  private handleBuildModeClick(screenX: number, screenY: number): void {
    const wallSlot = this.tileRenderer.pickWallSlotAtScreen(screenX, screenY);
    if (wallSlot && (this.wallDecor.selectedWallDecorId || this.wallDecor.getPlacedAtSlot(wallSlot))) {
      this.wallDecor.placeOrRemoveAtSlot(wallSlot);
      return;
    }

    const tile = this.projector.screenToGrid(screenX, screenY);
    if (this.buildService.selectedCatalogId || this.buildService.movingInstanceId || this.buildService.isCopyingGroup) {
      if (this.gridMap.isInsideBounds(tile)) {
        this.buildService.tryPlaceAt(tile);
      }
      return;
    }

    const existing = this.hitTester.pickFurnitureAtScreen(screenX, screenY, true);
    if (existing) {
      this.buildService.startMovingItem(existing.instanceId);
    }
  }

  private handleGameplayClick(screenX: number, screenY: number): void {
    if (this.renderer.isPointInsideExpandSign(screenX, screenY)) {
      this.expansion.tryExpand();
      return;
    }

    const hitStation = this.hitTester.pickFurnitureAtScreen(screenX, screenY, false);
    const hitCustomer = this.hitTester.pickWaitingOrSeatedCustomerTable(screenX, screenY);

    if (hitCustomer && (!hitStation || hitStation.category === FurnitureCategory.Table)) {
      this.chefActor.enqueueServeOrCleanTable(hitCustomer.tableId, hitCustomer.seatIndex);
      return;
    }

    if (hitStation) {
      if (hitStation.category === FurnitureCategory.Stove) {
        const stove = this.cookingService.getStove(hitStation.instanceId);
        if (stove?.state === StoveState.Idle) {
          this.cookingService.handleStoveClick(hitStation.instanceId);
        } else if (stove?.isReady) {
          this.chefActor.enqueueCollectStove(hitStation.instanceId);
        }
        return;
      }
      if (hitStation.category === FurnitureCategory.Counter) {
        const counter = this.cookingService.getCounter(hitStation.instanceId);
        if (
          counter &&
          (!counter.isEmpty || (counter.assignedRecipeId && this.chefActor.hasCarriedRecipe(counter.assignedRecipeId)))
        ) {
          this.chefActor.enqueuePickupFromCounter(hitStation.instanceId);
        } else {
          this.cookingService.handleCounterClick(hitStation.instanceId);
        }
        return;
      }
      if (hitStation.category === FurnitureCategory.Table) {
        this.chefActor.enqueueServeOrCleanTable(hitStation.instanceId);
        return;
      }
    }

    const tile = this.projector.screenToGrid(screenX, screenY);
    if (this.gridMap.isInsideBounds(tile) && this.gridMap.isWalkable(tile)) {
      this.chefActor.moveToTile(tile);
    }
  }

  private clientToCanvas(event: { clientX: number; clientY: number }): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
  }
}
