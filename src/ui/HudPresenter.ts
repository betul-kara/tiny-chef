import {
  ICafeReputationService,
  ICafeStatusService,
  IChefActorService,
  IFeatureUnlockService,
} from '../core/interfaces/ICafeSoulServices';
import { IEventBus } from '../core/interfaces/IEventBus';
import {
  IBoosterService,
  IExpansionService,
  IPlatformService,
  IRushHourService,
} from '../core/interfaces/IFeatureServices';
import { ILocalizationService, IAudioService, IBuildService, ICameraController, IEconomyService, IMissionService, IUpdatable } from '../core/interfaces/IServices';
import { IMusicService } from '../core/interfaces/IThemeAndMusic';
import { ICookingService, ICustomerService, IStaffService } from '../core/interfaces/ISimulationServices';
import { RecipeDefinition, UnlockableFeatureId } from '../core/types/DomainModels';
import { StoveState } from '../core/types/GameEnums';

/**
 * Manages top HUD counters, 5-Star Cafe Rating ⭐ & Star Perks popover, Combo badge,
 * Closed-start Grand Opening arrow & guidance, just-in-time milestone nudges,
 * live Rush Hour meter, and boosters.
 */
export class HudPresenter implements IUpdatable {
  private readonly economy: IEconomyService;
  private readonly missions: IMissionService;
  private readonly staff: IStaffService;
  private readonly cooking: ICookingService;
  private readonly customers: ICustomerService;
  private readonly chefActor: IChefActorService;
  private readonly buildService: IBuildService;
  private readonly camera: ICameraController;
  private readonly expansion: IExpansionService;
  private readonly rushHour: IRushHourService;
  private readonly boosters: IBoosterService;
  private readonly cafeStatus: ICafeStatusService;
  private readonly reputation: ICafeReputationService;
  private readonly featureUnlocks: IFeatureUnlockService;
  private readonly platform: IPlatformService;
  private readonly audio: IAudioService;
  private readonly music: IMusicService;
  private readonly i18n: ILocalizationService;
  private readonly eventBus: IEventBus;

  private readonly levelEl: HTMLElement;
  private readonly xpFillEl: HTMLElement;
  private readonly cashEl: HTMLElement;
  private readonly gemsEl: HTMLElement;
  private readonly statusBtn: HTMLButtonElement;
  private readonly openArrowEl: HTMLElement;
  private readonly openArrowLabelEl: HTMLElement;
  private readonly popularityPillEl: HTMLElement;
  private readonly popValueEl: HTMLElement;
  private readonly starPopoverEl: HTMLElement;
  private readonly comboBadgeEl: HTMLElement;
  private readonly missionCardEl: HTMLElement;
  private readonly missionTitleEl: HTMLElement;
  private readonly missionReadyPillEl: HTMLElement;
  private readonly missionFillEl: HTMLElement;
  private readonly missionCountEl: HTMLElement;
  private readonly missionClaimBtn: HTMLButtonElement;
  private readonly rushCardEl: HTMLElement;
  private readonly rushLabelEl: HTMLElement;
  private readonly rushBadgeEl: HTMLElement;
  private readonly rushFillEl: HTMLElement;
  private readonly rushCountEl: HTMLElement;
  private readonly rushSubEl: HTMLElement;
  private readonly unassignedCardBtn: HTMLButtonElement;
  private readonly boostCashBtn: HTMLButtonElement;
  private readonly boostSpeedBtn: HTMLButtonElement;
  private readonly staffOpenBtn: HTMLButtonElement;
  private readonly buildToggleBtn: HTMLButtonElement;
  private readonly avatarOpenBtn: HTMLButtonElement;
  private readonly dailyOpenBtn: HTMLButtonElement;
  private readonly achievementsOpenBtn: HTMLButtonElement;
  private readonly soundBtn: HTMLButtonElement;
  private readonly musicBtn: HTMLButtonElement;
  private readonly langBtn: HTMLButtonElement;
  private readonly zoomInBtn: HTMLButtonElement;
  private readonly zoomOutBtn: HTMLButtonElement;
  private readonly zoomResetBtn: HTMLButtonElement;
  private readonly hintBannerEl: HTMLElement;
  private readonly hintStepPillEl: HTMLElement;
  private readonly hintTextEl: HTMLElement;

  private hintRefreshTimer = 0;
  private lastRushCharge = -1;
  private notifiedFirstWaiterReady = false;
  private notifiedExpansionTierReady = -1;

  constructor(
    economy: IEconomyService,
    missions: IMissionService,
    staff: IStaffService,
    cooking: ICookingService,
    customers: ICustomerService,
    chefActor: IChefActorService,
    buildService: IBuildService,
    camera: ICameraController,
    expansion: IExpansionService,
    rushHour: IRushHourService,
    boosters: IBoosterService,
    cafeStatus: ICafeStatusService,
    reputation: ICafeReputationService,
    featureUnlocks: IFeatureUnlockService,
    platform: IPlatformService,
    audio: IAudioService,
    music: IMusicService,
    i18n: ILocalizationService,
    eventBus: IEventBus,
  ) {
    this.economy = economy;
    this.missions = missions;
    this.staff = staff;
    this.cooking = cooking;
    this.customers = customers;
    this.chefActor = chefActor;
    this.buildService = buildService;
    this.camera = camera;
    this.expansion = expansion;
    this.rushHour = rushHour;
    this.boosters = boosters;
    this.cafeStatus = cafeStatus;
    this.reputation = reputation;
    this.featureUnlocks = featureUnlocks;
    this.platform = platform;
    this.audio = audio;
    this.music = music;
    this.i18n = i18n;
    this.eventBus = eventBus;

    this.levelEl = this.requireElement('hud-level');
    this.xpFillEl = this.requireElement('hud-xp-fill');
    this.cashEl = this.requireElement('hud-cash');
    this.gemsEl = this.requireElement('hud-gems');
    this.statusBtn = this.requireElement('btn-cafe-status') as HTMLButtonElement;
    this.openArrowEl = this.requireElement('open-cafe-arrow');
    this.openArrowLabelEl = this.requireElement('open-cafe-arrow-label');
    this.popularityPillEl = this.requireElement('hud-popularity');
    this.popValueEl = this.requireElement('hud-pop-value');
    this.starPopoverEl = this.requireElement('star-rating-popover');
    this.comboBadgeEl = this.requireElement('hud-combo-badge');
    this.missionCardEl = this.requireElement('mission-card');
    this.missionTitleEl = this.requireElement('mission-title');
    this.missionReadyPillEl = this.requireElement('mission-ready-pill');
    this.missionFillEl = this.requireElement('mission-progress-fill');
    this.missionCountEl = this.requireElement('mission-count');
    this.missionClaimBtn = this.requireElement('mission-claim-btn') as HTMLButtonElement;
    this.rushCardEl = this.requireElement('rush-card');
    this.rushLabelEl = this.requireElement('rush-label');
    this.rushBadgeEl = this.requireElement('rush-badge');
    this.rushFillEl = this.requireElement('rush-fill');
    this.rushCountEl = this.requireElement('rush-count');
    this.rushSubEl = this.requireElement('rush-sub');
    this.unassignedCardBtn = this.requireElement('unassigned-dish-card') as HTMLButtonElement;
    this.boostCashBtn = this.requireElement('btn-boost-cash') as HTMLButtonElement;
    this.boostSpeedBtn = this.requireElement('btn-boost-speed') as HTMLButtonElement;
    this.staffOpenBtn = this.requireElement('btn-staff-open') as HTMLButtonElement;
    this.buildToggleBtn = this.requireElement('btn-build-toggle') as HTMLButtonElement;
    this.avatarOpenBtn = this.requireElement('btn-avatar') as HTMLButtonElement;
    this.dailyOpenBtn = this.requireElement('btn-daily') as HTMLButtonElement;
    this.achievementsOpenBtn = this.requireElement('btn-achievements') as HTMLButtonElement;
    this.soundBtn = this.requireElement('btn-sound') as HTMLButtonElement;
    this.musicBtn = this.requireElement('btn-music') as HTMLButtonElement;
    this.langBtn = this.requireElement('btn-lang') as HTMLButtonElement;
    this.zoomInBtn = this.requireElement('btn-zoom-in') as HTMLButtonElement;
    this.zoomOutBtn = this.requireElement('btn-zoom-out') as HTMLButtonElement;
    this.zoomResetBtn = this.requireElement('btn-zoom-reset') as HTMLButtonElement;
    this.hintBannerEl = this.requireElement('onboarding-hint');
    this.hintStepPillEl = this.requireElement('hint-step-pill');
    this.hintTextEl = this.requireElement('hint-text');
  }

  public init(): void {
    this.bindControls();
    this.subscribeEvents();
    this.renderAll();
  }

  public update(deltaSeconds: number): void {
    this.hintRefreshTimer -= deltaSeconds;
    if (this.hintRefreshTimer <= 0) {
      this.hintRefreshTimer = 0.25;
      this.renderCafeStatus();
      this.renderOnboardingHint();
    }
  }

  private bindControls(): void {
    this.statusBtn.addEventListener('click', () => this.cafeStatus.toggleOpen());
    this.popularityPillEl.addEventListener('click', (e) => {
      e.stopPropagation();
      this.audio.playClick();
      this.starPopoverEl.hidden = !this.starPopoverEl.hidden;
      if (!this.starPopoverEl.hidden) this.renderStarPopover();
    });
    window.addEventListener('pointerdown', (e) => {
      const target = e.target as Node | null;
      if (!this.starPopoverEl.hidden && target && !this.starPopoverEl.contains(target) && !this.popularityPillEl.contains(target)) {
        this.starPopoverEl.hidden = true;
      }
    });
    this.missionClaimBtn.addEventListener('click', () => {
      if (this.missions.claimActiveMission()) {
        this.platform.happytime();
      }
    });
    this.unassignedCardBtn.addEventListener('click', () => this.handleUnassignedCardClick());
    this.boostCashBtn.addEventListener('click', () => void this.boosters.activateViaAd('cash2x'));
    this.boostSpeedBtn.addEventListener('click', () => void this.boosters.activateViaAd('speed'));
    this.soundBtn.addEventListener('click', () => {
      this.audio.toggleMute();
      this.renderUtilityButtons();
    });
    this.musicBtn.addEventListener('click', () => {
      this.music.toggle();
      this.renderUtilityButtons();
    });
    window.addEventListener('pointerdown', () => this.music.startIfAllowed(), { once: true });
    this.langBtn.addEventListener('click', () => {
      const next = this.i18n.getLocale() === 'en' ? 'tr' : 'en';
      this.i18n.setLocale(next);
    });
    this.zoomInBtn.addEventListener('click', () => {
      this.audio.playClick();
      this.camera.zoomBy(0.18);
    });
    this.zoomOutBtn.addEventListener('click', () => {
      this.audio.playClick();
      this.camera.zoomBy(-0.18);
    });
    this.zoomResetBtn.addEventListener('click', () => {
      this.audio.playClick();
      this.camera.reset();
    });
  }

  private subscribeEvents(): void {
    this.eventBus.on('economy:changed', () => {
      this.renderEconomy();
      this.evaluateOpportunityNudges();
      this.renderDockBadges();
    });
    this.eventBus.on('economy:levelUp', ({ level }) => {
      this.announceExpansionLevelUnlock(level);
      this.renderUnassignedCard();
      this.renderDockBadges();
    });
    this.eventBus.on('reputation:starUp', ({ stars }) => {
      this.audio.playMissionComplete();
      this.platform.happytime();
      this.eventBus.emit('ui:toast', {
        message: this.i18n.t(`toast.starUp${stars}`),
        tone: 'success',
      });
    });
    this.eventBus.on('cafe:statusChanged', () => {
      this.renderCafeStatus();
      this.renderOnboardingHint();
    });
    this.eventBus.on('cooking:collected', () => {
      this.renderCafeStatus();
      this.renderOnboardingHint();
    });
    this.eventBus.on('customer:served', () => {
      this.renderCafeStatus();
      this.renderOnboardingHint();
    });
    this.eventBus.on('feature:unlocked', ({ feature }) => {
      this.renderFeatureVisibility();
      this.renderUnassignedCard();
      this.evaluateOpportunityNudges();
      this.renderDockBadges();
      this.pulseUnlockedFeature(feature);
    });
    this.eventBus.on('reputation:changed', () => this.renderPopularity());
    this.eventBus.on('counter:assigned', () => {
      this.renderUnassignedCard();
      this.renderPopularity();
    });
    this.eventBus.on('build:modeChanged', () => {
      this.renderFeatureVisibility();
      this.renderCafeStatus();
      this.renderUnassignedCard();
      this.renderDockBadges();
    });
    this.eventBus.on('room:expanded', () => this.renderDockBadges());
    this.eventBus.on('mission:updated', () => this.renderMission());
    this.eventBus.on('rushHour:changed', () => this.renderRushHour());
    this.eventBus.on('booster:changed', () => this.renderBoosters());
    this.eventBus.on('staff:changed', () => this.renderDockLabels());
    this.eventBus.on('branch:changed', () => this.renderAll());
    this.eventBus.on('locale:changed', () => this.renderAll());
  }

  private announceExpansionLevelUnlock(level: number): void {
    const next = this.expansion.getNextTier();
    if (!next || next.requiredLevel !== level) return;
    this.eventBus.emit('ui:toast', {
      message: this.i18n.t('toast.expansionLevelUnlocked', {
        size: `${next.size}x${next.size}`,
        cost: next.cashCost,
      }),
      tone: 'info',
    });
  }

  private evaluateOpportunityNudges(): void {
    if (
      !this.notifiedFirstWaiterReady &&
      this.featureUnlocks.isUnlocked('staff') &&
      this.staff.canAffordFirstWaiter()
    ) {
      this.notifiedFirstWaiterReady = true;
      this.eventBus.emit('ui:toast', {
        message: this.i18n.t('toast.firstWaiterReady'),
        tone: 'success',
      });
      this.pulseElement(this.staffOpenBtn);
    }

    const next = this.expansion.getNextTier();
    if (
      next &&
      this.featureUnlocks.isUnlocked('build') &&
      this.expansion.canExpand() &&
      this.notifiedExpansionTierReady !== next.tier
    ) {
      this.notifiedExpansionTierReady = next.tier;
      this.audio.playMissionComplete();
      this.eventBus.emit('ui:toast', {
        message: this.i18n.t('toast.expansionReadyNow', { size: `${next.size}x${next.size}` }),
        tone: 'success',
      });
      this.pulseElement(this.buildToggleBtn);
    }
  }

  private renderAll(): void {
    this.renderFeatureVisibility();
    this.renderEconomy();
    this.renderCafeStatus();
    this.renderPopularity();
    this.renderMission();
    this.renderRushHour();
    this.renderUnassignedCard();
    this.renderBoosters();
    this.renderDockLabels();
    this.renderUtilityButtons();
    this.renderOnboardingHint();
  }

  private renderFeatureVisibility(): void {
    this.buildToggleBtn.hidden = !this.featureUnlocks.isUnlocked('build') && !this.buildService.isBuildMode;
    this.staffOpenBtn.hidden = !this.featureUnlocks.isUnlocked('staff');
    this.achievementsOpenBtn.hidden = !this.featureUnlocks.isUnlocked('achievements');
    this.rushCardEl.hidden = !this.featureUnlocks.isUnlocked('rushHour');
    // Temporarily parked until painterly Wardrobe assets are added
    this.avatarOpenBtn.hidden = true;
    this.dailyOpenBtn.hidden = !this.featureUnlocks.isUnlocked('daily');

    const boostersUnlocked = this.featureUnlocks.isUnlocked('boosters');
    this.boostCashBtn.hidden = !boostersUnlocked;
    this.boostSpeedBtn.hidden = !boostersUnlocked;
  }

  private pulseUnlockedFeature(feature: UnlockableFeatureId): void {
    const targetMap: Record<UnlockableFeatureId, HTMLElement[]> = {
      build: [this.buildToggleBtn],
      staff: [this.staffOpenBtn],
      achievements: [this.achievementsOpenBtn],
      rushHour: [this.rushCardEl],
      avatar: [this.avatarOpenBtn],
      daily: [this.dailyOpenBtn],
      boosters: [this.boostCashBtn, this.boostSpeedBtn],
    };
    for (const el of targetMap[feature]) {
      this.pulseElement(el);
    }
  }

  private pulseElement(el: HTMLElement): void {
    el.classList.add('is-newly-unlocked');
    const clear = (): void => el.classList.remove('is-newly-unlocked');
    el.addEventListener('click', clear, { once: true });
    window.setTimeout(clear, 6000);
  }

  private renderEconomy(): void {
    this.levelEl.textContent = this.i18n.t('hud.level', { level: this.economy.level });
    const pct = Math.min(100, Math.round((this.economy.xp / this.economy.xpForNextLevel) * 100));
    this.xpFillEl.style.width = `${pct}%`;
    this.cashEl.textContent = `$${this.economy.cash}`;
    this.gemsEl.textContent = `${this.economy.gems}`;
  }

  private renderCafeStatus(): void {
    const open = this.cafeStatus.isOpen;
    this.statusBtn.classList.toggle('is-open', open);
    this.statusBtn.classList.toggle('is-closed', !open);
    this.statusBtn.textContent = open
      ? `🟢 ${this.i18n.t('hud.open')}`
      : `🔴 ${this.i18n.t('hud.closed')}`;

    const showOpenArrow =
      !this.buildService.isBuildMode &&
      this.cafeStatus.servedEverCount === 0 &&
      !open &&
      Boolean(this.cooking.findCounterWithFood());
    this.statusBtn.classList.toggle('has-tutorial-arrow', showOpenArrow);
    this.openArrowEl.hidden = !showOpenArrow;
    if (showOpenArrow) {
      this.openArrowLabelEl.textContent = this.i18n.t('hud.openArrowCta');
    }
  }

  private renderPopularity(): void {
    const stars = this.reputation.starRating.toFixed(1);
    const tier = this.reputation.starTier;
    this.popValueEl.textContent = `⭐ ${stars}`;
    this.popularityPillEl.classList.toggle('is-five-star', tier >= 5);

    const combo = this.reputation.comboCount;
    this.comboBadgeEl.hidden = combo < 2;
    if (combo >= 2) {
      this.comboBadgeEl.textContent = `🔥 x${combo}`;
    }

    const patienceBonus = this.reputation.getPatienceBonusSeconds();
    const tipBonus = this.reputation.getAmbianceTipBonusPct() + this.reputation.getStarTipBonusPct();
    this.popularityPillEl.title = this.i18n.t('hud.popularityTooltip', {
      stars,
      patience: patienceBonus,
      tip: tipBonus,
    });
    if (!this.starPopoverEl.hidden) {
      this.renderStarPopover();
    }
  }

  private renderStarPopover(): void {
    const stars = this.reputation.starRating;
    const tier = this.reputation.starTier;
    const pct = Math.min(100, Math.max(0, Math.round(((stars - 1) / 4) * 100)));
    const breakdown = this.reputation.getStarBreakdown();
    const patience = this.reputation.getPatienceBonusSeconds();
    const ambTip = this.reputation.getAmbianceTipBonusPct();
    const perks = [
      { req: 3, label: this.i18n.t('hud.starPerk3') },
      { req: 4, label: this.i18n.t('hud.starPerk4') },
      { req: 5, label: this.i18n.t('hud.starPerk5') },
    ];
    this.starPopoverEl.innerHTML = `
      <div class="star-pop-header">
        <strong>⭐ ${stars.toFixed(1)} / 5.0</strong>
        <span>${this.i18n.t('hud.starRatingTitle')}</span>
      </div>
      <div class="star-pop-track"><div class="star-pop-fill" style="width:${pct}%"></div></div>
      <div class="star-pop-pillars">
        <div class="star-pillar-row"><span>😊 ${this.i18n.t('hud.starPillarService')}</span><strong>${breakdown.satisfactionPct}%</strong></div>
        <div class="star-pillar-row"><span>🍽️ ${this.i18n.t('hud.starPillarMenu')}</span><strong>${breakdown.menuCount}/${breakdown.menuTarget}</strong></div>
        <div class="star-pillar-row"><span>🪴 ${this.i18n.t('hud.starPillarDecor')}</span><strong>${breakdown.decorCount}/${breakdown.decorTarget}</strong></div>
      </div>
      <div class="star-pop-perks">
        ${perks
          .map(
            (p) =>
              `<div class="star-perk-row${tier >= p.req ? ' is-earned' : ''}"><span>${tier >= p.req ? '✅' : '🔒'} ${p.req}★</span><span>${p.label}</span></div>`,
          )
          .join('')}
      </div>
      <div class="star-pop-ambiance">🌿 +${patience}s · +${ambTip}% 💰</div>
    `;
  }

  private renderUnassignedCard(): void {
    if (this.buildService.isBuildMode || !this.featureUnlocks.isUnlocked('build')) {
      this.unassignedCardBtn.hidden = true;
      return;
    }

    const first = this.pickPrimaryUnassignedRecipe();
    if (!first) {
      this.unassignedCardBtn.hidden = true;
      return;
    }

    const recipeLabel = this.i18n.t(first.nameKey);
    const hasUnassignedCounter = Boolean(this.cooking.findUnassignedCounter());
    const hasStation = this.cooking.getOwnedStationTypes().has(first.station);

    this.unassignedCardBtn.hidden = false;
    if (hasUnassignedCounter) {
      this.unassignedCardBtn.textContent = `🍽️ ${this.i18n.t('hud.assignToEmptyCounter', { recipe: recipeLabel })}`;
    } else if (!hasStation) {
      this.unassignedCardBtn.textContent = `${first.icon} ${this.i18n.t('hud.needStationAndCounter', { recipe: recipeLabel })}`;
    } else {
      this.unassignedCardBtn.textContent = `${first.icon} ${this.i18n.t('hud.needCounterForDish', { recipe: recipeLabel })}`;
    }
  }

  private handleUnassignedCardClick(): void {
    const first = this.pickPrimaryUnassignedRecipe();
    if (!first) return;

    const freeCounter = this.cooking.findUnassignedCounter();
    if (freeCounter) {
      this.eventBus.emit('ui:openCounterModal', { counterId: freeCounter.furnitureId });
      return;
    }

    const hasStation = this.cooking.getOwnedStationTypes().has(first.station);
    this.eventBus.emit('ui:openBuildCategory', {
      tab: 'kitchen',
      preselectId: hasStation ? 'counter' : first.station,
    });
  }

  private pickPrimaryUnassignedRecipe(): RecipeDefinition | undefined {
    const list = this.cooking.getUnassignedUnlockedRecipes();
    return list[0];
  }

  private renderMission(): void {
    const active = this.missions.getActiveMission();
    if (!active) {
      this.missionTitleEl.textContent = this.i18n.t('hud.allMissionsDone');
      this.missionFillEl.style.width = '100%';
      this.missionCountEl.textContent = '★';
      this.missionClaimBtn.hidden = true;
      this.missionReadyPillEl.hidden = true;
      this.missionCardEl.classList.remove('is-claimable');
      return;
    }

    const { definition, progress, isCompleted } = active;
    this.missionTitleEl.textContent = this.i18n.t(definition.descriptionKey);
    const pct = Math.min(100, Math.round((progress / definition.target) * 100));
    this.missionFillEl.style.width = `${pct}%`;
    this.missionCountEl.textContent = `${progress}/${definition.target}`;

    this.missionCardEl.classList.toggle('is-claimable', isCompleted);
    this.missionReadyPillEl.hidden = !isCompleted;
    this.missionReadyPillEl.textContent = `✨ ${this.i18n.t('hud.missionReady')}`;
    this.missionClaimBtn.hidden = !isCompleted;

    const gemPart = definition.gemReward > 0 ? ` +${definition.gemReward}💎` : '';
    this.missionClaimBtn.textContent = `${this.i18n.t('hud.claim')} +$${definition.cashReward}${gemPart}`;
  }

  private renderRushHour(): void {
    const active = this.rushHour.isActive;
    const charge = this.rushHour.currentCharge;
    const target = this.rushHour.targetCharge;
    const remaining = Math.max(0, target - charge);

    if (charge !== this.lastRushCharge) {
      if (this.lastRushCharge >= 0 && charge > this.lastRushCharge) {
        this.rushCardEl.classList.remove('is-charge-bump');
        void this.rushCardEl.offsetWidth;
        this.rushCardEl.classList.add('is-charge-bump');
      }
      this.lastRushCharge = charge;
    }

    this.rushCardEl.classList.toggle('is-active', active);
    this.rushCardEl.classList.toggle('is-nearly-ready', !active && charge >= target - 2);
    this.rushLabelEl.textContent = active
      ? `🔥 ${this.i18n.t('hud.rushActiveTitle', { sec: Math.ceil(this.rushHour.remainingSeconds) })}`
      : `🔥 ${this.i18n.t('hud.rushCharging')}`;
    this.rushBadgeEl.textContent = active ? `⚡ x1.4 💵` : `x1.4 💵`;
    this.rushFillEl.style.width = `${Math.round(this.rushHour.chargeRatio * 100)}%`;
    this.rushCountEl.textContent = active
      ? `${Math.ceil(this.rushHour.remainingSeconds)}s`
      : `${charge}/${target}`;
    this.rushSubEl.textContent = active
      ? this.i18n.t('hud.rushSubActive')
      : this.i18n.t('hud.rushSubCharging', { count: remaining });
  }

  private renderBoosters(): void {
    const cashSec = this.boosters.getRemainingSeconds('cash2x');
    this.boostCashBtn.classList.toggle('is-active', cashSec > 0);
    this.boostCashBtn.innerHTML =
      cashSec > 0
        ? `<span>💰</span><small>${this.formatSec(cashSec)}</small>`
        : `<span>🎬💰</span><small>${this.i18n.t('hud.boostCash')}</small>`;

    const speedSec = this.boosters.getRemainingSeconds('speed');
    this.boostSpeedBtn.classList.toggle('is-active', speedSec > 0);
    this.boostSpeedBtn.innerHTML =
      speedSec > 0
        ? `<span>⚡</span><small>${this.formatSec(speedSec)}</small>`
        : `<span>🎬⚡</span><small>${this.i18n.t('hud.boostSpeed')}</small>`;
  }

  private renderDockLabels(): void {
    const totalWaiters = this.staff.getCount('waiter');
    const waiterSuffix = totalWaiters > 0 ? ` (${totalWaiters})` : '';
    this.staffOpenBtn.innerHTML = '';
    this.staffOpenBtn.append(document.createTextNode(`⚡ ${this.i18n.t('hud.staffBtn')}${waiterSuffix}`));
    this.renderDockBadges();

    this.avatarOpenBtn.innerHTML = `<span>🎩</span><small>${this.i18n.t('hud.avatarBtn')}</small>`;
    this.dailyOpenBtn.innerHTML = `<span>🎁</span><small>${this.i18n.t('hud.dailyBtn')}</small>`;
    this.achievementsOpenBtn.innerHTML = `<span>🏆</span><small>${this.i18n.t('hud.achievementsBtn')}</small>`;
  }

  private renderDockBadges(): void {
    this.setButtonPillBadge(this.staffOpenBtn, null);
    if (this.featureUnlocks.isUnlocked('staff')) {
      if (this.staff.canAffordFirstWaiter()) {
        this.setButtonPillBadge(this.staffOpenBtn, `🤵 ${this.i18n.t('hud.hireWaiterPill')}`, 'is-gold');
      } else if (this.staff.hasAffordableUpgradeOrHire()) {
        this.setButtonPillBadge(this.staffOpenBtn, '⬆️', 'is-emerald');
      }
    }

    this.setButtonPillBadge(this.buildToggleBtn, null);
    if (
      !this.buildService.isBuildMode &&
      this.featureUnlocks.isUnlocked('build') &&
      this.expansion.canExpand()
    ) {
      const next = this.expansion.getNextTier();
      if (next) {
        this.setButtonPillBadge(
          this.buildToggleBtn,
          `📐 ${this.i18n.t('hud.expandPill', { size: `${next.size}x${next.size}` })}`,
          'is-gold',
        );
      }
    }
  }

  private setButtonPillBadge(btn: HTMLButtonElement, text: string | null, variantClass?: string): void {
    const existing = btn.querySelector('.dock-pill-badge');
    if (existing) existing.remove();
    if (!text) return;

    const pill = document.createElement('span');
    pill.className = `dock-pill-badge${variantClass ? ` ${variantClass}` : ''}`;
    pill.textContent = text;
    btn.appendChild(pill);
  }

  private renderUtilityButtons(): void {
    this.soundBtn.textContent = this.audio.isMuted() ? '🔇' : '🔊';
    this.soundBtn.title = this.i18n.t(this.audio.isMuted() ? 'hud.soundOff' : 'hud.soundOn');
    this.musicBtn.textContent = this.music.isEnabled() ? '🎵' : '🎵✕';
    this.musicBtn.title = this.i18n.t(this.music.isEnabled() ? 'hud.musicOn' : 'hud.musicOff');
    this.langBtn.textContent = this.i18n.getLocale().toUpperCase();
  }

  private renderOnboardingHint(): void {
    if (this.buildService.isBuildMode) {
      this.hintBannerEl.hidden = true;
      this.statusBtn.classList.remove('is-tutorial-spotlight');
      return;
    }

    const hintKey = this.resolveCurrentHintKey();
    this.statusBtn.classList.toggle('is-tutorial-spotlight', hintKey === 'hint.openingStep3Open');
    if (!hintKey) {
      this.hintBannerEl.hidden = true;
      return;
    }

    const stepNum = this.resolveHintStepTag(hintKey);
    this.hintStepPillEl.hidden = !stepNum;
    if (stepNum) {
      this.hintStepPillEl.textContent = stepNum;
    }
    this.hintBannerEl.hidden = false;
    this.hintTextEl.textContent = this.i18n.t(hintKey);
  }

  private resolveHintStepTag(hintKey: string): string | null {
    switch (hintKey) {
      case 'hint.openingStep1Brew':
      case 'hint.openingBrewing':
        return '1/4';
      case 'hint.openingStep2Collect':
        return '2/4';
      case 'hint.openingStep3Open':
        return '3/4';
      case 'hint.waitingFirstGuest':
      case 'hint.pickupFirstGuest':
      case 'hint.serveFirstGuest':
        return '4/4';
      default:
        return null;
    }
  }

  private resolveCurrentHintKey(): string | null {
    const stoves = this.cooking.getStoves();
    const hasFood = Boolean(this.cooking.findCounterWithFood());

    if (this.cafeStatus.servedEverCount === 0 && this.cooking.activeBranchId === 'shop_bistro') {
      if (!hasFood) {
        if (stoves.some((s) => s.isReady)) return 'hint.openingStep2Collect';
        if (stoves.some((s) => s.state === StoveState.Cooking)) return 'hint.openingBrewing';
        return 'hint.openingStep1Brew';
      }
      if (!this.cafeStatus.isOpen) return 'hint.openingStep3Open';
      const firstWaiting = this.customers.getWaitingCustomers()[0];
      if (firstWaiting) {
        return this.chefActor.hasCarriedRecipe(firstWaiting.desiredRecipeId)
          ? 'hint.serveFirstGuest'
          : 'hint.pickupFirstGuest';
      }
      return 'hint.waitingFirstGuest';
    }

    if (this.cooking.findUnassignedCounter()) return 'hint.assignCounter';

    // Retire basic click-to-cook/serve reminders once the player has served 3 guests
    if (this.cafeStatus.servedEverCount >= 3) return null;

    if (stoves.some((s) => s.isReady)) return 'hint.collectStove';

    const waitingList = this.customers.getWaitingCustomers();
    if (waitingList.some((c) => this.chefActor.hasCarriedRecipe(c.desiredRecipeId))) {
      return 'hint.serveCustomer';
    }
    if (waitingList.some((c) => Boolean(this.cooking.findCounterWithExactRecipe(c.desiredRecipeId)))) {
      return 'hint.pickupFromCounter';
    }

    if (this.customers.findDirtyTable() && this.staff.getWaiters().length === 0) {
      return 'hint.cleanTable';
    }
    if (!hasFood && stoves.every((s) => s.state === StoveState.Idle)) return 'hint.clickStove';

    return null;
  }

  private formatSec(totalSec: number): string {
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  private requireElement(id: string): HTMLElement {
    const el = document.getElementById(id);
    if (!el) throw new Error(`Missing HUD element #${id}`);
    return el;
  }
}
