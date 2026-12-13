import { IEventBus } from '../core/interfaces/IEventBus';
import { AvatarSaveData, IAvatarService } from '../core/interfaces/IFeatureServices';
import { IAvatarRepository } from '../core/interfaces/IRepositories';
import { IAudioService, IEconomyService, ILocalizationService } from '../core/interfaces/IServices';
import { AvatarLoadout, ChefGender } from '../core/types/DomainModels';

const DEFAULT_UNLOCKED = [
  'skin_porcelain',
  'skin_peach',
  'skin_olive',
  'skin_cocoa',
  'hair_brown',
  'hair_ebony',
  'hat_toque',
  'hat_none',
  'apron_white',
];

export class AvatarService implements IAvatarService {
  private loadout: AvatarLoadout = {
    gender: 'female',
    skinId: 'skin_peach',
    hairId: 'hair_brown',
    hatId: 'hat_toque',
    apronId: 'apron_white',
    hasCompletedSetup: false,
  };
  private readonly unlocked = new Set<string>(DEFAULT_UNLOCKED);

  private readonly avatarRepo: IAvatarRepository;
  private readonly economy: IEconomyService;
  private readonly eventBus: IEventBus;
  private readonly audio: IAudioService;
  private readonly i18n: ILocalizationService;

  constructor(
    avatarRepo: IAvatarRepository,
    economy: IEconomyService,
    eventBus: IEventBus,
    audio: IAudioService,
    i18n: ILocalizationService,
  ) {
    this.avatarRepo = avatarRepo;
    this.economy = economy;
    this.eventBus = eventBus;
    this.audio = audio;
    this.i18n = i18n;
  }

  public get hasCompletedSetup(): boolean {
    return Boolean(this.loadout.hasCompletedSetup);
  }

  public getLoadout(): AvatarLoadout {
    return { ...this.loadout };
  }

  public setGender(gender: ChefGender): void {
    if (this.loadout.gender === gender) return;
    this.loadout.gender = gender;
    this.audio.playClick();
    this.eventBus.emit('avatar:changed', undefined);
  }

  public setSlotColor(slot: 'hair' | 'hat' | 'apron', color: string): void {
    if (slot === 'hair') this.loadout.hairColor = color;
    else if (slot === 'hat') this.loadout.hatColor = color;
    else this.loadout.apronColor = color;
    this.audio.playClick();
    this.eventBus.emit('avatar:changed', undefined);
  }

  public completeSetup(): void {
    if (this.loadout.hasCompletedSetup) return;
    this.loadout.hasCompletedSetup = true;
    this.eventBus.emit('avatar:changed', undefined);
  }

  public isUnlocked(itemId: string): boolean {
    return this.unlocked.has(itemId);
  }

  public buyOrEquip(itemId: string, customColor?: string): boolean {
    const item = this.avatarRepo.getById(itemId);
    if (!item) return false;

    if (!this.unlocked.has(itemId)) {
      if (!this.economy.spend(item.cashCost, item.gemCost)) {
        this.audio.playError();
        this.eventBus.emit('ui:toast', { message: this.i18n.t('toast.notEnoughCurrency'), tone: 'warning' });
        return false;
      }
      this.unlocked.add(itemId);
      this.audio.playCash();
    } else {
      this.audio.playClick();
    }

    if (item.slot === 'skin') {
      this.loadout.skinId = item.id;
    } else if (item.slot === 'hair') {
      this.loadout.hairId = item.id;
      this.loadout.hairColor = customColor ?? item.color;
    } else if (item.slot === 'hat') {
      this.loadout.hatId = item.id;
      this.loadout.hatColor = customColor ?? item.color;
    } else {
      this.loadout.apronId = item.id;
      this.loadout.apronColor = customColor ?? item.color;
    }

    this.eventBus.emit('avatar:changed', undefined);
    return true;
  }

  public serialize(): AvatarSaveData {
    return {
      loadout: { ...this.loadout },
      unlockedIds: Array.from(this.unlocked),
    };
  }

  public hydrate(data: AvatarSaveData): void {
    const raw = data.loadout as Partial<AvatarLoadout> | undefined;
    this.loadout = {
      gender: raw?.gender ?? 'female',
      skinId: raw?.skinId ?? 'skin_peach',
      hairId: raw?.hairId ?? 'hair_brown',
      hatId: raw?.hatId ?? 'hat_toque',
      apronId: raw?.apronId ?? 'apron_white',
      hairColor: raw?.hairColor,
      hatColor: raw?.hatColor,
      apronColor: raw?.apronColor,
      hasCompletedSetup: raw?.hasCompletedSetup ?? false,
    };
    this.unlocked.clear();
    for (const id of DEFAULT_UNLOCKED) this.unlocked.add(id);
    for (const id of data.unlockedIds ?? []) this.unlocked.add(id);
    this.eventBus.emit('avatar:changed', undefined);
  }
}
