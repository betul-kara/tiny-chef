import { IEventBus } from '../core/interfaces/IEventBus';
import { IPlatformService } from '../core/interfaces/IFeatureServices';
import { IEconomyService, ILocalizationService } from '../core/interfaces/IServices';
import { IStaffService } from '../core/interfaces/ISimulationServices';
import { DialogHelpers } from './DialogHelpers';

interface UpgradeRowSpec {
  readonly icon: string;
  readonly title: string;
  readonly desc: string;
  readonly btnText: string;
  readonly disabled: boolean;
  readonly onClick: () => void;
}

/**
 * Native <dialog> Chef & Team Upgrades modal:
 * 1) Tiny Chef Walk & Clean Speed, 2) Tiny Chef Multi-Plate Tray,
 * 3) Hire Waiter (table service & cleaning), 4) Waiter Speed Upgrade.
 */
export class StaffModalPresenter {
  private readonly dialog: HTMLDialogElement;
  private readonly titleEl: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly listEl: HTMLElement;
  private readonly upgradeBtn: HTMLButtonElement;
  private readonly openBtn: HTMLButtonElement;

  private readonly staff: IStaffService;
  private readonly economy: IEconomyService;
  private readonly platform: IPlatformService;
  private readonly i18n: ILocalizationService;
  private readonly eventBus: IEventBus;

  constructor(
    staff: IStaffService,
    economy: IEconomyService,
    platform: IPlatformService,
    i18n: ILocalizationService,
    eventBus: IEventBus,
  ) {
    this.staff = staff;
    this.economy = economy;
    this.platform = platform;
    this.i18n = i18n;
    this.eventBus = eventBus;

    this.dialog = document.getElementById('staff-dialog') as HTMLDialogElement;
    this.titleEl = document.getElementById('staff-dialog-title') as HTMLElement;
    this.closeBtn = document.getElementById('staff-close-btn') as HTMLButtonElement;
    this.listEl = document.getElementById('staff-list') as HTMLElement;
    this.upgradeBtn = document.getElementById('btn-staff-upgrade') as HTMLButtonElement;
    this.openBtn = document.getElementById('btn-staff-open') as HTMLButtonElement;
  }

  public init(): void {
    DialogHelpers.enhanceModal(this.dialog, this.platform);
    this.openBtn.addEventListener('click', () => {
      this.render();
      DialogHelpers.openModal(this.dialog, this.platform);
    });

    this.eventBus.on('economy:changed', () => {
      if (this.dialog.open) this.render();
    });
    this.eventBus.on('staff:changed', () => {
      if (this.dialog.open) this.render();
    });
    this.eventBus.on('chef:upgraded', () => {
      if (this.dialog.open) this.render();
    });
    this.eventBus.on('locale:changed', () => {
      if (this.dialog.open) this.render();
    });
  }

  private render(): void {
    this.titleEl.textContent = `⚡ ${this.i18n.t('staff.modalTitle')}`;
    this.closeBtn.textContent = this.i18n.t('recipe.close');
    this.upgradeBtn.hidden = true;
    this.listEl.replaceChildren();

    for (const spec of this.buildRowSpecs()) {
      this.listEl.appendChild(this.createRow(spec));
    }
  }

  private buildRowSpecs(): UpgradeRowSpec[] {
    const lvl = this.economy.level;

    const speedMax = this.staff.chefSpeedLevel >= this.staff.maxChefSpeedLevel;
    const speedCost = this.staff.getChefSpeedUpgradeCost();
    const speedReq = this.staff.getChefSpeedReqLevel();
    const speedLocked = !speedMax && lvl < speedReq;

    const trayMax = this.staff.chefTrayLevel >= this.staff.maxChefTrayLevel;
    const trayCost = this.staff.getChefTrayUpgradeCost();
    const trayReq = this.staff.getChefTrayReqLevel();
    const trayLocked = !trayMax && lvl < trayReq;

    const waiterMax = !this.staff.canHireMore('waiter');
    const hireCost = this.staff.getHireCost('waiter');
    const hireReq = this.staff.getHireReqLevel('waiter');
    const hireLocked = !waiterMax && lvl < hireReq;
    const waiterCount = this.staff.getCount('waiter');

    const waiterSpdMax = this.staff.waiterLevel >= this.staff.maxWaiterLevel;
    const waiterSpdCost = this.staff.getUpgradeCost();
    const waiterSpdReq = this.staff.getWaiterSpeedReqLevel();
    const waiterSpdLocked = !waiterSpdMax && waiterCount > 0 && lvl < waiterSpdReq;

    const sousLvl = this.staff.sousChefLevel;
    const sousMax = sousLvl >= this.staff.maxSousChefLevel;
    const sousCost = this.staff.getSousChefCost();
    const sousReq = this.staff.getSousChefReqLevel();
    const sousLocked = !sousMax && lvl < sousReq;

    return [
      {
        icon: '👟',
        title: `${this.i18n.t('staff.chefSpeedTitle')} (Lv.${this.staff.chefSpeedLevel}/${this.staff.maxChefSpeedLevel})`,
        desc: this.i18n.t('staff.chefSpeedDesc'),
        btnText: speedMax
          ? this.i18n.t('staff.maxed')
          : speedLocked
            ? `🔒 Lv.${speedReq} · $${speedCost}`
            : this.i18n.t('staff.upgradeBtn', { cost: speedCost }),
        disabled: speedMax || speedLocked || !this.economy.canAfford(speedCost),
        onClick: () => this.staff.upgradeChefSpeed(),
      },
      {
        icon: '🍽️',
        title: `${this.i18n.t('staff.chefTrayTitle')} (${this.staff.chefTrayLevel}/${this.staff.maxChefTrayLevel})`,
        desc: this.i18n.t('staff.chefTrayDesc'),
        btnText: trayMax
          ? this.i18n.t('staff.maxed')
          : trayLocked
            ? `🔒 Lv.${trayReq} · $${trayCost}`
            : this.i18n.t('staff.upgradeBtn', { cost: trayCost }),
        disabled: trayMax || trayLocked || !this.economy.canAfford(trayCost),
        onClick: () => this.staff.upgradeChefTray(),
      },
      {
        icon: '🤵',
        title: `${this.i18n.t('staff.waiterTitle')} (${waiterCount}/3)`,
        desc: this.i18n.t('staff.waiterDesc'),
        btnText: waiterMax
          ? this.i18n.t('staff.maxed')
          : hireLocked
            ? `🔒 Lv.${hireReq} · $${hireCost}`
            : this.i18n.t('staff.hire', { cost: hireCost }),
        disabled: waiterMax || hireLocked || !this.economy.canAfford(hireCost),
        onClick: () => this.staff.hireStaff('waiter'),
      },
      {
        icon: '⚡',
        title: `${this.i18n.t('staff.waiterSpeedTitle')} (Lv.${this.staff.waiterLevel}/${this.staff.maxWaiterLevel})`,
        desc: this.i18n.t('staff.waiterSpeedDesc'),
        btnText: waiterSpdMax
          ? this.i18n.t('staff.maxed')
          : waiterCount === 0
            ? this.i18n.t('staff.hireWaiterFirst')
            : waiterSpdLocked
              ? `🔒 Lv.${waiterSpdReq} · $${waiterSpdCost}`
              : this.i18n.t('staff.upgradeBtn', { cost: waiterSpdCost }),
        disabled: waiterSpdMax || waiterCount === 0 || waiterSpdLocked || !this.economy.canAfford(waiterSpdCost),
        onClick: () => this.staff.upgradeStaff(),
      },
      {
        icon: '👨‍🍳',
        title: `${this.i18n.t('staff.sousChefTitle')} (Lv.${sousLvl}/${this.staff.maxSousChefLevel})`,
        desc: this.i18n.t('staff.sousChefDesc'),
        btnText: sousMax
          ? `✅ ${this.i18n.t('staff.maxed')}`
          : sousLocked
            ? `🔒 Lv.${sousReq} · $${sousCost}`
            : sousLvl === 0
              ? this.i18n.t('staff.hire', { cost: sousCost })
              : this.i18n.t('staff.upgradeBtn', { cost: sousCost }),
        disabled: sousMax || sousLocked || !this.economy.canAfford(sousCost),
        onClick: () => (sousLvl === 0 ? this.staff.hireSousChef() : this.staff.upgradeSousChef()),
      },
    ];
  }

  private createRow(spec: UpgradeRowSpec): HTMLElement {
    const row = document.createElement('div');
    row.className = 'staff-row';
    row.innerHTML = `
      <div class="staff-info">
        <span class="staff-icon">${spec.icon}</span>
        <div>
          <strong>${spec.title}</strong>
          <p>${spec.desc}</p>
        </div>
      </div>
    `;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'staff-hire-btn';
    btn.textContent = spec.btnText;
    btn.disabled = spec.disabled;
    btn.addEventListener('click', () => {
      spec.onClick();
      this.render();
    });

    row.appendChild(btn);
    return row;
  }
}
