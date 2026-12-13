import { IIsometricProjector } from '../core/interfaces/IServices';
import { PlacedFurniture } from '../core/types/DomainModels';
import { FacingDirection } from '../core/types/GameEnums';
import { ScreenPoint } from '../core/types/GridPoint';

/**
 * Shared pure coordinate math mapping 2-seat isometric table chairs,
 * seated guest torso anchors, and separated dual order bubbles.
 */
export class TableSeatLayout {
  public static getFlipX(facing: FacingDirection): 1 | -1 {
    return facing === FacingDirection.West || facing === FacingDirection.North ? -1 : 1;
  }

  public static getSeatedCharacterPos(
    projector: IIsometricProjector,
    tableItem: PlacedFurniture,
    seatIndex: 0 | 1,
  ): ScreenPoint {
    const center = projector.gridToScreen(tableItem.position.col + 0.5, tableItem.position.row + 0.5);
    const scale = projector.tileWidth / 96;
    const flipX = this.getFlipX(tableItem.facing);

    // Seat 0 sits on the back chair cushion (-20*flipX, -6); Seat 1 sits on the front chair cushion (+20*flipX, +8)
    const offsetX = (seatIndex === 0 ? -20 : 20) * flipX * scale;
    const offsetY = (seatIndex === 0 ? -12 : 2) * scale;
    return { x: center.x + offsetX, y: center.y + offsetY };
  }

  public static getBubbleOffsetX(facing: FacingDirection, seatIndex: 0 | 1): number {
    const flipX = this.getFlipX(facing);
    return (seatIndex === 0 ? -13 : 13) * flipX;
  }
}
