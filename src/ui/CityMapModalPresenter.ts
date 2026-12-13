import { BranchDefinition, IBranchService } from '../core/interfaces/IBranchServices';
import { IEventBus } from '../core/interfaces/IEventBus';
import { IPlatformService } from '../core/interfaces/IFeatureServices';
import { IRecipeRepository } from '../core/interfaces/IRepositories';
import { IEconomyService, ILocalizationService } from '../core/interfaces/IServices';
import { DialogHelpers } from './DialogHelpers';

/**
 * 3-Shop City Map modal: displays Corner Bistro, Coastal Italian Trattoria,
 * and Sakura Sushi & Matcha House with dish previews, unlock goals, shop switching,
 * and collectible idle franchise income from inactive open branches.
 */
export class CityMapModalPresenter {
  private readonly openBtn: HTMLButtonElement;
  private readonly badgeEl: HTMLElement;
  private readonly dialog: HTMLDialogElement;
  private readonly titleEl: HTMLElement;
  private readonly subtitleEl: HTMLElement;
  private readonly collectBannerEl: HTMLElement;
  private readonly listEl: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;

  private readonly branchService: IBranchService;
  private readonly recipeRepo: IRecipeRepository;
  private readonly economy: IEconomyService;
  private readonly platform: IPlatformService;
  private readonly i18n: ILocalizationService;
  private readonly eventBus: IEventBus;
  private uiRefreshTimer = 0;

  constructor(
    branchService: IBranchService,
    recipeRepo: IRecipeRepository,
    economy: IEconomyService,
    platform: IPlatformService,
    i18n: ILocalizationService,
    eventBus: IEventBus,
  ) {
    this.branchService = branchService;
    this.recipeRepo = recipeRepo;
    this.economy = economy;
    this.platform = platform;
    this.i18n = i18n;
    this.eventBus = eventBus;

    this.openBtn = document.getElementById('btn-city-map') as HTMLButtonElement;
    this.badgeEl = document.getElementById('city-map-badge') as HTMLElement;
    this.dialog = document.getElementById('city-map-dialog') as HTMLDialogElement;
    this.titleEl = document.getElementById('city-map-title') as HTMLElement;
    this.subtitleEl = document.getElementById('city-map-subtitle') as HTMLElement;
    this.collectBannerEl = document.getElementById('city-collect-banner') as HTMLElement;
    this.listEl = document.getElementById('city-branch-list') as HTMLElement;
    this.closeBtn = document.getElementById('city-map-close-btn') as HTMLButtonElement;
  }

  public get isOpen(): boolean {
    return this.dialog.open;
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
    this.eventBus.on('branch:changed', refresh);
    this.eventBus.on('branch:unlocked', refresh);
    this.eventBus.on('branch:passiveCollected', refresh);
    this.eventBus.on('staff:changed', refresh);
    this.eventBus.on('locale:changed', refresh);

    this.renderButton();
  }

  public update(deltaSeconds: number): void {
    this.uiRefreshTimer -= deltaSeconds;
    if (this.uiRefreshTimer > 0) return;
    this.uiRefreshTimer = 1.5;
    this.renderButton();
    if (this.dialog.open) this.renderModal();
  }

  private renderButton(): void {
    const active = this.branchService.getActiveBranch();
    const pending = this.branchService.getTotalPendingPassiveCash();
    const unlockable = this.branchService.getUnlockableBranch();

    this.openBtn.replaceChildren(
      document.createTextNode(`🗺️ ${active.icon} ${this.i18n.t('hud.cityMap')}`),
      this.badgeEl,
    );

    if (unlockable) {
      this.badgeEl.hidden = false;
      this.badgeEl.textContent = '✨';
    } else if (pending >= 10) {
      this.badgeEl.hidden = false;
      this.badgeEl.textContent = `$${pending}`;
    } else {
      this.badgeEl.hidden = true;
    }
  }

  private renderModal(): void {
    this.titleEl.textContent = `🗺️ ${this.i18n.t('cityMap.title')}`;
    this.subtitleEl.textContent = `${this.i18n.t('cityMap.subtitle')} · ${this.i18n.t('cityMap.totalRevenue', {
      total: Math.floor(this.economy.totalEarnedCash),
    })}`;
    this.closeBtn.textContent = this.i18n.t('recipe.close');

    this.renderCollectBanner();
    this.listEl.replaceChildren();
    for (const branch of this.branchService.getAllBranches()) {
      this.listEl.appendChild(this.createBranchCard(branch));
    }
  }

  private renderCollectBanner(): void {
    const pending = this.branchService.getTotalPendingPassiveCash();
    this.collectBannerEl.replaceChildren();
    this.collectBannerEl.hidden = pending <= 0;
    if (pending <= 0) return;

    const label = document.createElement('span');
    label.textContent = `💰 ${this.i18n.t('cityMap.pendingCash', { cash: pending })}`;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'city-collect-btn';
    btn.textContent = this.i18n.t('cityMap.collectAll', { cash: pending });
    btn.addEventListener('click', () => {
      this.branchService.collectPassiveIncome();
      this.renderModal();
    });

    this.collectBannerEl.append(label, btn);
  }

  private createBranchCard(branch: BranchDefinition): HTMLElement {
    const isActive = this.branchService.activeBranchId === branch.id;
    const isUnlocked = this.branchService.isUnlocked(branch.id);
    const canUnlock = this.branchService.canUnlock(branch.id);
    const pending = this.branchService.getPendingPassiveCash(branch.id);
    const rate = this.branchService.getPassiveRatePerMin(branch.id);

    const card = document.createElement('div');
    card.className = `city-branch-card${isActive ? ' is-active' : !isUnlocked ? ' is-locked' : ''}`;
    card.style.setProperty('--branch-accent', branch.accentColor);

    const dishes = this.recipeRepo
      .getByBranch(branch.id)
      .map((r) => `${r.icon} ${this.i18n.t(r.nameKey)}`)
      .join(' · ');

    const revenue = Math.floor(this.economy.totalEarnedCash);
    const pct = branch.unlockRevenue > 0 ? Math.min(100, Math.round((revenue / branch.unlockRevenue) * 100)) : 100;

    card.innerHTML = `
      <div class="city-branch-head">
        <span class="city-branch-icon">${branch.icon}</span>
        <div class="city-branch-titles">
          <strong>${this.i18n.t(branch.nameKey)}</strong>
          <small>${this.i18n.t(branch.subtitleKey)}</small>
        </div>
        ${isActive ? `<span class="city-status-pill is-active">${this.i18n.t('cityMap.activeHere')}</span>` : ''}
      </div>
      <div class="city-branch-dishes">${dishes}</div>
      ${
        isUnlocked
          ? `<div class="city-branch-meta">
              <span>📈 ${this.i18n.t('cityMap.passiveRate', { rate })}</span>
              ${!isActive && pending > 0 ? `<span class="city-pending-chip">💵 +$${pending}</span>` : ''}
            </div>`
          : `<div class="city-lock-progress">
              <div class="city-lock-track"><div class="city-lock-fill" style="width:${pct}%"></div></div>
              <small>🔒 ${this.i18n.t('cityMap.lockedProgress', { current: revenue, target: branch.unlockRevenue })}</small>
            </div>`
      }
    `;

    const actions = document.createElement('div');
    actions.className = 'city-branch-actions';

    if (!isUnlocked) {
      const unlockBtn = document.createElement('button');
      unlockBtn.type = 'button';
      unlockBtn.className = 'city-action-btn is-unlock';
      unlockBtn.disabled = !canUnlock;
      unlockBtn.textContent = canUnlock
        ? `✨ ${this.i18n.t('cityMap.unlockShop')}`
        : `🔒 $${branch.unlockRevenue}`;
      unlockBtn.addEventListener('click', () => {
        if (this.branchService.unlockBranch(branch.id)) {
          this.dialog.close();
        }
      });
      actions.appendChild(unlockBtn);
    } else if (!isActive) {
      if (pending >= 1) {
        const collectBtn = document.createElement('button');
        collectBtn.type = 'button';
        collectBtn.className = 'city-action-btn is-collect';
        collectBtn.textContent = `💵 +$${pending}`;
        collectBtn.addEventListener('click', () => {
          this.branchService.collectPassiveIncome(branch.id);
          this.renderModal();
        });
        actions.appendChild(collectBtn);
      }

      const visitBtn = document.createElement('button');
      visitBtn.type = 'button';
      visitBtn.className = 'city-action-btn is-visit';
      visitBtn.textContent = `🚪 ${this.i18n.t('cityMap.visitShop')}`;
      visitBtn.addEventListener('click', () => {
        if (this.branchService.switchBranch(branch.id)) {
          this.dialog.close();
        }
      });
      actions.appendChild(visitBtn);
    }

    card.appendChild(actions);
    return card;
  }
}
