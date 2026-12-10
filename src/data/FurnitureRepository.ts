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
];

export class FurnitureRepository implements IFurnitureRepository {
  public getAll(): readonly FurnitureDefinition[] {
    return FURNITURE_CATALOG;
  }

  public getById(id: string): FurnitureDefinition | undefined {
    return FURNITURE_CATALOG.find((item) => item.id === id);
  }
}
