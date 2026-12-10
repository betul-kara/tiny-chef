import { IEventBus } from '../core/interfaces/IEventBus';
import { IFurnitureRepository } from '../core/interfaces/IRepositories';
import { IBuildService, IEconomyService, ILocalizationService } from '../core/interfaces/IServices';
import { FurnitureDefinition } from '../core/types/DomainModels';

/**
 * Presents the bottom Build & Decorate dock and catalog selection buttons.
 */
export class BuildBarPresenter {
  private readonly toggleBtn: HTMLButtonElement;
  private readonly panelEl: HTMLElement;
  private readonly catalogEl: HTMLElement;
  private readonly rotateBtn: HTMLButtonElement;
  private readonly cancelBtn: HTMLButtonElement;

  private readonly buildService: IBuildService;
  private readonly furnitureRepo: IFurnitureRepository;
  private readonly economy: IEconomyService;
  private readonly i18n: ILocalizationService;
  private readonly eventBus: IEventBus;

  constructor(
    buildService: IBuildService,
    furnitureRepo: IFurnitureRepository,
    economy: IEconomyService,
    i18n: ILocalizationService,
    eventBus: IEventBus,
  ) {
    this.buildService = buildService;
    this.furnitureRepo = furnitureRepo;
    this.economy = economy;
    this.i18n = i18n;
    this.eventBus = eventBus;

    this.toggleBtn = document.getElementById('btn-build-toggle') as HTMLButtonElement;
    this.panelEl = document.getElementById('build-panel') as HTMLElement;
    this.catalogEl = document.getElementById('build-catalog') as HTMLElement;
    this.rotateBtn = document.getElementById('btn-build-rotate') as HTMLButtonElement;
    this.cancelBtn = document.getElementById('btn-build-cancel') as HTMLButtonElement;
  }

  public init(): void {
    this.toggleBtn.addEventListener('click', () => this.buildService.toggleBuildMode());
    this.rotateBtn.addEventListener('click', () => this.buildService.rotatePreview());
    this.cancelBtn.addEventListener('click', () => {
      this.buildService.cancelSelection();
      this.render();
    });

    this.eventBus.on('build:modeChanged', () => this.render());
    this.eventBus.on('build:itemPlaced', () => this.render());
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

    if (active) {
      this.renderCatalog();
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
    btn.disabled = !this.economy.canAfford(def.cost);

    btn.innerHTML = `
      <span class="catalog-icon">${def.icon}</span>
      <span class="catalog-name">${this.i18n.t(def.nameKey)}</span>
      <span class="catalog-price">$${def.cost}</span>
    `;

    btn.addEventListener('click', () => {
      this.buildService.selectCatalogItem(def.id);
      this.render();
    });
    return btn;
  }
}
