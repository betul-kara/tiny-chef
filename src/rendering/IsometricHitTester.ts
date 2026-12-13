import { IGridMap } from '../core/interfaces/IGridMap';
import { IFurnitureRepository } from '../core/interfaces/IRepositories';
import { IIsometricProjector } from '../core/interfaces/IServices';
import { ICookingService, ICustomerService } from '../core/interfaces/ISimulationServices';
import { PlacedFurniture } from '../core/types/DomainModels';
import { CustomerState, FurnitureCategory } from '../core/types/GameEnums';
import { TableSeatLayout } from './TableSeatLayout';

const TALL_DECOR_IDS = new Set([
  'bookshelf',
  'grandfather_clock',
  'lamp',
  'jukebox',
  'vintage_piano',
  'cat_tree',
  'menu_easel',
]);

/**
 * Resolves pointer hits against actual 3D extruded isometric furniture silhouettes
 * and elevated dish/status overlays (e.g. clicking the coffee cup atop a counter
 * instead of the stove standing diagonally behind it).
 */
export class IsometricHitTester {
  private readonly gridMap: IGridMap;
  private readonly projector: IIsometricProjector;
  private readonly furnitureRepo: IFurnitureRepository;
  private readonly cookingService: ICookingService;
  private readonly customerService: ICustomerService;

  constructor(
    gridMap: IGridMap,
    projector: IIsometricProjector,
    furnitureRepo: IFurnitureRepository,
    cookingService: ICookingService,
    customerService: ICustomerService,
  ) {
    this.gridMap = gridMap;
    this.projector = projector;
    this.furnitureRepo = furnitureRepo;
    this.cookingService = cookingService;
    this.customerService = customerService;
  }

  public pickFurnitureAtScreen(screenX: number, screenY: number, includeDecor: boolean): PlacedFurniture | undefined {
    const scale = this.projector.tileWidth / 96;
    const candidates = this.gridMap
      .getAllFurniture()
      .filter((item) => {
        if (item.category === FurnitureCategory.Chair) return true;
        const def = this.furnitureRepo.getById(item.definitionId);
        if (def?.walkable) return false;
        return includeDecor || item.category !== FurnitureCategory.Decor;
      })
      .sort((a, b) => b.position.col + b.position.row - (a.position.col + a.position.row));

    // Pass 1: prioritize elevated station overlays & countertop dishes (front-to-back)
    for (const item of candidates) {
      if (this.hitsStationOverlay(item, screenX, screenY, scale)) {
        return this.resolveGameplayTarget(item, includeDecor);
      }
    }

    // Pass 2: test full 3D extruded isometric prism silhouette (front-to-back)
    for (const item of candidates) {
      if (this.hitsExtrudedPrism(item, screenX, screenY, scale)) {
        return this.resolveGameplayTarget(item, includeDecor);
      }
    }

    // Pass 3: walkable rugs in Build Mode
    if (includeDecor) {
      const tile = this.projector.screenToGrid(screenX, screenY);
      if (this.gridMap.isInsideBounds(tile)) {
        return this.gridMap.getFurnitureAt(tile);
      }
    }
    return undefined;
  }

  public pickWaitingOrSeatedCustomerTable(
    screenX: number,
    screenY: number,
  ): { tableId: string; seatIndex: 0 | 1 } | undefined {
    const scale = this.projector.tileWidth / 96;
    const customers = [...this.customerService.getCustomers()].sort(
      (a, b) => b.mover.position.col + b.mover.position.row - (a.mover.position.col + a.mover.position.row),
    );

    for (const customer of customers) {
      const tableItem = customer.isSeated ? this.gridMap.getFurnitureById(customer.tableId) : undefined;
      const pos =
        tableItem && customer.isSeated
          ? TableSeatLayout.getSeatedCharacterPos(this.projector, tableItem, customer.seatIndex, this.gridMap)
          : this.projector.gridToScreen(customer.mover.position.col + 0.5, customer.mover.position.row + 0.5);
      const slots = tableItem ? TableSeatLayout.findLinkedChairsForTable(this.gridMap, tableItem.position) : [];
      const slot = slots.find((s) => s.seatIndex === customer.seatIndex) ?? slots[0];
      const bubbleDx =
        tableItem && customer.isSeated
          ? TableSeatLayout.getBubbleOffsetX(tableItem.facing, customer.seatIndex, slot) * scale
          : 0;

      const dx = screenX - pos.x;
      const dy = screenY - pos.y;
      const hitsBody = Math.abs(dx) <= 18 * scale && dy >= -64 * scale && dy <= 8 * scale;
      const bubbleTop = (customer.isVip ? -114 : -106) * scale;
      const hitsBubble =
        customer.state === CustomerState.WaitingForFood &&
        Math.abs(screenX - (pos.x + bubbleDx)) <= 26 * scale &&
        dy >= bubbleTop &&
        dy <= -58 * scale;
      if (hitsBody || hitsBubble) {
        return { tableId: customer.tableId, seatIndex: customer.seatIndex };
      }
    }
    return undefined;
  }

  private hitsStationOverlay(item: PlacedFurniture, sx: number, sy: number, scale: number): boolean {
    const c = this.projector.gridToScreen(item.position.col + 0.5, item.position.row + 0.5);

    if (item.category === FurnitureCategory.Counter) {
      const hitsTopDish = this.hitsEllipse(sx, sy, c.x, c.y - 35 * scale, 26 * scale, 16 * scale);
      const hitsBadge = this.hitsEllipse(sx, sy, c.x + 20 * scale, c.y - 49 * scale, 18 * scale, 13 * scale);
      const counter = this.cookingService.getCounter(item.instanceId);
      const hitsEmptyPill =
        counter && counter.isEmpty && !counter.assignedRecipeId
          ? this.hitsEllipse(sx, sy, c.x, c.y - 52 * scale, 25 * scale, 13 * scale)
          : false;
      return hitsTopDish || hitsBadge || hitsEmptyPill;
    }

    if (item.category === FurnitureCategory.Stove) {
      return this.hitsEllipse(sx, sy, c.x, c.y - 65 * scale, 32 * scale, 18 * scale);
    }

    if (item.category === FurnitureCategory.Table) {
      const table = this.customerService.getTable(item.instanceId);
      const hitsTop = this.hitsEllipse(sx, sy, c.x, c.y - 28 * scale, 26 * scale, 15 * scale);
      const hitsDirtyPill = table?.isDirty
        ? this.hitsEllipse(sx, sy, c.x, c.y - 44 * scale, 20 * scale, 13 * scale)
        : false;
      return hitsTop || hitsDirtyPill;
    }

    return false;
  }

  private hitsExtrudedPrism(item: PlacedFurniture, sx: number, sy: number, scale: number): boolean {
    const c = this.projector.gridToScreen(item.position.col + 0.5, item.position.row + 0.5);
    const dx = (sx - c.x) / scale;
    const dy = (sy - c.y) / scale;
    const h = this.resolveVisualHeight(item);
    const halfW = 34;
    const halfD = 17;

    if (Math.abs(dx) > halfW) return false;
    const bottomBound = halfD - 0.5 * Math.abs(dx) + 4;
    const topBound = -h - halfD + 0.5 * Math.abs(dx) - 4;
    return dy <= bottomBound && dy >= topBound;
  }

  private resolveGameplayTarget(item: PlacedFurniture, includeDecor: boolean): PlacedFurniture | undefined {
    if (!includeDecor && item.category === FurnitureCategory.Chair) {
      return TableSeatLayout.findLinkedTableForChair(this.gridMap, item.position, item.facing);
    }
    return item;
  }

  private resolveVisualHeight(item: PlacedFurniture): number {
    if (item.category === FurnitureCategory.Counter) return 34;
    if (item.category === FurnitureCategory.Stove) return 44;
    if (item.category === FurnitureCategory.Table) return 26;
    if (item.category === FurnitureCategory.Chair) return 32;
    return TALL_DECOR_IDS.has(item.definitionId) ? 54 : 36;
  }

  private hitsEllipse(x: number, y: number, cx: number, cy: number, rx: number, ry: number): boolean {
    if (rx <= 0 || ry <= 0) return false;
    const nx = (x - cx) / rx;
    const ny = (y - cy) / ry;
    return nx * nx + ny * ny <= 1;
  }
}
