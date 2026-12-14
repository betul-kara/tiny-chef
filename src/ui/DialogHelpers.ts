import { IPlatformService } from '../core/interfaces/IFeatureServices';

const BACKDROP_DISMISS_GRACE_MS = 220;

/**
 * DRY helper for native <dialog closedby="any"> modals:
 * - Guards against same-gesture light-dismiss when opening from a canvas click
 * - Safari light-dismiss fallback (per Modern Web Guidance)
 * - Resets dialog.returnValue on close
 * - Tracks open modals centrally so GameLoop & platform gameplay state stay synchronized
 */
export class DialogHelpers {
  private static readonly openDialogs = new Set<HTMLDialogElement>();
  private static readonly stateListeners = new Set<() => void>();

  public static hasOpenModal(): boolean {
    for (const dialog of Array.from(this.openDialogs)) {
      if (!dialog.open || !dialog.isConnected) {
        this.openDialogs.delete(dialog);
      }
    }
    return this.openDialogs.size > 0;
  }

  public static onModalStateChange(listener: () => void): () => void {
    this.stateListeners.add(listener);
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  private static notifyStateChange(): void {
    for (const listener of this.stateListeners) {
      listener();
    }
  }

  public static enhanceModal(dialog: HTMLDialogElement, _platform?: IPlatformService): void {
    dialog.addEventListener('close', () => {
      dialog.returnValue = '';
      this.openDialogs.delete(dialog);
      this.notifyStateChange();
    });

    let armedBackdropPointerDown = false;
    dialog.addEventListener(
      'pointerdown',
      (e) => {
        armedBackdropPointerDown = e.target === dialog;
      },
      true,
    );

    dialog.addEventListener(
      'click',
      (e) => {
        if (e.target !== dialog) {
          armedBackdropPointerDown = false;
          return;
        }
        const openedAt = Number(dialog.dataset.openedAtMs ?? 0);
        const withinGrace = performance.now() - openedAt < BACKDROP_DISMISS_GRACE_MS;
        if (!armedBackdropPointerDown || withinGrace) {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
        armedBackdropPointerDown = false;
      },
      true,
    );

    if ('closedBy' in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent): boolean => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = isOutside(e);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && isOutside(e)) dialog.close();
    });
  }

  public static openModal(dialog: HTMLDialogElement, _platform?: IPlatformService): void {
    if (dialog.open) return;
    dialog.dataset.openedAtMs = String(performance.now());
    this.openDialogs.add(dialog);
    dialog.showModal();
    this.notifyStateChange();
  }
}
