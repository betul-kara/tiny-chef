import { IEventBus } from '../core/interfaces/IEventBus';
import { IPlatformService } from '../core/interfaces/IFeatureServices';
import {
  AchievementSaveData,
  IAchievementRepository,
  IAchievementService,
} from '../core/interfaces/IPhase4Services';
import { IAudioService, IEconomyService, ILocalizationService } from '../core/interfaces/IServices';
import { ICookingService } from '../core/interfaces/ISimulationServices';
import { AchievementSnapshot } from '../core/types/DomainModels';

export class AchievementService implements IAchievementService {
  private readonly counters = new Map<string, number>();
  private readonly claimed = new Set<string>();

  private readonly repo: IAchievementRepository;
  private readonly economy: IEconomyService;
  private readonly cooking: ICookingService;
  private readonly eventBus: IEventBus;
  private readonly audio: IAudioService;
  private readonly i18n: ILocalizationService;
  private readonly platform: IPlatformService;

  constructor(
    repo: IAchievementRepository,
    economy: IEconomyService,
    cooking: ICookingService,
    eventBus: IEventBus,
    audio: IAudioService,
    i18n: ILocalizationService,
    platform: IPlatformService,
  ) {
    this.repo = repo;
    this.economy = economy;
    this.cooking = cooking;
    this.eventBus = eventBus;
    this.audio = audio;
    this.i18n = i18n;
    this.platform = platform;
    this.subscribeEvents();
  }

  public hasClaimable(): boolean {
    return this.getSnapshots().some((s) => s.isCompleted && !s.isClaimed);
  }

  public getSnapshots(): readonly AchievementSnapshot[] {
    return this.repo.getAll().map((def) => {
      const progress = Math.min(this.getProgress(def.id), def.target);
      return {
        definition: def,
        progress,
        isCompleted: progress >= def.target,
        isClaimed: this.claimed.has(def.id),
      };
    });
  }

  public claim(id: string): boolean {
    const snap = this.getSnapshots().find((s) => s.definition.id === id);
    if (!snap || !snap.isCompleted || snap.isClaimed) return false;

    this.claimed.add(id);
    this.economy.addCash(snap.definition.cashReward, false);
    this.economy.addGems(snap.definition.gemReward);
    this.audio.playMissionComplete();
    this.platform.happytime();

    this.eventBus.emit('ui:toast', {
      message:
        snap.definition.cashReward > 0
          ? this.i18n.t('toast.achievementClaimed', {
              cash: snap.definition.cashReward,
              gems: snap.definition.gemReward,
            })
          : this.i18n.t('toast.achievementClaimedGems', {
              gems: snap.definition.gemReward,
            }),
      tone: 'success',
    });
    this.eventBus.emit('achievements:updated', undefined);
    return true;
  }

  public serialize(): AchievementSaveData {
    return {
      counters: Object.fromEntries(this.counters.entries()),
      claimedIds: Array.from(this.claimed),
    };
  }

  public hydrate(data: AchievementSaveData): void {
    this.counters.clear();
    this.claimed.clear();
    for (const [k, v] of Object.entries(data.counters ?? {})) {
      this.counters.set(k, v);
    }
    for (const id of data.claimedIds ?? []) {
      this.claimed.add(id);
    }
    this.eventBus.emit('achievements:updated', undefined);
  }

  private getProgress(id: string): number {
    if (id === 'ach_full_kitchen') {
      return this.cooking.getOwnedStationTypes().size;
    }
    return this.counters.get(id) ?? 0;
  }

  private increment(id: string, delta = 1): void {
    this.counters.set(id, (this.counters.get(id) ?? 0) + delta);
    this.eventBus.emit('achievements:updated', undefined);
  }

  private subscribeEvents(): void {
    this.eventBus.on('cooking:collected', () => this.increment('ach_first_brew'));
    this.eventBus.on('customer:served', ({ wasVip }) => {
      this.increment('ach_guests_10');
      this.increment('ach_guests_50');
      if (wasVip) this.increment('ach_vip_3');
    });
    this.eventBus.on('mastery:upgraded', ({ stars }) => {
      if (stars >= 3) this.increment('ach_master_3star');
    });
    this.eventBus.on('build:itemPlaced', ({ isNewPurchase }) => {
      if (isNewPurchase) {
        this.increment('ach_decorator');
      }
      this.eventBus.emit('achievements:updated', undefined);
    });
    this.eventBus.on('room:expanded', () => this.increment('ach_expand'));
  }
}
