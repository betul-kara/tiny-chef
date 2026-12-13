import { ITipCoachService } from '../core/interfaces/ICafeSoulServices';
import { IEventBus } from '../core/interfaces/IEventBus';
import { IAudioService, ILocalizationService } from '../core/interfaces/IServices';

const CURVED_ARROW_SVG = `
  <svg class="coach-flow-arrow" viewBox="0 0 28 22" width="24" height="20" aria-hidden="true">
    <path d="M3 15 Q14 3 23 11" fill="none" stroke="#f59e0b" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M18 5 L25 12 L16 14" fill="none" stroke="#f59e0b" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>
`;

/**
 * Renders Royal-Match-style visual 3-step icon-flow cards (large icons + curved
 * golden arrows + 2–3 word labels) so rules scan at a glance without walls of text.
 */
export class TipCoachPresenter {
  private readonly cardEl: HTMLElement;
  private readonly iconEl: HTMLElement;
  private readonly tagEl: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly flowEl: HTMLElement;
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
    this.flowEl = document.getElementById('coach-flow') as HTMLElement;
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
    this.tagEl.textContent = this.i18n.t('coach.headerTag');
    this.titleEl.textContent = this.i18n.t(tip.titleKey);
    this.dismissBtn.textContent = `${this.i18n.t('coach.gotIt')} ✓`;

    this.flowEl.innerHTML = tip.steps
      .map((step, idx) => {
        const nodeHtml = `
          <div class="coach-flow-node">
            <span class="coach-flow-icon">${step.icon}</span>
            <span class="coach-flow-label">${this.i18n.t(step.labelKey)}</span>
          </div>
        `;
        return idx < tip.steps.length - 1 ? `${nodeHtml}${CURVED_ARROW_SVG}` : nodeHtml;
      })
      .join('');
  }
}
