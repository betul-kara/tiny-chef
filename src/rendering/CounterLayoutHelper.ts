import { IGridMap } from '../core/interfaces/IGridMap';
import { FacingDirection } from '../core/types/GameEnums';
import { GridPoint } from '../core/types/GridPoint';

const NEIGHBOR_DIRS: readonly [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/**
 * Pure spatial helper for L-shaped corner counter detection and
 * room-aware inward counter facing along cutaway cafe perimeters.
 */
export class CounterLayoutHelper {
  public static hasCounterAt(
    gridMap: IGridMap,
    col: number,
    row: number,
    ignoreInstanceId?: string,
  ): boolean {
    const p = new GridPoint(col, row);
    if (!gridMap.isInsideBounds(p)) return false;
    const item = gridMap.getFurnitureAt(p);
    return Boolean(item && item.definitionId === 'counter' && item.instanceId !== ignoreInstanceId);
  }

  public static isCornerCounterAt(
    gridMap: IGridMap,
    pos: GridPoint,
    ignoreInstanceId?: string,
  ): boolean {
    const hasHoriz =
      this.hasCounterAt(gridMap, pos.col - 1, pos.row, ignoreInstanceId) ||
      this.hasCounterAt(gridMap, pos.col + 1, pos.row, ignoreInstanceId);
    const hasVert =
      this.hasCounterAt(gridMap, pos.col, pos.row - 1, ignoreInstanceId) ||
      this.hasCounterAt(gridMap, pos.col, pos.row + 1, ignoreInstanceId);
    return hasHoriz && hasVert;
  }

  public static resolveRoomAwareCounterFacing(
    gridMap: IGridMap,
    pos: GridPoint,
    ignoreInstanceId?: string,
  ): FacingDirection {
    // Cutaway right edge (col = cols - 1) -> face inward (-col = East) into cafe
    if (pos.col === gridMap.cols - 1 && pos.row > 0) {
      return FacingDirection.East;
    }
    // Cutaway bottom-left edge (row = rows - 1) -> face inward (-row = North) into cafe
    if (pos.row === gridMap.rows - 1 && pos.col > 0) {
      return FacingDirection.North;
    }
    // Back-left wall (row = 0) -> face inward (+row = West) into cafe
    if (pos.row === 0 && pos.col > 0) {
      return FacingDirection.West;
    }
    // Back-right/front-door wall (col = 0) -> face inward (+col = South) into cafe
    if (pos.col === 0 && pos.row > 0) {
      return FacingDirection.South;
    }

    for (const [dc, dr] of NEIGHBOR_DIRS) {
      const nPos = pos.offset(dc, dr);
      if (!gridMap.isInsideBounds(nPos)) continue;
      const neighbor = gridMap.getFurnitureAt(nPos);
      if (neighbor?.definitionId === 'counter' && neighbor.instanceId !== ignoreInstanceId) {
        return neighbor.facing;
      }
    }
    return FacingDirection.West;
  }
}
