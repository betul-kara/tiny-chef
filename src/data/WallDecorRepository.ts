import { IWallDecorRepository, WallDecorDefinition } from '../core/interfaces/IWallDecor';

const WALL_DECOR_CATALOG: readonly WallDecorDefinition[] = [
  {
    id: 'wall_art_botanical',
    nameKey: 'wallDecor.botanicalArt',
    cashCost: 30,
    gemCost: 0,
    accentColor: '#16a34a',
    patienceBonusSec: 1.5,
    tipBonusPct: 2,
  },
  {
    id: 'wall_clock_vintage',
    nameKey: 'wallDecor.vintageClock',
    cashCost: 40,
    gemCost: 0,
    accentColor: '#92400e',
    patienceBonusSec: 2,
    tipBonusPct: 2,
  },
  {
    id: 'wall_shelf_cups',
    nameKey: 'wallDecor.cupShelf',
    cashCost: 45,
    gemCost: 0,
    accentColor: '#b45309',
    patienceBonusSec: 1.5,
    tipBonusPct: 3,
  },
  {
    id: 'wall_hanging_ivy',
    nameKey: 'wallDecor.hangingIvy',
    cashCost: 55,
    gemCost: 0,
    accentColor: '#15803d',
    patienceBonusSec: 2,
    tipBonusPct: 3,
  },
  {
    id: 'wall_neon_coffee',
    nameKey: 'wallDecor.neonCoffee',
    cashCost: 85,
    gemCost: 0,
    accentColor: '#f59e0b',
    patienceBonusSec: 2.5,
    tipBonusPct: 4,
  },
  {
    id: 'wall_mirror_gold',
    nameKey: 'wallDecor.goldMirror',
    cashCost: 0,
    gemCost: 4,
    accentColor: '#fbbf24',
    patienceBonusSec: 3,
    tipBonusPct: 5,
  },
];

export class WallDecorRepository implements IWallDecorRepository {
  public getAll(): readonly WallDecorDefinition[] {
    return WALL_DECOR_CATALOG;
  }

  public getById(id: string): WallDecorDefinition | undefined {
    return WALL_DECOR_CATALOG.find((item) => item.id === id);
  }
}
