import { IEventBus } from '../core/interfaces/IEventBus';
import { IGridMap } from '../core/interfaces/IGridMap';
import { IPathfinder } from '../core/interfaces/IPathfinder';
import { IFurnitureRepository } from '../core/interfaces/IRepositories';
import { IAudioService, IBuildService, IEconomyService, ILocalizationService } from '../core/interfaces/IServices';
import { ICookingService, ICustomerService } from '../core/interfaces/ISimulationServices';
import { PlacedFurniture } from '../core/types/DomainModels';
import { FacingDirection, FurnitureCategory } from '../core/types/GameEnums';
import { GridPoint } from '../core/types/GridPoint';

export class BuildService implements IBuildService {
  private _isBuildMode = false;
  private _selectedCatalogId: string | null = null;
  private _movingInstanceId: string | null = null;
  private _previewFacing: FacingDirection = FacingDirection.South;
  private instanceSeq = 100;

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

  public get movingInstanceId(): string | null {
    return this._movingInstanceId;
  }

  public get previewFacing(): FacingDirection {
    return this._previewFacing;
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
    this._selectedCatalogId = definitionId;
    this._movingInstanceId = null;
    this.audio.playClick();
  }

  public startMovingItem(instanceId: string): void {
    const existing = this.gridMap.getFurnitureById(instanceId);
    if (!existing) return;
    this._movingInstanceId = instanceId;
    this._selectedCatalogId = null;
    this._previewFacing = existing.facing;
    this.audio.playClick();
  }

  public rotatePreview(): void {
    this._previewFacing = ((this._previewFacing + 1) % 4) as FacingDirection;
    this.audio.playClick();
  }

  public cancelSelection(): void {
    this._selectedCatalogId = null;
    this._movingInstanceId = null;
  }

  public canPlaceAt(tile: GridPoint): { valid: boolean; reasonKey?: string } {
    if (!this.gridMap.isInsideBounds(tile)) return { valid: false };

    const activeDefId = this.getActiveDefinitionId();
    const def = activeDefId ? this.furnitureRepo.getById(activeDefId) : undefined;
    if (!def) return { valid: false };

    if (!def.walkable && tile.equals(this.gridMap.entranceTile)) {
      return { valid: false, reasonKey: 'toast.pathBlocked' };
    }

    if (!def.walkable && this.gridMap.isTileOccupiedByBlockingFurniture(tile, this._movingInstanceId ?? undefined)) {
      return { valid: false, reasonKey: 'toast.tileOccupied' };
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

    if (this._movingInstanceId) {
      return this.completeMove(tile);
    }

    if (this._selectedCatalogId) {
      return this.completePurchase(this._selectedCatalogId, tile);
    }

    return false;
  }

  private completeMove(tile: GridPoint): boolean {
    if (!this._movingInstanceId) return false;
    const item = this.gridMap.getFurnitureById(this._movingInstanceId);
    if (!item) return false;

    this.gridMap.moveFurniture(item.instanceId, tile);
    item.facing = this._previewFacing;
    this._movingInstanceId = null;
    this.audio.playClick();
    this.eventBus.emit('build:itemPlaced', { definitionId: item.definitionId, isNewPurchase: false });
    return true;
  }

  private completePurchase(definitionId: string, tile: GridPoint): boolean {
    const def = this.furnitureRepo.getById(definitionId);
    if (!def) return false;

    if (!this.economy.spend(def.cost, def.gemCost ?? 0)) {
      this.audio.playError();
      this.eventBus.emit('ui:toast', { message: this.i18n.t('toast.notEnoughCurrency'), tone: 'warning' });
      return false;
    }

    const newItem: PlacedFurniture = {
      instanceId: `${def.id}_${this.instanceSeq++}`,
      definitionId: def.id,
      category: def.category,
      position: tile,
      facing: this._previewFacing,
    };

    this.gridMap.placeFurniture(newItem);
    this.registerFunctionalEntity(newItem);
    this.audio.playCash();
    this.eventBus.emit('vfx:burst', { col: tile.col, row: tile.row, kind: 'sparkle' });
    this.eventBus.emit('build:itemPlaced', { definitionId: def.id, isNewPurchase: true });
    return true;
  }

  private registerFunctionalEntity(item: PlacedFurniture): void {
    if (item.category === FurnitureCategory.Stove) {
      this.cookingService.registerStove(item.instanceId);
    } else if (item.category === FurnitureCategory.Counter) {
      this.cookingService.registerCounter(item.instanceId);
    } else if (item.category === FurnitureCategory.Table) {
      this.customerService.registerTable(item.instanceId);
    }
  }

  /**
   * Simulates the candidate placement and confirms tables & counters stay reachable from the entrance.
   */
  private preservesCafeAccessibility(candidateTile: GridPoint, category: FurnitureCategory): boolean {
    const tempId = this._movingInstanceId ?? '__preview_probe__';
    const previous = this._movingInstanceId ? this.gridMap.getFurnitureById(this._movingInstanceId) : undefined;
    const oldPos = previous?.position;

    if (previous) {
      this.gridMap.moveFurniture(previous.instanceId, candidateTile);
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
    } else {
      this.gridMap.removeFurniture(tempId);
    }

    return allReachable;
  }

  private areCriticalStationsReachable(): boolean {
    const critical = [
      ...this.gridMap.getFurnitureByCategory(FurnitureCategory.Table),
      ...this.gridMap.getFurnitureByCategory(FurnitureCategory.Counter),
    ];

    for (const station of critical) {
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
}
