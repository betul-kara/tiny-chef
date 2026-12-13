import { BranchDefinition, IBranchRepository } from '../core/interfaces/IBranchServices';
import { BranchId } from '../core/types/DomainModels';
import { FacingDirection, FurnitureCategory } from '../core/types/GameEnums';

const BRANCHES: readonly BranchDefinition[] = [
  {
    id: 'shop_bistro',
    nameKey: 'branch.bistroName',
    subtitleKey: 'branch.bistroSub',
    icon: '☕',
    accentColor: '#d97706',
    unlockRevenue: 0,
    sousChefCost: 480,
    basePassivePerMin: 18,
    defaultWallId: 'wall_bistro_blue',
    defaultFloorId: 'floor_honey_wood',
    defaultDoorId: 'door_classic_walnut',
    starterFurniture: [
      { instanceId: 'espresso_1', definitionId: 'espresso_machine', category: FurnitureCategory.Stove, col: 1, row: 0, facing: FacingDirection.West },
      { instanceId: 'oven_1', definitionId: 'bakery_oven', category: FurnitureCategory.Stove, col: 2, row: 0, facing: FacingDirection.West },
      { instanceId: 'counter_1', definitionId: 'counter', category: FurnitureCategory.Counter, col: 3, row: 0, facing: FacingDirection.West },
      { instanceId: 'table_1', definitionId: 'table', category: FurnitureCategory.Table, col: 2, row: 3, facing: FacingDirection.West },
      { instanceId: 'chair_1', definitionId: 'dining_chair', category: FurnitureCategory.Chair, col: 2, row: 2, facing: FacingDirection.West },
      { instanceId: 'chair_2', definitionId: 'dining_chair', category: FurnitureCategory.Chair, col: 2, row: 4, facing: FacingDirection.North },
      { instanceId: 'table_2', definitionId: 'table', category: FurnitureCategory.Table, col: 4, row: 3, facing: FacingDirection.West },
      { instanceId: 'chair_3', definitionId: 'dining_chair', category: FurnitureCategory.Chair, col: 4, row: 2, facing: FacingDirection.West },
      { instanceId: 'chair_4', definitionId: 'dining_chair', category: FurnitureCategory.Chair, col: 4, row: 4, facing: FacingDirection.North },
      { instanceId: 'rug_1', definitionId: 'rug', category: FurnitureCategory.Decor, col: 3, row: 3, facing: FacingDirection.South },
      { instanceId: 'plant_1', definitionId: 'plant', category: FurnitureCategory.Decor, col: 5, row: 0, facing: FacingDirection.West },
    ],
    starterCounterAssignments: {
      counter_1: 'espresso',
    },
  },
  {
    id: 'shop_trattoria',
    nameKey: 'branch.trattoriaName',
    subtitleKey: 'branch.trattoriaSub',
    icon: '🍕',
    accentColor: '#ea580c',
    unlockRevenue: 750,
    sousChefCost: 1100,
    basePassivePerMin: 38,
    defaultWallId: 'wall_peach_cream',
    defaultFloorId: 'floor_terracotta',
    defaultDoorId: 'door_arched_bistro',
    starterFurniture: [
      { instanceId: 'stove_1', definitionId: 'stove', category: FurnitureCategory.Stove, col: 1, row: 0, facing: FacingDirection.West },
      { instanceId: 'oven_1', definitionId: 'bakery_oven', category: FurnitureCategory.Stove, col: 2, row: 0, facing: FacingDirection.West },
      { instanceId: 'counter_1', definitionId: 'counter', category: FurnitureCategory.Counter, col: 3, row: 0, facing: FacingDirection.West },
      { instanceId: 'counter_2', definitionId: 'counter', category: FurnitureCategory.Counter, col: 4, row: 0, facing: FacingDirection.West },
      { instanceId: 'table_1', definitionId: 'table', category: FurnitureCategory.Table, col: 2, row: 3, facing: FacingDirection.West, colorVariant: 'butter_cream' },
      { instanceId: 'chair_1', definitionId: 'dining_chair', category: FurnitureCategory.Chair, col: 2, row: 2, facing: FacingDirection.West, colorVariant: 'butter_cream' },
      { instanceId: 'chair_2', definitionId: 'dining_chair', category: FurnitureCategory.Chair, col: 2, row: 4, facing: FacingDirection.North, colorVariant: 'butter_cream' },
      { instanceId: 'table_2', definitionId: 'table', category: FurnitureCategory.Table, col: 4, row: 3, facing: FacingDirection.West, colorVariant: 'butter_cream' },
      { instanceId: 'chair_3', definitionId: 'dining_chair', category: FurnitureCategory.Chair, col: 4, row: 2, facing: FacingDirection.West, colorVariant: 'butter_cream' },
      { instanceId: 'chair_4', definitionId: 'dining_chair', category: FurnitureCategory.Chair, col: 4, row: 4, facing: FacingDirection.North, colorVariant: 'butter_cream' },
      { instanceId: 'rug_1', definitionId: 'rug', category: FurnitureCategory.Decor, col: 3, row: 3, facing: FacingDirection.South },
      { instanceId: 'plant_1', definitionId: 'plant', category: FurnitureCategory.Decor, col: 5, row: 0, facing: FacingDirection.West },
    ],
    starterCounterAssignments: {
      counter_1: 'pasta',
      counter_2: 'pizza',
    },
  },
  {
    id: 'shop_sakura',
    nameKey: 'branch.sakuraName',
    subtitleKey: 'branch.sakuraSub',
    icon: '🍣',
    accentColor: '#db2777',
    unlockRevenue: 2400,
    sousChefCost: 2200,
    basePassivePerMin: 68,
    defaultWallId: 'wall_sage_green',
    defaultFloorId: 'floor_sakura_tile',
    defaultDoorId: 'door_french_pastel',
    starterFurniture: [
      { instanceId: 'espresso_1', definitionId: 'espresso_machine', category: FurnitureCategory.Stove, col: 1, row: 0, facing: FacingDirection.West },
      { instanceId: 'stove_1', definitionId: 'stove', category: FurnitureCategory.Stove, col: 2, row: 0, facing: FacingDirection.West },
      { instanceId: 'counter_1', definitionId: 'counter', category: FurnitureCategory.Counter, col: 3, row: 0, facing: FacingDirection.West },
      { instanceId: 'counter_2', definitionId: 'counter', category: FurnitureCategory.Counter, col: 4, row: 0, facing: FacingDirection.West },
      { instanceId: 'table_1', definitionId: 'table', category: FurnitureCategory.Table, col: 2, row: 3, facing: FacingDirection.West, colorVariant: 'rose_blush' },
      { instanceId: 'chair_1', definitionId: 'dining_chair', category: FurnitureCategory.Chair, col: 2, row: 2, facing: FacingDirection.West, colorVariant: 'rose_blush' },
      { instanceId: 'chair_2', definitionId: 'dining_chair', category: FurnitureCategory.Chair, col: 2, row: 4, facing: FacingDirection.North, colorVariant: 'rose_blush' },
      { instanceId: 'table_2', definitionId: 'table', category: FurnitureCategory.Table, col: 4, row: 3, facing: FacingDirection.West, colorVariant: 'rose_blush' },
      { instanceId: 'chair_3', definitionId: 'dining_chair', category: FurnitureCategory.Chair, col: 4, row: 2, facing: FacingDirection.West, colorVariant: 'rose_blush' },
      { instanceId: 'chair_4', definitionId: 'dining_chair', category: FurnitureCategory.Chair, col: 4, row: 4, facing: FacingDirection.North, colorVariant: 'rose_blush' },
      { instanceId: 'rug_1', definitionId: 'teal_rug', category: FurnitureCategory.Decor, col: 3, row: 3, facing: FacingDirection.South },
      { instanceId: 'plant_1', definitionId: 'plant', category: FurnitureCategory.Decor, col: 5, row: 0, facing: FacingDirection.West },
    ],
    starterCounterAssignments: {
      counter_1: 'matcha',
      counter_2: 'sushi',
    },
  },
];

export class BranchRepository implements IBranchRepository {
  public getAll(): readonly BranchDefinition[] {
    return BRANCHES;
  }

  public getById(id: BranchId): BranchDefinition | undefined {
    return BRANCHES.find((b) => b.id === id);
  }
}
