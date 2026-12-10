import { GridPoint } from '../types/GridPoint';

export interface IPathfinder {
  findPath(start: GridPoint, goal: GridPoint): GridPoint[];
  isReachable(start: GridPoint, goal: GridPoint): boolean;
}
