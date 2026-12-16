import { IGridMap } from '../core/interfaces/IGridMap';
import { IIsometricProjector } from '../core/interfaces/IServices';
import { PlacedFurniture } from '../core/types/DomainModels';
import { FacingDirection, FurnitureCategory } from '../core/types/GameEnums';
import { GridPoint, ScreenPoint } from '../core/types/GridPoint';

export const MAX_CHAIRS_PER_TABLE = 2;

export interface LinkedChairSlot {
  readonly chair: PlacedFurniture;
  readonly seatIndex: 0 | 1;
  readonly dc: number;
  readonly dr: number;
  readonly inwardFacing: FacingDirection;
  readonly isBackView: boolean;
  readonly peekDir: 1 | -1;
}

const CARDINAL_SLOTS: ReadonlyArray<{
  readonly dc: number;
  readonly dr: number;
  readonly inwardFacing: FacingDirection;
  readonly isBackView: boolean;
  readonly peekDir: 1 | -1;
  readonly pairKey: 'ns' | 'ew';
}> = [
  // Chair at upper-right (tr - 1), faces down-left (+row = West) into table
  { dc: 0, dr: -1, inwardFacing: FacingDirection.West, isBackView: false, peekDir: -1, pairKey: 'ns' },
  // Chair at lower-left (tr + 1), faces up-right (-row = North) into table (back view!)
  { dc: 0, dr: 1, inwardFacing: FacingDirection.North, isBackView: true, peekDir: 1, pairKey: 'ns' },
  // Chair at upper-left (tc - 1), faces down-right (+col = South) into table
  { dc: -1, dr: 0, inwardFacing: FacingDirection.South, isBackView: false, peekDir: 1, pairKey: 'ew' },
  // Chair at lower-right (tc + 1), faces up-left (-col = East) into table (back view!)
  { dc: 1, dr: 0, inwardFacing: FacingDirection.East, isBackView: true, peekDir: -1, pairKey: 'ew' },
];

/**
 * Pure coordinate & spatial linkage helper pairing separate Dining Chairs
 * with adjacent Tables (up to 2 chairs per table), inward snapping,
 * snug visual tucking, and legacy save chair migration.
 */
export class TableSeatLayout {
  public static getChairFacingFromOffset(dc: number, dr: number): FacingDirection {
    const found = CARDINAL_SLOTS.find((s) => s.dc === dc && s.dr === dr);
    return found ? found.inwardFacing : FacingDirection.West;
  }

  public static isBackViewFacing(facing: FacingDirection): boolean {
    return facing === FacingDirection.North || facing === FacingDirection.East;
  }

  public static getChairTuckOffset(facing: FacingDirection): ScreenPoint {
    switch (facing) {
      case FacingDirection.West:
        return { x: -13, y: 6.5 };
      case FacingDirection.South:
        return { x: 13, y: 6.5 };
      case FacingDirection.North:
        return { x: 13, y: -6.5 };
      case FacingDirection.East:
        return { x: -13, y: -6.5 };
    }
  }

  public static findChairAt(gridMap: IGridMap, pos: GridPoint, ignoreInstanceId?: string): PlacedFurniture | undefined {
    for (const item of gridMap.getAllFurniture()) {
      if (item.instanceId === ignoreInstanceId) continue;
      if (item.definitionId === 'dining_chair' && item.position.equals(pos)) {
        return item;
      }
    }
    return undefined;
  }

  public static findAdjacentTables(gridMap: IGridMap, pos: GridPoint): PlacedFurniture[] {
    const tables: PlacedFurniture[] = [];
    for (const slot of CARDINAL_SLOTS) {
      const p = pos.offset(slot.dc, slot.dr);
      if (!gridMap.isInsideBounds(p)) continue;
      const item = gridMap.getFurnitureAt(p);
      if (item?.definitionId === 'table') {
        tables.push(item);
      }
    }
    return tables;
  }

  public static findLinkedTableForChair(
    gridMap: IGridMap,
    chairPos: GridPoint,
    chairFacing?: FacingDirection,
  ): PlacedFurniture | undefined {
    const tables = this.findAdjacentTables(gridMap, chairPos);
    if (tables.length === 0) return undefined;
    if (chairFacing !== undefined) {
      const facingMatch = tables.find((t) => {
        const dc = chairPos.col - t.position.col;
        const dr = chairPos.row - t.position.row;
        return this.getChairFacingFromOffset(dc, dr) === chairFacing;
      });
      if (facingMatch) return facingMatch;
    }
    return tables[0];
  }

  public static isChairLinkedToAnyTable(gridMap: IGridMap, chair: PlacedFurniture): boolean {
    if (chair.definitionId !== 'dining_chair') return false;
    const adjTables = this.findAdjacentTables(gridMap, chair.position);
    return adjTables.some((table) => {
      const dc = chair.position.col - table.position.col;
      const dr = chair.position.row - table.position.row;
      return chair.facing === this.getChairFacingFromOffset(dc, dr);
    });
  }

  public static repairUnlinkedSingleTableChairs(gridMap: IGridMap): void {
    for (const chair of gridMap.getAllFurniture()) {
      if (chair.definitionId !== 'dining_chair') continue;
      if (this.isChairLinkedToAnyTable(gridMap, chair)) continue;
      const adjTables = this.findAdjacentTables(gridMap, chair.position);
      if (adjTables.length !== 1) continue;
      const table = adjTables[0];
      if (this.findLinkedChairsForTable(gridMap, table.position).length >= MAX_CHAIRS_PER_TABLE) continue;
      chair.facing = this.getChairFacingFromOffset(
        chair.position.col - table.position.col,
        chair.position.row - table.position.row,
      );
    }
  }

  public static findLinkedChairsForTable(
    gridMap: IGridMap,
    tablePos: GridPoint,
    ignoreChairInstanceId?: string,
  ): LinkedChairSlot[] {
    const found: Array<{ spec: (typeof CARDINAL_SLOTS)[number]; chair: PlacedFurniture }> = [];
    for (const spec of CARDINAL_SLOTS) {
      const pos = tablePos.offset(spec.dc, spec.dr);
      if (!gridMap.isInsideBounds(pos)) continue;
      const chair = this.findChairAt(gridMap, pos, ignoreChairInstanceId);
      // Enforce strict single-table ownership: a chair only pairs with the table it faces into
      if (chair && chair.facing === spec.inwardFacing) {
        found.push({ spec, chair });
      }
    }

    // Prefer a true opposite face-to-face pair when 3+ chairs border the same table
    const nsPair = found.filter((f) => f.spec.pairKey === 'ns');
    const ewPair = found.filter((f) => f.spec.pairKey === 'ew');
    const chosen =
      nsPair.length === 2
        ? nsPair
        : ewPair.length === 2
          ? ewPair
          : found.slice(0, MAX_CHAIRS_PER_TABLE);

    return chosen.map((entry, idx) => ({
      chair: entry.chair,
      seatIndex: (idx === 0 ? 0 : 1) as 0 | 1,
      dc: entry.spec.dc,
      dr: entry.spec.dr,
      inwardFacing: entry.spec.inwardFacing,
      isBackView: entry.spec.isBackView,
      peekDir: entry.spec.peekDir,
    }));
  }

  public static getSeatedCharacterPos(
    projector: IIsometricProjector,
    tableItem: PlacedFurniture,
    seatIndex: 0 | 1,
    gridMap?: IGridMap,
  ): ScreenPoint {
    const scale = projector.tileWidth / 96;
    if (gridMap) {
      const slots = this.findLinkedChairsForTable(gridMap, tableItem.position);
      const slot = slots.find((s) => s.seatIndex === seatIndex) ?? (seatIndex === 0 ? slots[0] : undefined);
      if (slot) {
        const chairCenter = projector.gridToScreen(slot.chair.position.col + 0.5, slot.chair.position.row + 0.5);
        const tuck = this.getChairTuckOffset(slot.inwardFacing);
        // Seat character hips squarely onto the tufted cushion across all 4 chair directions
        const seatOffsetX = slot.isBackView ? 4.5 * slot.peekDir : -1.2 * slot.peekDir;
        const seatOffsetY = slot.isBackView ? 5.0 : 6.2;
        return {
          x: chairCenter.x + (tuck.x + seatOffsetX) * scale,
          y: chairCenter.y + (tuck.y + seatOffsetY) * scale,
        };
      }
    }

    return projector.gridToScreen(tableItem.position.col + 0.5, tableItem.position.row + 0.5);
  }

  public static getFlipX(facing: FacingDirection): 1 | -1 {
    return facing === FacingDirection.West || facing === FacingDirection.North ? -1 : 1;
  }

  public static getBubbleOffsetX(facing: FacingDirection, seatIndex: 0 | 1, slot?: LinkedChairSlot): number {
    if (slot) {
      return (slot.isBackView ? 15 : -15) * slot.peekDir;
    }
    const flipX = this.getFlipX(facing);
    return (seatIndex === 0 ? -15 : 15) * flipX;
  }

  /**
   * Migrates legacy snapshots (pre-chair-separation) by adding 2 matching-color
   * dining chairs on free opposite cardinal tiles beside each existing table.
   */
  public static migrateLegacyTablesWithoutChairs(
    gridMap: IGridMap,
    registerChair?: (chair: PlacedFurniture) => void,
  ): number {
    const hasAnyChair = gridMap.getAllFurniture().some((f) => f.definitionId === 'dining_chair');
    if (hasAnyChair) return 0;

    const tables = gridMap.getAllFurniture().filter((f) => f.definitionId === 'table');
    if (tables.length === 0) return 0;

    let added = 0;
    let seq = 1;
    const candidatePairs: readonly [readonly [number, number, FacingDirection], readonly [number, number, FacingDirection]][] = [
      [[0, -1, FacingDirection.West], [0, 1, FacingDirection.North]],
      [[-1, 0, FacingDirection.South], [1, 0, FacingDirection.East]],
    ];

    for (const table of tables) {
      const canPlaceOn = (p: GridPoint): boolean =>
        gridMap.isInsideBounds(p) &&
        !p.equals(gridMap.entranceTile) &&
        !gridMap.isTileOccupiedByBlockingFurniture(p) &&
        !this.findChairAt(gridMap, p);

      let placedPair = false;
      for (const [a, b] of candidatePairs) {
        const pA = table.position.offset(a[0], a[1]);
        const pB = table.position.offset(b[0], b[1]);
        if (canPlaceOn(pA) && canPlaceOn(pB)) {
          for (const [pos, dir] of [[pA, a[2]], [pB, b[2]]] as const) {
            const id = `dining_chair_mig_${seq++}`;
            const chair: PlacedFurniture = {
              instanceId: id,
              definitionId: 'dining_chair',
              category: FurnitureCategory.Chair,
              position: pos,
              facing: dir,
              colorVariant: table.colorVariant,
            };
            gridMap.placeFurniture(chair);
            registerChair?.(chair);
            added += 1;
          }
          placedPair = true;
          break;
        }
      }

      if (!placedPair) {
        for (const spec of CARDINAL_SLOTS) {
          const p = table.position.offset(spec.dc, spec.dr);
          if (!canPlaceOn(p)) continue;
          const chair: PlacedFurniture = {
            instanceId: `dining_chair_mig_${seq++}`,
            definitionId: 'dining_chair',
            category: FurnitureCategory.Chair,
            position: p,
            facing: spec.inwardFacing,
            colorVariant: table.colorVariant,
          };
          gridMap.placeFurniture(chair);
          registerChair?.(chair);
          added += 1;
          if (this.findLinkedChairsForTable(gridMap, table.position).length >= MAX_CHAIRS_PER_TABLE) break;
        }
      }
    }
    return added;
  }
}
