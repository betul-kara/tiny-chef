import { FurnitureDefinition, PlacedFurniture } from '../core/types/DomainModels';
import { FacingDirection } from '../core/types/GameEnums';
import { GridPoint } from '../core/types/GridPoint';

export interface TileSpan {
  readonly cols: number;
  readonly rows: number;
}

/**
 * Computes multi-tile grid dimensions & occupied cells for rotated furniture (e.g. 2x3 / 3x2 carpets).
 */
export class FurnitureFootprintHelper {
  public static getDimensions(def?: FurnitureDefinition, facing: FacingDirection = FacingDirection.West): TileSpan {
    const baseCols = Math.max(1, def?.footprintCols ?? 1);
    const baseRows = Math.max(1, def?.footprintRows ?? 1);
    if (baseCols === baseRows) {
      return { cols: baseCols, rows: baseRows };
    }
    if (facing === FacingDirection.North || facing === FacingDirection.South) {
      return { cols: baseRows, rows: baseCols };
    }
    return { cols: baseCols, rows: baseRows };
  }

  public static isMultiTile(def?: FurnitureDefinition): boolean {
    return (def?.footprintCols ?? 1) > 1 || (def?.footprintRows ?? 1) > 1;
  }

  public static getOccupiedTiles(
    anchor: GridPoint,
    facing: FacingDirection,
    def?: FurnitureDefinition,
  ): GridPoint[] {
    const { cols, rows } = this.getDimensions(def, facing);
    const tiles: GridPoint[] = [];
    for (let dc = 0; dc < cols; dc += 1) {
      for (let dr = 0; dr < rows; dr += 1) {
        tiles.push(anchor.offset(dc, dr));
      }
    }
    return tiles;
  }

  public static occupiesTile(item: PlacedFurniture, tile: GridPoint, def?: FurnitureDefinition): boolean {
    const { cols, rows } = this.getDimensions(def, item.facing);
    return (
      tile.col >= item.position.col &&
      tile.col < item.position.col + cols &&
      tile.row >= item.position.row &&
      tile.row < item.position.row + rows
    );
  }
}
