import { IEventBus } from '../core/interfaces/IEventBus';
import {
  IThemeRepository,
  IThemeService,
  RoomThemeDefinition,
  RoomThemeLoadout,
  RoomThemeSaveData,
} from '../core/interfaces/IThemeAndMusic';
import { IAudioService, IEconomyService, ILocalizationService } from '../core/interfaces/IServices';

const DEFAULT_UNLOCKED = ['wall_bistro_blue', 'floor_honey_wood', 'door_classic_walnut'];

export class ThemeService implements IThemeService {
  private loadout: RoomThemeLoadout = {
    wallId: 'wall_bistro_blue',
    floorId: 'floor_honey_wood',
    doorId: 'door_classic_walnut',
  };
  private readonly unlocked = new Set<string>(DEFAULT_UNLOCKED);
  private _previewThemeId: string | null = null;

  private readonly themeRepo: IThemeRepository;
  private readonly economy: IEconomyService;
  private readonly eventBus: IEventBus;
  private readonly audio: IAudioService;
  private readonly i18n: ILocalizationService;

  constructor(
    themeRepo: IThemeRepository,
    economy: IEconomyService,
    eventBus: IEventBus,
    audio: IAudioService,
    i18n: ILocalizationService,
  ) {
    this.themeRepo = themeRepo;
    this.economy = economy;
    this.eventBus = eventBus;
    this.audio = audio;
    this.i18n = i18n;
  }

  public get previewThemeId(): string | null {
    return this._previewThemeId;
  }

  public getLoadout(): RoomThemeLoadout {
    return { ...this.loadout };
  }

  public getActiveWall(): RoomThemeDefinition {
    const preview = this._previewThemeId ? this.themeRepo.getById(this._previewThemeId) : undefined;
    if (preview && preview.slot === 'wall') return preview;
    return this.themeRepo.getById(this.loadout.wallId) ?? this.themeRepo.getBySlot('wall')[0];
  }

  public getActiveFloor(): RoomThemeDefinition {
    const preview = this._previewThemeId ? this.themeRepo.getById(this._previewThemeId) : undefined;
    if (preview && preview.slot === 'floor') return preview;
    return this.themeRepo.getById(this.loadout.floorId) ?? this.themeRepo.getBySlot('floor')[0];
  }

  public getActiveDoor(): RoomThemeDefinition {
    const preview = this._previewThemeId ? this.themeRepo.getById(this._previewThemeId) : undefined;
    if (preview && preview.slot === 'door') return preview;
    const doorId = this.loadout.doorId ?? 'door_classic_walnut';
    return this.themeRepo.getById(doorId) ?? this.themeRepo.getBySlot('door')[0];
  }

  public isUnlocked(id: string): boolean {
    return this.unlocked.has(id);
  }

  public setPreviewTheme(id: string | null): void {
    const next = id && !this.unlocked.has(id) ? id : null;
    if (this._previewThemeId === next) return;
    this._previewThemeId = next;
    if (next) this.audio.playClick();
    this.eventBus.emit('theme:changed', undefined);
  }

  public confirmPreviewTheme(): boolean {
    if (!this._previewThemeId) return false;
    const id = this._previewThemeId;
    const ok = this.buyOrApply(id);
    if (ok) {
      this._previewThemeId = null;
      this.eventBus.emit('theme:changed', undefined);
    }
    return ok;
  }

  public buyOrApply(id: string): boolean {
    const theme = this.themeRepo.getById(id);
    if (!theme) return false;

    if (!this.unlocked.has(id)) {
      if (!this.economy.spend(theme.cashCost, theme.gemCost)) {
        this.audio.playError();
        this.eventBus.emit('ui:toast', { message: this.i18n.t('toast.notEnoughCurrency'), tone: 'warning' });
        return false;
      }
      this.unlocked.add(id);
      this.audio.playCash();
    } else {
      this.audio.playClick();
    }

    this._previewThemeId = null;
    if (theme.slot === 'wall') this.loadout.wallId = theme.id;
    else if (theme.slot === 'floor') this.loadout.floorId = theme.id;
    else this.loadout.doorId = theme.id;

    this.eventBus.emit('theme:changed', undefined);
    return true;
  }

  public serialize(): RoomThemeSaveData {
    return {
      loadout: { ...this.loadout },
      unlockedIds: Array.from(this.unlocked),
    };
  }

  public hydrate(data: RoomThemeSaveData): void {
    this.loadout = {
      wallId: data.loadout.wallId,
      floorId: data.loadout.floorId,
      doorId: data.loadout.doorId ?? 'door_classic_walnut',
    };
    this.unlocked.clear();
    for (const id of DEFAULT_UNLOCKED) this.unlocked.add(id);
    this.unlocked.add(this.loadout.wallId);
    this.unlocked.add(this.loadout.floorId);
    if (this.loadout.doorId) this.unlocked.add(this.loadout.doorId);
    for (const id of data.unlockedIds) this.unlocked.add(id);
    this.eventBus.emit('theme:changed', undefined);
  }
}
