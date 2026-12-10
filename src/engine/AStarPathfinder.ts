import { IGridMap } from '../core/interfaces/IGridMap';
import { IPathfinder } from '../core/interfaces/IPathfinder';
import { GridPoint } from '../core/types/GridPoint';

interface PathNode {
  point: GridPoint;
  g: number;
  f: number;
  parentKey: string | null;
}

const DIRECTIONS: readonly [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/**
 * Clean A* grid pathfinder injected with IGridMap.
 */
export class AStarPathfinder implements IPathfinder {
  private readonly gridMap: IGridMap;

  constructor(gridMap: IGridMap) {
    this.gridMap = gridMap;
  }

  public isReachable(start: GridPoint, goal: GridPoint): boolean {
    if (start.equals(goal)) return this.gridMap.isWalkable(goal);
    return this.findPath(start, goal).length > 0;
  }

  public findPath(start: GridPoint, goal: GridPoint): GridPoint[] {
    if (!this.gridMap.isInsideBounds(start) || !this.gridMap.isWalkable(goal)) {
      return [];
    }
    if (start.equals(goal)) return [goal];

    const open = new Map<string, PathNode>();
    const closed = new Set<string>();
    const allNodes = new Map<string, PathNode>();

    const startNode: PathNode = {
      point: start,
      g: 0,
      f: start.manhattanDistanceTo(goal),
      parentKey: null,
    };
    open.set(start.toKey(), startNode);
    allNodes.set(start.toKey(), startNode);

    while (open.size > 0) {
      const current = this.extractLowestF(open);
      const currentKey = current.point.toKey();

      if (current.point.equals(goal)) {
        return this.reconstructPath(current, allNodes);
      }

      closed.add(currentKey);
      this.expandNeighbors(current, goal, open, closed, allNodes);
    }

    return [];
  }

  private extractLowestF(open: Map<string, PathNode>): PathNode {
    let bestKey = '';
    let bestNode!: PathNode;
    for (const [key, node] of open.entries()) {
      if (!bestNode || node.f < bestNode.f) {
        bestKey = key;
        bestNode = node;
      }
    }
    open.delete(bestKey);
    return bestNode;
  }

  private expandNeighbors(
    current: PathNode,
    goal: GridPoint,
    open: Map<string, PathNode>,
    closed: Set<string>,
    allNodes: Map<string, PathNode>,
  ): void {
    const currentKey = current.point.toKey();
    for (const [dc, dr] of DIRECTIONS) {
      const nextPoint = current.point.offset(dc, dr);
      const nextKey = nextPoint.toKey();
      if (closed.has(nextKey) || !this.gridMap.isWalkable(nextPoint)) continue;

      const tentativeG = current.g + 1;
      const existing = allNodes.get(nextKey);
      if (!existing || tentativeG < existing.g) {
        const nextNode: PathNode = {
          point: nextPoint,
          g: tentativeG,
          f: tentativeG + nextPoint.manhattanDistanceTo(goal),
          parentKey: currentKey,
        };
        open.set(nextKey, nextNode);
        allNodes.set(nextKey, nextNode);
      }
    }
  }

  private reconstructPath(goalNode: PathNode, allNodes: Map<string, PathNode>): GridPoint[] {
    const path: GridPoint[] = [];
    let cursor: PathNode | undefined = goalNode;
    while (cursor && cursor.parentKey !== null) {
      path.push(cursor.point);
      cursor = allNodes.get(cursor.parentKey);
    }
    return path.reverse();
  }
}
