import { IEventBus } from '../core/interfaces/IEventBus';
import { IExpansionService, IPlatformService } from '../core/interfaces/IFeatureServices';
import { IRecipeRepository } from '../core/interfaces/IRepositories';
import { IAudioService, ILocalizationService } from '../core/interfaces/IServices';
import { ICookingService } from '../core/interfaces/ISimulationServices';
import { CookingStationType } from '../core/types/DomainModels';
import { DishIconRenderer } from '../rendering/DishIconRenderer';
import { DialogHelpers } from './DialogHelpers';

interface FeatureChipSpec {
  readonly icon: string;
  readonly labelKey: string;
}

const LEVEL_FEATURE_UNLOCKS: Readonly<Record<number, readonly FeatureChipSpec[]>> = {
  2: [
    { icon: '🛠️', labelKey: 'levelup.featBuild' },
    { icon: '🔥', labelKey: 'levelup.featRush' },
    { icon: '🏆', labelKey: 'levelup.featTrophies' },
  ],
  3: [{ icon: '🎁', labelKey: 'levelup.featDaily' }],
  4: [{ icon: '🎬', labelKey: 'levelup.featBoosters' }],
};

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
 * Icon-heavy, near-zero-text celebration modal shown on Level Up so players
 * immediately see newly unlocked dishes (with canvas illustrations) and features.
 */
export class LevelUpModalPresenter {
  private readonly dialog: HTMLDialogElement;
  private readonly levelBadgeEl: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly gemPillEl: HTMLElement;
  private readonly recipesHeadingEl: HTMLElement;
  private readonly recipesGridEl: HTMLElement;
  private readonly featuresHeadingEl: HTMLElement;
  private readonly featuresGridEl: HTMLElement;
  private readonly okBtn: HTMLButtonElement;

  private readonly recipeRepo: IRecipeRepository;
  private readonly cooking: ICookingService;
  private readonly expansion: IExpansionService;
  private readonly audio: IAudioService;
  private readonly platform: IPlatformService;
  private readonly i18n: ILocalizationService;
  private readonly eventBus: IEventBus;

  private lastLevelShown: number | null = null;

  constructor(
    recipeRepo: IRecipeRepository,
    cooking: ICookingService,
    expansion: IExpansionService,
    audio: IAudioService,
    platform: IPlatformService,
    i18n: ILocalizationService,
    eventBus: IEventBus,
  ) {
    this.recipeRepo = recipeRepo;
    this.cooking = cooking;
    this.expansion = expansion;
    this.audio = audio;
    this.platform = platform;
    this.i18n = i18n;
    this.eventBus = eventBus;

    this.dialog = document.getElementById('levelup-dialog') as HTMLDialogElement;
    this.levelBadgeEl = document.getElementById('levelup-star-badge') as HTMLElement;
    this.titleEl = document.getElementById('levelup-title') as HTMLElement;
    this.gemPillEl = document.getElementById('levelup-gem-pill') as HTMLElement;
    this.recipesHeadingEl = document.getElementById('levelup-recipes-heading') as HTMLElement;
    this.recipesGridEl = document.getElementById('levelup-recipes-grid') as HTMLElement;
    this.featuresHeadingEl = document.getElementById('levelup-features-heading') as HTMLElement;
    this.featuresGridEl = document.getElementById('levelup-features-grid') as HTMLElement;
    this.okBtn = document.getElementById('btn-levelup-ok') as HTMLButtonElement;
  }

  public get isOpen(): boolean {
    return this.dialog.open;
  }

  public init(): void {
    DialogHelpers.enhanceModal(this.dialog, this.platform);
    this.okBtn.addEventListener('click', () => {
      this.audio.playClick();
      this.dialog.close();
    });

    this.eventBus.on('economy:levelUp', ({ level }) => {
      this.showForLevel(level);
    });
    this.eventBus.on('assets:loaded', () => {
      if (this.dialog.open && this.lastLevelShown !== null) {
        this.showForLevel(this.lastLevelShown);
      }
    });
    this.eventBus.on('locale:changed', () => {
      if (this.dialog.open && this.lastLevelShown !== null) {
        this.showForLevel(this.lastLevelShown);
      }
    });
  }

  public showForLevel(level: number): void {
    this.lastLevelShown = level;
    this.levelBadgeEl.textContent = `⭐ ${this.i18n.t('hud.level', { level })}`;
    this.titleEl.textContent = this.i18n.t('levelup.title');
    this.gemPillEl.textContent = `+1 💎`;
    this.okBtn.textContent = `🎉 ${this.i18n.t('levelup.awesome')}`;

    const recipes = this.recipeRepo
      .getByBranch(this.cooking.activeBranchId)
      .filter((r) => r.unlockLevel === level);
    const ownedStations = this.cooking.getOwnedStationTypes();

    this.recipesHeadingEl.hidden = recipes.length === 0;
    this.recipesGridEl.hidden = recipes.length === 0;
    this.recipesHeadingEl.textContent = this.i18n.t('levelup.newRecipes');
    this.recipesGridEl.replaceChildren();

    for (const recipe of recipes) {
      const card = document.createElement('div');
      card.className = 'levelup-recipe-card';

      const iconCanvas = document.createElement('canvas');
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      iconCanvas.width = 56 * dpr;
      iconCanvas.height = 48 * dpr;
      iconCanvas.className = 'levelup-recipe-canvas';
      const ctx = iconCanvas.getContext('2d');
      if (ctx) {
        ctx.scale(dpr, dpr);
        DishIconRenderer.drawDish(ctx, recipe.id, 28, 26, 1.45, false);
      }

      const nameEl = document.createElement('strong');
      nameEl.textContent = this.i18n.t(recipe.nameKey);

      const stationEl = document.createElement('span');
      const hasStation = ownedStations.has(recipe.station);
      stationEl.className = `levelup-station-pill${hasStation ? ' is-ready' : ''}`;
      stationEl.textContent = `${STATION_ICONS[recipe.station]} ${this.i18n.t(STATION_NAME_KEYS[recipe.station])}`;

      card.append(iconCanvas, nameEl, stationEl);
      this.recipesGridEl.appendChild(card);
    }

    const features: Array<{ icon: string; label: string }> = (LEVEL_FEATURE_UNLOCKS[level] ?? []).map((f) => ({
      icon: f.icon,
      label: this.i18n.t(f.labelKey),
    }));
    const nextExpansion = this.expansion.getNextTier();
    if (nextExpansion && nextExpansion.requiredLevel === level) {
      features.push({
        icon: '📐',
        label: this.i18n.t('levelup.featExpand', { size: `${nextExpansion.size}x${nextExpansion.size}` }),
      });
    }

    this.featuresHeadingEl.hidden = features.length === 0;
    this.featuresGridEl.hidden = features.length === 0;
    this.featuresHeadingEl.textContent = this.i18n.t('levelup.newFeatures');
    this.featuresGridEl.replaceChildren();

    for (const feat of features) {
      const chip = document.createElement('div');
      chip.className = 'levelup-feature-chip';
      chip.innerHTML = `<span class="levelup-feat-icon">${feat.icon}</span><strong>${feat.label}</strong>`;
      this.featuresGridEl.appendChild(chip);
    }

    this.audio.playMissionComplete();
    this.platform.happytime();
    DialogHelpers.openModal(this.dialog, this.platform);
  }
}
