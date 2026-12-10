import { IEventBus } from '../core/interfaces/IEventBus';
import { ICafeStatusService } from '../core/interfaces/ICafeSoulServices';
import { IAudioService, ILocalizationService } from '../core/interfaces/IServices';

/**
 * Manages the cafe OPEN / CLOSED door sign and first-guest onboarding grace state.
 */
export class CafeStatusService implements ICafeStatusService {
  private _isOpen = true;
  private _servedEverCount = 0;

  private readonly eventBus: IEventBus;
  private readonly audio: IAudioService;
  private readonly i18n: ILocalizationService;

  constructor(eventBus: IEventBus, audio: IAudioService, i18n: ILocalizationService) {
    this.eventBus = eventBus;
    this.audio = audio;
    this.i18n = i18n;
  }

  public get isOpen(): boolean {
    return this._isOpen;
  }

  public get servedEverCount(): number {
    return this._servedEverCount;
  }

  public toggleOpen(): void {
    this.setOpen(!this._isOpen);
  }

  public setOpen(open: boolean): void {
    if (this._isOpen === open) return;
    this._isOpen = open;
    this.audio.playClick();
    this.eventBus.emit('cafe:statusChanged', { isOpen: this._isOpen });
    this.eventBus.emit('ui:toast', {
      message: this.i18n.t(this._isOpen ? 'toast.cafeOpened' : 'toast.cafeClosed'),
      tone: 'info',
    });
  }

  public recordServed(): void {
    this._servedEverCount += 1;
  }

  public serialize(): { isOpen: boolean; servedEverCount: number } {
    return { isOpen: this._isOpen, servedEverCount: this._servedEverCount };
  }

  public hydrate(data: { isOpen: boolean; servedEverCount: number }): void {
    this._isOpen = data.isOpen ?? true;
    this._servedEverCount = data.servedEverCount ?? 0;
    this.eventBus.emit('cafe:statusChanged', { isOpen: this._isOpen });
  }
}
