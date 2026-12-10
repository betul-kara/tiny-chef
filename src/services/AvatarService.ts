import { IEventBus } from '../core/interfaces/IEventBus';
import { AvatarSaveData, IAvatarService } from '../core/interfaces/IFeatureServices';
import { IAvatarRepository } from '../core/interfaces/IRepositories';
import { IAudioService, IEconomyService, ILocalizationService } from '../core/interfaces/IServices';
import { AvatarLoadout } from '../core/types/DomainModels';

const DEFAULT_UNLOCKED = ['hair_brown', 'hat_toque', 'apron_white'];

export class AvatarService implements IAvatarService {
  private loadout: AvatarLoadout = {
    hairId: 'hair_brown',
    hatId: 'hat_toque',
    apronId: 'apron_white',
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

  public getLoadout(): AvatarLoadout {
    return { ...this.loadout };
  }

  public isUnlocked(itemId: string): boolean {
    return this.unlocked.has(itemId);
  }

  public buyOrEquip(itemId: string): boolean {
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

    if (item.slot === 'hair') this.loadout.hairId = item.id;
    else if (item.slot === 'hat') this.loadout.hatId = item.id;
    else this.loadout.apronId = item.id;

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
    this.loadout = { ...data.loadout };
    this.unlocked.clear();
    for (const id of DEFAULT_UNLOCKED) this.unlocked.add(id);
    for (const id of data.unlockedIds) this.unlocked.add(id);
    this.eventBus.emit('avatar:changed', undefined);
  }
}
