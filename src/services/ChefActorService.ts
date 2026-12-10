import { IEventBus } from '../core/interfaces/IEventBus';
import { ClickRippleState, IChefActorService } from '../core/interfaces/ICafeSoulServices';
import { IGridMap } from '../core/interfaces/IGridMap';
import { IPathfinder } from '../core/interfaces/IPathfinder';
import { ICustomerService } from '../core/interfaces/ISimulationServices';
import { GridPoint, WorldPosition } from '../core/types/GridPoint';
import { PathFollower } from '../entities/PathFollower';

const CHEF_WALK_SPEED = 3.4;
const RIPPLE_DURATION_SECONDS = 0.45;
const CARDINAL_OFFSETS: readonly [number, number][] = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
];
const DIAGONAL_OFFSETS: readonly [number, number][] = [
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1],
];

/**
 * Player-controlled Tiny Chef actor: walks strictly where the player clicks
 * (empty tiles or near clicked stations) and avoids standing on top of customers.
 */
export class ChefActorService implements IChefActorService {
  private readonly mover: PathFollower;
  private readonly gridMap: IGridMap;
  private readonly pathfinder: IPathfinder;
  private readonly customers: ICustomerService;
  private _carryingRecipeId: string | null = null;
  private carryClearTimer = 0;
  private _lastClickRipple: { col: number; row: number; age: number } | null = null;

  constructor(
    gridMap: IGridMap,
    pathfinder: IPathfinder,
    customers: ICustomerService,
    eventBus: IEventBus,
  ) {
    this.gridMap = gridMap;
    this.pathfinder = pathfinder;
    this.customers = customers;
    this.mover = new PathFollower(new GridPoint(1, 1));

    // Only show dish-carrying animation when the player interacts with a counter/stove
    eventBus.on('cooking:collected', ({ counterId, recipeId }) => {
      const item = this.gridMap.getFurnitureById(counterId);
      if (item && !this.mover.isMoving) {
        this.moveNearTile(item.position.col, item.position.row, recipeId);
      }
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

  public get lastClickRipple(): ClickRippleState | null {
    return this._lastClickRipple;
  }

  public moveToTile(tile: GridPoint): void {
    if (!this.gridMap.isWalkable(tile)) return;
    this._lastClickRipple = { col: tile.col, row: tile.row, age: 0 };

    const path = this.pathfinder.findPath(this.mover.currentGridPoint, tile);
    if (path.length === 0) return;

    this._carryingRecipeId = null;
    this.carryClearTimer = 0;
    this.mover.setPath(path);
  }

  public moveNearTile(col: number, row: number, carryRecipeId: string | null = null): void {
    const target = new GridPoint(col, row);
    const destination = this.findFreeAdjacentTile(target);
    if (!destination) return;

    const path = this.pathfinder.findPath(this.mover.currentGridPoint, destination);
    if (path.length === 0 && !this.mover.currentGridPoint.equals(destination)) return;

    this._carryingRecipeId = carryRecipeId;
    this.carryClearTimer = carryRecipeId ? 1.4 : 0;
    if (path.length > 0) {
      this.mover.setPath(path);
    }
  }

  public update(deltaSeconds: number): void {
    const arrived = this.mover.advance(deltaSeconds, CHEF_WALK_SPEED);
    if (arrived && this._carryingRecipeId) {
      this.carryClearTimer -= deltaSeconds;
      if (this.carryClearTimer <= 0) {
        this._carryingRecipeId = null;
      }
    }

    if (this._lastClickRipple) {
      this._lastClickRipple.age += deltaSeconds;
      if (this._lastClickRipple.age >= RIPPLE_DURATION_SECONDS) {
        this._lastClickRipple = null;
      }
    }
  }

  private findFreeAdjacentTile(target: GridPoint): GridPoint | undefined {
    const occupied = this.getGuestOccupiedKeys();
    const firstPass = this.pickBestCandidate(target, CARDINAL_OFFSETS, occupied, false);
    if (firstPass) return firstPass;

    const diagPass = this.pickBestCandidate(target, DIAGONAL_OFFSETS, occupied, false);
    if (diagPass) return diagPass;

    return this.pickBestCandidate(target, CARDINAL_OFFSETS, occupied, true);
  }

  private pickBestCandidate(
    target: GridPoint,
    offsets: readonly [number, number][],
    occupied: Set<string>,
    allowOccupied: boolean,
  ): GridPoint | undefined {
    let best: GridPoint | undefined;
    let bestDist = Infinity;
    const current = this.mover.currentGridPoint;

    for (const [dc, dr] of offsets) {
      const candidate = target.offset(dc, dr);
      if (!this.gridMap.isWalkable(candidate)) continue;
      if (!allowOccupied && occupied.has(candidate.toKey())) continue;

      const dist = current.manhattanDistanceTo(candidate);
      if (dist < bestDist) {
        bestDist = dist;
        best = candidate;
      }
    }
    return best;
  }

  private getGuestOccupiedKeys(): Set<string> {
    const keys = new Set<string>();
    for (const customer of this.customers.getCustomers()) {
      keys.add(customer.mover.currentGridPoint.toKey());
    }
    return keys;
  }
}
