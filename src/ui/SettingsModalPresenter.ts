import { IEventBus } from '../core/interfaces/IEventBus';
import { IPlatformService } from '../core/interfaces/IFeatureServices';
import { IMusicService } from '../core/interfaces/IThemeAndMusic';
import { IAudioService, ILocalizationService } from '../core/interfaces/IServices';
import { DialogHelpers } from './DialogHelpers';

/**
 * Accessible native <dialog> Settings modal housing Sound, Music, Language,
 * and a 2-step safe Reset Progress control (keeping Reset off the main HUD).
 */
export class SettingsModalPresenter {
  private readonly dialog: HTMLDialogElement;
  private readonly titleEl: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly openBtn: HTMLButtonElement;
  private readonly soundBtn: HTMLButtonElement;
  private readonly musicBtn: HTMLButtonElement;
  private readonly langBtn: HTMLButtonElement;
  private readonly resetBtn: HTMLButtonElement;

  private readonly audio: IAudioService;
  private readonly music: IMusicService;
  private readonly i18n: ILocalizationService;
  private readonly platform: IPlatformService;
  private readonly eventBus: IEventBus;
  private readonly onReset: () => void;

  private resetArmed = false;

  constructor(
    audio: IAudioService,
    music: IMusicService,
    i18n: ILocalizationService,
    platform: IPlatformService,
    eventBus: IEventBus,
    onReset: () => void,
  ) {
    this.audio = audio;
    this.music = music;
    this.i18n = i18n;
    this.platform = platform;
    this.eventBus = eventBus;
    this.onReset = onReset;

    this.dialog = document.getElementById('settings-dialog') as HTMLDialogElement;
    this.titleEl = document.getElementById('settings-dialog-title') as HTMLElement;
    this.closeBtn = document.getElementById('settings-close-btn') as HTMLButtonElement;
    this.openBtn = document.getElementById('btn-settings') as HTMLButtonElement;
    this.soundBtn = document.getElementById('btn-settings-sound') as HTMLButtonElement;
    this.musicBtn = document.getElementById('btn-settings-music') as HTMLButtonElement;
    this.langBtn = document.getElementById('btn-settings-lang') as HTMLButtonElement;
    this.resetBtn = document.getElementById('btn-settings-reset') as HTMLButtonElement;
  }

  public init(): void {
    DialogHelpers.enhanceModal(this.dialog, this.platform);
    this.dialog.addEventListener('close', () => {
      this.resetArmed = false;
      this.render();
    });

    this.openBtn.addEventListener('click', () => {
      this.resetArmed = false;
      this.render();
      DialogHelpers.openModal(this.dialog, this.platform);
    });

    this.soundBtn.addEventListener('click', () => {
      this.audio.toggleMute();
      this.render();
    });

    this.musicBtn.addEventListener('click', () => {
      this.music.toggle();
      this.render();
    });

    this.langBtn.addEventListener('click', () => {
      const next = this.i18n.getLocale() === 'en' ? 'tr' : 'en';
      this.i18n.setLocale(next);
    });

    this.resetBtn.addEventListener('click', () => {
      if (!this.resetArmed) {
        this.resetArmed = true;
        this.render();
        return;
      }
      this.onReset();
    });

    this.eventBus.on('locale:changed', () => {
      if (this.dialog.open) this.render();
    });
  }

  private render(): void {
    this.titleEl.textContent = `⚙️ ${this.i18n.t('settings.modalTitle')}`;
    this.closeBtn.textContent = this.i18n.t('recipe.close');
    this.soundBtn.textContent = `${this.audio.isMuted() ? '🔇' : '🔊'} ${this.i18n.t('settings.sound')}: ${this.i18n.t(this.audio.isMuted() ? 'hud.soundOff' : 'hud.soundOn')}`;
    this.musicBtn.textContent = `${this.music.isEnabled() ? '🎵' : '🎵✕'} ${this.i18n.t('settings.music')}: ${this.i18n.t(this.music.isEnabled() ? 'hud.musicOn' : 'hud.musicOff')}`;
    this.langBtn.textContent = `🌐 ${this.i18n.t('settings.language')}: ${this.i18n.getLocale().toUpperCase()}`;
    this.resetBtn.textContent = this.resetArmed
      ? `⚠️ ${this.i18n.t('settings.resetConfirm')}`
      : `🗑️ ${this.i18n.t('settings.reset')}`;
    this.resetBtn.classList.toggle('is-armed', this.resetArmed);
  }
}
