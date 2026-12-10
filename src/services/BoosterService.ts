import { IEventBus } from '../core/interfaces/IEventBus';
import { BoosterType, IBoosterService, IPlatformService } from '../core/interfaces/IFeatureServices';
import { IAudioService, ILocalizationService } from '../core/interfaces/IServices';

const BOOSTER_DURATION_SECONDS = 120;

export class BoosterService implements IBoosterService {
  private readonly timers: Record<BoosterType, number> = {
    cash2x: 0,
    speed: 0,
  };
  private pendingAd = false;

  private readonly platform: IPlatformService;
  private readonly eventBus: IEventBus;
  private readonly audio: IAudioService;
  private readonly i18n: ILocalizationService;

  constructor(
    platform: IPlatformService,
    eventBus: IEventBus,
    audio: IAudioService,
    i18n: ILocalizationService,
  ) {
    this.platform = platform;
    this.eventBus = eventBus;
    this.audio = audio;
    this.i18n = i18n;
  }

  public getRemainingSeconds(type: BoosterType): number {
    return Math.ceil(this.timers[type]);
  }

  public isActive(type: BoosterType): boolean {
    return this.timers[type] > 0;
  }

  public getCashMultiplier(): number {
    return this.isActive('cash2x') ? 2 : 1;
  }

  public getSpeedMultiplier(): number {
    return this.isActive('speed') ? 1.5 : 1;
  }

  public async activateViaAd(type: BoosterType): Promise<boolean> {
    if (this.pendingAd) return false;
    this.pendingAd = true;
    const rewarded = await this.platform.requestRewardedAd();
    this.pendingAd = false;

    if (!rewarded) return false;

    this.timers[type] = BOOSTER_DURATION_SECONDS;
    this.audio.playMissionComplete();
    const key = type === 'cash2x' ? 'toast.boostCashActive' : 'toast.boostSpeedActive';
    this.eventBus.emit('ui:toast', { message: this.i18n.t(key), tone: 'success' });
    this.eventBus.emit('booster:changed', undefined);
    return true;
  }

  public update(deltaSeconds: number): void {
    let changed = false;
    for (const key of ['cash2x', 'speed'] as const) {
      if (this.timers[key] > 0) {
        this.timers[key] = Math.max(0, this.timers[key] - deltaSeconds);
        changed = true;
      }
    }
    if (changed) {
      this.eventBus.emit('booster:changed', undefined);
    }
  }
}
