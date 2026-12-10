import { IEventBus } from '../core/interfaces/IEventBus';
import { IAvatarService, IPlatformService } from '../core/interfaces/IFeatureServices';
import { IAvatarRepository } from '../core/interfaces/IRepositories';
import { IEconomyService, ILocalizationService } from '../core/interfaces/IServices';
import { AvatarItemDefinition } from '../core/types/DomainModels';
import { DialogHelpers } from './DialogHelpers';

const SLOTS: readonly { slot: AvatarItemDefinition['slot']; labelKey: string }[] = [
  { slot: 'hat', labelKey: 'avatar.slotHat' },
  { slot: 'hair', labelKey: 'avatar.slotHair' },
  { slot: 'apron', labelKey: 'avatar.slotApron' },
];

export class AvatarModalPresenter {
  private readonly dialog: HTMLDialogElement;
  private readonly titleEl: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly contentEl: HTMLElement;
  private readonly openBtn: HTMLButtonElement;

  private readonly avatarService: IAvatarService;
  private readonly avatarRepo: IAvatarRepository;
  private readonly economy: IEconomyService;
  private readonly platform: IPlatformService;
  private readonly i18n: ILocalizationService;
  private readonly eventBus: IEventBus;

  constructor(
    avatarService: IAvatarService,
    avatarRepo: IAvatarRepository,
    economy: IEconomyService,
    platform: IPlatformService,
    i18n: ILocalizationService,
    eventBus: IEventBus,
  ) {
    this.avatarService = avatarService;
    this.avatarRepo = avatarRepo;
    this.economy = economy;
    this.platform = platform;
    this.i18n = i18n;
    this.eventBus = eventBus;

    this.dialog = document.getElementById('avatar-dialog') as HTMLDialogElement;
    this.titleEl = document.getElementById('avatar-dialog-title') as HTMLElement;
    this.closeBtn = document.getElementById('avatar-close-btn') as HTMLButtonElement;
    this.contentEl = document.getElementById('avatar-content') as HTMLElement;
    this.openBtn = document.getElementById('btn-avatar') as HTMLButtonElement;
  }

  public init(): void {
    DialogHelpers.enhanceModal(this.dialog, this.platform);
    this.openBtn.addEventListener('click', () => {
      this.render();
      DialogHelpers.openModal(this.dialog, this.platform);
    });
    this.eventBus.on('avatar:changed', () => {
      if (this.dialog.open) this.render();
    });
    this.eventBus.on('locale:changed', () => {
      if (this.dialog.open) this.render();
    });
  }

  private render(): void {
    this.titleEl.textContent = this.i18n.t('avatar.modalTitle');
    this.closeBtn.textContent = this.i18n.t('recipe.close');
    this.contentEl.replaceChildren();

    const loadout = this.avatarService.getLoadout();

    for (const group of SLOTS) {
      const section = document.createElement('section');
      section.className = 'avatar-section';
      const heading = document.createElement('h2');
      heading.textContent = this.i18n.t(group.labelKey);
      section.appendChild(heading);

      const row = document.createElement('div');
      row.className = 'avatar-row';
      for (const item of this.avatarRepo.getBySlot(group.slot)) {
        const isEquipped =
          loadout.hairId === item.id || loadout.hatId === item.id || loadout.apronId === item.id;
        row.appendChild(this.createAvatarCard(item, isEquipped));
      }
      section.appendChild(row);
      this.contentEl.appendChild(section);
    }
  }

  private createAvatarCard(item: AvatarItemDefinition, isEquipped: boolean): HTMLButtonElement {
    const unlocked = this.avatarService.isUnlocked(item.id);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `avatar-card${isEquipped ? ' is-equipped' : ''}`;
    btn.disabled = !unlocked && !this.economy.canAfford(item.cashCost, item.gemCost);

    const priceLabel = isEquipped
      ? `✅ ${this.i18n.t('avatar.equipped')}`
      : unlocked
        ? this.i18n.t('avatar.equip')
        : item.gemCost > 0
          ? `💎 ${item.gemCost}`
          : `$${item.cashCost}`;

    btn.innerHTML = `
      <span class="avatar-swatch" style="background:${item.color}"></span>
      <span class="avatar-label">${this.i18n.t(item.nameKey)}</span>
      <span class="avatar-price">${priceLabel}</span>
    `;

    btn.addEventListener('click', () => this.avatarService.buyOrEquip(item.id));
    return btn;
  }
}
