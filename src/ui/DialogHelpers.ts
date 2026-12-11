import { IPlatformService } from '../core/interfaces/IFeatureServices';

const BACKDROP_DISMISS_GRACE_MS = 220;

/**
 * DRY helper for native <dialog closedby="any"> modals:
 * - Guards against same-gesture light-dismiss when opening from a canvas click
 * - Safari light-dismiss fallback (per Modern Web Guidance)
 * - Resets dialog.returnValue on close
 * - Notifies CrazyGames SDK gameplayStop / gameplayStart cleanly
 */
export class DialogHelpers {
  public static enhanceModal(dialog: HTMLDialogElement, platform: IPlatformService): void {
    dialog.addEventListener('close', () => {
      dialog.returnValue = '';
      platform.gameplayStart();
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

  public static openModal(dialog: HTMLDialogElement, platform: IPlatformService): void {
    if (dialog.open) return;
    dialog.dataset.openedAtMs = String(performance.now());
    platform.gameplayStop();
    dialog.showModal();
  }
}
