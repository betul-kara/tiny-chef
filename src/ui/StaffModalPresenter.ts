import { IEventBus } from '../core/interfaces/IEventBus';
import { IPlatformService } from '../core/interfaces/IFeatureServices';
import { IEconomyService, ILocalizationService } from '../core/interfaces/IServices';
import { IStaffService } from '../core/interfaces/ISimulationServices';
import { DialogHelpers } from './DialogHelpers';

interface UpgradeRowSpec {
  readonly key: string;
  readonly icon: string;
  readonly title: string;
  readonly desc: string;
  readonly cost: number;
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

  private pendingRowKey: string | null = null;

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
      this.pendingRowKey = null;
      this.render();
      DialogHelpers.openModal(this.dialog, this.platform);
    });
    this.dialog.addEventListener('close', () => {
      this.pendingRowKey = null;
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
    const speedMax = this.staff.chefSpeedLevel >= this.staff.maxChefSpeedLevel;
    const speedCost = this.staff.getChefSpeedUpgradeCost();

    const trayMax = this.staff.chefTrayLevel >= this.staff.maxChefTrayLevel;
    const trayCost = this.staff.getChefTrayUpgradeCost();

    const waiterMax = !this.staff.canHireMore('waiter');
    const hireCost = this.staff.getHireCost('waiter');
    const waiterCount = this.staff.getCount('waiter');

    const waiterSpdMax = this.staff.waiterLevel >= this.staff.maxWaiterLevel;
    const waiterSpdCost = this.staff.getUpgradeCost();

    return [
      {
        key: 'chefSpeed',
        icon: '👟',
        title: `${this.i18n.t('staff.chefSpeedTitle')} (Lv.${this.staff.chefSpeedLevel}/${this.staff.maxChefSpeedLevel})`,
        desc: this.i18n.t('staff.chefSpeedDesc'),
        cost: speedCost,
        btnText: speedMax ? this.i18n.t('staff.maxed') : this.i18n.t('staff.upgradeBtn', { cost: speedCost }),
        disabled: speedMax || !this.economy.canAfford(speedCost),
        onClick: () => this.staff.upgradeChefSpeed(),
      },
      {
        key: 'chefTray',
        icon: '🍽️',
        title: `${this.i18n.t('staff.chefTrayTitle')} (${this.staff.chefTrayLevel}/${this.staff.maxChefTrayLevel})`,
        desc: this.i18n.t('staff.chefTrayDesc'),
        cost: trayCost,
        btnText: trayMax ? this.i18n.t('staff.maxed') : this.i18n.t('staff.upgradeBtn', { cost: trayCost }),
        disabled: trayMax || !this.economy.canAfford(trayCost),
        onClick: () => this.staff.upgradeChefTray(),
      },
      {
        key: 'hireWaiter',
        icon: '🤵',
        title: `${this.i18n.t('staff.waiterTitle')} (${waiterCount}/3)`,
        desc: this.i18n.t('staff.waiterDesc'),
        cost: hireCost,
        btnText: waiterMax ? this.i18n.t('staff.maxed') : this.i18n.t('staff.hire', { cost: hireCost }),
        disabled: waiterMax || !this.economy.canAfford(hireCost),
        onClick: () => this.staff.hireStaff('waiter'),
      },
      {
        key: 'waiterSpeed',
        icon: '⚡',
        title: `${this.i18n.t('staff.waiterSpeedTitle')} (Lv.${this.staff.waiterLevel}/${this.staff.maxWaiterLevel})`,
        desc: this.i18n.t('staff.waiterSpeedDesc'),
        cost: waiterSpdCost,
        btnText: waiterSpdMax
          ? this.i18n.t('staff.maxed')
          : waiterCount === 0
            ? this.i18n.t('staff.hireWaiterFirst')
            : this.i18n.t('staff.upgradeBtn', { cost: waiterSpdCost }),
        disabled: waiterSpdMax || waiterCount === 0 || !this.economy.canAfford(waiterSpdCost),
        onClick: () => this.staff.upgradeStaff(),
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

    if (this.pendingRowKey === spec.key) {
      const actions = document.createElement('div');
      actions.className = 'staff-confirm-actions';

      const confirmBtn = document.createElement('button');
      confirmBtn.type = 'button';
      confirmBtn.className = 'staff-hire-btn is-confirm';
      confirmBtn.textContent = `✅ ${this.i18n.t('build.confirmBuy', { price: `$${spec.cost}` })}`;
      confirmBtn.disabled = spec.disabled;
      confirmBtn.addEventListener('click', () => {
        this.pendingRowKey = null;
        spec.onClick();
        this.render();
      });

      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'mini-btn';
      cancelBtn.textContent = '✖';
      cancelBtn.addEventListener('click', () => {
        this.pendingRowKey = null;
        this.render();
      });

      actions.append(confirmBtn, cancelBtn);
      row.appendChild(actions);
      return row;
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'staff-hire-btn';
    btn.textContent = spec.btnText;
    btn.disabled = spec.disabled;
    btn.addEventListener('click', () => {
      this.pendingRowKey = spec.key;
      this.render();
    });

    row.appendChild(btn);
    return row;
  }
}
