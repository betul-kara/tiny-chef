import { ICafeReputationService } from '../core/interfaces/ICafeSoulServices';
import { IEventBus } from '../core/interfaces/IEventBus';
import { IExpansionService } from '../core/interfaces/IFeatureServices';
import { IFurnitureRepository } from '../core/interfaces/IRepositories';
import { IBuildService, IEconomyService, IFurniturePreviewRenderer, ILocalizationService } from '../core/interfaces/IServices';
import { ISpriteLoader } from '../core/interfaces/ISpriteLoader';
import { IThemeRepository, IThemeService, RoomThemeDefinition } from '../core/interfaces/IThemeAndMusic';
import { IWallDecorRepository, IWallDecorService, WallDecorDefinition } from '../core/interfaces/IWallDecor';
import { DecorGroup, FurnitureDefinition } from '../core/types/DomainModels';
import { FurnitureCategory } from '../core/types/GameEnums';
import { GridPoint } from '../core/types/GridPoint';
import { IsoTileRenderer } from '../rendering/IsoTileRenderer';

type BuildTab = 'kitchen' | 'seating' | 'decor' | 'wallDecor' | 'wall' | 'floor' | 'door';
type DecorFilter = 'all' | DecorGroup;

const SEATING_ITEM_IDS = new Set(['table', 'dining_chair', 'cafe_sofa', 'armchair']);

const DECOR_SUBTABS: ReadonlyArray<{ id: DecorFilter; icon: string; labelKey: string }> = [
  { id: 'all', icon: '✨', labelKey: 'build.subAll' },
  { id: 'plants', icon: '🌿', labelKey: 'build.subPlants' },
  { id: 'rugs', icon: '🧶', labelKey: 'build.subRugs' },
  { id: 'cafeProps', icon: '📚', labelKey: 'build.subCafeProps' },
  { id: 'entertainment', icon: '🎵', labelKey: 'build.subEntertainment' },
];

/**
 * Presents the bottom Build & Decorate dock with explicitly separated
 * Kitchen, Seating (tables/chairs/sofas), Decor sub-categories (with Ambiance Bonuses),
 * Table Copy/Recolor actions, Wall/Floor/Door Themes, Storage, Sell, and Expansion.
 */
export class BuildBarPresenter {
  private readonly toggleBtn: HTMLButtonElement;
  private readonly panelEl: HTMLElement;
  private readonly decorSubtabsEl: HTMLElement;
  private readonly catalogEl: HTMLElement;
  private readonly expandBtn: HTMLButtonElement;
  private readonly moveColorsEl: HTMLElement;
  private readonly copyBtn: HTMLButtonElement;
  private readonly storeBtn: HTMLButtonElement;
  private readonly sellBtn: HTMLButtonElement;
  private readonly rotateBtn: HTMLButtonElement;
  private readonly confirmBtn: HTMLButtonElement;
  private readonly cancelBtn: HTMLButtonElement;
  private readonly tabKitchenBtn: HTMLButtonElement;
  private readonly tabSeatingBtn: HTMLButtonElement;
  private readonly tabDecorBtn: HTMLButtonElement;
  private readonly tabWallDecorBtn: HTMLButtonElement;
  private readonly tabWallBtn: HTMLButtonElement;
  private readonly tabFloorBtn: HTMLButtonElement;
  private readonly tabDoorBtn: HTMLButtonElement;
  private readonly pauseBannerEl: HTMLElement;
  private readonly ambiancePillEl: HTMLElement;

  private activeTab: BuildTab = 'kitchen';
  private activeDecorFilter: DecorFilter = 'all';

  private readonly buildService: IBuildService;
  private readonly expansionService: IExpansionService;
  private readonly furnitureRepo: IFurnitureRepository;
  private readonly previewRenderer: IFurniturePreviewRenderer;
  private readonly themeRepo: IThemeRepository;
  private readonly themeService: IThemeService;
  private readonly wallDecorRepo: IWallDecorRepository;
  private readonly wallDecorService: IWallDecorService;
  private readonly spriteLoader: ISpriteLoader;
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
    wallDecorRepo: IWallDecorRepository,
    wallDecorService: IWallDecorService,
    spriteLoader: ISpriteLoader,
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
    this.wallDecorRepo = wallDecorRepo;
    this.wallDecorService = wallDecorService;
    this.spriteLoader = spriteLoader;
    this.reputation = reputation;
    this.economy = economy;
    this.i18n = i18n;
    this.eventBus = eventBus;

    this.toggleBtn = document.getElementById('btn-build-toggle') as HTMLButtonElement;
    this.panelEl = document.getElementById('build-panel') as HTMLElement;
    this.decorSubtabsEl = document.getElementById('build-decor-subtabs') as HTMLElement;
    this.catalogEl = document.getElementById('build-catalog') as HTMLElement;
    this.expandBtn = document.getElementById('btn-build-expand') as HTMLButtonElement;
    this.moveColorsEl = document.getElementById('build-move-colors') as HTMLElement;
    this.copyBtn = document.getElementById('btn-build-copy') as HTMLButtonElement;
    this.storeBtn = document.getElementById('btn-build-store') as HTMLButtonElement;
    this.sellBtn = document.getElementById('btn-build-sell') as HTMLButtonElement;
    this.rotateBtn = document.getElementById('btn-build-rotate') as HTMLButtonElement;
    this.confirmBtn = document.getElementById('btn-build-confirm') as HTMLButtonElement;
    this.cancelBtn = document.getElementById('btn-build-cancel') as HTMLButtonElement;
    this.tabKitchenBtn = document.getElementById('tab-build-kitchen') as HTMLButtonElement;
    this.tabSeatingBtn = document.getElementById('tab-build-seating') as HTMLButtonElement;
    this.tabDecorBtn = document.getElementById('tab-build-decor') as HTMLButtonElement;
    this.tabWallDecorBtn = document.getElementById('tab-build-wall-decor') as HTMLButtonElement;
    this.tabWallBtn = document.getElementById('tab-build-wall') as HTMLButtonElement;
    this.tabFloorBtn = document.getElementById('tab-build-floor') as HTMLButtonElement;
    this.tabDoorBtn = document.getElementById('tab-build-door') as HTMLButtonElement;
    this.pauseBannerEl = document.getElementById('build-pause-banner') as HTMLElement;
    this.ambiancePillEl = document.getElementById('build-ambiance-pill') as HTMLElement;
  }

  public init(): void {
    this.toggleBtn.addEventListener('click', () => this.buildService.toggleBuildMode());
    this.expandBtn.addEventListener('click', () => {
      this.expansionService.tryExpand();
      this.render();
    });
    this.copyBtn.addEventListener('click', () => {
      this.buildService.startCopyingMovingTableGroup();
      this.render();
    });
    this.storeBtn.addEventListener('click', () => this.buildService.storeMovingItem());
    this.sellBtn.addEventListener('click', () => this.buildService.sellMovingItem());
    this.rotateBtn.addEventListener('click', () => this.buildService.rotatePreview());
    this.confirmBtn.addEventListener('click', () => {
      if (this.themeService.previewThemeId) {
        this.themeService.confirmPreviewTheme();
      }
      this.render();
    });
    this.cancelBtn.addEventListener('click', () => {
      this.themeService.setPreviewTheme(null);
      this.wallDecorService.selectWallDecor(null);
      this.buildService.cancelSelection();
      this.render();
    });

    this.tabKitchenBtn.addEventListener('click', () => this.switchTab('kitchen'));
    this.tabSeatingBtn.addEventListener('click', () => this.switchTab('seating'));
    this.tabDecorBtn.addEventListener('click', () => this.switchTab('decor'));
    this.tabWallDecorBtn.addEventListener('click', () => this.switchTab('wallDecor'));
    this.tabWallBtn.addEventListener('click', () => this.switchTab('wall'));
    this.tabFloorBtn.addEventListener('click', () => this.switchTab('floor'));
    this.tabDoorBtn.addEventListener('click', () => this.switchTab('door'));

    this.eventBus.on('ui:openBuildCategory', ({ tab, preselectId }) => {
      if (!this.buildService.isBuildMode) {
        this.buildService.toggleBuildMode();
      }
      this.activeTab = preselectId && SEATING_ITEM_IDS.has(preselectId) ? 'seating' : tab;
      if (this.activeTab === 'decor') {
        this.activeDecorFilter = 'all';
      }
      if (preselectId && (this.activeTab === 'kitchen' || this.activeTab === 'seating' || this.activeTab === 'decor')) {
        this.buildService.selectCatalogItem(preselectId);
      }
      this.render();
    });

    this.eventBus.on('build:modeChanged', ({ active }) => {
      if (!active) {
        this.themeService.setPreviewTheme(null);
        this.wallDecorService.selectWallDecor(null);
      }
      this.render();
    });
    this.eventBus.on('build:itemPlaced', () => this.render());
    this.eventBus.on('build:inventoryChanged', () => this.render());
    this.eventBus.on('theme:changed', () => this.render());
    this.eventBus.on('wallDecor:changed', () => this.render());
    this.eventBus.on('room:expanded', () => this.render());
    this.eventBus.on('economy:changed', () => this.render());
    this.eventBus.on('assets:loaded', () => {
      if (this.buildService.isBuildMode) this.render();
    });
    this.eventBus.on('locale:changed', () => this.render());

    this.render();
  }

  private switchTab(tab: BuildTab): void {
    this.activeTab = tab;
    this.themeService.setPreviewTheme(null);
    if (tab !== 'wallDecor') {
      this.wallDecorService.selectWallDecor(null);
    }
    if (tab !== 'kitchen' && tab !== 'seating' && tab !== 'decor') {
      this.buildService.cancelSelection();
    }
    this.render();
  }

  private isFurnitureTab(): boolean {
    return this.activeTab === 'kitchen' || this.activeTab === 'seating' || this.activeTab === 'decor';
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
    this.tabSeatingBtn.textContent = `🪑 ${this.i18n.t('build.tabSeating')}`;
    this.tabDecorBtn.textContent = `🪴 ${this.i18n.t('build.tabDecor')}`;
    this.tabWallDecorBtn.textContent = `🖼️ ${this.i18n.t('build.tabWallDecor')}`;
    this.tabWallBtn.textContent = `🎨 ${this.i18n.t('build.tabWalls')}`;
    this.tabFloorBtn.textContent = `🟫 ${this.i18n.t('build.tabFloors')}`;
    this.tabDoorBtn.textContent = `🚪 ${this.i18n.t('build.tabDoors')}`;
    this.tabKitchenBtn.classList.toggle('is-active', this.activeTab === 'kitchen');
    this.tabSeatingBtn.classList.toggle('is-active', this.activeTab === 'seating');
    this.tabDecorBtn.classList.toggle('is-active', this.activeTab === 'decor');
    this.tabWallDecorBtn.classList.toggle('is-active', this.activeTab === 'wallDecor');
    this.tabWallBtn.classList.toggle('is-active', this.activeTab === 'wall');
    this.tabFloorBtn.classList.toggle('is-active', this.activeTab === 'floor');
    this.tabDoorBtn.classList.toggle('is-active', this.activeTab === 'door');

    this.renderDecorSubtabs();
    this.renderExpandButton();

    if (active) {
      this.renderCatalog();
    }
  }

  private renderDecorSubtabs(): void {
    const show = this.activeTab === 'decor';
    this.decorSubtabsEl.hidden = !show;
    if (!show) return;

    this.decorSubtabsEl.replaceChildren();
    for (const sub of DECOR_SUBTABS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `subtab-btn${this.activeDecorFilter === sub.id ? ' is-active' : ''}`;
      btn.textContent = `${sub.icon} ${this.i18n.t(sub.labelKey)}`;
      btn.addEventListener('click', () => {
        this.activeDecorFilter = sub.id;
        this.render();
      });
      this.decorSubtabsEl.appendChild(btn);
    }
  }

  private renderMovingActions(): void {
    const movingId = this.buildService.movingInstanceId;
    const isMoving = Boolean(movingId) && this.isFurnitureTab();
    this.storeBtn.hidden = !isMoving;
    this.sellBtn.hidden = !isMoving;
    this.copyBtn.hidden = true;
    this.moveColorsEl.hidden = true;
    this.moveColorsEl.replaceChildren();
    if (!isMoving || !movingId) return;

    const refund = this.buildService.getSellRefund(movingId);
    const refundLabel = refund.gems > 0 ? `${refund.gems} 💎` : `$${refund.cash}`;
    this.storeBtn.textContent = `📦 ${this.i18n.t('build.store')}`;
    this.sellBtn.textContent = `💰 ${this.i18n.t('build.sell', { amount: refundLabel })}`;

    const movingPreview = this.buildService.getMovingGroupPreview(new GridPoint(0, 0))[0]?.item;
    const def = movingPreview ? this.furnitureRepo.getById(movingPreview.definitionId) : undefined;
    if (movingPreview && movingPreview.definitionId === 'table') {
      const copyCost = this.buildService.getCopyingGroupCost();
      this.copyBtn.hidden = false;
      this.copyBtn.textContent =
        copyCost > 0
          ? `📋 ${this.i18n.t('build.copySet', { cost: copyCost })}`
          : `📋 ${this.i18n.t('build.copyFree')}`;
      this.copyBtn.disabled = copyCost > 0 && !this.economy.canAfford(copyCost);
    }

    if (movingPreview && def?.colorVariants?.length) {
      const currentColor = movingPreview.colorVariant ?? def.colorVariants[0].id;
      this.moveColorsEl.hidden = false;
      const label = document.createElement('span');
      label.className = 'catalog-role';
      label.textContent = `🎨 ${this.i18n.t('avatar.colorLabel')}:`;
      this.moveColorsEl.appendChild(label);
      for (const variant of def.colorVariants) {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = `swatch-dot${currentColor === variant.id ? ' is-active' : ''}`;
        dot.style.background = variant.primaryHex;
        dot.title = this.i18n.t(variant.labelKey);
        dot.setAttribute('aria-label', this.i18n.t(variant.labelKey));
        dot.addEventListener('click', () => {
          this.buildService.recolorMovingItem(variant.id);
        });
        this.moveColorsEl.appendChild(dot);
      }
    }
  }

  private renderConfirmAndCancel(): void {
    const previewTheme = this.themeService.previewThemeId
      ? this.themeRepo.getById(this.themeService.previewThemeId)
      : undefined;

    this.confirmBtn.hidden = !previewTheme;
    if (previewTheme) {
      const priceStr = previewTheme.gemCost > 0 ? `💎 ${previewTheme.gemCost}` : `$${previewTheme.cashCost}`;
      this.confirmBtn.textContent = `✅ ${this.i18n.t('build.confirmBuy', { price: priceStr })}`;
      this.confirmBtn.disabled = !this.economy.canAfford(previewTheme.cashCost, previewTheme.gemCost);
    }

    this.cancelBtn.hidden =
      !this.isFurnitureTab() &&
      !previewTheme &&
      !this.wallDecorService.selectedWallDecorId &&
      !this.buildService.isCopyingGroup;
  }

  private renderExpandButton(): void {
    const next = this.expansionService.getNextTier();
    if (!next) {
      this.expandBtn.textContent = `🏠 ${this.i18n.t('hud.expandMax')}`;
      this.expandBtn.disabled = true;
      this.expandBtn.classList.remove('is-ready-cta');
      return;
    }

    const sizeLabel = next.isPatio ? `${next.size}x${next.size} ${this.i18n.t('hud.patioTag')}` : `${next.size}x${next.size}`;
    if (this.economy.level < next.requiredLevel) {
      this.expandBtn.textContent = `🔒 ${this.i18n.t('hud.expandLocked', {
        size: sizeLabel,
        level: next.requiredLevel,
      })}`;
      this.expandBtn.disabled = true;
      this.expandBtn.classList.remove('is-ready-cta');
    } else {
      const canExpand = this.economy.canAfford(next.cashCost);
      this.expandBtn.disabled = !canExpand;
      this.expandBtn.textContent = `📐 ${this.i18n.t('hud.expandBtn', {
        size: sizeLabel,
        cost: next.cashCost,
      })}`;
      this.expandBtn.classList.toggle('is-ready-cta', canExpand);
    }
  }

  private renderCatalog(): void {
    this.catalogEl.replaceChildren();
    if (this.activeTab === 'kitchen') {
      const items = this.furnitureRepo
        .getAll()
        .filter((d) => d.category !== FurnitureCategory.Decor && !SEATING_ITEM_IDS.has(d.id));
      for (const def of items) {
        this.catalogEl.appendChild(this.createFurnitureButton(def));
      }
      return;
    }

    if (this.activeTab === 'seating') {
      const items = this.furnitureRepo.getAll().filter((d) => SEATING_ITEM_IDS.has(d.id));
      for (const def of items) {
        this.catalogEl.appendChild(this.createFurnitureButton(def));
      }
      return;
    }

    if (this.activeTab === 'decor') {
      const items = this.furnitureRepo
        .getAll()
        .filter(
          (d) =>
            d.category === FurnitureCategory.Decor &&
            !SEATING_ITEM_IDS.has(d.id) &&
            (this.activeDecorFilter === 'all' || d.decorGroup === this.activeDecorFilter),
        );
      for (const def of items) {
        this.catalogEl.appendChild(this.createFurnitureButton(def));
      }
      return;
    }

    if (this.activeTab === 'wallDecor') {
      for (const decor of this.wallDecorRepo.getAll()) {
        this.catalogEl.appendChild(this.createWallDecorButton(decor));
      }
      return;
    }

    const loadout = this.themeService.getLoadout();
    for (const theme of this.themeRepo.getBySlot(this.activeTab)) {
      const isActive =
        loadout.wallId === theme.id ||
        loadout.floorId === theme.id ||
        (loadout.doorId ?? 'door_classic_walnut') === theme.id;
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
    const dynamicCost = this.buildService.getDynamicPurchaseCost(def.id);
    const canAfford = storedCount > 0 || this.economy.canAfford(dynamicCost, gemCost);
    btn.disabled = !canAfford;

    const priceText =
      storedCount > 0
        ? `📦 x${storedCount}`
        : gemCost > 0
          ? `💎 ${gemCost}`
          : `$${dynamicCost}`;
    const priceClass =
      storedCount > 0
        ? 'catalog-price is-stored'
        : gemCost > 0
          ? 'catalog-price is-gem'
          : 'catalog-price';

    const subtitleHtml = this.buildSubtitleHtml(def);

    const activeVariant =
      def.colorVariants?.length && this.buildService.selectedCatalogId === def.id
        ? (this.buildService.selectedColorVariant ?? def.colorVariants[0].id)
        : def.colorVariants?.[0]?.id;

    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.className = 'catalog-thumb';
    this.previewRenderer.renderThumbnail(thumbCanvas, def.id, activeVariant);

    btn.innerHTML = `
      <span class="catalog-name">${this.i18n.t(def.nameKey)}</span>
      ${subtitleHtml}
      <span class="${priceClass}">${priceText}</span>
    `;
    btn.prepend(thumbCanvas);

    if (def.colorVariants?.length) {
      const swatches = document.createElement('div');
      swatches.className = 'catalog-swatches';
      for (const variant of def.colorVariants) {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = `swatch-dot${activeVariant === variant.id ? ' is-active' : ''}`;
        dot.style.background = variant.primaryHex;
        dot.title = this.i18n.t(variant.labelKey);
        dot.setAttribute('aria-label', this.i18n.t(variant.labelKey));
        dot.addEventListener('click', (e) => {
          e.stopPropagation();
          this.themeService.setPreviewTheme(null);
          this.buildService.selectColorVariant(def.id, variant.id);
          this.render();
        });
        swatches.appendChild(dot);
      }
      const priceEl = btn.querySelector('.catalog-price');
      btn.insertBefore(swatches, priceEl);
    }

    btn.addEventListener('click', () => {
      this.themeService.setPreviewTheme(null);
      this.buildService.selectCatalogItem(def.id);
      this.render();
    });
    return btn;
  }

  private createWallDecorButton(def: WallDecorDefinition): HTMLButtonElement {
    const isSelected = this.wallDecorService.selectedWallDecorId === def.id;
    const isOwned = this.wallDecorService.isDecorBonusActive(def.id);
    const canAfford = this.economy.canAfford(def.cashCost, def.gemCost);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `catalog-item${isSelected ? ' is-selected' : ''}`;
    btn.disabled = !canAfford && !isSelected;

    const thumb = document.createElement('canvas');
    thumb.className = 'catalog-thumb';
    IsoTileRenderer.renderWallDecorThumbnail(thumb, def.id, this.spriteLoader.getWallDecorSprite(def.id));

    const bonusLabel = isOwned
      ? `✅ +${def.patienceBonusSec}s · +${def.tipBonusPct}%`
      : `+${def.patienceBonusSec}s ⏳ · +${def.tipBonusPct}% 💰`;
    const priceText = def.gemCost > 0 ? `💎 ${def.gemCost}` : `$${def.cashCost}`;
    const priceClass = def.gemCost > 0 ? 'catalog-price is-gem' : 'catalog-price';

    btn.innerHTML = `
      <span class="catalog-name">${this.i18n.t(def.nameKey)}</span>
      <span class="catalog-bonus${isOwned ? ' is-owned' : ''}">${bonusLabel}</span>
      <span class="${priceClass}">${priceText}</span>
    `;
    btn.prepend(thumb);

    btn.addEventListener('click', () => {
      this.themeService.setPreviewTheme(null);
      this.buildService.cancelSelection();
      this.wallDecorService.selectWallDecor(isSelected ? null : def.id);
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
