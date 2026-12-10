import { IEventBus } from '../core/interfaces/IEventBus';
import { IRecipeRepository } from '../core/interfaces/IRepositories';
import { IEconomyService, ILocalizationService } from '../core/interfaces/IServices';
import { ICookingService } from '../core/interfaces/ISimulationServices';
import { RecipeDefinition } from '../core/types/DomainModels';

/**
 * Controls the native <dialog> recipe picker with accessible light-dismiss + Safari fallback.
 */
export class RecipeModalPresenter {
  private readonly dialog: HTMLDialogElement;
  private readonly titleEl: HTMLElement;
  private readonly listEl: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;

  private readonly recipeRepo: IRecipeRepository;
  private readonly cookingService: ICookingService;
  private readonly economy: IEconomyService;
  private readonly i18n: ILocalizationService;
  private readonly eventBus: IEventBus;

  private activeStoveId: string | null = null;

  constructor(
    recipeRepo: IRecipeRepository,
    cookingService: ICookingService,
    economy: IEconomyService,
    i18n: ILocalizationService,
    eventBus: IEventBus,
  ) {
    this.recipeRepo = recipeRepo;
    this.cookingService = cookingService;
    this.economy = economy;
    this.i18n = i18n;
    this.eventBus = eventBus;

    this.dialog = document.getElementById('recipe-dialog') as HTMLDialogElement;
    this.titleEl = document.getElementById('recipe-dialog-title') as HTMLElement;
    this.listEl = document.getElementById('recipe-list') as HTMLElement;
    this.closeBtn = document.getElementById('recipe-close-btn') as HTMLButtonElement;
  }

  public init(): void {
    this.installLightDismissFallback();
    this.dialog.addEventListener('close', () => {
      this.dialog.returnValue = '';
      this.activeStoveId = null;
    });

    this.eventBus.on('ui:openRecipeModal', ({ stoveId }) => {
      this.openForStove(stoveId);
    });
    this.eventBus.on('locale:changed', () => {
      if (this.dialog.open) this.renderRecipes();
    });
  }

  private openForStove(stoveId: string): void {
    this.activeStoveId = stoveId;
    this.renderRecipes();
    if (!this.dialog.open) {
      this.dialog.showModal();
    }
  }

  private renderRecipes(): void {
    this.titleEl.textContent = this.i18n.t('recipe.modalTitle');
    this.closeBtn.textContent = this.i18n.t('recipe.close');
    this.listEl.replaceChildren();

    for (const recipe of this.recipeRepo.getUnlocked(this.economy.level)) {
      this.listEl.appendChild(this.createRecipeCard(recipe));
    }
  }

  private createRecipeCard(recipe: RecipeDefinition): HTMLElement {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'recipe-card';
    card.disabled = !this.economy.canAfford(recipe.cookCost);

    const costLabel =
      recipe.cookCost === 0
        ? this.i18n.t('recipe.free')
        : this.i18n.t('recipe.cost', { cost: recipe.cookCost });

    card.innerHTML = `
      <span class="recipe-icon">${recipe.icon}</span>
      <span class="recipe-name">${this.i18n.t(recipe.nameKey)}</span>
      <span class="recipe-meta">
        ⏱ ${this.i18n.t('recipe.cookTime', { seconds: recipe.cookSeconds })} ·
        ${this.i18n.t('recipe.portions', { count: recipe.portions })}
      </span>
      <span class="recipe-profit">${this.i18n.t('recipe.profit', { price: recipe.sellPrice })}</span>
      <span class="recipe-cta">${costLabel}</span>
    `;

    card.addEventListener('click', () => {
      if (this.activeStoveId && this.cookingService.startCooking(this.activeStoveId, recipe.id)) {
        this.dialog.close('cooked');
      }
    });

    return card;
  }

  /**
   * Safari fallback for <dialog closedby="any"> per Modern Web Guidance.
   */
  private installLightDismissFallback(): void {
    if ('closedBy' in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent): boolean => {
      const r = this.dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    let pressedOutside = false;
    this.dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = isOutside(e);
    });
    this.dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && isOutside(e)) this.dialog.close();
    });
  }
}
