import { IEventBus } from '../core/interfaces/IEventBus';
import {
  DailyRewardTier,
  IPlatformService,
  IRetentionService,
  RetentionSaveData,
} from '../core/interfaces/IFeatureServices';
import { IAudioService, IEconomyService, ILocalizationService } from '../core/interfaces/IServices';
import { IStaffService } from '../core/interfaces/ISimulationServices';
import { OfflineEarningsPayload } from '../core/types/DomainModels';

// diamonds_primary 7-day rewards per EconomyConfig
const DAILY_REWARDS: readonly DailyRewardTier[] = [
  { day: 1, cash: 0, gems: 2 },
  { day: 2, cash: 0, gems: 3 },
  { day: 3, cash: 0, gems: 4 },
  { day: 4, cash: 0, gems: 5 },
  { day: 5, cash: 0, gems: 7 },
  { day: 6, cash: 0, gems: 10 },
  { day: 7, cash: 0, gems: 18 },
];

const MIN_OFFLINE_MINUTES = 2;
const MAX_OFFLINE_MINUTES = 480;

export class RetentionService implements IRetentionService {
  private _pendingOffline: OfflineEarningsPayload | null = null;
  private dailyStreak = 0;
  private lastClaimDate: string | null = null;
  private lastActiveAt = Date.now();

  private readonly economy: IEconomyService;
  private readonly staff: IStaffService;
  private readonly platform: IPlatformService;
  private readonly eventBus: IEventBus;
  private readonly audio: IAudioService;
  private readonly i18n: ILocalizationService;

  constructor(
    economy: IEconomyService,
    staff: IStaffService,
    platform: IPlatformService,
    eventBus: IEventBus,
    audio: IAudioService,
    i18n: ILocalizationService,
  ) {
    this.economy = economy;
    this.staff = staff;
    this.platform = platform;
    this.eventBus = eventBus;
    this.audio = audio;
    this.i18n = i18n;
  }

  public get pendingOffline(): OfflineEarningsPayload | null {
    return this._pendingOffline;
  }

  public getDailyRewards(): readonly DailyRewardTier[] {
    return DAILY_REWARDS;
  }

  public getCurrentStreak(): number {
    return this.dailyStreak;
  }

  public canClaimDaily(): boolean {
    return this.lastClaimDate !== this.todayIso();
  }

  public claimDailyReward(): boolean {
    if (!this.canClaimDaily()) return false;

    const index = this.dailyStreak % DAILY_REWARDS.length;
    const reward = DAILY_REWARDS[index];
    this.dailyStreak += 1;
    this.lastClaimDate = this.todayIso();

    this.economy.addCash(reward.cash, false);
    this.economy.addGems(reward.gems);
    this.audio.playMissionComplete();
    this.platform.happytime();

    this.eventBus.emit('ui:toast', {
      message:
        reward.cash > 0
          ? this.i18n.t('toast.dailyClaimed', { cash: reward.cash, gems: reward.gems })
          : this.i18n.t('toast.dailyClaimedGems', { gems: reward.gems }),
      tone: 'success',
    });
    this.eventBus.emit('retention:dailyUpdated', undefined);
    return true;
  }

  public evaluateOfflineEarnings(lastActiveAt: number): void {
    const elapsedMs = Date.now() - lastActiveAt;
    const awayMinutes = Math.floor(elapsedMs / 60000);
    if (awayMinutes < MIN_OFFLINE_MINUTES) return;

    const cappedMinutes = Math.min(awayMinutes, MAX_OFFLINE_MINUTES);
    const staffFactor = 1 + this.staff.getWaiters().length * 0.75 + (this.staff.chefSpeedLevel - 1) * 0.25;
    const ratePerMin = (2 + this.economy.level * 0.9) * staffFactor;
    const cashEarned = Math.max(10, Math.round(cappedMinutes * ratePerMin));

    this._pendingOffline = { awayMinutes: cappedMinutes, cashEarned };
    this.eventBus.emit('retention:offlineReady', this._pendingOffline);
  }

  public async claimOfflineEarnings(doubledViaAd: boolean): Promise<boolean> {
    if (!this._pendingOffline) return false;
    let multiplier = 1;
    if (doubledViaAd) {
      const ok = await this.platform.requestRewardedAd();
      if (!ok) return false;
      multiplier = 2;
    }

    const total = this._pendingOffline.cashEarned * multiplier;
    this._pendingOffline = null;
    this.economy.addCash(total, true);
    this.audio.playCash();
    this.eventBus.emit('ui:toast', {
      message: this.i18n.t('toast.offlineClaimed', { cash: total }),
      tone: 'success',
    });
    return true;
  }

  public serialize(): RetentionSaveData {
    this.lastActiveAt = Date.now();
    return {
      lastActiveAt: this.lastActiveAt,
      dailyStreak: this.dailyStreak,
      lastClaimDate: this.lastClaimDate,
    };
  }

  public hydrate(data: RetentionSaveData): void {
    this.dailyStreak = data.dailyStreak ?? 0;
    this.lastClaimDate = data.lastClaimDate ?? null;
    this.lastActiveAt = data.lastActiveAt ?? Date.now();
    this.evaluateOfflineEarnings(this.lastActiveAt);
    this.eventBus.emit('retention:dailyUpdated', undefined);
  }

  private todayIso(): string {
    return new Date().toISOString().slice(0, 10);
  }
}
