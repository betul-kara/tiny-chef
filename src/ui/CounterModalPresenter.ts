import { IBranchService } from '../core/interfaces/IBranchServices';
import { IEventBus } from '../core/interfaces/IEventBus';
import { IPlatformService } from '../core/interfaces/IFeatureServices';
import { IRecipeRepository } from '../core/interfaces/IRepositories';
import { IEconomyService, ILocalizationService } from '../core/interfaces/IServices';
import { ICookingService } from '../core/interfaces/ISimulationServices';
import { RecipeDefinition } from '../core/types/DomainModels';
import { DishIconRenderer } from '../rendering/DishIconRenderer';
import { DialogHelpers } from './DialogHelpers';

const STATION_ICONS: Record<string, string> = {
  espresso_machine: '☕',
  bakery_oven: '🥐',
  stove: '🍳',
};

/**
 * Native <dialog> modal letting the player dedicate any Serving Counter to a specific recipe
 * so orders, stocking, and kitchen variety stay crystal clear.
 */
export class CounterModalPresenter {
  private readonly dialog: HTMLDialogElement;
  private readonly titleEl: HTMLElement;
  private readonly hintEl: HTMLElement;
  private readonly listEl: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;

  private readonly recipeRepo: IRecipeRepository;
  private readonly cookingService: ICookingService;
  private readonly branchService: IBranchService;
  private readonly economy: IEconomyService;
  private readonly platform: IPlatformService;
  private readonly i18n: ILocalizationService;
  private readonly eventBus: IEventBus;

  private activeCounterId: string | null = null;

  constructor(
    recipeRepo: IRecipeRepository,
    cookingService: ICookingService,
    branchService: IBranchService,
    economy: IEconomyService,
    platform: IPlatformService,
    i18n: ILocalizationService,
    eventBus: IEventBus,
  ) {
    this.recipeRepo = recipeRepo;
    this.cookingService = cookingService;
    this.branchService = branchService;
    this.economy = economy;
    this.platform = platform;
    this.i18n = i18n;
    this.eventBus = eventBus;

    this.dialog = document.getElementById('counter-dialog') as HTMLDialogElement;
    this.titleEl = document.getElementById('counter-dialog-title') as HTMLElement;
    this.hintEl = document.getElementById('counter-dialog-hint') as HTMLElement;
    this.listEl = document.getElementById('counter-recipe-list') as HTMLElement;
    this.closeBtn = document.getElementById('counter-close-btn') as HTMLButtonElement;
  }

  public init(): void {
    DialogHelpers.enhanceModal(this.dialog, this.platform);
    this.dialog.addEventListener('close', () => {
      this.activeCounterId = null;
    });

    this.eventBus.on('ui:openCounterModal', ({ counterId }) => {
      this.activeCounterId = counterId;
      this.render();
      DialogHelpers.openModal(this.dialog, this.platform);
    });
    this.eventBus.on('assets:loaded', () => {
      if (this.dialog.open) this.render();
    });
    this.eventBus.on('locale:changed', () => {
      if (this.dialog.open) this.render();
    });
  }

  private render(): void {
    if (!this.activeCounterId) return;
    this.titleEl.textContent = `🍽️ ${this.i18n.t('counter.modalTitle')}`;
    this.hintEl.textContent = this.i18n.t('counter.modalHint');
    this.closeBtn.textContent = this.i18n.t('recipe.close');
    this.listEl.replaceChildren();

    const counter = this.cookingService.getCounter(this.activeCounterId);
    const currentAssignedId = counter?.assignedRecipeId ?? null;
    const assignedElsewhere = new Set(
      this.cookingService
        .getCounters()
        .filter((c) => c.furnitureId !== this.activeCounterId && c.assignedRecipeId)
        .map((c) => c.assignedRecipeId as string),
    );

    for (const recipe of this.recipeRepo.getByBranch(this.branchService.activeBranchId)) {
      this.listEl.appendChild(this.createCard(recipe, currentAssignedId, assignedElsewhere));
    }
  }

  private createCard(
    recipe: RecipeDefinition,
    currentAssignedId: string | null,
    assignedElsewhere: Set<string>,
  ): HTMLElement {
    const isUnlocked = recipe.unlockLevel <= this.economy.level;
    const isCurrent = currentAssignedId === recipe.id;
    const needsCounter = isUnlocked && !isCurrent && !assignedElsewhere.has(recipe.id);

    const card = document.createElement('button');
    card.type = 'button';
    card.className = `recipe-card${!isUnlocked ? ' is-locked' : ''}${isCurrent ? ' is-assigned' : ''}${needsCounter ? ' is-new' : ''}`;
    card.disabled = !isUnlocked;

    const statusBadge = isCurrent
      ? `<span class="recipe-new-badge is-active-tag">${this.i18n.t('counter.activeTag')}</span>`
      : needsCounter
        ? `<span class="recipe-new-badge is-warn-tag">${this.i18n.t('counter.needsTag')}</span>`
        : '';

    const ctaLabel = !isUnlocked
      ? `🔒 ${this.i18n.t('recipe.locked', { level: recipe.unlockLevel })}`
      : isCurrent
        ? `✅ ${this.i18n.t('counter.selected')}`
        : assignedElsewhere.has(recipe.id)
          ? `🍽️ ${this.i18n.t('counter.hasCounter')}`
          : this.i18n.t('counter.assignBtn');

    const canvas = this.createDishCanvas(recipe.id);
    const stationIcon = STATION_ICONS[recipe.station] ?? '🍳';

    card.innerHTML = `
      ${statusBadge}
      <span class="recipe-stars">${stationIcon}</span>
      <span class="recipe-name">${this.i18n.t(recipe.nameKey)}</span>
      <span class="recipe-profit">+$${recipe.sellPrice}</span>
      <span class="recipe-cta">${ctaLabel}</span>
    `;
    card.querySelector('.recipe-stars')?.after(canvas);

    card.addEventListener('click', () => {
      if (this.activeCounterId && this.cookingService.assignCounterRecipe(this.activeCounterId, recipe.id)) {
        this.dialog.close('assigned');
      }
    });

    return card;
  }

  private createDishCanvas(recipeId: string): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = 72;
    const cssH = 54;
    canvas.width = cssW * dpr;
    canvas.height = cssH * dpr;
    canvas.className = 'recipe-canvas';

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(dpr, dpr);
      DishIconRenderer.drawDish(ctx, recipeId, cssW * 0.5, cssH * 0.56, 1.85, true);
    }
    return canvas;
  }
}
