import { IEventBus } from '../core/interfaces/IEventBus';
import {
  IAudioService,
  IBuildService,
  IEconomyService,
  ILocalizationService,
  IMissionService,
  IUpdatable,
} from '../core/interfaces/IServices';
import { ICookingService, ICustomerService, IStaffService } from '../core/interfaces/ISimulationServices';
import { StoveState } from '../core/types/GameEnums';

/**
 * Manages top HUD counters, active mission card, waiter action button, and guided onboarding hint.
 */
export class HudPresenter implements IUpdatable {
  private readonly economy: IEconomyService;
  private readonly missions: IMissionService;
  private readonly staff: IStaffService;
  private readonly cooking: ICookingService;
  private readonly customers: ICustomerService;
  private readonly buildService: IBuildService;
  private readonly audio: IAudioService;
  private readonly i18n: ILocalizationService;
  private readonly eventBus: IEventBus;
  private readonly onReset: () => void;

  private readonly levelEl: HTMLElement;
  private readonly xpFillEl: HTMLElement;
  private readonly cashEl: HTMLElement;
  private readonly gemsEl: HTMLElement;
  private readonly missionTitleEl: HTMLElement;
  private readonly missionFillEl: HTMLElement;
  private readonly missionCountEl: HTMLElement;
  private readonly missionClaimBtn: HTMLButtonElement;
  private readonly waiterBtn: HTMLButtonElement;
  private readonly soundBtn: HTMLButtonElement;
  private readonly langBtn: HTMLButtonElement;
  private readonly resetBtn: HTMLButtonElement;
  private readonly hintBannerEl: HTMLElement;

  private hintRefreshTimer = 0;

  constructor(
    economy: IEconomyService,
    missions: IMissionService,
    staff: IStaffService,
    cooking: ICookingService,
    customers: ICustomerService,
    buildService: IBuildService,
    audio: IAudioService,
    i18n: ILocalizationService,
    eventBus: IEventBus,
    onReset: () => void,
  ) {
    this.economy = economy;
    this.missions = missions;
    this.staff = staff;
    this.cooking = cooking;
    this.customers = customers;
    this.buildService = buildService;
    this.audio = audio;
    this.i18n = i18n;
    this.eventBus = eventBus;
    this.onReset = onReset;

    this.levelEl = this.requireElement('hud-level');
    this.xpFillEl = this.requireElement('hud-xp-fill');
    this.cashEl = this.requireElement('hud-cash');
    this.gemsEl = this.requireElement('hud-gems');
    this.missionTitleEl = this.requireElement('mission-title');
    this.missionFillEl = this.requireElement('mission-progress-fill');
    this.missionCountEl = this.requireElement('mission-count');
    this.missionClaimBtn = this.requireElement('mission-claim-btn') as HTMLButtonElement;
    this.waiterBtn = this.requireElement('btn-waiter') as HTMLButtonElement;
    this.soundBtn = this.requireElement('btn-sound') as HTMLButtonElement;
    this.langBtn = this.requireElement('btn-lang') as HTMLButtonElement;
    this.resetBtn = this.requireElement('btn-reset') as HTMLButtonElement;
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
    this.missionClaimBtn.addEventListener('click', () => this.missions.claimActiveMission());
    this.waiterBtn.addEventListener('click', () => {
      if (this.staff.canHireMore()) {
        this.staff.hireWaiter();
      } else {
        this.staff.upgradeWaiters();
      }
      this.renderWaiterButton();
    });
    this.soundBtn.addEventListener('click', () => {
      this.audio.toggleMute();
      this.renderUtilityButtons();
    });
    this.langBtn.addEventListener('click', () => {
      const next = this.i18n.getLocale() === 'en' ? 'tr' : 'en';
      this.i18n.setLocale(next);
    });
    this.resetBtn.addEventListener('click', () => this.onReset());
  }

  private subscribeEvents(): void {
    this.eventBus.on('economy:changed', () => {
      this.renderEconomy();
      this.renderWaiterButton();
    });
    this.eventBus.on('economy:levelUp', ({ level }) => {
      this.eventBus.emit('ui:toast', {
        message: this.i18n.t('toast.levelUp', { level }),
        tone: 'success',
      });
    });
    this.eventBus.on('mission:updated', () => this.renderMission());
    this.eventBus.on('staff:hired', () => this.renderWaiterButton());
    this.eventBus.on('staff:upgraded', () => this.renderWaiterButton());
    this.eventBus.on('locale:changed', () => this.renderAll());
  }

  private renderAll(): void {
    this.renderEconomy();
    this.renderMission();
    this.renderWaiterButton();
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

  private renderWaiterButton(): void {
    if (this.staff.canHireMore()) {
      const cost = this.staff.getHireCost();
      this.waiterBtn.textContent = `🤵 ${this.i18n.t('hud.hireWaiter', { cost })}`;
      this.waiterBtn.disabled = !this.economy.canAfford(cost);
    } else {
      const cost = this.staff.getUpgradeCost();
      this.waiterBtn.textContent = `⚡ ${this.i18n.t('hud.upgradeWaiter', {
        level: this.staff.waiterLevel + 1,
        cost,
      })}`;
      this.waiterBtn.disabled = !this.economy.canAfford(cost);
    }
  }

  private renderUtilityButtons(): void {
    this.soundBtn.textContent = this.audio.isMuted() ? '🔇' : '🔊';
    this.soundBtn.title = this.i18n.t(this.audio.isMuted() ? 'hud.soundOff' : 'hud.soundOn');
    this.langBtn.textContent = this.i18n.getLocale().toUpperCase();
    this.resetBtn.textContent = this.i18n.t('hud.resetSave');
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

    const hasFood = Boolean(this.cooking.findCounterWithFood());
    if (hasFood && this.customers.findWaitingCustomer()) return 'hint.serveCustomer';
    if (this.customers.findDirtyTable() && this.staff.getWaiters().length === 0) return 'hint.cleanTable';
    if (!hasFood && stoves.every((s) => s.state === StoveState.Idle)) return 'hint.clickStove';

    return null;
  }

  private requireElement(id: string): HTMLElement {
    const el = document.getElementById(id);
    if (!el) throw new Error(`Missing HUD element #${id}`);
    return el;
  }
}
