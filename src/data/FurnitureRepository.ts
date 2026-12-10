import { IFurnitureRepository } from '../core/interfaces/IRepositories';
import { FurnitureDefinition } from '../core/types/DomainModels';
import { FurnitureCategory } from '../core/types/GameEnums';

const FURNITURE_CATALOG: readonly FurnitureDefinition[] = [
  {
    id: 'stove',
    nameKey: 'furniture.stove',
    category: FurnitureCategory.Stove,
    cost: 65,
    walkable: false,
    icon: '🍳',
    accentColor: '#e07a5f',
  },
  {
    id: 'counter',
    nameKey: 'furniture.counter',
    category: FurnitureCategory.Counter,
    cost: 45,
    walkable: false,
    icon: '🍽️',
    accentColor: '#5fa8d3',
  },
  {
    id: 'table',
    nameKey: 'furniture.table',
    category: FurnitureCategory.Table,
    cost: 40,
    walkable: false,
    icon: '🪑',
    accentColor: '#bc6c25',
  },
  {
    id: 'plant',
    nameKey: 'furniture.plant',
    category: FurnitureCategory.Decor,
    cost: 25,
    walkable: false,
    icon: '🪴',
    accentColor: '#52b788',
  },
  {
    id: 'lamp',
    nameKey: 'furniture.lamp',
    category: FurnitureCategory.Decor,
    cost: 35,
    walkable: false,
    icon: '💡',
    accentColor: '#f4a261',
  },
  {
    id: 'rug',
    nameKey: 'furniture.rug',
    category: FurnitureCategory.Decor,
    cost: 20,
    walkable: true,
    icon: '🟥',
    accentColor: '#c8553d',
  },
  {
    id: 'flowerpot',
    nameKey: 'furniture.flowerpot',
    category: FurnitureCategory.Decor,
    cost: 30,
    walkable: false,
    icon: '🌸',
    accentColor: '#ec4899',
  },
  {
    id: 'bookshelf',
    nameKey: 'furniture.bookshelf',
    category: FurnitureCategory.Decor,
    cost: 55,
    walkable: false,
    icon: '📚',
    accentColor: '#8b5e3c',
  },
  {
    id: 'jukebox',
    nameKey: 'furniture.jukebox',
    category: FurnitureCategory.Decor,
    cost: 0,
    gemCost: 5,
    walkable: false,
    icon: '🎵',
    accentColor: '#ef4444',
  },
  {
    id: 'fountain',
    nameKey: 'furniture.fountain',
    category: FurnitureCategory.Decor,
    cost: 0,
    gemCost: 8,
    walkable: false,
    icon: '⛲',
    accentColor: '#38bdf8',
  },
  {
    id: 'teal_rug',
    nameKey: 'furniture.tealRug',
    category: FurnitureCategory.Decor,
    cost: 28,
    walkable: true,
    icon: '🟦',
    accentColor: '#0ea5e9',
  },
  {
    id: 'gold_statue',
    nameKey: 'furniture.goldStatue',
    category: FurnitureCategory.Decor,
    cost: 0,
    gemCost: 12,
    walkable: false,
    icon: '🏆',
    accentColor: '#f59e0b',
  },
];

export class FurnitureRepository implements IFurnitureRepository {
  public getAll(): readonly FurnitureDefinition[] {
    return FURNITURE_CATALOG;
  }

  public getById(id: string): FurnitureDefinition | undefined {
    return FURNITURE_CATALOG.find((item) => item.id === id);
  }
}
