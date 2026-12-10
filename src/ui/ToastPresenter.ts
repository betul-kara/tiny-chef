import { IEventBus } from '../core/interfaces/IEventBus';
import { ToastPayload } from '../core/types/DomainModels';

const TOAST_LIFETIME_MS = 2200;
const MAX_VISIBLE_TOASTS = 2;
const DEDUPE_COOLDOWN_MS = 2800;

/**
 * Compact, deduplicated bottom-left toast presenter that never overlaps center hints or cafe tiles.
 */
export class ToastPresenter {
  private readonly container: HTMLElement;
  private readonly eventBus: IEventBus;
  private lastMessage = '';
  private lastShownAt = 0;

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
    const now = Date.now();
    if (payload.message === this.lastMessage && now - this.lastShownAt < DEDUPE_COOLDOWN_MS) {
      return;
    }
    this.lastMessage = payload.message;
    this.lastShownAt = now;

    while (this.container.children.length >= MAX_VISIBLE_TOASTS) {
      this.container.firstElementChild?.remove();
    }

    const item = document.createElement('div');
    item.className = `toast-item toast-${payload.tone}`;
    item.textContent = payload.message;
    this.container.appendChild(item);

    window.setTimeout(() => {
      item.classList.add('is-fading');
      window.setTimeout(() => item.remove(), 220);
    }, TOAST_LIFETIME_MS);
  }
}
