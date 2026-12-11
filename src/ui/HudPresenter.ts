import { ICafeStatusService } from '../core/interfaces/ICafeSoulServices';
import { IEventBus } from '../core/interfaces/IEventBus';
import { IBoosterService, IPlatformService, IRushHourService } from '../core/interfaces/IFeatureServices';
import { IRecipeRepository } from '../core/interfaces/IRepositories';
import { IMusicService } from '../core/interfaces/IThemeAndMusic';
import {
  IAudioService,
  IBuildService,
  IEconomyService,
  ILocalizationService,
  IMissionService,
  IUpdatable,
} from '../core/interfaces/IServices';
import { ICookingService, ICustomerService, IStaffService } from '../core/interfaces/ISimulationServices';
import { CookingStationType } from '../core/types/DomainModels';
import { StoveState } from '../core/types/GameEnums';

const STATION_NAME_KEYS: Record<CookingStationType, string> = {
  espresso_machine: 'furniture.espressoMachine',
  bakery_oven: 'furniture.bakeryOven',
  stove: 'furniture.stove',
};

/**
 * Manages top HUD counters, OPEN/CLOSED toggle, mission card, Rush Hour meter,
 * optional rewarded boosters, and onboarding hints.
 */
export class HudPresenter implements IUpdatable {
  private readonly economy: IEconomyService;
  private readonly missions: IMissionService;
  private readonly staff: IStaffService;
  private readonly cooking: ICookingService;
  private readonly recipeRepo: IRecipeRepository;
  private readonly customers: ICustomerService;
  private readonly buildService: IBuildService;
  private readonly rushHour: IRushHourService;
  private readonly boosters: IBoosterService;
  private readonly cafeStatus: ICafeStatusService;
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
  private readonly missionTitleEl: HTMLElement;
  private readonly missionFillEl: HTMLElement;
  private readonly missionCountEl: HTMLElement;
  private readonly missionClaimBtn: HTMLButtonElement;
  private readonly rushCardEl: HTMLElement;
  private readonly rushLabelEl: HTMLElement;
  private readonly rushFillEl: HTMLElement;
  private readonly boostCashBtn: HTMLButtonElement;
  private readonly boostSpeedBtn: HTMLButtonElement;
  private readonly staffOpenBtn: HTMLButtonElement;
  private readonly avatarOpenBtn: HTMLButtonElement;
  private readonly dailyOpenBtn: HTMLButtonElement;
  private readonly soundBtn: HTMLButtonElement;
  private readonly musicBtn: HTMLButtonElement;
  private readonly langBtn: HTMLButtonElement;
  private readonly hintBannerEl: HTMLElement;

  private hintRefreshTimer = 0;

  constructor(
    economy: IEconomyService,
    missions: IMissionService,
    staff: IStaffService,
    cooking: ICookingService,
    recipeRepo: IRecipeRepository,
    customers: ICustomerService,
    buildService: IBuildService,
    rushHour: IRushHourService,
    boosters: IBoosterService,
    cafeStatus: ICafeStatusService,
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
    this.recipeRepo = recipeRepo;
    this.customers = customers;
    this.buildService = buildService;
    this.rushHour = rushHour;
    this.boosters = boosters;
    this.cafeStatus = cafeStatus;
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
    this.missionTitleEl = this.requireElement('mission-title');
    this.missionFillEl = this.requireElement('mission-progress-fill');
    this.missionCountEl = this.requireElement('mission-count');
    this.missionClaimBtn = this.requireElement('mission-claim-btn') as HTMLButtonElement;
    this.rushCardEl = this.requireElement('rush-card');
    this.rushLabelEl = this.requireElement('rush-label');
    this.rushFillEl = this.requireElement('rush-fill');
    this.boostCashBtn = this.requireElement('btn-boost-cash') as HTMLButtonElement;
    this.boostSpeedBtn = this.requireElement('btn-boost-speed') as HTMLButtonElement;
    this.staffOpenBtn = this.requireElement('btn-staff-open') as HTMLButtonElement;
    this.avatarOpenBtn = this.requireElement('btn-avatar') as HTMLButtonElement;
    this.dailyOpenBtn = this.requireElement('btn-daily') as HTMLButtonElement;
    this.soundBtn = this.requireElement('btn-sound') as HTMLButtonElement;
    this.musicBtn = this.requireElement('btn-music') as HTMLButtonElement;
    this.langBtn = this.requireElement('btn-lang') as HTMLButtonElement;
    this.hintBannerEl = this.requireElement('onboarding-hint');
  }

  public init(): void {
    this.bindControls();
    this.subscribeEvents();
    this.renderAll();
  }

  public update(deltaSeconds: number): void {
    this.hintRefreshTimer -= deltaSeconds;
    if (this.hintRefreshTimer <= 0) {
      this.hintRefreshTimer = 0.4;
      this.renderOnboardingHint();
    }
  }

  private bindControls(): void {
    this.statusBtn.addEventListener('click', () => this.cafeStatus.toggleOpen());
    this.missionClaimBtn.addEventListener('click', () => {
      if (this.missions.claimActiveMission()) {
        this.platform.happytime();
      }
    });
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
  }

  private subscribeEvents(): void {
    this.eventBus.on('economy:changed', () => this.renderEconomy());
    this.eventBus.on('economy:levelUp', ({ level }) => {
      this.platform.happytime();
      this.eventBus.emit('ui:toast', {
        message: this.i18n.t('toast.levelUp', { level }),
        tone: 'success',
      });
      this.announceUnlockedRecipes(level);
    });
    this.eventBus.on('cafe:statusChanged', () => this.renderCafeStatus());
    this.eventBus.on('mission:updated', () => this.renderMission());
    this.eventBus.on('rushHour:changed', () => this.renderRushHour());
    this.eventBus.on('booster:changed', () => this.renderBoosters());
    this.eventBus.on('staff:changed', () => this.renderDockLabels());
    this.eventBus.on('locale:changed', () => this.renderAll());
  }

  private announceUnlockedRecipes(level: number): void {
    const newlyUnlocked = this.recipeRepo.getAll().filter((r) => r.unlockLevel === level);
    if (newlyUnlocked.length === 0) return;

    const ownedStations = this.cooking.getOwnedStationTypes();
    for (const recipe of newlyUnlocked) {
      const key = ownedStations.has(recipe.station) ? 'toast.recipeUnlocked' : 'toast.recipeUnlockedBuyStation';
      this.eventBus.emit('ui:toast', {
        message: this.i18n.t(key, {
          recipe: this.i18n.t(recipe.nameKey),
          station: this.i18n.t(STATION_NAME_KEYS[recipe.station]),
        }),
        tone: 'info',
      });
    }
  }

  private renderAll(): void {
    this.renderEconomy();
    this.renderCafeStatus();
    this.renderMission();
    this.renderRushHour();
    this.renderBoosters();
    this.renderDockLabels();
    this.renderUtilityButtons();
    this.renderOnboardingHint();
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
  }

  private renderMission(): void {
    const active = this.missions.getActiveMission();
    if (!active) {
      this.missionTitleEl.textContent = this.i18n.t('hud.allMissionsDone');
      this.missionFillEl.style.width = '100%';
      this.missionCountEl.textContent = '★';
      this.missionClaimBtn.hidden = true;
      return;
    }

    const { definition, progress, isCompleted } = active;
    this.missionTitleEl.textContent = this.i18n.t(definition.descriptionKey);
    const pct = Math.min(100, Math.round((progress / definition.target) * 100));
    this.missionFillEl.style.width = `${pct}%`;
    this.missionCountEl.textContent = `${progress}/${definition.target}`;
    this.missionClaimBtn.hidden = !isCompleted;
    this.missionClaimBtn.textContent = `${this.i18n.t('hud.claim')} +$${definition.cashReward}`;
  }

  private renderRushHour(): void {
    this.rushCardEl.classList.toggle('is-active', this.rushHour.isActive);
    this.rushLabelEl.textContent = this.rushHour.isActive
      ? `🔥 ${this.i18n.t('hud.rushActive', { sec: Math.ceil(this.rushHour.remainingSeconds) })}`
      : `🔥 ${this.i18n.t('hud.rushCharging')}`;
    this.rushFillEl.style.width = `${Math.round(this.rushHour.chargeRatio * 100)}%`;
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
    const totalStaff = this.staff.getCount('waiter') + this.staff.getCount('sousChef');
    this.staffOpenBtn.textContent = `👥 ${this.i18n.t('hud.staffBtn')} (${totalStaff})`;
    this.avatarOpenBtn.innerHTML = `<span>🎩</span><small>${this.i18n.t('hud.avatarBtn')}</small>`;
    this.dailyOpenBtn.innerHTML = `<span>🎁</span><small>${this.i18n.t('hud.dailyBtn')}</small>`;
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
      return;
    }

    const hintKey = this.resolveCurrentHintKey();
    if (!hintKey) {
      this.hintBannerEl.hidden = true;
      return;
    }

    this.hintBannerEl.hidden = false;
    this.hintBannerEl.textContent = this.i18n.t(hintKey);
  }

  private resolveCurrentHintKey(): string | null {
    const stoves = this.cooking.getStoves();
    if (stoves.some((s) => s.isReady)) return 'hint.collectStove';

    const canServeMatch = this.customers
      .getWaitingCustomers()
      .some((c) => Boolean(this.cooking.findCounterWithExactRecipe(c.desiredRecipeId)));
    if (canServeMatch) return 'hint.serveCustomer';

    const hasFood = Boolean(this.cooking.findCounterWithFood());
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
