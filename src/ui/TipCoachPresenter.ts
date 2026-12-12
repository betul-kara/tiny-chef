import { ITipCoachService } from '../core/interfaces/ICafeSoulServices';
import { IEventBus } from '../core/interfaces/IEventBus';
import { IAudioService, ILocalizationService } from '../core/interfaces/IServices';

/**
 * Renders non-intrusive bottom-left Chef rule coach cards with one-click dismissal.
 */
export class TipCoachPresenter {
  private readonly cardEl: HTMLElement;
  private readonly iconEl: HTMLElement;
  private readonly tagEl: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly bodyEl: HTMLElement;
  private readonly dismissBtn: HTMLButtonElement;

  private readonly coachService: ITipCoachService;
  private readonly audio: IAudioService;
  private readonly i18n: ILocalizationService;
  private readonly eventBus: IEventBus;

  constructor(
    coachService: ITipCoachService,
    audio: IAudioService,
    i18n: ILocalizationService,
    eventBus: IEventBus,
  ) {
    this.coachService = coachService;
    this.audio = audio;
    this.i18n = i18n;
    this.eventBus = eventBus;

    this.cardEl = document.getElementById('coach-card') as HTMLElement;
    this.iconEl = document.getElementById('coach-icon') as HTMLElement;
    this.tagEl = document.getElementById('coach-tag') as HTMLElement;
    this.titleEl = document.getElementById('coach-title') as HTMLElement;
    this.bodyEl = document.getElementById('coach-body') as HTMLElement;
    this.dismissBtn = document.getElementById('btn-coach-dismiss') as HTMLButtonElement;
  }

  public init(): void {
    this.dismissBtn.addEventListener('click', () => {
      this.audio.playClick();
      this.coachService.dismissActiveTip();
    });

    this.eventBus.on('coach:changed', () => this.render());
    this.eventBus.on('locale:changed', () => this.render());
    this.render();
  }

  private render(): void {
    const tip = this.coachService.getActiveTip();
    this.cardEl.hidden = !tip;
    if (!tip) return;

    this.iconEl.textContent = tip.icon;
    this.tagEl.textContent = `💡 ${this.i18n.t('coach.headerTag')}`;
    this.titleEl.textContent = this.i18n.t(tip.titleKey);
    this.bodyEl.textContent = this.i18n.t(tip.bodyKey);
    this.dismissBtn.textContent = `${this.i18n.t('coach.gotIt')} ✓`;
  }
}
