import { IEventBus } from '../core/interfaces/IEventBus';
import {
  IThemeRepository,
  IThemeService,
  RoomThemeDefinition,
  RoomThemeLoadout,
  RoomThemeSaveData,
} from '../core/interfaces/IThemeAndMusic';
import { IAudioService, IEconomyService, ILocalizationService } from '../core/interfaces/IServices';

const DEFAULT_UNLOCKED = ['wall_bistro_blue', 'floor_honey_wood'];

export class ThemeService implements IThemeService {
  private loadout: RoomThemeLoadout = {
    wallId: 'wall_bistro_blue',
    floorId: 'floor_honey_wood',
  };
  private readonly unlocked = new Set<string>(DEFAULT_UNLOCKED);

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

  public getLoadout(): RoomThemeLoadout {
    return { ...this.loadout };
  }

  public getActiveWall(): RoomThemeDefinition {
    return this.themeRepo.getById(this.loadout.wallId) ?? this.themeRepo.getBySlot('wall')[0];
  }

  public getActiveFloor(): RoomThemeDefinition {
    return this.themeRepo.getById(this.loadout.floorId) ?? this.themeRepo.getBySlot('floor')[0];
  }

  public isUnlocked(id: string): boolean {
    return this.unlocked.has(id);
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

    if (theme.slot === 'wall') this.loadout.wallId = theme.id;
    else this.loadout.floorId = theme.id;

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
    this.loadout = { ...data.loadout };
    this.unlocked.clear();
    for (const id of DEFAULT_UNLOCKED) this.unlocked.add(id);
    for (const id of data.unlockedIds) this.unlocked.add(id);
    this.eventBus.emit('theme:changed', undefined);
  }
}
