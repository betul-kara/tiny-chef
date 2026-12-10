import { ICafeStatusService } from '../core/interfaces/ICafeSoulServices';
import { IEventBus } from '../core/interfaces/IEventBus';
import { IPlatformService } from '../core/interfaces/IFeatureServices';
import { ILocalizationService } from '../core/interfaces/IServices';
import { DialogHelpers } from './DialogHelpers';

/**
 * Controls the Goodgame-Cafe-style clickable Cafe Nameplate in the top HUD
 * and the native <dialog> rename modal.
 */
export class CafeNameModalPresenter {
  private readonly nameplateBtn: HTMLButtonElement;
  private readonly dialog: HTMLDialogElement;
  private readonly titleEl: HTMLElement;
  private readonly inputEl: HTMLInputElement;
  private readonly saveBtn: HTMLButtonElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly formEl: HTMLFormElement;

  private readonly cafeStatus: ICafeStatusService;
  private readonly platform: IPlatformService;
  private readonly i18n: ILocalizationService;
  private readonly eventBus: IEventBus;

  constructor(
    cafeStatus: ICafeStatusService,
    platform: IPlatformService,
    i18n: ILocalizationService,
    eventBus: IEventBus,
  ) {
    this.cafeStatus = cafeStatus;
    this.platform = platform;
    this.i18n = i18n;
    this.eventBus = eventBus;

    this.nameplateBtn = document.getElementById('btn-cafe-name') as HTMLButtonElement;
    this.dialog = document.getElementById('rename-dialog') as HTMLDialogElement;
    this.titleEl = document.getElementById('rename-dialog-title') as HTMLElement;
    this.inputEl = document.getElementById('cafe-name-input') as HTMLInputElement;
    this.saveBtn = document.getElementById('btn-rename-save') as HTMLButtonElement;
    this.closeBtn = document.getElementById('rename-close-btn') as HTMLButtonElement;
    this.formEl = document.getElementById('rename-form') as HTMLFormElement;
  }

  public init(): void {
    DialogHelpers.enhanceModal(this.dialog, this.platform);

    this.nameplateBtn.addEventListener('click', () => {
      this.renderDialogText();
      this.inputEl.value = this.cafeStatus.cafeName;
      DialogHelpers.openModal(this.dialog, this.platform);
      this.inputEl.select();
    });

    this.formEl.addEventListener('submit', (e) => {
      e.preventDefault();
      this.cafeStatus.setCafeName(this.inputEl.value);
      this.dialog.close('saved');
    });

    this.eventBus.on('cafe:nameChanged', () => this.renderNameplate());
    this.eventBus.on('locale:changed', () => {
      this.renderNameplate();
      if (this.dialog.open) this.renderDialogText();
    });

    this.renderNameplate();
  }

  private renderNameplate(): void {
    this.nameplateBtn.innerHTML = `<span class="nameplate-text">☕ ${this.escapeHtml(this.cafeStatus.cafeName)}</span><span class="nameplate-edit">✏️</span>`;
    this.nameplateBtn.title = this.i18n.t('rename.modalTitle');
  }

  private renderDialogText(): void {
    this.titleEl.textContent = `☕ ${this.i18n.t('rename.modalTitle')}`;
    this.inputEl.placeholder = this.i18n.t('rename.placeholder');
    this.saveBtn.textContent = this.i18n.t('rename.save');
    this.closeBtn.textContent = this.i18n.t('recipe.close');
  }

  private escapeHtml(raw: string): string {
    return raw.replace(/[&<>"']/g, (ch) => {
      const map: Record<string, string> = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      };
      return map[ch] ?? ch;
    });
  }
}
