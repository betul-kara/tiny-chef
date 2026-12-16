import { IThemeRepository, RoomThemeDefinition, RoomThemeSlot } from '../core/interfaces/IThemeAndMusic';

const ROOM_THEMES: readonly RoomThemeDefinition[] = [
  // Wall themes
  {
    id: 'wall_bistro_blue',
    slot: 'wall',
    nameKey: 'theme.wallBlue',
    primaryColor: '#6fa8c9',
    secondaryColor: '#82bad9',
    trimColor: '#568dad',
    cashCost: 0,
    gemCost: 0,
  },
  {
    id: 'wall_peach_cream',
    slot: 'wall',
    nameKey: 'theme.wallPeach',
    primaryColor: '#e8a87c',
    secondaryColor: '#f3be98',
    trimColor: '#c97e50',
    cashCost: 45,
    gemCost: 0,
  },
  {
    id: 'wall_sage_green',
    slot: 'wall',
    nameKey: 'theme.wallSage',
    primaryColor: '#7eb38a',
    secondaryColor: '#95c7a0',
    trimColor: '#568863',
    cashCost: 65,
    gemCost: 0,
  },
  {
    id: 'wall_warm_brick',
    slot: 'wall',
    nameKey: 'theme.wallBrick',
    primaryColor: '#b85d4b',
    secondaryColor: '#cc6f5c',
    trimColor: '#8a3e30',
    cashCost: 95,
    gemCost: 0,
  },
  {
    id: 'wall_royal_plum',
    slot: 'wall',
    nameKey: 'theme.wallPlum',
    primaryColor: '#6d597a',
    secondaryColor: '#826c91',
    trimColor: '#4c3b57',
    cashCost: 0,
    gemCost: 5,
  },

  // Floor themes (Cozy Cafe Parquets & Stone harmonizing with walls)
  {
    id: 'floor_honey_wood',
    slot: 'floor',
    nameKey: 'theme.floorWood',
    primaryColor: '#e7ba84',
    secondaryColor: '#cf9b5c',
    trimColor: '#8b5e3c',
    cashCost: 0,
    gemCost: 0,
  },
  {
    id: 'floor_nordic_birch',
    slot: 'floor',
    nameKey: 'theme.floorBirch',
    primaryColor: '#f3e1c9',
    secondaryColor: '#dec5a3',
    trimColor: '#a3805a',
    cashCost: 45,
    gemCost: 0,
  },
  {
    id: 'floor_walnut_herringbone',
    slot: 'floor',
    nameKey: 'theme.floorWalnutHerringbone',
    primaryColor: '#ad6d3f',
    secondaryColor: '#8f542c',
    trimColor: '#5c3317',
    cashCost: 60,
    gemCost: 0,
  },
  {
    id: 'floor_espresso_chestnut',
    slot: 'floor',
    nameKey: 'theme.floorChestnut',
    primaryColor: '#7f4c2e',
    secondaryColor: '#63371e',
    trimColor: '#3f2010',
    cashCost: 75,
    gemCost: 0,
  },
  {
    id: 'floor_terracotta',
    slot: 'floor',
    nameKey: 'theme.floorTerracotta',
    primaryColor: '#de8e6c',
    secondaryColor: '#c77654',
    trimColor: '#8e452d',
    cashCost: 65,
    gemCost: 0,
  },
  {
    id: 'floor_cool_marble',
    slot: 'floor',
    nameKey: 'theme.floorMarble',
    primaryColor: '#eeeae2',
    secondaryColor: '#dad3c7',
    trimColor: '#78716c',
    cashCost: 95,
    gemCost: 0,
  },
  {
    id: 'floor_sakura_tile',
    slot: 'floor',
    nameKey: 'theme.floorRosewood',
    primaryColor: '#ca8978',
    secondaryColor: '#ad6b5b',
    trimColor: '#783f33',
    cashCost: 0,
    gemCost: 5,
  },
  {
    id: 'floor_retro_checker',
    slot: 'floor',
    nameKey: 'theme.floorChecker',
    primaryColor: '#f8fafc',
    secondaryColor: '#334155',
    trimColor: '#475569',
    cashCost: 45,
    gemCost: 0,
  },

  // Door styles matched to wall/decor themes
  {
    id: 'door_classic_walnut',
    slot: 'door',
    nameKey: 'theme.doorWalnut',
    primaryColor: '#9c5633',
    secondaryColor: '#7c4223',
    trimColor: '#5c2d0c',
    cashCost: 0,
    gemCost: 0,
  },
  {
    id: 'door_arched_bistro',
    slot: 'door',
    nameKey: 'theme.doorBistro',
    primaryColor: '#4a2e1b',
    secondaryColor: '#29170c',
    trimColor: '#f59e0b',
    cashCost: 55,
    gemCost: 0,
  },
  {
    id: 'door_french_pastel',
    slot: 'door',
    nameKey: 'theme.doorFrench',
    primaryColor: '#7eb38a',
    secondaryColor: '#568863',
    trimColor: '#fffbeb',
    cashCost: 75,
    gemCost: 0,
  },
  {
    id: 'door_loft_steel',
    slot: 'door',
    nameKey: 'theme.doorLoft',
    primaryColor: '#334155',
    secondaryColor: '#1e293b',
    trimColor: '#0f172a',
    cashCost: 0,
    gemCost: 4,
  },
];

export class ThemeRepository implements IThemeRepository {
  public getAll(): readonly RoomThemeDefinition[] {
    return ROOM_THEMES;
  }

  public getBySlot(slot: RoomThemeSlot): readonly RoomThemeDefinition[] {
    return ROOM_THEMES.filter((t) => t.slot === slot);
  }

  public getById(id: string): RoomThemeDefinition | undefined {
    return ROOM_THEMES.find((t) => t.id === id);
  }
}
