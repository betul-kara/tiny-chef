import { IEventBus } from '../core/interfaces/IEventBus';
import { IPlatformService } from '../core/interfaces/IFeatureServices';
import { ILocalizationService } from '../core/interfaces/IServices';
import { DialogHelpers } from './DialogHelpers';

interface GuideSection {
  readonly icon: string;
  readonly titleKey: string;
  readonly descKey: string;
}

const GUIDE_SECTIONS: readonly GuideSection[] = [
  { icon: '☕', titleKey: 'guide.loopTitle', descKey: 'guide.loopDesc' },
  { icon: '🍽️', titleKey: 'guide.counterTitle', descKey: 'guide.counterDesc' },
  { icon: '🪴', titleKey: 'guide.decorTitle', descKey: 'guide.decorDesc' },
  { icon: '🤵', titleKey: 'guide.staffTitle', descKey: 'guide.staffDesc' },
  { icon: '🔥', titleKey: 'guide.boostTitle', descKey: 'guide.boostDesc' },
];

/**
 * Illustrated Cafe Handbook modal opened via the top-right ❓ button
 * so players can review any core rule anytime without intrusive popups.
 */
export class GuideModalPresenter {
  private readonly dialog: HTMLDialogElement;
  private readonly titleEl: HTMLElement;
  private readonly listEl: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly openBtn: HTMLButtonElement;

  private readonly platform: IPlatformService;
  private readonly i18n: ILocalizationService;
  private readonly eventBus: IEventBus;

  constructor(platform: IPlatformService, i18n: ILocalizationService, eventBus: IEventBus) {
    this.platform = platform;
    this.i18n = i18n;
    this.eventBus = eventBus;

    this.dialog = document.getElementById('guide-dialog') as HTMLDialogElement;
    this.titleEl = document.getElementById('guide-dialog-title') as HTMLElement;
    this.listEl = document.getElementById('guide-list') as HTMLElement;
    this.closeBtn = document.getElementById('guide-close-btn') as HTMLButtonElement;
    this.openBtn = document.getElementById('btn-guide') as HTMLButtonElement;
  }

  public init(): void {
    DialogHelpers.enhanceModal(this.dialog, this.platform);
    this.openBtn.addEventListener('click', () => {
      this.render();
      DialogHelpers.openModal(this.dialog, this.platform);
    });
    this.eventBus.on('locale:changed', () => {
      if (this.dialog.open) this.render();
    });
  }

  private render(): void {
    this.titleEl.textContent = `📖 ${this.i18n.t('guide.modalTitle')}`;
    this.closeBtn.textContent = this.i18n.t('recipe.close');
    this.listEl.replaceChildren();

    for (const sec of GUIDE_SECTIONS) {
      const card = document.createElement('div');
      card.className = 'guide-card';
      card.innerHTML = `
        <span class="guide-card-icon">${sec.icon}</span>
        <div class="guide-card-copy">
          <strong>${this.i18n.t(sec.titleKey)}</strong>
          <p>${this.i18n.t(sec.descKey)}</p>
        </div>
      `;
      this.listEl.appendChild(card);
    }
  }
}
