import { IBranchService } from '../core/interfaces/IBranchServices';
import { ICafeReputationService, IChefActorService } from '../core/interfaces/ICafeSoulServices';
import { IEventBus } from '../core/interfaces/IEventBus';
import { IPlatformService, IRecipeMasteryService } from '../core/interfaces/IFeatureServices';
import { IFurnitureRepository, IRecipeRepository } from '../core/interfaces/IRepositories';
import { IBuildService, IEconomyService, ILocalizationService } from '../core/interfaces/IServices';
import { ICookingService } from '../core/interfaces/ISimulationServices';
import { CookingStationType, RecipeDefinition } from '../core/types/DomainModels';
import { computeBatchNetProfit, computeDisplayedPlatePrice } from '../data/EconomyConfig';
import { DishIconRenderer } from '../rendering/DishIconRenderer';
import { DialogHelpers } from './DialogHelpers';

const STATION_TITLE_KEYS: Record<CookingStationType, string> = {
  espresso_machine: 'furniture.espressoMachine',
  bakery_oven: 'furniture.bakeryOven',
  stove: 'furniture.stove',
};

/**
 * Native <dialog> station-filtered recipe picker with crisp 2D vector dish canvases
 * and 1★–3★ Recipe Mastery stats.
 */
export class RecipeModalPresenter {
  private readonly dialog: HTMLDialogElement;
  private readonly titleEl: HTMLElement;
  private readonly listEl: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;

  private readonly recipeRepo: IRecipeRepository;
  private readonly furnitureRepo: IFurnitureRepository;
  private readonly cooking: ICookingService;
  private readonly buildService: IBuildService;
  private readonly chefActor: IChefActorService;
  private readonly branchService: IBranchService;
  private readonly mastery: IRecipeMasteryService;
  private readonly reputation: ICafeReputationService;
  private readonly economy: IEconomyService;
  private readonly platform: IPlatformService;
  private readonly i18n: ILocalizationService;
  private readonly eventBus: IEventBus;

  private activeStoveId: string | null = null;
  private activeStationType: CookingStationType = 'stove';

  constructor(
    recipeRepo: IRecipeRepository,
    furnitureRepo: IFurnitureRepository,
    cooking: ICookingService,
    buildService: IBuildService,
    chefActor: IChefActorService,
    branchService: IBranchService,
    mastery: IRecipeMasteryService,
    reputation: ICafeReputationService,
    economy: IEconomyService,
    platform: IPlatformService,
    i18n: ILocalizationService,
    eventBus: IEventBus,
  ) {
    this.recipeRepo = recipeRepo;
    this.furnitureRepo = furnitureRepo;
    this.cooking = cooking;
    this.buildService = buildService;
    this.chefActor = chefActor;
    this.branchService = branchService;
    this.mastery = mastery;
    this.reputation = reputation;
    this.economy = economy;
    this.platform = platform;
    this.i18n = i18n;
    this.eventBus = eventBus;

    this.dialog = document.getElementById('recipe-dialog') as HTMLDialogElement;
    this.titleEl = document.getElementById('recipe-dialog-title') as HTMLElement;
    this.listEl = document.getElementById('recipe-list') as HTMLElement;
    this.closeBtn = document.getElementById('recipe-close-btn') as HTMLButtonElement;
  }

  public init(): void {
    DialogHelpers.enhanceModal(this.dialog, this.platform);
    this.dialog.addEventListener('close', () => {
      this.activeStoveId = null;
    });

    this.eventBus.on('ui:openRecipeModal', ({ stoveId, stationType }) => {
      this.openForStove(stoveId, stationType);
    });
    this.eventBus.on('assets:loaded', () => {
      if (this.dialog.open) this.renderRecipes();
    });
    this.eventBus.on('locale:changed', () => {
      if (this.dialog.open) this.renderRecipes();
    });
  }

  private openForStove(stoveId: string, stationType: CookingStationType): void {
    this.activeStoveId = stoveId;
    this.activeStationType = stationType;
    this.renderRecipes();
    DialogHelpers.openModal(this.dialog, this.platform);
  }

  private renderRecipes(): void {
    const stationName = this.i18n.t(STATION_TITLE_KEYS[this.activeStationType]);
    this.titleEl.textContent = `${stationName} · ${this.i18n.t('recipe.modalTitle')}`;
    this.closeBtn.textContent = this.i18n.t('recipe.close');
    this.listEl.replaceChildren();

    const branchRecipes = this.recipeRepo
      .getByBranch(this.branchService.activeBranchId)
      .filter((r) => r.station === this.activeStationType);
    const unlockedCount = branchRecipes.filter((r) => r.unlockLevel <= this.economy.level).length;
    const ownedMachineCount = this.cooking
      .getStoves()
      .filter((s) => this.cooking.getStationType(s.furnitureId) === this.activeStationType).length;

    const existingTip = this.dialog.querySelector('.recipe-multi-tip');
    if (existingTip) existingTip.remove();

    if (unlockedCount >= 2 && ownedMachineCount === 1) {
      const tipBar = document.createElement('div');
      tipBar.className = 'recipe-multi-tip';
      const cost =
        this.buildService.getDynamicPurchaseCost(this.activeStationType) ||
        (this.furnitureRepo.getById(this.activeStationType)?.cost ?? 65);
      const copy = document.createElement('span');
      copy.textContent = `💡 ${this.i18n.t('recipe.multiStationTip', { count: unlockedCount, station: stationName })}`;
      const buyBtn = document.createElement('button');
      buyBtn.type = 'button';
      buyBtn.className = 'mini-btn confirm-mini-btn';
      buyBtn.textContent = `➕ ${this.i18n.t('recipe.addStationBtn', { station: stationName, cost })}`;
      buyBtn.disabled = !this.economy.canAfford(cost);
      buyBtn.addEventListener('click', () => {
        this.dialog.close();
        this.eventBus.emit('ui:openBuildCategory', { tab: 'kitchen', preselectId: this.activeStationType });
      });
      tipBar.append(copy, buyBtn);
      this.listEl.before(tipBar);
    }

    for (const recipe of branchRecipes) {
      this.listEl.appendChild(this.createRecipeCard(recipe));
    }
  }

  private createRecipeCard(recipe: RecipeDefinition): HTMLElement {
    const isUnlocked = recipe.unlockLevel <= this.economy.level;
    const isNew = isUnlocked && this.mastery.getCookCount(recipe.id) === 0;
    const stars = this.mastery.getStars(recipe.id);
    const starText = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    const effectiveTime = Math.max(2, Math.round(recipe.cookSeconds * this.mastery.getCookTimeMultiplier(recipe.id)));
    const profitInput = {
      basePrice: recipe.sellPrice,
      portions: recipe.portions,
      cookCost: recipe.cookCost,
      masteryBonus: Math.max(0, this.mastery.getSellPriceMultiplier(recipe.id) - 1),
      ambianceBonus: this.reputation.getAmbianceTipBonusPct() / 100,
      starBonus: this.reputation.getStarTipBonusPct() / 100,
    };
    const effectivePrice = computeDisplayedPlatePrice(profitInput);
    const netProfit = computeBatchNetProfit(profitInput);
    const stock = this.cooking.getTotalStockForRecipe(recipe.id);
    const hasCounterForRecipe =
      this.cooking.getAssignedRecipeIds().includes(recipe.id) || this.cooking.canAcceptRecipeOnCounters(recipe.id);
    const stockClass = stock > 0 ? 'is-ok' : hasCounterForRecipe ? 'is-warn' : 'is-muted';
    const stockText = hasCounterForRecipe
      ? `🍽️ ${this.i18n.t('recipe.stockCount', { count: stock })}`
      : `🍽️ ${this.i18n.t('counter.needsTag')}`;

    const card = document.createElement('button');
    card.type = 'button';
    card.className = `recipe-card${isUnlocked ? '' : ' is-locked'}${isNew ? ' is-new' : ''}`;
    card.disabled = !isUnlocked || !this.economy.canAfford(recipe.cookCost);

    const ctaLabel = !isUnlocked
      ? `🔒 ${this.i18n.t('recipe.locked', { level: recipe.unlockLevel })}`
      : recipe.cookCost === 0
        ? this.i18n.t('recipe.free')
        : this.i18n.t('recipe.cost', { cost: recipe.cookCost });

    const canvas = this.createDishCanvas(recipe.id);

    card.innerHTML = `
      ${isNew ? `<span class="recipe-new-badge">${this.i18n.t('recipe.newBadge')}</span>` : ''}
      <span class="recipe-stars">${starText}</span>
      <span class="recipe-name">${this.i18n.t(recipe.nameKey)}</span>
      ${isUnlocked ? `<span class="recipe-stock-pill ${stockClass}">${stockText}</span>` : ''}
      <span class="recipe-meta">
        ⏱ ${this.i18n.t('recipe.cookTime', { seconds: effectiveTime })} ·
        ${this.i18n.t('recipe.portions', { count: recipe.portions })}
      </span>
      <span class="recipe-profit">${this.i18n.t('recipe.profitSummary', { price: effectivePrice, net: netProfit })}</span>
      <span class="recipe-cta">${ctaLabel}</span>
    `;
    card.querySelector('.recipe-stars')?.after(canvas);

    card.addEventListener('click', () => {
      if (this.activeStoveId && this.chefActor.enqueueCook(this.activeStoveId, recipe.id)) {
        this.dialog.close('cooked');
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
