import { IEventBus } from '../core/interfaces/IEventBus';
import { IPlatformService } from '../core/interfaces/IFeatureServices';
import { IEconomyService, ILocalizationService } from '../core/interfaces/IServices';
import { IStaffService, StaffType } from '../core/interfaces/ISimulationServices';
import { DialogHelpers } from './DialogHelpers';

interface RoleViewSpec {
  readonly type: StaffType;
  readonly icon: string;
  readonly titleKey: string;
  readonly descKey: string;
}

const ROLES: readonly RoleViewSpec[] = [
  { type: 'waiter', icon: '🤵', titleKey: 'staff.waiterTitle', descKey: 'staff.waiterDesc' },
  { type: 'sousChef', icon: '👩‍🍳', titleKey: 'staff.sousChefTitle', descKey: 'staff.sousChefDesc' },
  { type: 'busboy', icon: '🧹', titleKey: 'staff.busboyTitle', descKey: 'staff.busboyDesc' },
];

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
    this.upgradeBtn.addEventListener('click', () => {
      this.staff.upgradeStaff();
      this.render();
    });

    this.eventBus.on('economy:changed', () => {
      if (this.dialog.open) this.render();
    });
    this.eventBus.on('staff:changed', () => {
      if (this.dialog.open) this.render();
    });
    this.eventBus.on('locale:changed', () => this.render());
  }

  private render(): void {
    this.titleEl.textContent = this.i18n.t('staff.modalTitle');
    this.closeBtn.textContent = this.i18n.t('recipe.close');
    this.listEl.replaceChildren();

    for (const role of ROLES) {
      this.listEl.appendChild(this.createRoleRow(role));
    }

    const totalHired =
      this.staff.getCount('waiter') + this.staff.getCount('sousChef') + this.staff.getCount('busboy');
    const upgCost = this.staff.getUpgradeCost();
    this.upgradeBtn.textContent = `⚡ ${this.i18n.t('staff.upgradeAll', {
      level: this.staff.waiterLevel + 1,
      cost: upgCost,
    })}`;
    this.upgradeBtn.disabled = totalHired === 0 || !this.economy.canAfford(upgCost);
  }

  private createRoleRow(role: RoleViewSpec): HTMLElement {
    const row = document.createElement('div');
    row.className = 'staff-row';
    const count = this.staff.getCount(role.type);
    const canMore = this.staff.canHireMore(role.type);
    const cost = this.staff.getHireCost(role.type);

    row.innerHTML = `
      <div class="staff-info">
        <span class="staff-icon">${role.icon}</span>
        <div>
          <strong>${this.i18n.t(role.titleKey)} (${count})</strong>
          <p>${this.i18n.t(role.descKey)}</p>
        </div>
      </div>
    `;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'staff-hire-btn';
    btn.textContent = canMore ? this.i18n.t('staff.hire', { cost }) : this.i18n.t('staff.maxed');
    btn.disabled = !canMore || !this.economy.canAfford(cost);
    btn.addEventListener('click', () => {
      this.staff.hireStaff(role.type);
      this.render();
    });

    row.appendChild(btn);
    return row;
  }
}
