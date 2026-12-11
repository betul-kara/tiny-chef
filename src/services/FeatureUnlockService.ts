import { ICafeStatusService, IFeatureUnlockService } from '../core/interfaces/ICafeSoulServices';
import { IEventBus } from '../core/interfaces/IEventBus';
import { IAudioService, IEconomyService, ILocalizationService } from '../core/interfaces/IServices';
import { UnlockableFeatureId } from '../core/types/DomainModels';

interface FeatureUnlockRule {
  readonly id: UnlockableFeatureId;
  readonly toastKey: string | null;
  readonly check: () => boolean;
}

/**
 * Unlocks secondary HUD features progressively as the player serves guests and levels up,
 * keeping Level 1 uncluttered and rewarding milestone progression with clear announcements.
 */
export class FeatureUnlockService implements IFeatureUnlockService {
  private readonly unlocked = new Set<UnlockableFeatureId>();
  private readonly rules: readonly FeatureUnlockRule[];

  private readonly economy: IEconomyService;
  private readonly cafeStatus: ICafeStatusService;
  private readonly eventBus: IEventBus;
  private readonly audio: IAudioService;
  private readonly i18n: ILocalizationService;

  constructor(
    economy: IEconomyService,
    cafeStatus: ICafeStatusService,
    eventBus: IEventBus,
    audio: IAudioService,
    i18n: ILocalizationService,
  ) {
    this.economy = economy;
    this.cafeStatus = cafeStatus;
    this.eventBus = eventBus;
    this.audio = audio;
    this.i18n = i18n;

    this.rules = [
      {
        id: 'build',
        toastKey: 'toast.unlockBuild',
        check: () => this.cafeStatus.servedEverCount >= 1 || this.economy.level >= 2,
      },
      {
        id: 'staff',
        toastKey: 'toast.unlockStaffAndTrophies',
        check: () => this.cafeStatus.servedEverCount >= 3 || this.economy.level >= 2,
      },
      {
        id: 'achievements',
        toastKey: null,
        check: () => this.cafeStatus.servedEverCount >= 3 || this.economy.level >= 2,
      },
      {
        id: 'rushHour',
        toastKey: 'toast.unlockLevel2Features',
        check: () => this.economy.level >= 2,
      },
      {
        id: 'avatar',
        toastKey: null,
        check: () => this.economy.level >= 2,
      },
      {
        id: 'daily',
        toastKey: 'toast.unlockDaily',
        check: () => this.economy.level >= 3,
      },
      {
        id: 'boosters',
        toastKey: 'toast.unlockBoosters',
        check: () => this.economy.level >= 4,
      },
    ];

    this.eventBus.on('customer:served', () => this.evaluateProgress(false));
    this.eventBus.on('economy:levelUp', () => this.evaluateProgress(false));
  }

  public isUnlocked(feature: UnlockableFeatureId): boolean {
    return this.unlocked.has(feature);
  }

  public evaluateProgress(silent = false): void {
    const newlyUnlocked: FeatureUnlockRule[] = [];
    for (const rule of this.rules) {
      if (!this.unlocked.has(rule.id) && rule.check()) {
        this.unlocked.add(rule.id);
        newlyUnlocked.push(rule);
      }
    }

    if (newlyUnlocked.length === 0) return;

    if (!silent) {
      this.audio.playMissionComplete();
    }

    for (const rule of newlyUnlocked) {
      this.eventBus.emit('feature:unlocked', { feature: rule.id });
      if (!silent && rule.toastKey) {
        this.eventBus.emit('ui:toast', {
          message: this.i18n.t(rule.toastKey),
          tone: 'success',
        });
      }
    }
  }

  public serialize(): UnlockableFeatureId[] {
    return Array.from(this.unlocked.values());
  }

  public hydrate(saved: UnlockableFeatureId[] | undefined): void {
    this.unlocked.clear();
    if (saved) {
      for (const id of saved) {
        this.unlocked.add(id);
      }
    }
    this.evaluateProgress(true);
  }
}
