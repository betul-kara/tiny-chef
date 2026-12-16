import { ICafeStatusService, IChefActorService, IFeatureUnlockService } from '../core/interfaces/ICafeSoulServices';
import { IExpansionService } from '../core/interfaces/IFeatureServices';
import { IGridMap } from '../core/interfaces/IGridMap';
import { IFurnitureRepository } from '../core/interfaces/IRepositories';
import {
  IBuildService,
  ICameraController,
  ILocalizationService,
} from '../core/interfaces/IServices';
import { ICookingService, ICustomerService, IStaffService } from '../core/interfaces/ISimulationServices';
import { PlacedFurniture } from '../core/types/DomainModels';
import { FurnitureCategory, StoveState } from '../core/types/GameEnums';
import { GridPoint } from '../core/types/GridPoint';
import { IsometricProjector } from '../engine/IsometricProjector';
import { ExteriorEditorOverlayRenderer } from '../dev/ExteriorEditorOverlayRenderer';
import { CharacterRenderer } from './CharacterRenderer';
import { ExteriorRenderer } from './ExteriorRenderer';
import { FurnitureRenderer } from './FurnitureRenderer';
import { IsoDrawHelpers } from './IsoDrawHelpers';
import { IsoTileRenderer } from './IsoTileRenderer';
import { ParticleSystem } from './ParticleSystem';
import { TableSeatLayout } from './TableSeatLayout';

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
  private readonly expansion: IExpansionService;
  private readonly featureUnlocks: IFeatureUnlockService;
  private readonly camera: ICameraController;
  private readonly i18n: ILocalizationService;
  private readonly exteriorRenderer: ExteriorRenderer;
  private readonly tileRenderer: IsoTileRenderer;
  private readonly furnitureRenderer: FurnitureRenderer;
  private readonly characterRenderer: CharacterRenderer;
  private readonly particles: ParticleSystem;
  private readonly devOverlay?: ExteriorEditorOverlayRenderer;

  private hoveredTile: GridPoint | null = null;
  private hoveredFurnitureId: string | null = null;
  private elapsedSec = 0;
  private lastExpandSignBounds: { x: number; y: number; w: number; h: number } | null = null;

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
    expansion: IExpansionService,
    featureUnlocks: IFeatureUnlockService,
    camera: ICameraController,
    i18n: ILocalizationService,
    exteriorRenderer: ExteriorRenderer,
    tileRenderer: IsoTileRenderer,
    furnitureRenderer: FurnitureRenderer,
    characterRenderer: CharacterRenderer,
    particles: ParticleSystem,
    devOverlay?: ExteriorEditorOverlayRenderer,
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
    this.expansion = expansion;
    this.featureUnlocks = featureUnlocks;
    this.camera = camera;
    this.i18n = i18n;
    this.exteriorRenderer = exteriorRenderer;
    this.tileRenderer = tileRenderer;
    this.furnitureRenderer = furnitureRenderer;
    this.characterRenderer = characterRenderer;
    this.particles = particles;
    this.devOverlay = devOverlay;

    this.resize();
  }

  public setHoveredTile(tile: GridPoint | null): void {
    this.hoveredTile = tile;
  }

  public setHoveredFurnitureId(id: string | null): void {
    this.hoveredFurnitureId = id;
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

  public isPointInsideExpandSign(screenX: number, screenY: number): boolean {
    const b = this.lastExpandSignBounds;
    if (!b) return false;
    return screenX >= b.x && screenX <= b.x + b.w && screenY >= b.y && screenY <= b.y + b.h;
  }

  public render(): void {
    this.elapsedSec = performance.now() / 1000;
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.updateCameraScaleAndOrigin(width, height);

    this.exteriorRenderer.renderBackground(this.ctx, width, height, this.elapsedSec);
    this.tileRenderer.renderRoomShell(this.ctx, this.hoveredTile);
    this.renderClickRipple();
    this.renderHoveredFurnitureHalo();
    this.renderWalkableFloorDecor();
    this.renderDepthSortedWorld();
    this.renderCustomerStatusOverlays();
    this.exteriorRenderer.renderForeground(this.ctx, width, this.elapsedSec);
    this.renderChefTaskQueue();
    this.renderGrandOpeningArrow();
    this.renderWallEdgeExpandSign();
    this.renderBuildGhost();
    this.particles.render(this.ctx);
    this.devOverlay?.render(this.ctx);
  }

  private renderWallEdgeExpandSign(): void {
    this.lastExpandSignBounds = null;
    if (this.buildService.isBuildMode || !this.featureUnlocks.isUnlocked('build') || !this.expansion.canExpand()) {
      return;
    }

    const next = this.expansion.getNextTier();
    if (!next) return;

    const scale = this.projector.tileWidth / 96;
    const rowAnchor = Math.max(1.8, Math.min(this.gridMap.rows - 1.2, this.gridMap.rows * 0.54));
    const anchor = this.projector.gridToScreen(this.gridMap.cols + 0.58, rowAnchor);
    const bob = Math.sin(this.elapsedSec * 4.5) * 4 * scale;
    const cx = anchor.x;
    const cy = anchor.y - 18 * scale + bob;

    const sizeLabel = next.isPatio ? `${next.size}x${next.size} ${this.i18n.t('hud.patioTag')}` : `${next.size}x${next.size}`;
    const label = `📐 ${sizeLabel} · $${next.cashCost}`;
    this.ctx.save();
    const fontPx = Math.max(11, Math.round(12 * scale));
    this.ctx.font = `800 ${fontPx}px system-ui, sans-serif`;
    const pillW = Math.max(108 * scale, this.ctx.measureText(label).width + 24 * scale);
    const pillH = Math.max(28, 28 * scale);

    // Subtle wooden post anchoring sign to outer lawn border
    this.ctx.strokeStyle = '#78350f';
    this.ctx.lineWidth = 3 * scale;
    this.ctx.beginPath();
    this.ctx.moveTo(cx, cy + pillH * 0.45);
    this.ctx.lineTo(cx, anchor.y + 4 * scale);
    this.ctx.stroke();

    // Pulsing golden border halo + sign pill
    const pulse = 0.45 + Math.sin(this.elapsedSec * 5) * 0.25;
    IsoDrawHelpers.drawRoundedPill(
      this.ctx,
      cx,
      cy,
      pillW + 6 * scale,
      pillH + 6 * scale,
      (pillH + 6 * scale) * 0.5,
      `rgba(251, 191, 36, ${pulse.toFixed(2)})`,
      'rgba(245, 158, 11, 0)',
    );
    IsoDrawHelpers.drawRoundedPill(this.ctx, cx, cy, pillW, pillH, pillH * 0.5, '#fef3c7', '#b45309');

    this.ctx.fillStyle = '#78350f';
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    this.ctx.fillText(label, cx, cy + 0.5);
    this.ctx.restore();

    this.lastExpandSignBounds = {
      x: cx - pillW * 0.5 - 6,
      y: cy - pillH * 0.5 - 6,
      w: pillW + 12,
      h: pillH + 12,
    };
  }

  private renderHoveredFurnitureHalo(): void {
    if (this.buildService.isBuildMode || !this.hoveredFurnitureId) return;
    const item = this.gridMap.getFurnitureById(this.hoveredFurnitureId);
    if (!item) return;

    const p = this.projector.gridToScreen(item.position.col + 0.5, item.position.row + 0.5);
    IsoDrawHelpers.drawDiamond(
      this.ctx,
      p,
      this.projector.tileWidth * 0.92,
      this.projector.tileHeight * 0.92,
      'rgba(251, 191, 36, 0.16)',
      'rgba(245, 158, 11, 0.85)',
      2.2,
    );
  }

  private renderGrandOpeningArrow(): void {
    if (
      this.buildService.isBuildMode ||
      this.cafeStatus.servedEverCount >= 1 ||
      this.cookingService.activeBranchId !== 'shop_bistro'
    ) {
      return;
    }

    const guide = this.resolveGrandOpeningGuide();
    if (!guide) return;

    const p = this.projector.gridToScreen(guide.target.col + 0.5, guide.target.row + 0.5);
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

    // Matching cohesive step callout pill above the arrow
    const fontPx = Math.max(11, Math.round(12 * scale));
    this.ctx.font = `800 ${fontPx}px system-ui, sans-serif`;
    const pillW = Math.max(106 * scale, this.ctx.measureText(guide.label).width + 20 * scale);
    const pillH = Math.max(24, 24 * scale);
    const pillY = topY - 16 * scale;
    IsoDrawHelpers.drawRoundedPill(this.ctx, p.x, pillY, pillW, pillH, pillH * 0.5, '#fffaf0', '#d97706');
    this.ctx.fillStyle = '#78350f';
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    this.ctx.fillText(guide.label, p.x, pillY + 0.5);
    this.ctx.restore();
  }

  private resolveGrandOpeningGuide(): { target: { col: number; row: number }; label: string } | null {
    const hasFood = Boolean(this.cookingService.findCounterWithFood());
    if (!hasFood) {
      const espresso = this.cookingService.getStove('espresso_1') ?? this.cookingService.getStoves()[0];
      if (!espresso || (espresso.state !== StoveState.Idle && !espresso.isReady)) return null;
      const target = this.gridMap.getFurnitureById(espresso.furnitureId)?.position;
      if (!target) return null;
      return {
        target,
        label: this.i18n.t(espresso.isReady ? 'coach.arrowCollect' : 'coach.arrowBrew'),
      };
    }

    if (this.cafeStatus.isOpen) {
      const waiting = this.customerService.findWaitingCustomer();
      if (waiting) {
        if (!this.chefActor.hasCarriedRecipe(waiting.desiredRecipeId)) {
          const counter = this.cookingService.findCounterWithExactRecipe(waiting.desiredRecipeId);
          const pos = counter ? this.gridMap.getFurnitureById(counter.furnitureId)?.position : undefined;
          if (pos) {
            return { target: pos, label: this.i18n.t('coach.arrowPickup') };
          }
        }
        return { target: waiting.mover.position, label: this.i18n.t('coach.arrowServe') };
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
    const rx = (6 + t * 14) * (this.projector.tileWidth / 96);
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
    const scaleBottomReserve = isBuild ? 140 : 96;

    const availTotalH = Math.max(220, height - topMargin - scaleBottomReserve);
    const maxTileWByWidth = Math.min(104, Math.floor((width * 0.84) / (span * 0.5)));
    const maxTileWByHeight = Math.min(104, Math.floor((availTotalH - 16) / (1 + span * 0.25)));
    const baseTileW = Math.max(32, Math.min(maxTileWByWidth, maxTileWByHeight));
    const minTileW = this.camera.isDevFreeCamera ? 16 : 28;
    const tileW = Math.max(minTileW, Math.min(168, baseTileW * this.camera.zoom));
    this.projector.setTileSize(tileW, tileW * 0.5);

    const wallH = tileW;
    const roomPixelW = span * (tileW * 0.5);
    const floorH = span * (this.projector.tileHeight * 0.5);
    const roomPixelH = wallH + floorH;
    this.camera.clampToViewport(width, height, roomPixelW, roomPixelH, isBuild);

    const buildLift = isBuild ? 34 : 0;
    const baseOriginY = topMargin + wallH + Math.max(0, (availTotalH - (roomPixelH + 16)) * 0.5) - buildLift;
    this.projector.setOrigin(width * 0.5 + this.camera.panX, baseOriginY + this.camera.panY);
  }

  private renderWalkableFloorDecor(): void {
    for (const item of this.gridMap.getAllFurniture()) {
      const def = this.furnitureRepo.getById(item.definitionId);
      if (def?.walkable && item.category !== FurnitureCategory.Chair) {
        this.furnitureRenderer.renderFurniture(this.ctx, item, this.elapsedSec);
      }
    }
  }

  private renderDepthSortedWorld(): void {
    const queue: DepthRenderable[] = [];

    for (const item of this.gridMap.getAllFurniture()) {
      const def = this.furnitureRepo.getById(item.definitionId);
      if (def?.walkable && item.category !== FurnitureCategory.Chair) continue;
      if (this.buildService.isPartOfMovingGroup(item.instanceId)) continue;

      const baseDepth = item.position.col + item.position.row;
      queue.push({
        depth: baseDepth,
        draw: (c) => this.furnitureRenderer.renderFurniture(c, item, this.elapsedSec),
      });
    }

    if (!this.buildService.isBuildMode) {
      // Live moving Tiny Chef avatar, seated & walking guests, and staff are hidden cleanly while decorating
      queue.push({
        depth: this.chefActor.position.col + this.chefActor.position.row + 0.12,
        draw: (c) => this.characterRenderer.renderChef(c, this.elapsedSec),
      });

      for (const customer of this.customerService.getCustomers()) {
        if (customer.startDelayRemaining > 0) continue;
        const tableItem = customer.isSeated ? this.gridMap.getFurnitureById(customer.tableId) : undefined;
        if (tableItem && customer.isSeated) {
          const slots = TableSeatLayout.findLinkedChairsForTable(this.gridMap, tableItem.position);
          const slot = slots.find((s) => s.seatIndex === customer.seatIndex) ?? slots[0];
          const seatPos = TableSeatLayout.getSeatedCharacterPos(
            this.projector,
            tableItem,
            customer.seatIndex,
            this.gridMap,
          );
          const bubbleDx = TableSeatLayout.getBubbleOffsetX(tableItem.facing, customer.seatIndex, slot);
          const chairDepth = slot ? slot.chair.position.col + slot.chair.position.row : tableItem.position.col + tableItem.position.row;
          const isBackView = slot ? slot.isBackView : customer.seatIndex === 1;
          const peekDir = slot ? slot.peekDir : (-TableSeatLayout.getFlipX(tableItem.facing) as 1 | -1);
          queue.push({
            depth: isBackView ? chairDepth + 0.05 : chairDepth + 0.08,
            draw: (c) =>
              this.characterRenderer.renderCustomer(
                c,
                customer,
                this.elapsedSec,
                seatPos,
                bubbleDx,
                {
                  isBackView,
                  peekDir,
                },
                false,
              ),
          });
          if (isBackView && slot?.chair) {
            queue.push({
              depth: chairDepth + 0.09,
              draw: (c) => this.furnitureRenderer.renderDiningChairBackrestOverlay(c, slot.chair),
            });
          }
        } else {
          queue.push({
            depth: customer.mover.position.col + customer.mover.position.row + 0.1,
            draw: (c) =>
              this.characterRenderer.renderCustomer(c, customer, this.elapsedSec, undefined, 0, undefined, false),
          });
        }
      }

      for (const waiter of this.staffService.getWaiters()) {
        queue.push({
          depth: waiter.mover.position.col + waiter.mover.position.row + 0.12,
          draw: (c) => this.characterRenderer.renderWaiter(c, waiter, this.elapsedSec),
        });
      }

      const sousChef = this.staffService.getSousChef();
      if (sousChef) {
        queue.push({
          depth: sousChef.mover.position.col + sousChef.mover.position.row + 0.13,
          draw: (c) => this.characterRenderer.renderSousChef(c, sousChef, this.elapsedSec),
        });
      }
    }

    queue.sort((a, b) => a.depth - b.depth);
    for (const entry of queue) {
      entry.draw(this.ctx);
    }
  }

  private renderCustomerStatusOverlays(): void {
    if (this.buildService.isBuildMode) return;
    for (const customer of this.customerService.getCustomers()) {
      if (customer.startDelayRemaining > 0) continue;
      const tableItem = customer.isSeated ? this.gridMap.getFurnitureById(customer.tableId) : undefined;
      if (tableItem && customer.isSeated) {
        const slots = TableSeatLayout.findLinkedChairsForTable(this.gridMap, tableItem.position);
        const slot = slots.find((s) => s.seatIndex === customer.seatIndex) ?? slots[0];
        const seatPos = TableSeatLayout.getSeatedCharacterPos(
          this.projector,
          tableItem,
          customer.seatIndex,
          this.gridMap,
        );
        const bubbleDx = TableSeatLayout.getBubbleOffsetX(tableItem.facing, customer.seatIndex, slot);
        const isBackView = slot ? slot.isBackView : customer.seatIndex === 1;
        this.characterRenderer.renderCustomerStatusOverlay(
          this.ctx,
          customer,
          this.elapsedSec,
          seatPos,
          bubbleDx,
          isBackView,
        );
      } else {
        this.characterRenderer.renderCustomerStatusOverlay(
          this.ctx,
          customer,
          this.elapsedSec,
          undefined,
          0,
          customer.mover.facing.isBackView,
        );
      }
    }
  }

  private renderBuildGhost(): void {
    if (!this.buildService.isBuildMode || !this.hoveredTile) return;
    if (!this.gridMap.isInsideBounds(this.hoveredTile)) return;

    if (this.buildService.isCopyingGroup) {
      const group = [...this.buildService.getCopyingGroupPreview(this.hoveredTile)];
      group.sort((a, b) => a.position.col + a.position.row - (b.position.col + b.position.row));
      for (const entry of group) {
        this.furnitureRenderer.renderFurniture(this.ctx, entry.item, this.elapsedSec, true);
      }
      return;
    }

    if (this.buildService.movingInstanceId) {
      const group = [...this.buildService.getMovingGroupPreview(this.hoveredTile)];
      group.sort((a, b) => a.position.col + a.position.row - (b.position.col + b.position.row));
      for (const entry of group) {
        const ghostEntry: PlacedFurniture = {
          instanceId: '__ghost__',
          definitionId: entry.item.definitionId,
          category: entry.item.category,
          position: entry.position,
          facing: entry.facing,
          colorVariant: entry.item.colorVariant,
        };
        this.furnitureRenderer.renderFurniture(this.ctx, ghostEntry, this.elapsedSec, true);
      }
      return;
    }

    const defId = this.buildService.selectedCatalogId;
    if (!defId) return;

    const def = this.furnitureRepo.getById(defId);
    if (!def) return;

    const ghostItem: PlacedFurniture = {
      instanceId: '__ghost__',
      definitionId: def.id,
      category: def.category,
      position: this.hoveredTile,
      facing: this.buildService.previewFacing,
      colorVariant: this.buildService.selectedColorVariant ?? undefined,
    };
    this.furnitureRenderer.renderFurniture(this.ctx, ghostItem, this.elapsedSec, true);
  }
}
