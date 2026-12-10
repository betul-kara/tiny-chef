import { IEventBus } from '../core/interfaces/IEventBus';
import { IChefActorService } from '../core/interfaces/ICafeSoulServices';
import { IGridMap } from '../core/interfaces/IGridMap';
import { IPathfinder } from '../core/interfaces/IPathfinder';
import { GridPoint, WorldPosition } from '../core/types/GridPoint';
import { PathFollower } from '../entities/PathFollower';

const CHEF_WALK_SPEED = 3.2;

/**
 * Brings Tiny Chef to life: walks to stoves when cooking starts, carries food to counters,
 * and rushes over to tables when the player serves or cleans manually.
 */
export class ChefActorService implements IChefActorService {
  private readonly mover: PathFollower;
  private readonly gridMap: IGridMap;
  private readonly pathfinder: IPathfinder;
  private _carryingRecipeId: string | null = null;
  private carryClearTimer = 0;

  constructor(gridMap: IGridMap, pathfinder: IPathfinder, eventBus: IEventBus) {
    this.gridMap = gridMap;
    this.pathfinder = pathfinder;
    this.mover = new PathFollower(new GridPoint(1, 1));

    eventBus.on('cooking:started', ({ stoveId }) => {
      const item = this.gridMap.getFurnitureById(stoveId);
      if (item) this.moveNearTile(item.position.col, item.position.row, null);
    });

    eventBus.on('cooking:collected', ({ counterId, recipeId }) => {
      const item = this.gridMap.getFurnitureById(counterId);
      if (item) this.moveNearTile(item.position.col, item.position.row, recipeId);
    });

    eventBus.on('customer:served', ({ tableId }) => {
      const item = this.gridMap.getFurnitureById(tableId);
      if (item) this.moveNearTile(item.position.col, item.position.row, null);
    });

    eventBus.on('table:cleaned', ({ tableId }) => {
      const item = this.gridMap.getFurnitureById(tableId);
      if (item) this.moveNearTile(item.position.col, item.position.row, null);
    });
  }

  public get position(): WorldPosition {
    return this.mover.position;
  }

  public get isMoving(): boolean {
    return this.mover.isMoving;
  }

  public get carryingRecipeId(): string | null {
    return this._carryingRecipeId;
  }

  public moveNearTile(col: number, row: number, carryRecipeId: string | null = null): void {
    const target = new GridPoint(col, row);
    const destination = this.gridMap.isWalkable(target)
      ? target
      : this.gridMap.getAdjacentWalkableTile(target);
    if (!destination) return;

    const path = this.pathfinder.findPath(this.mover.currentGridPoint, destination);
    if (path.length === 0) return;

    this._carryingRecipeId = carryRecipeId;
    this.carryClearTimer = carryRecipeId ? 1.4 : 0;
    this.mover.setPath(path);
  }

  public update(deltaSeconds: number): void {
    const arrived = this.mover.advance(deltaSeconds, CHEF_WALK_SPEED);
    if (arrived && this._carryingRecipeId) {
      this.carryClearTimer -= deltaSeconds;
      if (this.carryClearTimer <= 0) {
        this._carryingRecipeId = null;
      }
    }
  }
}
