import { IEventBus } from '../core/interfaces/IEventBus';
import { CafeStatusSaveData, ICafeStatusService } from '../core/interfaces/ICafeSoulServices';
import { IAudioService, ILocalizationService } from '../core/interfaces/IServices';

const DEFAULT_CAFE_NAME = 'Tiny Chef';
const MAX_NAME_LENGTH = 20;

/**
 * Manages the cafe OPEN / CLOSED door sign, custom player-chosen cafe name,
 * and first-guest onboarding grace state.
 */
export class CafeStatusService implements ICafeStatusService {
  private _isOpen = false;
  private _servedEverCount = 0;
  private _cafeName = DEFAULT_CAFE_NAME;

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

  public get cafeName(): string {
    return this._cafeName;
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

  public setCafeName(raw: string): void {
    const cleaned = raw.trim().slice(0, MAX_NAME_LENGTH);
    const next = cleaned.length > 0 ? cleaned : DEFAULT_CAFE_NAME;
    this._cafeName = next;
    this.audio.playMissionComplete();
    this.eventBus.emit('cafe:nameChanged', { cafeName: next });
    this.eventBus.emit('ui:toast', {
      message: this.i18n.t('toast.cafeRenamed', { name: next }),
      tone: 'success',
    });
  }

  public recordServed(): void {
    this._servedEverCount += 1;
  }

  public serialize(): CafeStatusSaveData {
    return {
      isOpen: this._isOpen,
      servedEverCount: this._servedEverCount,
      cafeName: this._cafeName,
    };
  }

  public hydrate(data: CafeStatusSaveData): void {
    this._isOpen = data.isOpen ?? true;
    this._servedEverCount = data.servedEverCount ?? 0;
    this._cafeName = data.cafeName && data.cafeName.trim().length > 0 ? data.cafeName : DEFAULT_CAFE_NAME;
    this.eventBus.emit('cafe:statusChanged', { isOpen: this._isOpen });
    this.eventBus.emit('cafe:nameChanged', { cafeName: this._cafeName });
  }
}
