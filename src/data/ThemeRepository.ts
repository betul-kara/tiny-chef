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

  // Floor themes
  {
    id: 'floor_honey_wood',
    slot: 'floor',
    nameKey: 'theme.floorWood',
    primaryColor: '#f3d2a7',
    secondaryColor: '#e6be8a',
    trimColor: '#8b5e3c',
    cashCost: 0,
    gemCost: 0,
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
  {
    id: 'floor_terracotta',
    slot: 'floor',
    nameKey: 'theme.floorTerracotta',
    primaryColor: '#e08e6d',
    secondaryColor: '#cf7857',
    trimColor: '#944a32',
    cashCost: 65,
    gemCost: 0,
  },
  {
    id: 'floor_cool_marble',
    slot: 'floor',
    nameKey: 'theme.floorMarble',
    primaryColor: '#e2e8f0',
    secondaryColor: '#cbd5e1',
    trimColor: '#64748b',
    cashCost: 95,
    gemCost: 0,
  },
  {
    id: 'floor_sakura_tile',
    slot: 'floor',
    nameKey: 'theme.floorSakura',
    primaryColor: '#fce7f3',
    secondaryColor: '#fbcfe8',
    trimColor: '#b07d82',
    cashCost: 0,
    gemCost: 5,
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
