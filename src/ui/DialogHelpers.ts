import { IPlatformService } from '../core/interfaces/IFeatureServices';

/**
 * DRY helper for native <dialog closedby="any"> modals:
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
    platform.gameplayStop();
    dialog.showModal();
  }
}
