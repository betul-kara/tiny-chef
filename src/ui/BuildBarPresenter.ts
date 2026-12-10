import { IEventBus } from '../core/interfaces/IEventBus';
import { IExpansionService } from '../core/interfaces/IFeatureServices';
import { IFurnitureRepository } from '../core/interfaces/IRepositories';
import { IBuildService, IEconomyService, ILocalizationService } from '../core/interfaces/IServices';
import { FurnitureDefinition } from '../core/types/DomainModels';

/**
 * Presents the bottom Build & Decorate dock, furniture/gem catalog, and Room Expansion button.
 */
export class BuildBarPresenter {
  private readonly toggleBtn: HTMLButtonElement;
  private readonly panelEl: HTMLElement;
  private readonly catalogEl: HTMLElement;
  private readonly expandBtn: HTMLButtonElement;
  private readonly rotateBtn: HTMLButtonElement;
  private readonly cancelBtn: HTMLButtonElement;

  private readonly buildService: IBuildService;
  private readonly expansionService: IExpansionService;
  private readonly furnitureRepo: IFurnitureRepository;
  private readonly economy: IEconomyService;
  private readonly i18n: ILocalizationService;
  private readonly eventBus: IEventBus;

  constructor(
    buildService: IBuildService,
    expansionService: IExpansionService,
    furnitureRepo: IFurnitureRepository,
    economy: IEconomyService,
    i18n: ILocalizationService,
    eventBus: IEventBus,
  ) {
    this.buildService = buildService;
    this.expansionService = expansionService;
    this.furnitureRepo = furnitureRepo;
    this.economy = economy;
    this.i18n = i18n;
    this.eventBus = eventBus;

    this.toggleBtn = document.getElementById('btn-build-toggle') as HTMLButtonElement;
    this.panelEl = document.getElementById('build-panel') as HTMLElement;
    this.catalogEl = document.getElementById('build-catalog') as HTMLElement;
    this.expandBtn = document.getElementById('btn-build-expand') as HTMLButtonElement;
    this.rotateBtn = document.getElementById('btn-build-rotate') as HTMLButtonElement;
    this.cancelBtn = document.getElementById('btn-build-cancel') as HTMLButtonElement;
  }

  public init(): void {
    this.toggleBtn.addEventListener('click', () => this.buildService.toggleBuildMode());
    this.expandBtn.addEventListener('click', () => {
      this.expansionService.tryExpand();
      this.render();
    });
    this.rotateBtn.addEventListener('click', () => this.buildService.rotatePreview());
    this.cancelBtn.addEventListener('click', () => {
      this.buildService.cancelSelection();
      this.render();
    });

    this.eventBus.on('build:modeChanged', () => this.render());
    this.eventBus.on('build:itemPlaced', () => this.render());
    this.eventBus.on('room:expanded', () => this.render());
    this.eventBus.on('economy:changed', () => this.render());
    this.eventBus.on('locale:changed', () => this.render());

    this.render();
  }

  private render(): void {
    const active = this.buildService.isBuildMode;
    this.toggleBtn.textContent = active
      ? `✅ ${this.i18n.t('hud.exitBuild')}`
      : `🛠️ ${this.i18n.t('hud.buildMode')}`;
    this.toggleBtn.classList.toggle('is-active', active);

    this.panelEl.hidden = !active;
    this.rotateBtn.textContent = `🔄 ${this.i18n.t('build.rotateHint')}`;
    this.cancelBtn.textContent = `✖ ${this.i18n.t('build.cancel')}`;
    this.renderExpandButton();

    if (active) {
      this.renderCatalog();
    }
  }

  private renderExpandButton(): void {
    const next = this.expansionService.getNextTier();
    if (!next) {
      this.expandBtn.textContent = `🏠 ${this.i18n.t('hud.expandMax')}`;
      this.expandBtn.disabled = true;
      return;
    }

    const sizeLabel = `${next.size}x${next.size}`;
    if (this.economy.level < next.requiredLevel) {
      this.expandBtn.textContent = `🔒 ${this.i18n.t('hud.expandLocked', {
        size: sizeLabel,
        level: next.requiredLevel,
      })}`;
      this.expandBtn.disabled = true;
    } else {
      this.expandBtn.textContent = `📐 ${this.i18n.t('hud.expandBtn', {
        size: sizeLabel,
        cost: next.cashCost,
      })}`;
      this.expandBtn.disabled = !this.economy.canAfford(next.cashCost);
    }
  }

  private renderCatalog(): void {
    this.catalogEl.replaceChildren();
    for (const def of this.furnitureRepo.getAll()) {
      this.catalogEl.appendChild(this.createCatalogButton(def));
    }
  }

  private createCatalogButton(def: FurnitureDefinition): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'catalog-item';
    if (this.buildService.selectedCatalogId === def.id) {
      btn.classList.add('is-selected');
    }

    const gemCost = def.gemCost ?? 0;
    btn.disabled = !this.economy.canAfford(def.cost, gemCost);

    const priceText = gemCost > 0 ? `💎 ${gemCost}` : `$${def.cost}`;
    const priceClass = gemCost > 0 ? 'catalog-price is-gem' : 'catalog-price';

    btn.innerHTML = `
      <span class="catalog-icon">${def.icon}</span>
      <span class="catalog-name">${this.i18n.t(def.nameKey)}</span>
      <span class="${priceClass}">${priceText}</span>
    `;

    btn.addEventListener('click', () => {
      this.buildService.selectCatalogItem(def.id);
      this.render();
    });
    return btn;
  }
}
