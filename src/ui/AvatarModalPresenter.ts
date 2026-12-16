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
  private readonly pausedTagEl: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly previewCanvas: HTMLCanvasElement;
  private readonly femaleBtn: HTMLButtonElement;
  private readonly maleBtn: HTMLButtonElement;
  private readonly tabsEl: HTMLElement;
  private readonly contentEl: HTMLElement;
  private readonly openBtn: HTMLButtonElement;
  private readonly confirmBarEl: HTMLElement;
  private readonly previewNameEl: HTMLElement;
  private readonly confirmBuyBtn: HTMLButtonElement;
  private readonly confirmCancelBtn: HTMLButtonElement;

  private activeSlot: AvatarSlot = 'hat';
  private previewItemId: string | null = null;
  private previewColor: string | null = null;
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
    this.pausedTagEl = document.getElementById('avatar-paused-tag') as HTMLElement;
    this.closeBtn = document.getElementById('avatar-close-btn') as HTMLButtonElement;
    this.previewCanvas = document.getElementById('avatar-preview-canvas') as HTMLCanvasElement;
    this.femaleBtn = document.getElementById('btn-wardrobe-female') as HTMLButtonElement;
    this.maleBtn = document.getElementById('btn-wardrobe-male') as HTMLButtonElement;
    this.tabsEl = document.getElementById('avatar-slot-tabs') as HTMLElement;
    this.contentEl = document.getElementById('avatar-content') as HTMLElement;
    this.openBtn = document.getElementById('btn-avatar') as HTMLButtonElement;
    this.confirmBarEl = document.getElementById('avatar-confirm-bar') as HTMLElement;
    this.previewNameEl = document.getElementById('avatar-preview-name') as HTMLElement;
    this.confirmBuyBtn = document.getElementById('btn-avatar-confirm') as HTMLButtonElement;
    this.confirmCancelBtn = document.getElementById('btn-avatar-cancel') as HTMLButtonElement;
  }

  public get isOpen(): boolean {
    return this.dialog.open;
  }

  public init(): void {
    DialogHelpers.enhanceModal(this.dialog, this.platform);
    this.openBtn.addEventListener('click', () => {
      this.previewItemId = null;
      this.previewColor = null;
      this.render();
      DialogHelpers.openModal(this.dialog, this.platform);
      this.startPreviewAnimation();
    });
    this.dialog.addEventListener('close', () => {
      this.previewItemId = null;
      this.previewColor = null;
      this.stopPreviewAnimation();
    });
    this.femaleBtn.addEventListener('click', () => this.avatarService.setGender('female'));
    this.maleBtn.addEventListener('click', () => this.avatarService.setGender('male'));
    this.confirmBuyBtn.addEventListener('click', () => {
      if (!this.previewItemId) return;
      const purchased = this.avatarService.buyOrEquip(this.previewItemId, this.previewColor ?? undefined);
      if (purchased) {
        this.previewItemId = null;
        this.previewColor = null;
        this.render();
      }
    });
    this.confirmCancelBtn.addEventListener('click', () => {
      this.previewItemId = null;
      this.previewColor = null;
      this.render();
    });

    this.eventBus.on('avatar:changed', () => {
      if (this.dialog.open) this.render();
    });
    this.eventBus.on('assets:loaded', () => {
      if (this.dialog.open) this.render();
    });
    this.eventBus.on('locale:changed', () => {
      if (this.dialog.open) this.render();
    });
  }

  private render(): void {
    this.titleEl.textContent = `🎩 ${this.i18n.t('avatar.modalTitle')}`;
    this.pausedTagEl.textContent = `⏸ ${this.i18n.t('avatar.pausedTag')}`;
    this.closeBtn.textContent = this.i18n.t('recipe.close');

    const loadout = this.avatarService.getLoadout();
    this.femaleBtn.textContent = `👩‍🍳 ${this.i18n.t('welcome.femaleChef')}`;
    this.maleBtn.textContent = `👨‍🍳 ${this.i18n.t('welcome.maleChef')}`;
    this.femaleBtn.classList.toggle('is-selected', loadout.gender === 'female');
    this.maleBtn.classList.toggle('is-selected', loadout.gender === 'male');

    this.renderTabs();
    this.renderItemGrid(loadout);
    this.renderConfirmBar();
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
        this.previewItemId = null;
        this.previewColor = null;
        this.render();
      });
      this.tabsEl.appendChild(btn);
    }
  }

  private renderItemGrid(loadout: ReturnType<IAvatarService['getLoadout']>): void {
    this.contentEl.replaceChildren();
    const palette = this.avatarRepo.getColorPalette(this.activeSlot);
    if (palette.length > 0 && this.activeSlot !== 'skin') {
      const slotName = this.activeSlot;
      const activeColor =
        this.previewColor ??
        (slotName === 'hair'
          ? loadout.hairColor ?? this.avatarRepo.getById(loadout.hairId)?.color
          : slotName === 'hat'
            ? loadout.hatColor ?? this.avatarRepo.getById(loadout.hatId)?.color
            : loadout.apronColor ?? this.avatarRepo.getById(loadout.apronId)?.color);

      const bar = document.createElement('div');
      bar.className = 'avatar-color-bar';
      const label = document.createElement('span');
      label.className = 'avatar-color-label';
      label.textContent = `🎨 ${this.i18n.t('avatar.colorLabel')}`;
      bar.appendChild(label);

      const dots = document.createElement('div');
      dots.className = 'avatar-color-dots';
      for (const hex of palette) {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = `avatar-swatch-dot${activeColor === hex ? ' is-active' : ''}`;
        dot.style.background = hex;
        dot.setAttribute('aria-label', hex);
        dot.addEventListener('click', () => {
          if (this.previewItemId) {
            this.previewColor = hex;
            this.render();
          } else {
            this.avatarService.setSlotColor(slotName, hex);
          }
        });
        dots.appendChild(dot);
      }
      bar.appendChild(dots);
      this.contentEl.appendChild(bar);
    }

    const row = document.createElement('div');
    row.className = 'avatar-row';

    for (const item of this.avatarRepo.getBySlot(this.activeSlot)) {
      const isEquipped =
        loadout.skinId === item.id ||
        loadout.hairId === item.id ||
        loadout.hatId === item.id ||
        loadout.apronId === item.id;
      const effectiveCardColor =
        isEquipped && this.activeSlot !== 'skin'
          ? (this.activeSlot === 'hair'
              ? loadout.hairColor
              : this.activeSlot === 'hat'
                ? loadout.hatColor
                : loadout.apronColor)
          : this.previewItemId === item.id
            ? (this.previewColor ?? undefined)
            : undefined;
      row.appendChild(this.createAvatarCard(item, isEquipped, effectiveCardColor));
    }
    this.contentEl.appendChild(row);
  }

  private createAvatarCard(item: AvatarItemDefinition, isEquipped: boolean, overrideColor?: string): HTMLButtonElement {
    const unlocked = this.avatarService.isUnlocked(item.id);
    const isPreviewing = this.previewItemId === item.id;
    const canAfford = this.economy.canAfford(item.cashCost, item.gemCost);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `avatar-card${isEquipped ? ' is-equipped' : ''}${isPreviewing ? ' is-previewing' : ''}${!unlocked && !canAfford ? ' is-unaffordable' : ''}`;

    const priceLabel = isEquipped
      ? `✅ ${this.i18n.t('avatar.equipped')}`
      : isPreviewing
        ? `👁️ ${this.i18n.t('build.previewing')}`
        : unlocked
          ? this.i18n.t('avatar.equip')
          : item.gemCost > 0
            ? `💎 ${item.gemCost}`
            : `$${item.cashCost}`;

    const preview = this.createItemPreviewCanvas(item, overrideColor);
    btn.innerHTML = `
      <span class="avatar-label">${this.i18n.t(item.nameKey)}</span>
      <span class="avatar-price">${priceLabel}</span>
    `;
    btn.prepend(preview);

    btn.addEventListener('click', () => {
      if (unlocked) {
        this.previewItemId = null;
        this.previewColor = null;
        this.avatarService.buyOrEquip(item.id);
        return;
      }
      this.previewItemId = item.id;
      this.previewColor = null;
      this.render();
    });
    return btn;
  }

  private renderConfirmBar(): void {
    const item = this.previewItemId ? this.avatarRepo.getById(this.previewItemId) : undefined;
    this.confirmBarEl.hidden = !item;
    if (!item) return;

    const priceStr = item.gemCost > 0 ? `💎 ${item.gemCost}` : `$${item.cashCost}`;
    this.previewNameEl.textContent = this.i18n.t(item.nameKey);
    this.confirmBuyBtn.textContent = `✅ ${this.i18n.t('build.confirmBuy', { price: priceStr })}`;
    this.confirmBuyBtn.disabled = !this.economy.canAfford(item.cashCost, item.gemCost);
    this.confirmCancelBtn.textContent = '✖';
  }

  private getEffectivePreviewLoadout() {
    const loadout = { ...this.avatarService.getLoadout() };
    const preview = this.previewItemId ? this.avatarRepo.getById(this.previewItemId) : undefined;
    if (!preview) return loadout;
    if (preview.slot === 'skin') loadout.skinId = preview.id;
    else if (preview.slot === 'hair') {
      loadout.hairId = preview.id;
      loadout.hairColor = this.previewColor ?? preview.color;
    } else if (preview.slot === 'hat') {
      loadout.hatId = preview.id;
      loadout.hatColor = this.previewColor ?? preview.color;
    } else if (preview.slot === 'apron') {
      loadout.apronId = preview.id;
      loadout.apronColor = this.previewColor ?? preview.color;
    }
    return loadout;
  }

  private createItemPreviewCanvas(item: AvatarItemDefinition, overrideColor?: string): HTMLCanvasElement {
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
      ChefAvatarRenderer.drawWardrobeItemPreview(ctx, cssW, cssH, item, overrideColor);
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
      cssH * 0.84 + bob,
      1.65,
      this.getEffectivePreviewLoadout(),
      this.avatarRepo,
      true,
    );
  }
}
