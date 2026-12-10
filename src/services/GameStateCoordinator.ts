import { IEventBus } from '../core/interfaces/IEventBus';
import { IGridMap } from '../core/interfaces/IGridMap';
import { IEconomyService, IMissionService } from '../core/interfaces/IServices';
import {
  ICookingService,
  ICustomerService,
  ISaveService,
  IStaffService,
} from '../core/interfaces/ISimulationServices';
import { PlacedFurniture } from '../core/types/DomainModels';
import { FacingDirection, FurnitureCategory } from '../core/types/GameEnums';
import { GridPoint } from '../core/types/GridPoint';

/**
 * Coordinates initial cafe layout seeding, auto-saving on key events, and state hydration.
 */
export class GameStateCoordinator {
  private readonly gridMap: IGridMap;
  private readonly economy: IEconomyService;
  private readonly missions: IMissionService;
  private readonly cooking: ICookingService;
  private readonly customers: ICustomerService;
  private readonly staff: IStaffService;
  private readonly saveService: ISaveService;
  private readonly eventBus: IEventBus;

  constructor(
    gridMap: IGridMap,
    economy: IEconomyService,
    missions: IMissionService,
    cooking: ICookingService,
    customers: ICustomerService,
    staff: IStaffService,
    saveService: ISaveService,
    eventBus: IEventBus,
  ) {
    this.gridMap = gridMap;
    this.economy = economy;
    this.missions = missions;
    this.cooking = cooking;
    this.customers = customers;
    this.staff = staff;
    this.saveService = saveService;
    this.eventBus = eventBus;
  }

  public initializeWorld(): void {
    const saved = this.saveService.load();
    if (saved && saved.furniture.length > 0) {
      this.restoreSnapshot(saved);
    } else {
      this.seedStarterCafe();
    }
    this.subscribeAutoSave();
  }

  public resetProgress(): void {
    this.saveService.clear();
    window.location.reload();
  }

  public saveNow(): void {
    this.saveService.save({
      version: 1,
      economy: this.economy.serialize(),
      missions: this.missions.serialize(),
      staff: this.staff.serialize(),
      furniture: this.gridMap.getAllFurniture().map((item) => ({
        ...item,
        position: new GridPoint(item.position.col, item.position.row),
      })),
    });
  }

  private seedStarterCafe(): void {
    const starterItems: PlacedFurniture[] = [
      this.createItem('stove_1', 'stove', FurnitureCategory.Stove, 0, 1),
      this.createItem('counter_1', 'counter', FurnitureCategory.Counter, 1, 0),
      this.createItem('table_1', 'table', FurnitureCategory.Table, 3, 2),
      this.createItem('table_2', 'table', FurnitureCategory.Table, 4, 4),
      this.createItem('plant_1', 'plant', FurnitureCategory.Decor, 5, 0),
      this.createItem('rug_1', 'rug', FurnitureCategory.Decor, 3, 3),
    ];

    for (const item of starterItems) {
      this.registerPlacedItem(item);
    }
  }

  private restoreSnapshot(saved: NonNullable<ReturnType<ISaveService['load']>>): void {
    for (const raw of saved.furniture) {
      const hydrated: PlacedFurniture = {
        ...raw,
        position: new GridPoint(raw.position.col, raw.position.row),
      };
      this.registerPlacedItem(hydrated);
    }
    this.economy.hydrate(saved.economy);
    this.missions.hydrate(saved.missions);
    this.staff.hydrate(saved.staff);
  }

  private registerPlacedItem(item: PlacedFurniture): void {
    this.gridMap.placeFurniture(item);
    if (item.category === FurnitureCategory.Stove) {
      this.cooking.registerStove(item.instanceId);
    } else if (item.category === FurnitureCategory.Counter) {
      this.cooking.registerCounter(item.instanceId);
    } else if (item.category === FurnitureCategory.Table) {
      this.customers.registerTable(item.instanceId);
    }
  }

  private createItem(
    instanceId: string,
    definitionId: string,
    category: FurnitureCategory,
    col: number,
    row: number,
  ): PlacedFurniture {
    return {
      instanceId,
      definitionId,
      category,
      position: new GridPoint(col, row),
      facing: FacingDirection.South,
    };
  }

  private subscribeAutoSave(): void {
    this.eventBus.on('economy:changed', () => this.saveNow());
    this.eventBus.on('build:itemPlaced', () => this.saveNow());
    this.eventBus.on('mission:claimed', () => this.saveNow());
    this.eventBus.on('staff:hired', () => this.saveNow());
    this.eventBus.on('staff:upgraded', () => this.saveNow());
  }
}
