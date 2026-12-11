import { IEventBus } from '../core/interfaces/IEventBus';
import { IAvatarService, IPlatformService } from '../core/interfaces/IFeatureServices';
import { IAvatarRepository } from '../core/interfaces/IRepositories';
import { IEconomyService, ILocalizationService } from '../core/interfaces/IServices';
import { AvatarItemDefinition, AvatarSlot } from '../core/types/DomainModels';
import { ChefAvatarRenderer } from '../rendering/ChefAvatarRenderer';
import { DialogHelpers } from './DialogHelpers';

const SLOTS: readonly { slot: AvatarSlot; icon: string; labelKey: string }[] = [
  { slot: 'hat', icon: '🎩', labelKey: 'avatar.slotHat' },
  { slot: 'hair', icon: '💇', labelKey: 'avatar.slotHair' },
  { slot: 'apron', icon: '👕', labelKey: 'avatar.slotApron' },
  { slot: 'skin', icon: '🎨', labelKey: 'avatar.slotSkin' },
];

/**
 * Interactive Dressing Room modal:
 * Left panel shows a live animated Chef preview + Female/Male switch;
 * Right panel shows categorized Wardrobe cards with clear 2D vector illustrations.
 */
export class AvatarModalPresenter {
  private readonly dialog: HTMLDialogElement;
  private readonly titleEl: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly previewCanvas: HTMLCanvasElement;
  private readonly femaleBtn: HTMLButtonElement;
  private readonly maleBtn: HTMLButtonElement;
  private readonly tabsEl: HTMLElement;
  private readonly contentEl: HTMLElement;
  private readonly openBtn: HTMLButtonElement;

  private activeSlot: AvatarSlot = 'hat';
  private previewRafId = 0;

  private readonly avatarService: IAvatarService;
  private readonly avatarRepo: IAvatarRepository;
  private readonly economy: IEconomyService;
  private readonly platform: IPlatformService;
  private readonly i18n: ILocalizationService;
  private readonly eventBus: IEventBus;

  constructor(
    avatarService: IAvatarService,
    avatarRepo: IAvatarRepository,
    economy: IEconomyService,
    platform: IPlatformService,
    i18n: ILocalizationService,
    eventBus: IEventBus,
  ) {
    this.avatarService = avatarService;
    this.avatarRepo = avatarRepo;
    this.economy = economy;
    this.platform = platform;
    this.i18n = i18n;
    this.eventBus = eventBus;

    this.dialog = document.getElementById('avatar-dialog') as HTMLDialogElement;
    this.titleEl = document.getElementById('avatar-dialog-title') as HTMLElement;
    this.closeBtn = document.getElementById('avatar-close-btn') as HTMLButtonElement;
    this.previewCanvas = document.getElementById('avatar-preview-canvas') as HTMLCanvasElement;
    this.femaleBtn = document.getElementById('btn-wardrobe-female') as HTMLButtonElement;
    this.maleBtn = document.getElementById('btn-wardrobe-male') as HTMLButtonElement;
    this.tabsEl = document.getElementById('avatar-slot-tabs') as HTMLElement;
    this.contentEl = document.getElementById('avatar-content') as HTMLElement;
    this.openBtn = document.getElementById('btn-avatar') as HTMLButtonElement;
  }

  public init(): void {
    DialogHelpers.enhanceModal(this.dialog, this.platform);
    this.openBtn.addEventListener('click', () => {
      this.render();
      DialogHelpers.openModal(this.dialog, this.platform);
      this.startPreviewAnimation();
    });
    this.dialog.addEventListener('close', () => this.stopPreviewAnimation());
    this.femaleBtn.addEventListener('click', () => this.avatarService.setGender('female'));
    this.maleBtn.addEventListener('click', () => this.avatarService.setGender('male'));

    this.eventBus.on('avatar:changed', () => {
      if (this.dialog.open) this.render();
    });
    this.eventBus.on('locale:changed', () => {
      if (this.dialog.open) this.render();
    });
  }

  private render(): void {
    this.titleEl.textContent = `🎩 ${this.i18n.t('avatar.modalTitle')}`;
    this.closeBtn.textContent = this.i18n.t('recipe.close');

    const loadout = this.avatarService.getLoadout();
    this.femaleBtn.textContent = `👩‍🍳 ${this.i18n.t('welcome.femaleChef')}`;
    this.maleBtn.textContent = `👨‍🍳 ${this.i18n.t('welcome.maleChef')}`;
    this.femaleBtn.classList.toggle('is-selected', loadout.gender === 'female');
    this.maleBtn.classList.toggle('is-selected', loadout.gender === 'male');

    this.renderTabs();
    this.renderItemGrid(loadout);
    this.drawPreviewFrame(performance.now() / 1000);
  }

  private renderTabs(): void {
    this.tabsEl.replaceChildren();
    for (const s of SLOTS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `mini-btn tab-btn${this.activeSlot === s.slot ? ' is-active' : ''}`;
      btn.textContent = `${s.icon} ${this.i18n.t(s.labelKey)}`;
      btn.addEventListener('click', () => {
        this.activeSlot = s.slot;
        this.render();
      });
      this.tabsEl.appendChild(btn);
    }
  }

  private renderItemGrid(loadout: ReturnType<IAvatarService['getLoadout']>): void {
    this.contentEl.replaceChildren();
    const row = document.createElement('div');
    row.className = 'avatar-row';

    for (const item of this.avatarRepo.getBySlot(this.activeSlot)) {
      const isEquipped =
        loadout.skinId === item.id ||
        loadout.hairId === item.id ||
        loadout.hatId === item.id ||
        loadout.apronId === item.id;
      row.appendChild(this.createAvatarCard(item, isEquipped));
    }
    this.contentEl.appendChild(row);
  }

  private createAvatarCard(item: AvatarItemDefinition, isEquipped: boolean): HTMLButtonElement {
    const unlocked = this.avatarService.isUnlocked(item.id);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `avatar-card${isEquipped ? ' is-equipped' : ''}`;
    btn.disabled = !unlocked && !this.economy.canAfford(item.cashCost, item.gemCost);

    const priceLabel = isEquipped
      ? `✅ ${this.i18n.t('avatar.equipped')}`
      : unlocked
        ? this.i18n.t('avatar.equip')
        : item.gemCost > 0
          ? `💎 ${item.gemCost}`
          : `$${item.cashCost}`;

    const preview = this.createItemPreviewCanvas(item);
    btn.innerHTML = `
      <span class="avatar-label">${this.i18n.t(item.nameKey)}</span>
      <span class="avatar-price">${priceLabel}</span>
    `;
    btn.prepend(preview);

    btn.addEventListener('click', () => this.avatarService.buyOrEquip(item.id));
    return btn;
  }

  private createItemPreviewCanvas(item: AvatarItemDefinition): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = 72;
    const cssH = 54;
    canvas.width = cssW * dpr;
    canvas.height = cssH * dpr;
    canvas.className = 'avatar-item-canvas';

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(dpr, dpr);
      ChefAvatarRenderer.drawWardrobeItemPreview(ctx, cssW, cssH, item);
    }
    return canvas;
  }

  private startPreviewAnimation(): void {
    this.stopPreviewAnimation();
    const tick = (nowMs: number): void => {
      if (!this.dialog.open) return;
      this.drawPreviewFrame(nowMs / 1000);
      this.previewRafId = window.requestAnimationFrame(tick);
    };
    this.previewRafId = window.requestAnimationFrame(tick);
  }

  private stopPreviewAnimation(): void {
    if (this.previewRafId) {
      window.cancelAnimationFrame(this.previewRafId);
      this.previewRafId = 0;
    }
  }

  private drawPreviewFrame(timeSec: number): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = 156;
    const cssH = 190;
    if (this.previewCanvas.width !== cssW * dpr) {
      this.previewCanvas.width = cssW * dpr;
      this.previewCanvas.height = cssH * dpr;
    }

    const ctx = this.previewCanvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    // Cozy studio backdrop & spotlight pedestal
    const bg = ctx.createRadialGradient(cssW * 0.5, cssH * 0.45, 10, cssW * 0.5, cssH * 0.45, 85);
    bg.addColorStop(0, '#fffbeb');
    bg.addColorStop(1, '#f3e3ce');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, cssW, cssH);

    ctx.fillStyle = '#d4a373';
    ctx.strokeStyle = '#8d5b34';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cssW * 0.5, cssH * 0.84, 48, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const bob = Math.sin(timeSec * 3.5) * 2.5;
    ChefAvatarRenderer.drawChef(
      ctx,
      cssW * 0.5,
      cssH * 0.82 + bob,
      2.2,
      this.avatarService.getLoadout(),
      this.avatarRepo,
      true,
    );
  }
}
