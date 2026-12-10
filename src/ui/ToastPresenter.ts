import { IEventBus } from '../core/interfaces/IEventBus';
import { ToastPayload } from '../core/types/DomainModels';

const TOAST_LIFETIME_MS = 2600;

export class ToastPresenter {
  private readonly container: HTMLElement;
  private readonly eventBus: IEventBus;

  constructor(eventBus: IEventBus) {
    this.eventBus = eventBus;
    const el = document.getElementById('toast-container');
    if (!el) throw new Error('Missing #toast-container element');
    this.container = el;
  }

  public init(): void {
    this.eventBus.on('ui:toast', (payload) => this.show(payload));
  }

  private show(payload: ToastPayload): void {
    const item = document.createElement('div');
    item.className = `toast-item toast-${payload.tone}`;
    item.textContent = payload.message;
    this.container.appendChild(item);

    window.setTimeout(() => {
      item.classList.add('is-fading');
      window.setTimeout(() => item.remove(), 260);
    }, TOAST_LIFETIME_MS);
  }
}
