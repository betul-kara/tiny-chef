import { computeDynamicFurnitureCost } from '../data/EconomyConfig';
import { CounterLayoutHelper } from '../rendering/CounterLayoutHelper';
import { FurnitureFootprintHelper } from '../rendering/FurnitureFootprintHelper';
import { MAX_CHAIRS_PER_TABLE, TableSeatLayout } from '../rendering/TableSeatLayout';
import { IEventBus } from '../core/interfaces/IEventBus';
import { IGridMap } from '../core/interfaces/IGridMap';
import { IPathfinder } from '../core/interfaces/IPathfinder';
import { IFurnitureRepository } from '../core/interfaces/IRepositories';
import { IAudioService, IBuildService, IEconomyService, ILocalizationService, MovingGroupPreviewItem } from '../core/interfaces/IServices';
import { ICookingService, ICustomerService } from '../core/interfaces/ISimulationServices';
import { PlacedFurniture } from '../core/types/DomainModels';
import { CustomerState, FacingDirection, FurnitureCategory, StoveState } from '../core/types/GameEnums';
import { GridPoint } from '../core/types/GridPoint';

interface CopyTableTemplate {
  tableColor?: string;
  tableFacing: FacingDirection;
  chairs: Array<{ dc: number; dr: number; colorVariant?: string }>;
}

export class BuildService implements IBuildService {
  private _isBuildMode = false;
  private _selectedCatalogId: string | null = null;
  private readonly colorVariantByDef = new Map<string, string>();
  private _movingInstanceId: string | null = null;
  private movingAttachedChairs: Array<{ chair: PlacedFurniture; dc: number; dr: number }> = [];
  private copyingTableTemplate: CopyTableTemplate | null = null;
  private _previewFacing: FacingDirection = FacingDirection.West;
  private manualRotationLocked = false;
  private instanceSeq = 100;
  private readonly inventory = new Map<string, number>();

  private readonly gridMap: IGridMap;
  private readonly pathfinder: IPathfinder;
  private readonly furnitureRepo: IFurnitureRepository;
  private readonly economy: IEconomyService;
  private readonly cookingService: ICookingService;
  private readonly customerService: ICustomerService;
  private readonly eventBus: IEventBus;
  private readonly audio: IAudioService;
  private readonly i18n: ILocalizationService;

  constructor(
    gridMap: IGridMap,
    pathfinder: IPathfinder,
    furnitureRepo: IFurnitureRepository,
    economy: IEconomyService,
    cookingService: ICookingService,
    customerService: ICustomerService,
    eventBus: IEventBus,
    audio: IAudioService,
    i18n: ILocalizationService,
  ) {
    this.gridMap = gridMap;
    this.pathfinder = pathfinder;
    this.furnitureRepo = furnitureRepo;
    this.economy = economy;
    this.cookingService = cookingService;
    this.customerService = customerService;
    this.eventBus = eventBus;
    this.audio = audio;
    this.i18n = i18n;
  }

  public get isBuildMode(): boolean {
    return this._isBuildMode;
  }

  public get selectedCatalogId(): string | null {
    return this._selectedCatalogId;
  }

  public get selectedColorVariant(): string | null {
    if (!this._selectedCatalogId) return null;
    const def = this.furnitureRepo.getById(this._selectedCatalogId);
    if (!def?.colorVariants?.length) return null;
    return this.colorVariantByDef.get(this._selectedCatalogId) ?? def.colorVariants[0].id;
  }

  public get movingInstanceId(): string | null {
    return this._movingInstanceId;
  }

  public get isCopyingGroup(): boolean {
    return this.copyingTableTemplate !== null;
  }

  public get previewFacing(): FacingDirection {
    return this._previewFacing;
  }

  public getInventoryCount(definitionId: string): number {
    return this.inventory.get(definitionId) ?? 0;
  }

  public getDynamicPurchaseCost(definitionId: string): number {
    const def = this.furnitureRepo.getById(definitionId);
    if (!def) return 0;
    const placedCount = this.gridMap.getAllFurniture().filter((f) => f.definitionId === definitionId).length;
    const ownedCount = placedCount + this.getInventoryCount(definitionId);
    return computeDynamicFurnitureCost(definitionId, def.cost, ownedCount);
  }

  public getSellRefund(instanceId: string): { cash: number; gems: number } {
    const item = this.gridMap.getFurnitureById(instanceId);
    const def = item ? this.furnitureRepo.getById(item.definitionId) : undefined;
    if (!def) return { cash: 0, gems: 0 };
    if (def.gemCost && def.gemCost > 0) {
      return { cash: 0, gems: Math.max(1, Math.floor(def.gemCost * 0.5)) };
    }
    const placedCount = this.gridMap.getAllFurniture().filter((f) => f.definitionId === def.id).length;
    const tierPrice = computeDynamicFurnitureCost(
      def.id,
      def.cost,
      Math.max(0, placedCount + this.getInventoryCount(def.id) - 1),
    );
    return { cash: Math.max(5, Math.floor(tierPrice * 0.5)), gems: 0 };
  }

  public toggleBuildMode(): void {
    this._isBuildMode = !this._isBuildMode;
    if (!this._isBuildMode) {
      this.cancelSelection();
    }
    this.audio.playClick();
    this.eventBus.emit('build:modeChanged', { active: this._isBuildMode });
  }

  public exitBuildMode(): void {
    if (!this._isBuildMode) return;
    this._isBuildMode = false;
    this.cancelSelection();
    this.eventBus.emit('build:modeChanged', { active: false });
  }

  public selectCatalogItem(definitionId: string): void {
    const def = this.furnitureRepo.getById(definitionId);
    this._selectedCatalogId = definitionId;
    this._movingInstanceId = null;
    this.movingAttachedChairs = [];
    this.copyingTableTemplate = null;
    this._previewFacing = FacingDirection.West;
    this.manualRotationLocked = FurnitureFootprintHelper.isMultiTile(def);
    this.audio.playClick();
    this.eventBus.emit('build:inventoryChanged', undefined);
  }

  public selectColorVariant(definitionId: string, variantId: string): void {
    const def = this.furnitureRepo.getById(definitionId);
    if (!def?.colorVariants?.some((v) => v.id === variantId)) return;

    this.colorVariantByDef.set(definitionId, variantId);
    this.copyingTableTemplate = null;
    if (this._movingInstanceId) {
      const moving = this.gridMap.getFurnitureById(this._movingInstanceId);
      if (moving && moving.definitionId === definitionId) {
        moving.colorVariant = variantId;
      }
    }
    this._selectedCatalogId = definitionId;
    this._movingInstanceId = null;
    this.movingAttachedChairs = [];
    this.audio.playClick();
    this.eventBus.emit('build:inventoryChanged', undefined);
  }

  public startMovingItem(instanceId: string): void {
    const existing = this.gridMap.getFurnitureById(instanceId);
    if (!existing) return;
    if (existing.definitionId === 'dining_chair') {
      const guard = this.checkChairModificationAllowed(existing);
      if (!guard.allowed) {
        this.audio.playError();
        if (guard.reasonKey) {
          this.eventBus.emit('ui:toast', { message: this.i18n.t(guard.reasonKey), tone: 'warning' });
        }
        return;
      }
    }
    this._movingInstanceId = instanceId;
    this.copyingTableTemplate = null;
    this.movingAttachedChairs = [];
    if (existing.definitionId === 'table') {
      const linked = TableSeatLayout.findLinkedChairsForTable(this.gridMap, existing.position);
      this.movingAttachedChairs = linked.map((slot) => ({
        chair: slot.chair,
        dc: slot.dc,
        dr: slot.dr,
      }));
    }
    this._selectedCatalogId = null;
    this._previewFacing = existing.facing;
    this.manualRotationLocked =
      existing.definitionId !== 'dining_chair' && existing.definitionId !== 'counter';
    this.audio.playClick();
    this.eventBus.emit('build:inventoryChanged', undefined);
  }

  public recolorMovingItem(variantId: string): boolean {
    if (!this._movingInstanceId) return false;
    const item = this.gridMap.getFurnitureById(this._movingInstanceId);
    const def = item ? this.furnitureRepo.getById(item.definitionId) : undefined;
    if (!item || !def?.colorVariants?.some((v) => v.id === variantId)) return false;

    item.colorVariant = variantId;
    if (item.definitionId === 'table') {
      for (const attached of this.movingAttachedChairs) {
        attached.chair.colorVariant = variantId;
      }
    }
    this.colorVariantByDef.set(item.definitionId, variantId);
    this.eventBus.emit('vfx:burst', { col: item.position.col, row: item.position.row, kind: 'sparkle' });
    this.audio.playClick();
    this.cancelSelection();
    this.eventBus.emit('build:itemPlaced', { definitionId: item.definitionId, isNewPurchase: false });
    return true;
  }

  public startCopyingMovingTableGroup(): boolean {
    if (!this._movingInstanceId) return false;
    const item = this.gridMap.getFurnitureById(this._movingInstanceId);
    if (!item || item.definitionId !== 'table') return false;

    this.copyingTableTemplate = {
      tableColor: item.colorVariant,
      tableFacing: item.facing,
      chairs: this.movingAttachedChairs.map((entry) => ({
        dc: entry.dc,
        dr: entry.dr,
        colorVariant: entry.chair.colorVariant ?? item.colorVariant,
      })),
    };
    this._movingInstanceId = null;
    this.movingAttachedChairs = [];
    this._selectedCatalogId = null;
    this._previewFacing = this.copyingTableTemplate.tableFacing;
    this.manualRotationLocked = true;
    this.audio.playClick();
    this.eventBus.emit('build:inventoryChanged', undefined);
    return true;
  }

  public getCopyingGroupCost(): number {
    const tpl = this.copyingTableTemplate;
    const chairCount = tpl
      ? tpl.chairs.length
      : this._movingInstanceId && this.gridMap.getFurnitureById(this._movingInstanceId)?.definitionId === 'table'
        ? this.movingAttachedChairs.length
        : -1;
    if (chairCount < 0) return 0;
    const countsNeeded: Array<{ defId: string; needed: number }> = [{ defId: 'table', needed: 1 }];
    if (chairCount > 0) {
      countsNeeded.push({ defId: 'dining_chair', needed: chairCount });
    }
    let total = 0;
    for (const { defId, needed } of countsNeeded) {
      const def = this.furnitureRepo.getById(defId);
      if (!def) continue;
      const stored = this.getInventoryCount(defId);
      const buyCount = Math.max(0, needed - stored);
      const placedCount = this.gridMap.getAllFurniture().filter((f) => f.definitionId === defId).length;
      const baseOwned = placedCount + stored;
      for (let i = 0; i < buyCount; i += 1) {
        total += computeDynamicFurnitureCost(defId, def.cost, baseOwned + i);
      }
    }
    return total;
  }

  public getCopyingGroupPreview(targetTile: GridPoint): readonly MovingGroupPreviewItem[] {
    const tpl = this.copyingTableTemplate;
    if (!tpl) return [];
    const out: MovingGroupPreviewItem[] = [
      {
        item: {
          instanceId: '__copy_table__',
          definitionId: 'table',
          category: FurnitureCategory.Table,
          position: targetTile,
          facing: tpl.tableFacing,
          colorVariant: tpl.tableColor,
        },
        position: targetTile,
        facing: tpl.tableFacing,
      },
    ];
    tpl.chairs.forEach((c, idx) => {
      out.push({
        item: {
          instanceId: `__copy_chair_${idx}__`,
          definitionId: 'dining_chair',
          category: FurnitureCategory.Chair,
          position: targetTile.offset(c.dc, c.dr),
          facing: TableSeatLayout.getChairFacingFromOffset(c.dc, c.dr),
          colorVariant: c.colorVariant,
        },
        position: targetTile.offset(c.dc, c.dr),
        facing: TableSeatLayout.getChairFacingFromOffset(c.dc, c.dr),
      });
    });
    return out;
  }

  public isPartOfMovingGroup(instanceId: string): boolean {
    if (this._movingInstanceId === instanceId) return true;
    return this.movingAttachedChairs.some((c) => c.chair.instanceId === instanceId);
  }

  public getMovingGroupPreview(targetTile: GridPoint): readonly MovingGroupPreviewItem[] {
    if (!this._movingInstanceId) return [];
    const primary = this.gridMap.getFurnitureById(this._movingInstanceId);
    if (!primary) return [];

    const out: MovingGroupPreviewItem[] = [
      { item: primary, position: targetTile, facing: this._previewFacing },
    ];
    for (const attached of this.movingAttachedChairs) {
      out.push({
        item: attached.chair,
        position: targetTile.offset(attached.dc, attached.dr),
        facing: TableSeatLayout.getChairFacingFromOffset(attached.dc, attached.dr),
      });
    }
    return out;
  }

  public rotatePreview(): void {
    this.manualRotationLocked = true;
    this._previewFacing = ((this._previewFacing + 1) % 4) as FacingDirection;
    if (this.copyingTableTemplate) {
      this.copyingTableTemplate.tableFacing = this._previewFacing;
      this.copyingTableTemplate.chairs = this.copyingTableTemplate.chairs.map((c) => ({
        dc: -c.dr,
        dr: c.dc,
        colorVariant: c.colorVariant,
      }));
    }
    if (this.movingAttachedChairs.length > 0) {
      this.movingAttachedChairs = this.movingAttachedChairs.map((entry) => ({
        chair: entry.chair,
        dc: -entry.dr,
        dr: entry.dc,
      }));
    }
    this.audio.playClick();
  }

  public updateHoverTile(tile: GridPoint | null): void {
    const activeDefId = this.getActiveDefinitionId();
    if (!this._isBuildMode || this.manualRotationLocked || !activeDefId || !tile) {
      return;
    }
    this._previewFacing = this.resolveAutoFacingForTile(activeDefId, tile);
  }

  public cancelSelection(): void {
    this._selectedCatalogId = null;
    this._movingInstanceId = null;
    this.movingAttachedChairs = [];
    this.copyingTableTemplate = null;
    this.manualRotationLocked = false;
    this.eventBus.emit('build:inventoryChanged', undefined);
  }

  public canRemoveMovingItem(): { allowed: boolean; reasonKey?: string } {
    if (!this._movingInstanceId) return { allowed: false };
    const item = this.gridMap.getFurnitureById(this._movingInstanceId);
    if (!item) return { allowed: false };

    if (item.category === FurnitureCategory.Table) {
      if (this.gridMap.getFurnitureByCategory(FurnitureCategory.Table).length <= 1) {
        return { allowed: false, reasonKey: 'toast.keepOneStation' };
      }
      const table = this.customerService.getTable(item.instanceId);
      if (table && (table.hasAnyOccupant || table.isDirty)) {
        return { allowed: false, reasonKey: 'toast.stationBusy' };
      }
    }

    if (item.category === FurnitureCategory.Counter) {
      if (this.gridMap.getFurnitureByCategory(FurnitureCategory.Counter).length <= 1) {
        return { allowed: false, reasonKey: 'toast.keepOneStation' };
      }
      const counter = this.cookingService.getCounters().find((c) => c.furnitureId === item.instanceId);
      if (counter && !counter.isEmpty) {
        return { allowed: false, reasonKey: 'toast.stationBusy' };
      }
    }

    if (item.category === FurnitureCategory.Stove) {
      if (this.gridMap.getFurnitureByCategory(FurnitureCategory.Stove).length <= 1) {
        return { allowed: false, reasonKey: 'toast.keepOneStation' };
      }
      const stove = this.cookingService.getStove(item.instanceId);
      if (stove && stove.state !== StoveState.Idle) {
        return { allowed: false, reasonKey: 'toast.stationBusy' };
      }
    }

    if (item.definitionId === 'dining_chair') {
      const guard = this.checkChairModificationAllowed(item);
      if (!guard.allowed) {
        return guard;
      }
    }
    return { allowed: true };
  }

  public storeMovingItem(): boolean {
    const check = this.canRemoveMovingItem();
    if (!check.allowed || !this._movingInstanceId) {
      if (check.reasonKey) {
        this.audio.playError();
        this.eventBus.emit('ui:toast', { message: this.i18n.t(check.reasonKey), tone: 'warning' });
      }
      return false;
    }

    const removed = this.removeActiveEntityFromWorld(this._movingInstanceId);
    if (!removed) return false;

    this.inventory.set(removed.definitionId, this.getInventoryCount(removed.definitionId) + 1);
    this._movingInstanceId = null;
    this.movingAttachedChairs = [];
    this.audio.playClick();
    this.eventBus.emit('build:inventoryChanged', undefined);
    this.eventBus.emit('ui:toast', { message: this.i18n.t('toast.itemStored'), tone: 'info' });
    return true;
  }

  public sellMovingItem(): boolean {
    const check = this.canRemoveMovingItem();
    if (!check.allowed || !this._movingInstanceId) {
      if (check.reasonKey) {
        this.audio.playError();
        this.eventBus.emit('ui:toast', { message: this.i18n.t(check.reasonKey), tone: 'warning' });
      }
      return false;
    }

    const refund = this.getSellRefund(this._movingInstanceId);
    const removed = this.removeActiveEntityFromWorld(this._movingInstanceId);
    if (!removed) return false;

    if (refund.cash > 0) this.economy.addCash(refund.cash, false);
    if (refund.gems > 0) this.economy.addGems(refund.gems);

    this._movingInstanceId = null;
    this.movingAttachedChairs = [];
    this.audio.playCash();
    this.eventBus.emit('build:inventoryChanged', undefined);
    const amountLabel = refund.gems > 0 ? `${refund.gems} 💎` : `$${refund.cash}`;
    this.eventBus.emit('ui:toast', {
      message: this.i18n.t('toast.itemSold', { amount: amountLabel }),
      tone: 'success',
    });
    return true;
  }

  public canPlaceAt(tile: GridPoint): { valid: boolean; reasonKey?: string } {
    if (!this.gridMap.isInsideBounds(tile)) return { valid: false };

    const isIgnored = (id: string): boolean => this.isPartOfMovingGroup(id);
    const hasBlockingAt = (pos: GridPoint): boolean => {
      if (this.gridMap.isTileOccupiedByBlockingFurniture(pos, this._movingInstanceId ?? undefined)) {
        const existing = this.gridMap.getFurnitureAt(pos);
        if (existing && !isIgnored(existing.instanceId)) {
          const existingDef = this.furnitureRepo.getById(existing.definitionId);
          if (existingDef && !existingDef.walkable) return true;
        }
      }
      for (const item of this.gridMap.getAllFurniture()) {
        if (isIgnored(item.instanceId)) continue;
        if (item.definitionId === 'dining_chair' && item.position.equals(pos)) return true;
      }
      return false;
    };

    if (this.copyingTableTemplate) {
      return this.canPlaceCopyingGroupAt(tile, hasBlockingAt);
    }

    const activeDefId = this.getActiveDefinitionId();
    const def = activeDefId ? this.furnitureRepo.getById(activeDefId) : undefined;
    if (!def) return { valid: false };

    const activeFacing = this._previewFacing;
    const occupiedTiles = FurnitureFootprintHelper.getOccupiedTiles(tile, activeFacing, def);
    for (const occ of occupiedTiles) {
      if (!this.gridMap.isInsideBounds(occ)) {
        return { valid: false, reasonKey: 'toast.tileOccupied' };
      }
    }

    const isChair = def.category === FurnitureCategory.Chair;
    if ((!def.walkable || isChair) && tile.equals(this.gridMap.entranceTile)) {
      return { valid: false, reasonKey: 'toast.pathBlocked' };
    }

    if ((!def.walkable || isChair) && hasBlockingAt(tile)) {
      return { valid: false, reasonKey: 'toast.tileOccupied' };
    }

    if (def.walkable && def.category === FurnitureCategory.Decor) {
      for (const item of this.gridMap.getAllFurniture()) {
        if (isIgnored(item.instanceId)) continue;
        const existingDef = this.furnitureRepo.getById(item.definitionId);
        if (!existingDef?.walkable || existingDef.category !== FurnitureCategory.Decor) continue;
        if (occupiedTiles.some((t) => FurnitureFootprintHelper.occupiesTile(item, t, existingDef))) {
          return { valid: false, reasonKey: 'toast.tileOccupied' };
        }
      }
    }

    for (const attached of this.movingAttachedChairs) {
      const chairTarget = tile.offset(attached.dc, attached.dr);
      if (!this.gridMap.isInsideBounds(chairTarget)) return { valid: false };
      if (chairTarget.equals(this.gridMap.entranceTile)) {
        return { valid: false, reasonKey: 'toast.pathBlocked' };
      }
      if (chairTarget.equals(tile) || hasBlockingAt(chairTarget)) {
        return { valid: false, reasonKey: 'toast.tileOccupied' };
      }
    }

    if (isChair) {
      const adjTables = TableSeatLayout.findAdjacentTables(this.gridMap, tile);
      if (adjTables.length > 0 && !this.findTableWithChairCapacity(tile, adjTables)) {
        return { valid: false, reasonKey: 'toast.tableMaxChairs' };
      }
    }

    if (!def.walkable && !this.preservesCafeAccessibility(tile, def.category)) {
      return { valid: false, reasonKey: 'toast.pathBlocked' };
    }

    return { valid: true };
  }

  public tryPlaceAt(tile: GridPoint): boolean {
    const check = this.canPlaceAt(tile);
    if (!check.valid) {
      if (check.reasonKey) {
        this.audio.playError();
        this.eventBus.emit('ui:toast', { message: this.i18n.t(check.reasonKey), tone: 'warning' });
      }
      return false;
    }

    if (this.copyingTableTemplate) {
      return this.completeCopyTableGroup(tile);
    }

    if (this._movingInstanceId) {
      return this.completeMove(tile);
    }

    if (this._selectedCatalogId) {
      return this.completePurchase(this._selectedCatalogId, tile);
    }

    return false;
  }

  public serializeInventory(): Record<string, number> {
    return Object.fromEntries(this.inventory.entries());
  }

  public hydrateInventory(data: Record<string, number>): void {
    this.inventory.clear();
    for (const [id, count] of Object.entries(data)) {
      if (count > 0) this.inventory.set(id, count);
    }
    this.eventBus.emit('build:inventoryChanged', undefined);
  }

  private removeActiveEntityFromWorld(instanceId: string): PlacedFurniture | undefined {
    const item = this.gridMap.getFurnitureById(instanceId);
    if (!item) return undefined;

    if (item.category === FurnitureCategory.Stove && !this.cookingService.unregisterStove(instanceId)) {
      return undefined;
    }
    if (item.category === FurnitureCategory.Counter && !this.cookingService.unregisterCounter(instanceId)) {
      return undefined;
    }
    if (item.category === FurnitureCategory.Table && !this.customerService.unregisterTable(instanceId)) {
      return undefined;
    }

    return this.gridMap.removeFurniture(instanceId);
  }

  private completeMove(tile: GridPoint): boolean {
    if (!this._movingInstanceId) return false;
    const item = this.gridMap.getFurnitureById(this._movingInstanceId);
    if (!item) return false;

    const facing = this.manualRotationLocked
      ? this._previewFacing
      : this.resolveAutoFacingForTile(item.definitionId, tile);
    this.gridMap.moveFurniture(item.instanceId, tile);
    item.facing = facing;

    if (this.movingAttachedChairs.length > 0) {
      for (const attached of this.movingAttachedChairs) {
        const targetPos = tile.offset(attached.dc, attached.dr);
        this.gridMap.moveFurniture(attached.chair.instanceId, targetPos);
        attached.chair.facing = TableSeatLayout.getChairFacingFromOffset(attached.dc, attached.dr);
      }
    } else if (item.definitionId === 'table') {
      this.snapAdjacentFreeChairsToTable(tile);
    }

    this._movingInstanceId = null;
    this.movingAttachedChairs = [];
    this.audio.playClick();
    this.eventBus.emit('build:itemPlaced', { definitionId: item.definitionId, isNewPurchase: false });
    this.eventBus.emit('build:inventoryChanged', undefined);
    return true;
  }

  private completePurchase(definitionId: string, tile: GridPoint): boolean {
    const def = this.furnitureRepo.getById(definitionId);
    if (!def) return false;

    const stored = this.getInventoryCount(definitionId);
    let isNewPurchase = true;
    const purchaseCost = this.getDynamicPurchaseCost(definitionId);

    if (stored > 0) {
      this.inventory.set(definitionId, stored - 1);
      isNewPurchase = false;
    } else if (!this.economy.spend(purchaseCost, def.gemCost ?? 0)) {
      this.audio.playError();
      this.eventBus.emit('ui:toast', { message: this.i18n.t('toast.notEnoughCurrency'), tone: 'warning' });
      return false;
    }

    const facing = this.manualRotationLocked
      ? this._previewFacing
      : this.resolveAutoFacingForTile(def.id, tile);
    const newItem: PlacedFurniture = {
      instanceId: this.nextUniqueInstanceId(def.id),
      definitionId: def.id,
      category: def.category,
      position: tile,
      facing,
      colorVariant: def.colorVariants?.length
        ? (this.colorVariantByDef.get(def.id) ?? def.colorVariants[0].id)
        : undefined,
    };

    this.gridMap.placeFurniture(newItem);
    if (newItem.definitionId === 'table') {
      this.snapAdjacentFreeChairsToTable(tile);
    }
    this.registerFunctionalEntity(newItem);
    this.audio.playCash();
    this.eventBus.emit('vfx:burst', { col: tile.col, row: tile.row, kind: 'sparkle' });
    this.eventBus.emit('build:itemPlaced', { definitionId: def.id, isNewPurchase });
    this.eventBus.emit('build:inventoryChanged', undefined);
    return true;
  }

  private canPlaceCopyingGroupAt(
    tile: GridPoint,
    hasBlockingAt: (pos: GridPoint) => boolean,
  ): { valid: boolean; reasonKey?: string } {
    const tpl = this.copyingTableTemplate;
    if (!tpl) return { valid: false };

    if (tile.equals(this.gridMap.entranceTile)) return { valid: false, reasonKey: 'toast.pathBlocked' };
    if (hasBlockingAt(tile)) return { valid: false, reasonKey: 'toast.tileOccupied' };

    for (const c of tpl.chairs) {
      const chairPos = tile.offset(c.dc, c.dr);
      if (!this.gridMap.isInsideBounds(chairPos)) return { valid: false };
      if (chairPos.equals(this.gridMap.entranceTile)) return { valid: false, reasonKey: 'toast.pathBlocked' };
      if (chairPos.equals(tile) || hasBlockingAt(chairPos)) return { valid: false, reasonKey: 'toast.tileOccupied' };
    }

    const tempTableId = '__copy_probe_table__';
    this.gridMap.placeFurniture({
      instanceId: tempTableId,
      definitionId: 'table',
      category: FurnitureCategory.Table,
      position: tile,
      facing: tpl.tableFacing,
      colorVariant: tpl.tableColor,
    });
    const reachable = this.areCriticalStationsReachable();
    this.gridMap.removeFurniture(tempTableId);
    if (!reachable) return { valid: false, reasonKey: 'toast.pathBlocked' };

    if (!this.economy.canAfford(this.getCopyingGroupCost(), 0)) {
      return { valid: false, reasonKey: 'toast.notEnoughCurrency' };
    }
    return { valid: true };
  }

  private completeCopyTableGroup(tile: GridPoint): boolean {
    const tpl = this.copyingTableTemplate;
    if (!tpl) return false;

    const totalCost = this.getCopyingGroupCost();
    if (totalCost > 0 && !this.economy.spend(totalCost, 0)) {
      this.audio.playError();
      this.eventBus.emit('ui:toast', { message: this.i18n.t('toast.notEnoughCurrency'), tone: 'warning' });
      return false;
    }

    const consumeStored = (defId: string, needed: number): number => {
      const stored = this.getInventoryCount(defId);
      const used = Math.min(stored, needed);
      if (used > 0) this.inventory.set(defId, stored - used);
      return needed - used;
    };
    const boughtTable = consumeStored('table', 1) > 0;
    consumeStored('dining_chair', tpl.chairs.length);

    const newTable: PlacedFurniture = {
      instanceId: this.nextUniqueInstanceId('table'),
      definitionId: 'table',
      category: FurnitureCategory.Table,
      position: tile,
      facing: tpl.tableFacing,
      colorVariant: tpl.tableColor,
    };
    this.gridMap.placeFurniture(newTable);
    this.registerFunctionalEntity(newTable);

    for (const c of tpl.chairs) {
      const chairItem: PlacedFurniture = {
        instanceId: this.nextUniqueInstanceId('dining_chair'),
        definitionId: 'dining_chair',
        category: FurnitureCategory.Chair,
        position: tile.offset(c.dc, c.dr),
        facing: TableSeatLayout.getChairFacingFromOffset(c.dc, c.dr),
        colorVariant: c.colorVariant ?? tpl.tableColor,
      };
      this.gridMap.placeFurniture(chairItem);
    }

    this.audio.playCash();
    this.eventBus.emit('vfx:burst', { col: tile.col, row: tile.row, kind: 'sparkle' });
    this.eventBus.emit('build:itemPlaced', { definitionId: 'table', isNewPurchase: boughtTable });
    if (!this.economy.canAfford(this.getCopyingGroupCost(), 0)) {
      this.copyingTableTemplate = null;
    }
    this.eventBus.emit('build:inventoryChanged', undefined);
    return true;
  }

  private resolveAutoFacingForTile(definitionId: string, tile: GridPoint): FacingDirection {
    if (definitionId === 'counter') {
      return CounterLayoutHelper.resolveRoomAwareCounterFacing(
        this.gridMap,
        tile,
        this._movingInstanceId ?? undefined,
      );
    }
    if (definitionId === 'dining_chair') {
      const adjTables = TableSeatLayout.findAdjacentTables(this.gridMap, tile);
      const targetTable = this.findTableWithChairCapacity(tile, adjTables) ?? adjTables[0];
      if (targetTable) {
        return TableSeatLayout.getChairFacingFromOffset(
          tile.col - targetTable.position.col,
          tile.row - targetTable.position.row,
        );
      }
    }
    if (tile.row === 0 && tile.col > 0) return FacingDirection.West;
    if (tile.col === 0 && tile.row > 0) return FacingDirection.South;
    return FacingDirection.West;
  }

  private findTableWithChairCapacity(
    _chairPos: GridPoint,
    adjTables: readonly PlacedFurniture[],
  ): PlacedFurniture | undefined {
    const movingId = this._movingInstanceId ?? undefined;
    return adjTables.find(
      (t) => TableSeatLayout.findLinkedChairsForTable(this.gridMap, t.position, movingId).length < MAX_CHAIRS_PER_TABLE,
    );
  }

  private snapAdjacentFreeChairsToTable(tablePos: GridPoint): void {
    const offsets: readonly [number, number][] = [
      [0, -1],
      [0, 1],
      [-1, 0],
      [1, 0],
    ];
    let linkedCount = TableSeatLayout.findLinkedChairsForTable(this.gridMap, tablePos).length;
    for (const [dc, dr] of offsets) {
      if (linkedCount >= MAX_CHAIRS_PER_TABLE) break;
      const candidatePos = tablePos.offset(dc, dr);
      if (!this.gridMap.isInsideBounds(candidatePos)) continue;
      const chair = TableSeatLayout.findChairAt(this.gridMap, candidatePos);
      if (!chair || TableSeatLayout.isChairLinkedToAnyTable(this.gridMap, chair)) continue;
      chair.facing = TableSeatLayout.getChairFacingFromOffset(dc, dr);
      linkedCount += 1;
    }
  }

  private nextUniqueInstanceId(definitionId: string): string {
    while (this.gridMap.getFurnitureById(`${definitionId}_${this.instanceSeq}`)) {
      this.instanceSeq += 1;
    }
    return `${definitionId}_${this.instanceSeq++}`;
  }

  private registerFunctionalEntity(item: PlacedFurniture): void {
    if (item.category === FurnitureCategory.Stove) {
      this.cookingService.registerStove(item.instanceId);
    } else if (item.category === FurnitureCategory.Counter) {
      this.cookingService.registerCounter(item.instanceId);
      this.cookingService.autoAssignNewCounter(item.instanceId);
    } else if (item.category === FurnitureCategory.Table) {
      this.customerService.registerTable(item.instanceId);
    }
  }

  private preservesCafeAccessibility(candidateTile: GridPoint, category: FurnitureCategory): boolean {
    const tempId = this._movingInstanceId ?? '__preview_probe__';
    const previous = this._movingInstanceId ? this.gridMap.getFurnitureById(this._movingInstanceId) : undefined;
    const oldPos = previous?.position;
    const oldAttached = this.movingAttachedChairs.map((entry) => ({
      chair: entry.chair,
      pos: entry.chair.position,
      dc: entry.dc,
      dr: entry.dr,
    }));

    if (previous) {
      this.gridMap.moveFurniture(previous.instanceId, candidateTile);
      for (const entry of oldAttached) {
        this.gridMap.moveFurniture(entry.chair.instanceId, candidateTile.offset(entry.dc, entry.dr));
      }
    } else {
      this.gridMap.placeFurniture({
        instanceId: tempId,
        definitionId: this._selectedCatalogId ?? 'plant',
        category,
        position: candidateTile,
        facing: this._previewFacing,
      });
    }

    const allReachable = this.areCriticalStationsReachable();

    if (previous && oldPos) {
      this.gridMap.moveFurniture(previous.instanceId, oldPos);
      for (const entry of oldAttached) {
        this.gridMap.moveFurniture(entry.chair.instanceId, entry.pos);
      }
    } else {
      this.gridMap.removeFurniture(tempId);
    }

    return allReachable;
  }

  private areCriticalStationsReachable(): boolean {
    const critical = [
      ...this.gridMap.getFurnitureByCategory(FurnitureCategory.Table),
      ...this.gridMap.getFurnitureByCategory(FurnitureCategory.Counter),
      ...this.gridMap.getFurnitureByCategory(FurnitureCategory.Stove),
    ];

    for (const station of critical) {
      if (
        station.definitionId === 'counter' &&
        CounterLayoutHelper.isCornerCounterAt(this.gridMap, station.position)
      ) {
        continue;
      }
      const adjacent = this.gridMap.getAdjacentWalkableTile(station.position);
      if (!adjacent) return false;
      if (!this.pathfinder.isReachable(this.gridMap.entranceTile, adjacent)) return false;
    }
    return true;
  }

  private getActiveDefinitionId(): string | null {
    if (this._selectedCatalogId) return this._selectedCatalogId;
    if (this._movingInstanceId) {
      return this.gridMap.getFurnitureById(this._movingInstanceId)?.definitionId ?? null;
    }
    return null;
  }

  private checkChairModificationAllowed(chairItem: PlacedFurniture): { allowed: boolean; reasonKey?: string } {
    const customers = this.customerService.getCustomers();
    for (const tableItem of this.gridMap.getFurnitureByCategory(FurnitureCategory.Table)) {
      const linked = TableSeatLayout.findLinkedChairsForTable(this.gridMap, tableItem.position);
      const match = linked.find((slot) => slot.chair.instanceId === chairItem.instanceId);
      if (!match) continue;

      if (
        customers.some(
          (c) =>
            c.state !== CustomerState.Leaving &&
            c.tableId === tableItem.instanceId &&
            c.seatIndex === match.seatIndex,
        )
      ) {
        return { allowed: false, reasonKey: 'toast.stationBusy' };
      }

      const table = this.customerService.getTable(tableItem.instanceId);
      if (table) {
        if (table.getSeatClaim(match.seatIndex) !== null) {
          return { allowed: false, reasonKey: 'toast.stationBusy' };
        }
        if (table.isDirty && linked.length <= 1) {
          return { allowed: false, reasonKey: 'toast.stationBusy' };
        }
      }
    }
    return { allowed: true };
  }
}
