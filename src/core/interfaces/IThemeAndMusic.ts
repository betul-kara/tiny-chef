export type RoomThemeSlot = 'wall' | 'floor' | 'door';

export interface RoomThemeDefinition {
  readonly id: string;
  readonly slot: RoomThemeSlot;
  readonly nameKey: string;
  readonly primaryColor: string;
  readonly secondaryColor: string;
  readonly trimColor: string;
  readonly cashCost: number;
  readonly gemCost: number;
}

export interface RoomThemeLoadout {
  wallId: string;
  floorId: string;
  doorId?: string;
}

export interface RoomThemeSaveData {
  loadout: RoomThemeLoadout;
  unlockedIds: string[];
}

export interface IThemeRepository {
  getAll(): readonly RoomThemeDefinition[];
  getBySlot(slot: RoomThemeSlot): readonly RoomThemeDefinition[];
  getById(id: string): RoomThemeDefinition | undefined;
}

export interface IThemeService {
  readonly previewThemeId: string | null;
  getLoadout(): RoomThemeLoadout;
  getActiveWall(): RoomThemeDefinition;
  getActiveFloor(): RoomThemeDefinition;
  getActiveDoor(): RoomThemeDefinition;
  isUnlocked(id: string): boolean;
  setPreviewTheme(id: string | null): void;
  confirmPreviewTheme(): boolean;
  buyOrApply(id: string): boolean;
  serialize(): RoomThemeSaveData;
  hydrate(data: RoomThemeSaveData): void;
}

export interface IMusicService {
  isEnabled(): boolean;
  toggle(): void;
  startIfAllowed(): void;
  setPausedForAd(paused: boolean): void;
}
