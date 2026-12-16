import { FacingDirection, FurnitureCategory } from '../types/GameEnums';
import { PlacedFurniture } from '../types/DomainModels';
import { GridPoint } from '../types/GridPoint';

export interface IGridMap {
  readonly cols: number;
  readonly rows: number;
  readonly entranceTile: GridPoint;

  expand(newCols: number, newRows: number): void;
  setDimensions(cols: number, rows: number): void;
  clearAllFurniture(): void;
  isInsideBounds(point: GridPoint): boolean;
  isWalkable(point: GridPoint): boolean;
  isTileOccupiedByBlockingFurniture(point: GridPoint, ignoreInstanceId?: string): boolean;
  getItemFootprint(definitionId: string, facing: FacingDirection): { cols: number; rows: number };
  getFurnitureAt(point: GridPoint): PlacedFurniture | undefined;
  getFurnitureById(instanceId: string): PlacedFurniture | undefined;
  getFurnitureByCategory(category: FurnitureCategory): readonly PlacedFurniture[];
  getAllFurniture(): readonly PlacedFurniture[];

  placeFurniture(item: PlacedFurniture): void;
  moveFurniture(instanceId: string, destination: GridPoint): void;
  removeFurniture(instanceId: string): PlacedFurniture | undefined;
  getAdjacentWalkableTile(target: GridPoint): GridPoint | undefined;
  findNearestWalkableTile(origin: GridPoint): GridPoint;
}
