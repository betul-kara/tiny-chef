import { IEventBus } from '../core/interfaces/IEventBus';
import { IPlatformService } from '../core/interfaces/IFeatureServices';
import { IAchievementService } from '../core/interfaces/IPhase4Services';
import { ILocalizationService } from '../core/interfaces/IServices';
import { AchievementSnapshot } from '../core/types/DomainModels';
import { DialogHelpers } from './DialogHelpers';

export class AchievementsModalPresenter {
  private readonly dialog: HTMLDialogElement;
  private readonly titleEl: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly listEl: HTMLElement;
  private readonly openBtn: HTMLButtonElement;

  private readonly achievements: IAchievementService;
  private readonly platform: IPlatformService;
  private readonly i18n: ILocalizationService;
  private readonly eventBus: IEventBus;
  private hadClaimable = false;

  constructor(
    achievements: IAchievementService,
    platform: IPlatformService,
    i18n: ILocalizationService,
    eventBus: IEventBus,
  ) {
    this.achievements = achievements;
    this.platform = platform;
    this.i18n = i18n;
    this.eventBus = eventBus;

    this.dialog = document.getElementById('achievements-dialog') as HTMLDialogElement;
    this.titleEl = document.getElementById('achievements-dialog-title') as HTMLElement;
    this.closeBtn = document.getElementById('achievements-close-btn') as HTMLButtonElement;
    this.listEl = document.getElementById('achievements-list') as HTMLElement;
    this.openBtn = document.getElementById('btn-achievements') as HTMLButtonElement;
  }

  public init(): void {
    DialogHelpers.enhanceModal(this.dialog, this.platform);

    this.openBtn.addEventListener('click', () => {
      this.render();
      DialogHelpers.openModal(this.dialog, this.platform);
    });

    this.eventBus.on('achievements:updated', () => {
      const nowClaimable = this.achievements.hasClaimable();
      this.updateButtonBadge();
      if (nowClaimable && !this.hadClaimable && !this.openBtn.hidden) {
        this.eventBus.emit('ui:toast', {
          message: this.i18n.t('toast.trophyReady'),
          tone: 'success',
        });
        this.openBtn.classList.add('is-newly-unlocked');
        window.setTimeout(() => this.openBtn.classList.remove('is-newly-unlocked'), 5000);
      }
      this.hadClaimable = nowClaimable;
      if (this.dialog.open) this.render();
    });

    this.eventBus.on('locale:changed', () => {
      this.updateButtonBadge();
      if (this.dialog.open) this.render();
    });

    this.hadClaimable = this.achievements.hasClaimable();
    this.updateButtonBadge();
  }

  private updateButtonBadge(): void {
    this.openBtn.innerHTML = `<span>🏆</span><small>${this.i18n.t('hud.achievementsBtn')}</small>`;
    this.openBtn.classList.toggle('has-badge', this.achievements.hasClaimable());
  }

  private render(): void {
    this.titleEl.textContent = `🏆 ${this.i18n.t('ach.modalTitle')}`;
    this.closeBtn.textContent = this.i18n.t('recipe.close');
    this.listEl.replaceChildren();

    for (const snap of this.achievements.getSnapshots()) {
      this.listEl.appendChild(this.createRow(snap));
    }
  }

  private createRow(snap: AchievementSnapshot): HTMLElement {
    const { definition, progress, isCompleted, isClaimed } = snap;
    const row = document.createElement('div');
    row.className = `ach-row${isClaimed ? ' is-claimed' : ''}`;

    const pct = Math.min(100, Math.round((progress / definition.target) * 100));
    row.innerHTML = `
      <div class="ach-info">
        <span class="ach-icon">${definition.icon}</span>
        <div class="ach-meta">
          <strong>${this.i18n.t(definition.titleKey)}</strong>
          <p>${this.i18n.t(definition.descKey)} (${progress}/${definition.target})</p>
          <div class="ach-track"><div class="ach-fill" style="width:${pct}%"></div></div>
        </div>
      </div>
    `;

    const rewardLabel =
      definition.cashReward > 0
        ? `+$${definition.cashReward} +${definition.gemReward}💎`
        : `+${definition.gemReward} 💎`;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ach-claim-btn';
    if (isClaimed) {
      btn.textContent = `✅ ${this.i18n.t('ach.claimed')}`;
      btn.disabled = true;
    } else if (isCompleted) {
      btn.textContent = `${this.i18n.t('hud.claim')} ${rewardLabel}`;
      btn.addEventListener('click', () => this.achievements.claim(definition.id));
    } else {
      btn.textContent = rewardLabel;
      btn.disabled = true;
    }

    row.appendChild(btn);
    return row;
  }
}
