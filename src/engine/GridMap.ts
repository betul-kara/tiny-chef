import { IGridMap } from '../core/interfaces/IGridMap';
import { IFurnitureRepository } from '../core/interfaces/IRepositories';
import { PlacedFurniture } from '../core/types/DomainModels';
import { FacingDirection, FurnitureCategory } from '../core/types/GameEnums';
import { GridPoint } from '../core/types/GridPoint';
import { FurnitureFootprintHelper } from '../rendering/FurnitureFootprintHelper';

const CARDINAL_OFFSETS: readonly [number, number][] = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
];

export class GridMap implements IGridMap {
  private _cols: number;
  private _rows: number;
  private _entranceTile: GridPoint;

  private readonly furnitureById = new Map<string, PlacedFurniture>();
  private readonly furnitureRepo: IFurnitureRepository;

  constructor(cols: number, rows: number, entranceTile: GridPoint, furnitureRepo: IFurnitureRepository) {
    this._cols = cols;
    this._rows = rows;
    this._entranceTile = entranceTile;
    this.furnitureRepo = furnitureRepo;
  }

  public get cols(): number {
    return this._cols;
  }

  public get rows(): number {
    return this._rows;
  }

  public get entranceTile(): GridPoint {
    return this._entranceTile;
  }

  public expand(newCols: number, newRows: number): void {
    this.setDimensions(Math.max(this._cols, newCols), Math.max(this._rows, newRows));
  }

  public setDimensions(cols: number, rows: number): void {
    this._cols = cols;
    this._rows = rows;
    const doorRow = Math.min(this._rows - 2, Math.max(3, Math.floor(this._rows * 0.5)));
    this._entranceTile = new GridPoint(0, doorRow);
  }

  public clearAllFurniture(): void {
    this.furnitureById.clear();
  }

  public isInsideBounds(point: GridPoint): boolean {
    return point.col >= 0 && point.col < this._cols && point.row >= 0 && point.row < this._rows;
  }

  public isWalkable(point: GridPoint): boolean {
    if (!this.isInsideBounds(point)) return false;
    return !this.isTileOccupiedByBlockingFurniture(point);
  }

  public getItemFootprint(definitionId: string, facing: FacingDirection): { cols: number; rows: number } {
    return FurnitureFootprintHelper.getDimensions(this.furnitureRepo.getById(definitionId), facing);
  }

  public isTileOccupiedByBlockingFurniture(point: GridPoint, ignoreInstanceId?: string): boolean {
    for (const item of this.furnitureById.values()) {
      if (item.instanceId === ignoreInstanceId) continue;
      const def = this.furnitureRepo.getById(item.definitionId);
      if (def && !def.walkable && FurnitureFootprintHelper.occupiesTile(item, point, def)) return true;
    }
    return false;
  }

  public getFurnitureAt(point: GridPoint): PlacedFurniture | undefined {
    let chairMatch: PlacedFurniture | undefined;
    let rugMatch: PlacedFurniture | undefined;
    for (const item of this.furnitureById.values()) {
      const def = this.furnitureRepo.getById(item.definitionId);
      if (!FurnitureFootprintHelper.occupiesTile(item, point, def)) continue;
      if (def && !def.walkable) return item;
      if (item.category === FurnitureCategory.Chair) {
        chairMatch = item;
      } else {
        rugMatch = item;
      }
    }
    return chairMatch ?? rugMatch;
  }

  public getFurnitureById(instanceId: string): PlacedFurniture | undefined {
    return this.furnitureById.get(instanceId);
  }

  public getFurnitureByCategory(category: FurnitureCategory): readonly PlacedFurniture[] {
    const result: PlacedFurniture[] = [];
    for (const item of this.furnitureById.values()) {
      if (item.category === category) result.push(item);
    }
    return result;
  }

  public getAllFurniture(): readonly PlacedFurniture[] {
    return Array.from(this.furnitureById.values());
  }

  public placeFurniture(item: PlacedFurniture): void {
    this.furnitureById.set(item.instanceId, item);
  }

  public moveFurniture(instanceId: string, destination: GridPoint): void {
    const item = this.furnitureById.get(instanceId);
    if (item) {
      item.position = destination;
    }
  }

  public removeFurniture(instanceId: string): PlacedFurniture | undefined {
    const item = this.furnitureById.get(instanceId);
    this.furnitureById.delete(instanceId);
    return item;
  }

  public getAdjacentWalkableTile(target: GridPoint): GridPoint | undefined {
    for (const [dc, dr] of CARDINAL_OFFSETS) {
      const candidate = target.offset(dc, dr);
      if (this.isWalkable(candidate)) return candidate;
    }
    return undefined;
  }

  public findNearestWalkableTile(origin: GridPoint): GridPoint {
    const clamped = new GridPoint(
      Math.max(0, Math.min(this._cols - 1, origin.col)),
      Math.max(0, Math.min(this._rows - 1, origin.row)),
    );
    if (this.isWalkable(clamped)) return clamped;

    const visited = new Set<string>([clamped.toKey()]);
    const queue: GridPoint[] = [clamped];
    while (queue.length > 0) {
      const current = queue.shift() as GridPoint;
      for (const [dc, dr] of CARDINAL_OFFSETS) {
        const next = current.offset(dc, dr);
        if (!this.isInsideBounds(next)) continue;
        const key = next.toKey();
        if (visited.has(key)) continue;
        if (this.isWalkable(next)) return next;
        visited.add(key);
        queue.push(next);
      }
    }
    return this._entranceTile;
  }
}
