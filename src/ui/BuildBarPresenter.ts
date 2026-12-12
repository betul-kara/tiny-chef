import { ICafeReputationService } from '../core/interfaces/ICafeSoulServices';
import { IEventBus } from '../core/interfaces/IEventBus';
import { IExpansionService } from '../core/interfaces/IFeatureServices';
import { IFurnitureRepository } from '../core/interfaces/IRepositories';
import { IBuildService, IEconomyService, IFurniturePreviewRenderer, ILocalizationService } from '../core/interfaces/IServices';
import { IThemeRepository, IThemeService, RoomThemeDefinition } from '../core/interfaces/IThemeAndMusic';
import { FurnitureDefinition } from '../core/types/DomainModels';
import { FurnitureCategory } from '../core/types/GameEnums';

type BuildTab = 'kitchen' | 'decor' | 'wall' | 'floor';

/**
 * Presents the bottom Build & Decorate dock with explicitly separated
 * Kitchen & Service vs Decor (with Ambiance Bonuses) + Wall/Floor Themes, Storage, Sell, and Expansion.
 */
export class BuildBarPresenter {
  private readonly toggleBtn: HTMLButtonElement;
  private readonly panelEl: HTMLElement;
  private readonly catalogEl: HTMLElement;
  private readonly expandBtn: HTMLButtonElement;
  private readonly storeBtn: HTMLButtonElement;
  private readonly sellBtn: HTMLButtonElement;
  private readonly rotateBtn: HTMLButtonElement;
  private readonly confirmBtn: HTMLButtonElement;
  private readonly cancelBtn: HTMLButtonElement;
  private readonly tabKitchenBtn: HTMLButtonElement;
  private readonly tabDecorBtn: HTMLButtonElement;
  private readonly tabWallBtn: HTMLButtonElement;
  private readonly tabFloorBtn: HTMLButtonElement;
  private readonly pauseBannerEl: HTMLElement;
  private readonly ambiancePillEl: HTMLElement;

  private activeTab: BuildTab = 'kitchen';
  private confirmingExpand = false;

  private readonly buildService: IBuildService;
  private readonly expansionService: IExpansionService;
  private readonly furnitureRepo: IFurnitureRepository;
  private readonly previewRenderer: IFurniturePreviewRenderer;
  private readonly themeRepo: IThemeRepository;
  private readonly themeService: IThemeService;
  private readonly reputation: ICafeReputationService;
  private readonly economy: IEconomyService;
  private readonly i18n: ILocalizationService;
  private readonly eventBus: IEventBus;

  constructor(
    buildService: IBuildService,
    expansionService: IExpansionService,
    furnitureRepo: IFurnitureRepository,
    previewRenderer: IFurniturePreviewRenderer,
    themeRepo: IThemeRepository,
    themeService: IThemeService,
    reputation: ICafeReputationService,
    economy: IEconomyService,
    i18n: ILocalizationService,
    eventBus: IEventBus,
  ) {
    this.buildService = buildService;
    this.expansionService = expansionService;
    this.furnitureRepo = furnitureRepo;
    this.previewRenderer = previewRenderer;
    this.themeRepo = themeRepo;
    this.themeService = themeService;
    this.reputation = reputation;
    this.economy = economy;
    this.i18n = i18n;
    this.eventBus = eventBus;

    this.toggleBtn = document.getElementById('btn-build-toggle') as HTMLButtonElement;
    this.panelEl = document.getElementById('build-panel') as HTMLElement;
    this.catalogEl = document.getElementById('build-catalog') as HTMLElement;
    this.expandBtn = document.getElementById('btn-build-expand') as HTMLButtonElement;
    this.storeBtn = document.getElementById('btn-build-store') as HTMLButtonElement;
    this.sellBtn = document.getElementById('btn-build-sell') as HTMLButtonElement;
    this.rotateBtn = document.getElementById('btn-build-rotate') as HTMLButtonElement;
    this.confirmBtn = document.getElementById('btn-build-confirm') as HTMLButtonElement;
    this.cancelBtn = document.getElementById('btn-build-cancel') as HTMLButtonElement;
    this.tabKitchenBtn = document.getElementById('tab-build-kitchen') as HTMLButtonElement;
    this.tabDecorBtn = document.getElementById('tab-build-decor') as HTMLButtonElement;
    this.tabWallBtn = document.getElementById('tab-build-wall') as HTMLButtonElement;
    this.tabFloorBtn = document.getElementById('tab-build-floor') as HTMLButtonElement;
    this.pauseBannerEl = document.getElementById('build-pause-banner') as HTMLElement;
    this.ambiancePillEl = document.getElementById('build-ambiance-pill') as HTMLElement;
  }

  public init(): void {
    this.toggleBtn.addEventListener('click', () => this.buildService.toggleBuildMode());
    this.expandBtn.addEventListener('click', () => {
      if (!this.confirmingExpand) {
        this.confirmingExpand = true;
        this.render();
        return;
      }
      this.confirmingExpand = false;
      this.expansionService.tryExpand();
      this.render();
    });
    this.storeBtn.addEventListener('click', () => this.buildService.storeMovingItem());
    this.sellBtn.addEventListener('click', () => this.buildService.sellMovingItem());
    this.rotateBtn.addEventListener('click', () => this.buildService.rotatePreview());
    this.confirmBtn.addEventListener('click', () => {
      if (this.buildService.hasPendingPurchase) {
        this.buildService.confirmPendingPurchase();
      } else if (this.themeService.previewThemeId) {
        this.themeService.confirmPreviewTheme();
      }
      this.render();
    });
    this.cancelBtn.addEventListener('click', () => {
      this.confirmingExpand = false;
      this.themeService.setPreviewTheme(null);
      this.buildService.cancelSelection();
      this.render();
    });

    this.tabKitchenBtn.addEventListener('click', () => this.switchTab('kitchen'));
    this.tabDecorBtn.addEventListener('click', () => this.switchTab('decor'));
    this.tabWallBtn.addEventListener('click', () => this.switchTab('wall'));
    this.tabFloorBtn.addEventListener('click', () => this.switchTab('floor'));

    this.eventBus.on('ui:openBuildCategory', ({ tab, preselectId }) => {
      if (!this.buildService.isBuildMode) {
        this.buildService.toggleBuildMode();
      }
      this.activeTab = tab;
      if (preselectId && (tab === 'kitchen' || tab === 'decor')) {
        this.buildService.selectCatalogItem(preselectId);
      }
      this.render();
    });

    this.eventBus.on('build:modeChanged', ({ active }) => {
      if (!active) {
        this.confirmingExpand = false;
        this.themeService.setPreviewTheme(null);
      }
      this.render();
    });
    this.eventBus.on('build:itemPlaced', () => this.render());
    this.eventBus.on('build:inventoryChanged', () => this.render());
    this.eventBus.on('theme:changed', () => this.render());
    this.eventBus.on('room:expanded', () => this.render());
    this.eventBus.on('economy:changed', () => this.render());
    this.eventBus.on('locale:changed', () => this.render());

    this.render();
  }

  private switchTab(tab: BuildTab): void {
    this.activeTab = tab;
    this.confirmingExpand = false;
    this.themeService.setPreviewTheme(null);
    if (tab !== 'kitchen' && tab !== 'decor') {
      this.buildService.cancelSelection();
    }
    this.render();
  }

  private isFurnitureTab(): boolean {
    return this.activeTab === 'kitchen' || this.activeTab === 'decor';
  }

  private render(): void {
    const active = this.buildService.isBuildMode;
    const badge = this.toggleBtn.querySelector('.dock-pill-badge');
    this.toggleBtn.replaceChildren(
      document.createTextNode(active ? `✅ ${this.i18n.t('hud.exitBuild')}` : `🛠️ ${this.i18n.t('hud.buildMode')}`),
    );
    if (badge && !active) {
      this.toggleBtn.appendChild(badge);
    }
    this.toggleBtn.classList.toggle('is-active', active);

    this.panelEl.hidden = !active;
    this.pauseBannerEl.hidden = !active;
    if (active) {
      this.pauseBannerEl.textContent = `⏸ ${this.i18n.t('build.pauseBanner')}`;
    }

    const patience = Math.round(this.reputation.getPatienceBonusSeconds());
    const tipPct = Math.round(this.reputation.getAmbianceTipBonusPct());
    this.ambiancePillEl.textContent = `🌿 ${this.i18n.t('build.ambianceBadge', { patience, tip: tipPct })}`;

    this.rotateBtn.textContent = `🔄 ${this.i18n.t('build.rotateHint')}`;
    this.cancelBtn.textContent = `✖ ${this.i18n.t('build.cancel')}`;
    this.rotateBtn.hidden = !this.isFurnitureTab();
    this.renderConfirmAndCancel();

    this.renderMovingActions();

    this.tabKitchenBtn.textContent = `🍳 ${this.i18n.t('build.tabKitchen')}`;
    this.tabDecorBtn.textContent = `🪴 ${this.i18n.t('build.tabDecor')}`;
    this.tabWallBtn.textContent = `🎨 ${this.i18n.t('build.tabWalls')}`;
    this.tabFloorBtn.textContent = `🟫 ${this.i18n.t('build.tabFloors')}`;
    this.tabKitchenBtn.classList.toggle('is-active', this.activeTab === 'kitchen');
    this.tabDecorBtn.classList.toggle('is-active', this.activeTab === 'decor');
    this.tabWallBtn.classList.toggle('is-active', this.activeTab === 'wall');
    this.tabFloorBtn.classList.toggle('is-active', this.activeTab === 'floor');

    this.renderExpandButton();

    if (active) {
      this.renderCatalog();
    }
  }

  private renderMovingActions(): void {
    const movingId = this.buildService.movingInstanceId;
    const isMoving = Boolean(movingId) && this.isFurnitureTab();
    this.storeBtn.hidden = !isMoving;
    this.sellBtn.hidden = !isMoving;
    if (!isMoving || !movingId) return;

    const refund = this.buildService.getSellRefund(movingId);
    const refundLabel = refund.gems > 0 ? `${refund.gems} 💎` : `$${refund.cash}`;
    this.storeBtn.textContent = `📦 ${this.i18n.t('build.store')}`;
    this.sellBtn.textContent = `💰 ${this.i18n.t('build.sell', { amount: refundLabel })}`;
  }

  private renderConfirmAndCancel(): void {
    const hasPendingBuild = this.buildService.hasPendingPurchase;
    const previewTheme = this.themeService.previewThemeId
      ? this.themeRepo.getById(this.themeService.previewThemeId)
      : undefined;

    this.confirmBtn.hidden = !hasPendingBuild && !previewTheme;
    if (hasPendingBuild) {
      const cost = this.buildService.getPendingPurchaseCost();
      if (cost) {
        const label = cost.fromStorage
          ? this.i18n.t('build.confirmFree')
          : cost.gems > 0
            ? this.i18n.t('build.confirmBuy', { price: `💎 ${cost.gems}` })
            : this.i18n.t('build.confirmBuy', { price: `$${cost.cash}` });
        this.confirmBtn.textContent = `✅ ${label}`;
        this.confirmBtn.disabled = !cost.fromStorage && !this.economy.canAfford(cost.cash, cost.gems);
      }
    } else if (previewTheme) {
      const priceStr = previewTheme.gemCost > 0 ? `💎 ${previewTheme.gemCost}` : `$${previewTheme.cashCost}`;
      this.confirmBtn.textContent = `✅ ${this.i18n.t('build.confirmBuy', { price: priceStr })}`;
      this.confirmBtn.disabled = !this.economy.canAfford(previewTheme.cashCost, previewTheme.gemCost);
    }

    this.cancelBtn.hidden =
      !this.isFurnitureTab() && !previewTheme && !this.confirmingExpand;
  }

  private renderExpandButton(): void {
    const next = this.expansionService.getNextTier();
    if (!next) {
      this.expandBtn.textContent = `🏠 ${this.i18n.t('hud.expandMax')}`;
      this.expandBtn.disabled = true;
      this.expandBtn.classList.remove('is-ready-cta', 'is-confirming');
      return;
    }

    const sizeLabel = `${next.size}x${next.size}`;
    if (this.economy.level < next.requiredLevel) {
      this.confirmingExpand = false;
      this.expandBtn.textContent = `🔒 ${this.i18n.t('hud.expandLocked', {
        size: sizeLabel,
        level: next.requiredLevel,
      })}`;
      this.expandBtn.disabled = true;
      this.expandBtn.classList.remove('is-ready-cta', 'is-confirming');
    } else {
      const canExpand = this.economy.canAfford(next.cashCost);
      this.expandBtn.disabled = !canExpand;
      if (this.confirmingExpand && canExpand) {
        this.expandBtn.textContent = `✅ ${this.i18n.t('build.confirmExpand', {
          size: sizeLabel,
          cost: next.cashCost,
        })}`;
        this.expandBtn.classList.remove('is-ready-cta');
        this.expandBtn.classList.add('is-confirming');
      } else {
        this.expandBtn.textContent = `📐 ${this.i18n.t('hud.expandBtn', {
          size: sizeLabel,
          cost: next.cashCost,
        })}`;
        this.expandBtn.classList.remove('is-confirming');
        this.expandBtn.classList.toggle('is-ready-cta', canExpand);
      }
    }
  }

  private renderCatalog(): void {
    this.catalogEl.replaceChildren();
    if (this.activeTab === 'kitchen') {
      const items = this.furnitureRepo.getAll().filter((d) => d.category !== FurnitureCategory.Decor);
      for (const def of items) {
        this.catalogEl.appendChild(this.createFurnitureButton(def));
      }
      return;
    }

    if (this.activeTab === 'decor') {
      const items = this.furnitureRepo.getAll().filter((d) => d.category === FurnitureCategory.Decor);
      for (const def of items) {
        this.catalogEl.appendChild(this.createFurnitureButton(def));
      }
      return;
    }

    const loadout = this.themeService.getLoadout();
    for (const theme of this.themeRepo.getBySlot(this.activeTab)) {
      const isActive = loadout.wallId === theme.id || loadout.floorId === theme.id;
      this.catalogEl.appendChild(this.createThemeButton(theme, isActive));
    }
  }

  private createFurnitureButton(def: FurnitureDefinition): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'catalog-item';
    if (this.buildService.selectedCatalogId === def.id) {
      btn.classList.add('is-selected');
    }

    const storedCount = this.buildService.getInventoryCount(def.id);
    const gemCost = def.gemCost ?? 0;
    const canAfford = storedCount > 0 || this.economy.canAfford(def.cost, gemCost);
    btn.classList.toggle('is-unaffordable', !canAfford);

    const priceText =
      storedCount > 0
        ? `📦 x${storedCount}`
        : gemCost > 0
          ? `💎 ${gemCost}`
          : `$${def.cost}`;
    const priceClass =
      storedCount > 0
        ? 'catalog-price is-stored'
        : gemCost > 0
          ? 'catalog-price is-gem'
          : 'catalog-price';

    const subtitleHtml = this.buildSubtitleHtml(def);

    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.className = 'catalog-thumb';
    this.previewRenderer.renderThumbnail(thumbCanvas, def.id);

    btn.innerHTML = `
      <span class="catalog-name">${this.i18n.t(def.nameKey)}</span>
      ${subtitleHtml}
      <span class="${priceClass}">${priceText}</span>
    `;
    btn.prepend(thumbCanvas);

    btn.addEventListener('click', () => {
      this.confirmingExpand = false;
      this.themeService.setPreviewTheme(null);
      this.buildService.selectCatalogItem(def.id);
      this.render();
    });
    return btn;
  }

  private buildSubtitleHtml(def: FurnitureDefinition): string {
    if (def.category !== FurnitureCategory.Decor) {
      return def.roleKey ? `<span class="catalog-role">${this.i18n.t(def.roleKey)}</span>` : '';
    }
    const sec = def.patienceBonusSec ?? 0;
    const tip = def.tipBonusPct ?? 0;
    const isOwned = this.reputation.isDecorBonusActive(def.id);
    const label = isOwned
      ? `✅ +${sec}s · +${tip}%`
      : `+${sec}s ⏳ · +${tip}% 💰`;
    return `<span class="catalog-bonus${isOwned ? ' is-owned' : ''}">${label}</span>`;
  }

  private createThemeButton(theme: RoomThemeDefinition, isActive: boolean): HTMLButtonElement {
    const unlocked = this.themeService.isUnlocked(theme.id);
    const isPreviewing = this.themeService.previewThemeId === theme.id;
    const canAfford = unlocked || this.economy.canAfford(theme.cashCost, theme.gemCost);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `catalog-item${isActive || isPreviewing ? ' is-selected' : ''}${!canAfford ? ' is-unaffordable' : ''}`;

    const priceText = isPreviewing
      ? `👁️ ${this.i18n.t('build.previewing')}`
      : isActive
        ? `✅ ${this.i18n.t('avatar.equipped')}`
        : unlocked
          ? this.i18n.t('build.apply')
          : theme.gemCost > 0
            ? `💎 ${theme.gemCost}`
            : `$${theme.cashCost}`;
    const priceClass = theme.gemCost > 0 && !unlocked ? 'catalog-price is-gem' : 'catalog-price';

    btn.innerHTML = `
      <span class="theme-swatch" style="background:linear-gradient(135deg,${theme.primaryColor} 50%,${theme.secondaryColor} 50%)"></span>
      <span class="catalog-name">${this.i18n.t(theme.nameKey)}</span>
      <span class="${priceClass}">${priceText}</span>
    `;

    btn.addEventListener('click', () => {
      this.confirmingExpand = false;
      if (unlocked) {
        this.themeService.setPreviewTheme(null);
        this.themeService.buyOrApply(theme.id);
        return;
      }
      if (isPreviewing) {
        this.themeService.confirmPreviewTheme();
        return;
      }
      this.themeService.setPreviewTheme(theme.id);
    });
    return btn;
  }
}
