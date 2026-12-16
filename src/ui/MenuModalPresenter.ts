import { IBranchService } from '../core/interfaces/IBranchServices';
import { ICafeReputationService, IChefActorService } from '../core/interfaces/ICafeSoulServices';
import { IEventBus } from '../core/interfaces/IEventBus';
import { IPlatformService, IRecipeMasteryService } from '../core/interfaces/IFeatureServices';
import { IFurnitureRepository, IRecipeRepository } from '../core/interfaces/IRepositories';
import { IBuildService, IEconomyService, ILocalizationService } from '../core/interfaces/IServices';
import { ICookingService } from '../core/interfaces/ISimulationServices';
import { CookingStationType, RecipeDefinition } from '../core/types/DomainModels';
import { StoveState } from '../core/types/GameEnums';
import { computeBatchNetProfit, computeDisplayedPlatePrice } from '../data/EconomyConfig';
import { DishIconRenderer } from '../rendering/DishIconRenderer';
import { DialogHelpers } from './DialogHelpers';

const STATION_ICONS: Record<CookingStationType, string> = {
  espresso_machine: '☕',
  bakery_oven: '🥐',
  stove: '🍳',
};

const STATION_NAME_KEYS: Record<CookingStationType, string> = {
  espresso_machine: 'furniture.espressoMachine',
  bakery_oven: 'furniture.bakeryOven',
  stove: 'furniture.stove',
};

/**
 * Unified visual Cafe Menu & Kitchen Readiness board:
 * shows every dish with vector icon, counter stock, required machine readiness,
 * and a 1-click CTA to cook on an idle machine or buy the missing station/counter.
 */
export class MenuModalPresenter {
  private readonly openBtn: HTMLButtonElement;
  private readonly alertBadgeEl: HTMLElement;
  private readonly dialog: HTMLDialogElement;
  private readonly titleEl: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly gridEl: HTMLElement;

  private readonly recipeRepo: IRecipeRepository;
  private readonly furnitureRepo: IFurnitureRepository;
  private readonly cooking: ICookingService;
  private readonly branchService: IBranchService;
  private readonly mastery: IRecipeMasteryService;
  private readonly reputation: ICafeReputationService;
  private readonly economy: IEconomyService;
  private readonly chefActor: IChefActorService;
  private readonly buildService: IBuildService;
  private readonly platform: IPlatformService;
  private readonly i18n: ILocalizationService;
  private readonly eventBus: IEventBus;

  constructor(
    recipeRepo: IRecipeRepository,
    furnitureRepo: IFurnitureRepository,
    cooking: ICookingService,
    branchService: IBranchService,
    mastery: IRecipeMasteryService,
    reputation: ICafeReputationService,
    economy: IEconomyService,
    chefActor: IChefActorService,
    buildService: IBuildService,
    platform: IPlatformService,
    i18n: ILocalizationService,
    eventBus: IEventBus,
  ) {
    this.recipeRepo = recipeRepo;
    this.furnitureRepo = furnitureRepo;
    this.cooking = cooking;
    this.branchService = branchService;
    this.mastery = mastery;
    this.reputation = reputation;
    this.economy = economy;
    this.chefActor = chefActor;
    this.buildService = buildService;
    this.platform = platform;
    this.i18n = i18n;
    this.eventBus = eventBus;

    this.openBtn = document.getElementById('btn-menu-open') as HTMLButtonElement;
    this.alertBadgeEl = document.getElementById('menu-alert-badge') as HTMLElement;
    this.dialog = document.getElementById('menu-dialog') as HTMLDialogElement;
    this.titleEl = document.getElementById('menu-dialog-title') as HTMLElement;
    this.closeBtn = document.getElementById('menu-close-btn') as HTMLButtonElement;
    this.gridEl = document.getElementById('menu-grid') as HTMLElement;
  }

  public init(): void {
    DialogHelpers.enhanceModal(this.dialog, this.platform);
    this.openBtn.addEventListener('click', () => {
      this.renderModal();
      DialogHelpers.openModal(this.dialog, this.platform);
    });

    const refresh = (): void => {
      this.renderButton();
      if (this.dialog.open) this.renderModal();
    };

    this.eventBus.on('economy:changed', refresh);
    this.eventBus.on('economy:levelUp', refresh);
    this.eventBus.on('cooking:started', refresh);
    this.eventBus.on('cooking:ready', refresh);
    this.eventBus.on('cooking:collected', refresh);
    this.eventBus.on('counter:assigned', refresh);
    this.eventBus.on('customer:served', refresh);
    this.eventBus.on('build:itemPlaced', refresh);
    this.eventBus.on('mastery:upgraded', refresh);
    this.eventBus.on('branch:changed', refresh);
    this.eventBus.on('assets:loaded', refresh);
    this.eventBus.on('locale:changed', refresh);

    this.renderButton();
  }

  private renderButton(): void {
    const ownedStations = this.cooking.getOwnedStationTypes();
    const unlocked = this.recipeRepo.getUnlockedByBranch(this.branchService.activeBranchId, this.economy.level);
    const hasMissingStation = unlocked.some((r) => !ownedStations.has(r.station));
    const hasEmptyStock = unlocked.some(
      (r) => ownedStations.has(r.station) && this.cooking.getTotalStockForRecipe(r.id) === 0,
    );

    this.alertBadgeEl.hidden = !hasMissingStation && !hasEmptyStock;
    this.alertBadgeEl.textContent = hasMissingStation ? '🛠️' : '!';

    this.openBtn.replaceChildren(document.createTextNode(`📖 ${this.i18n.t('menu.btnLabel')}`));
    this.openBtn.appendChild(this.alertBadgeEl);
  }

  private renderModal(): void {
    const branch = this.branchService.getActiveBranch();
    this.titleEl.textContent = `${branch.icon} ${this.i18n.t(branch.nameKey)} · ${this.i18n.t('menu.modalTitle')}`;
    this.closeBtn.textContent = this.i18n.t('recipe.close');
    this.gridEl.replaceChildren();

    const all = this.recipeRepo.getByBranch(this.branchService.activeBranchId);
    const unlocked = all.filter((r) => r.unlockLevel <= this.economy.level);
    const locked = all.filter((r) => r.unlockLevel > this.economy.level);

    for (const recipe of unlocked) {
      this.gridEl.appendChild(this.createUnlockedCard(recipe));
    }
    for (const recipe of locked) {
      this.gridEl.appendChild(this.createLockedCard(recipe));
    }
  }

  private createUnlockedCard(recipe: RecipeDefinition): HTMLElement {
    const ownedStations = this.cooking.getOwnedStationTypes();
    const hasStation = ownedStations.has(recipe.station);
    const canCounterAccept = this.cooking.canAcceptRecipeOnCounters(recipe.id);
    const stock = this.cooking.getTotalStockForRecipe(recipe.id);
    const stars = this.mastery.getStars(recipe.id);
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

    const card = document.createElement('div');
    card.className = `menu-board-card${!hasStation ? ' is-missing-station' : stock === 0 ? ' is-out-of-stock' : ''}`;

    const iconCanvas = document.createElement('canvas');
    iconCanvas.width = 56;
    iconCanvas.height = 56;
    iconCanvas.className = 'recipe-icon-canvas';
    const ctx = iconCanvas.getContext('2d');
    if (ctx) {
      DishIconRenderer.drawDish(ctx, recipe.id, 28, 30, 1.35);
    }

    const starText = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    const stationDef = this.furnitureRepo.getById(recipe.station);
    const stationIcon = STATION_ICONS[recipe.station];
    const stationBadgeClass = hasStation ? 'menu-pill is-ok' : 'menu-pill is-warn';
    const stationStatus = hasStation ? '✅' : '❌';
    const stockBadgeClass = stock > 0 ? 'menu-pill is-ok' : canCounterAccept ? 'menu-pill is-warn' : 'menu-pill is-muted';

    card.innerHTML = `
      <div class="menu-card-head">
        <div class="menu-card-title-wrap">
          <strong>${this.i18n.t(recipe.nameKey)}</strong>
          <small class="recipe-stars">${starText} · 💵 ${this.i18n.t('recipe.profitSummary', { price: effectivePrice, net: netProfit })}</small>
        </div>
      </div>
      <div class="menu-pill-row">
        <span class="${stationBadgeClass}">${stationIcon} ${this.i18n.t(STATION_NAME_KEYS[recipe.station])} ${stationStatus}</span>
        <span class="${stockBadgeClass}">🍽️ x${stock}</span>
      </div>
    `;
    card.querySelector('.menu-card-head')?.prepend(iconCanvas);

    const cta = document.createElement('button');
    cta.type = 'button';
    cta.className = 'menu-cta-btn';

    if (!hasStation) {
      const cost = this.buildService.getDynamicPurchaseCost(recipe.station) || (stationDef?.cost ?? 65);
      cta.classList.add('is-buy');
      cta.textContent = `🛠️ ${this.i18n.t('menu.buyStation', {
        station: this.i18n.t(STATION_NAME_KEYS[recipe.station]),
        cost,
      })}`;
      cta.addEventListener('click', () => {
        this.dialog.close();
        this.eventBus.emit('ui:openBuildCategory', { tab: 'kitchen', preselectId: recipe.station });
      });
    } else if (!canCounterAccept && stock === 0) {
      const ctrCost = this.buildService.getDynamicPurchaseCost('counter') || (this.furnitureRepo.getById('counter')?.cost ?? 45);
      cta.classList.add('is-buy');
      cta.textContent = `🍽️ ${this.i18n.t('menu.buyCounter', { cost: ctrCost })}`;
      cta.addEventListener('click', () => {
        this.dialog.close();
        this.eventBus.emit('ui:openBuildCategory', { tab: 'kitchen', preselectId: 'counter' });
      });
    } else {
      const matchingStoves = this.cooking.getStoves().filter((s) => this.matchesStation(s.furnitureId, recipe.station));
      const readyStove = matchingStoves.find((s) => s.isReady && s.activeRecipeId === recipe.id) ?? matchingStoves.find((s) => s.isReady);
      const idleStove = this.cooking.findIdleStoveForStation(recipe.station);

      if (readyStove) {
        cta.classList.add('is-ready');
        cta.textContent = `✨ ${this.i18n.t('menu.collectReady')}`;
        cta.addEventListener('click', () => {
          this.chefActor.enqueueCollectStove(readyStove.furnitureId);
          this.dialog.close();
        });
      } else if (idleStove) {
        const canAffordCook = this.economy.canAfford(recipe.cookCost);
        cta.classList.add('is-cook');
        cta.disabled = !canAffordCook;
        cta.textContent = `🍳 ${this.i18n.t('menu.cookNow', { cost: recipe.cookCost })}`;
        cta.addEventListener('click', () => {
          this.chefActor.enqueueCook(idleStove.furnitureId, recipe.id);
          this.dialog.close();
        });
      } else {
        cta.disabled = true;
        cta.textContent = `⏳ ${this.i18n.t('menu.cookingBusy')}`;
      }
    }

    card.appendChild(cta);
    if (
      hasStation &&
      (canCounterAccept || stock > 0) &&
      !this.cooking.getStoves().some((s) => this.matchesStation(s.furnitureId, recipe.station) && (s.isReady || s.state === StoveState.Idle))
    ) {
      const extraCost = this.buildService.getDynamicPurchaseCost(recipe.station) || (stationDef?.cost ?? 65);
      const extraBtn = document.createElement('button');
      extraBtn.type = 'button';
      extraBtn.className = 'menu-extra-station-btn';
      extraBtn.textContent = `➕ ${this.i18n.t('menu.buyExtraStation', {
        station: this.i18n.t(STATION_NAME_KEYS[recipe.station]),
        cost: extraCost,
      })}`;
      extraBtn.addEventListener('click', () => {
        this.dialog.close();
        this.eventBus.emit('ui:openBuildCategory', { tab: 'kitchen', preselectId: recipe.station });
      });
      card.appendChild(extraBtn);
    }
    return card;
  }

  private createLockedCard(recipe: RecipeDefinition): HTMLElement {
    const card = document.createElement('div');
    card.className = 'menu-board-card is-locked';
    card.innerHTML = `
      <div class="menu-card-head">
        <span class="menu-locked-icon">${recipe.icon}</span>
        <div class="menu-card-title-wrap">
          <strong>${this.i18n.t(recipe.nameKey)}</strong>
          <small>🔒 ${this.i18n.t('recipe.lockedAt', { level: recipe.unlockLevel })}</small>
        </div>
      </div>
      <div class="menu-pill-row">
        <span class="menu-pill is-muted">${STATION_ICONS[recipe.station]} ${this.i18n.t(STATION_NAME_KEYS[recipe.station])}</span>
      </div>
    `;
    return card;
  }

  private matchesStation(stoveId: string, station: CookingStationType): boolean {
    return this.cooking.getStationType(stoveId) === station;
  }
}
