import { IEventBus } from '../core/interfaces/IEventBus';
import { IPlatformService, IRetentionService } from '../core/interfaces/IFeatureServices';
import { ILocalizationService } from '../core/interfaces/IServices';
import { DialogHelpers } from './DialogHelpers';

/**
 * Controls the 7-Day Daily Rewards modal and the Welcome Back Offline Earnings modal.
 */
export class RetentionModalPresenter {
  private readonly dailyDialog: HTMLDialogElement;
  private readonly dailyTitleEl: HTMLElement;
  private readonly dailyCloseBtn: HTMLButtonElement;
  private readonly dailyGridEl: HTMLElement;
  private readonly dailyClaimBtn: HTMLButtonElement;
  private readonly dailyOpenBtn: HTMLButtonElement;

  private readonly offlineDialog: HTMLDialogElement;
  private readonly offlineTitleEl: HTMLElement;
  private readonly offlineSummaryEl: HTMLElement;
  private readonly offlineAmountEl: HTMLElement;
  private readonly offlineClaimBtn: HTMLButtonElement;
  private readonly offlineDoubleBtn: HTMLButtonElement;

  private readonly retention: IRetentionService;
  private readonly platform: IPlatformService;
  private readonly i18n: ILocalizationService;
  private readonly eventBus: IEventBus;

  constructor(
    retention: IRetentionService,
    platform: IPlatformService,
    i18n: ILocalizationService,
    eventBus: IEventBus,
  ) {
    this.retention = retention;
    this.platform = platform;
    this.i18n = i18n;
    this.eventBus = eventBus;

    this.dailyDialog = document.getElementById('daily-dialog') as HTMLDialogElement;
    this.dailyTitleEl = document.getElementById('daily-dialog-title') as HTMLElement;
    this.dailyCloseBtn = document.getElementById('daily-close-btn') as HTMLButtonElement;
    this.dailyGridEl = document.getElementById('daily-grid') as HTMLElement;
    this.dailyClaimBtn = document.getElementById('btn-daily-claim') as HTMLButtonElement;
    this.dailyOpenBtn = document.getElementById('btn-daily') as HTMLButtonElement;

    this.offlineDialog = document.getElementById('offline-dialog') as HTMLDialogElement;
    this.offlineTitleEl = document.getElementById('offline-dialog-title') as HTMLElement;
    this.offlineSummaryEl = document.getElementById('offline-summary') as HTMLElement;
    this.offlineAmountEl = document.getElementById('offline-amount') as HTMLElement;
    this.offlineClaimBtn = document.getElementById('btn-offline-claim') as HTMLButtonElement;
    this.offlineDoubleBtn = document.getElementById('btn-offline-double') as HTMLButtonElement;
  }

  public init(): void {
    DialogHelpers.enhanceModal(this.dailyDialog, this.platform);
    DialogHelpers.enhanceModal(this.offlineDialog, this.platform);

    this.dailyOpenBtn.addEventListener('click', () => {
      this.renderDaily();
      DialogHelpers.openModal(this.dailyDialog, this.platform);
    });

    this.dailyClaimBtn.addEventListener('click', () => {
      if (this.retention.claimDailyReward()) {
        this.renderDaily();
        this.dailyDialog.close('claimed');
      }
    });

    this.offlineClaimBtn.addEventListener('click', async () => {
      if (await this.retention.claimOfflineEarnings(false)) {
        this.offlineDialog.close('claimed');
      }
    });

    this.offlineDoubleBtn.addEventListener('click', async () => {
      if (await this.retention.claimOfflineEarnings(true)) {
        this.offlineDialog.close('doubled');
      }
    });

    this.eventBus.on('retention:offlineReady', () => this.openOfflineModal());
    this.eventBus.on('retention:dailyUpdated', () => this.updateDailyDot());
    this.eventBus.on('locale:changed', () => {
      if (this.dailyDialog.open) this.renderDaily();
    });

    this.updateDailyDot();
    if (this.retention.pendingOffline) {
      this.openOfflineModal();
    }
  }

  private updateDailyDot(): void {
    this.dailyOpenBtn.classList.toggle('has-badge', this.retention.canClaimDaily());
  }

  private renderDaily(): void {
    this.dailyTitleEl.textContent = this.i18n.t('daily.modalTitle');
    this.dailyCloseBtn.textContent = this.i18n.t('recipe.close');
    this.dailyGridEl.replaceChildren();

    const streak = this.retention.getCurrentStreak();
    const activeIndex = streak % this.retention.getDailyRewards().length;

    for (const [idx, tier] of this.retention.getDailyRewards().entries()) {
      const card = document.createElement('div');
      card.className = 'daily-card';
      if (idx < activeIndex) card.classList.add('is-done');
      if (idx === activeIndex && this.retention.canClaimDaily()) card.classList.add('is-today');

      const cashLine = tier.cash > 0 ? `<span>💵 $${tier.cash}</span>` : '';
      card.innerHTML = `
        <strong>${this.i18n.t('daily.day', { day: tier.day })}</strong>
        ${cashLine}
        <span>💎 ${tier.gems}</span>
      `;
      this.dailyGridEl.appendChild(card);
    }

    const canClaim = this.retention.canClaimDaily();
    this.dailyClaimBtn.disabled = !canClaim;
    this.dailyClaimBtn.textContent = canClaim ? this.i18n.t('daily.claim') : this.i18n.t('daily.claimed');
    this.updateDailyDot();
  }

  private openOfflineModal(): void {
    const pending = this.retention.pendingOffline;
    if (!pending) return;

    this.offlineTitleEl.textContent = this.i18n.t('offline.modalTitle');
    this.offlineSummaryEl.textContent = this.i18n.t('offline.summary', { minutes: pending.awayMinutes });
    this.offlineAmountEl.textContent = `💵 $${pending.cashEarned}`;
    this.offlineClaimBtn.textContent = this.i18n.t('offline.claim', { cash: pending.cashEarned });
    this.offlineDoubleBtn.textContent = `🎬 ${this.i18n.t('offline.claimDouble', { cash: pending.cashEarned * 2 })}`;
    DialogHelpers.openModal(this.offlineDialog, this.platform);
  }
}
