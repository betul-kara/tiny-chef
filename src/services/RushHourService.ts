import { ECONOMY_CONFIG } from '../data/EconomyConfig';
import { IFeatureUnlockService } from '../core/interfaces/ICafeSoulServices';
import { IEventBus } from '../core/interfaces/IEventBus';
import { IPlatformService, IRushHourService } from '../core/interfaces/IFeatureServices';
import { IAudioService, ILocalizationService } from '../core/interfaces/IServices';

const CUSTOMERS_TO_TRIGGER = 8;
const RUSH_DURATION_SECONDS = 40;

export class RushHourService implements IRushHourService {
  private charge = 0;
  private _remainingSeconds = 0;
  private readonly featureUnlocks: IFeatureUnlockService;
  private readonly eventBus: IEventBus;
  private readonly audio: IAudioService;
  private readonly i18n: ILocalizationService;
  private readonly platform: IPlatformService;

  constructor(
    featureUnlocks: IFeatureUnlockService,
    eventBus: IEventBus,
    audio: IAudioService,
    i18n: ILocalizationService,
    platform: IPlatformService,
  ) {
    this.featureUnlocks = featureUnlocks;
    this.eventBus = eventBus;
    this.audio = audio;
    this.i18n = i18n;
    this.platform = platform;
  }

  public get isActive(): boolean {
    return this._remainingSeconds > 0;
  }

  public get remainingSeconds(): number {
    return this._remainingSeconds;
  }

  public get chargeRatio(): number {
    if (this.isActive) return this._remainingSeconds / RUSH_DURATION_SECONDS;
    return Math.min(1, this.charge / CUSTOMERS_TO_TRIGGER);
  }

  public get currentCharge(): number {
    return this.charge;
  }

  public get targetCharge(): number {
    return CUSTOMERS_TO_TRIGGER;
  }

  public getCashMultiplier(): number {
    return this.isActive ? 1 + ECONOMY_CONFIG.economyRules.rushHourBonus : 1;
  }

  public getSpawnSpeedMultiplier(): number {
    return this.isActive ? 1.75 : 1;
  }

  public registerCustomerServed(): void {
    if (this.isActive || !this.featureUnlocks.isUnlocked('rushHour')) return;
    this.charge += 1;
    if (this.charge >= CUSTOMERS_TO_TRIGGER) {
      this.charge = 0;
      this._remainingSeconds = RUSH_DURATION_SECONDS;
      this.audio.playMissionComplete();
      this.platform.happytime();
      this.eventBus.emit('ui:toast', { message: this.i18n.t('toast.rushStart'), tone: 'success' });
      this.eventBus.emit('vfx:burst', { col: 3, row: 3, kind: 'confetti' });
    }
    this.emitState();
  }

  public update(deltaSeconds: number): void {
    if (!this.isActive) return;
    this._remainingSeconds = Math.max(0, this._remainingSeconds - deltaSeconds);
    this.emitState();
  }

  private emitState(): void {
    this.eventBus.emit('rushHour:changed', {
      active: this.isActive,
      remainingSec: Math.ceil(this._remainingSeconds),
      chargeRatio: this.chargeRatio,
    });
  }
}
