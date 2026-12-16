import { ICafeStatusService } from '../core/interfaces/ICafeSoulServices';
import { IEventBus } from '../core/interfaces/IEventBus';
import { IAvatarService, IPlatformService } from '../core/interfaces/IFeatureServices';
import { IAvatarRepository } from '../core/interfaces/IRepositories';
import { ILocalizationService } from '../core/interfaces/IServices';
import { ChefGender } from '../core/types/DomainModels';
import { ChefAvatarRenderer } from '../rendering/ChefAvatarRenderer';
import { DialogHelpers } from './DialogHelpers';

/**
 * First-visit 2-step Welcome Modal:
 * 1) Cozy cafe welcome crest & Cafe Name input
 * 2) Female Chef vs Male Chef visual character selection before opening the doors.
 */
export class WelcomeModalPresenter {
  private readonly dialog: HTMLDialogElement;
  private readonly stepIntroEl: HTMLElement;
  private readonly stepGenderEl: HTMLElement;
  private readonly langBtn: HTMLButtonElement;
  private readonly heroCanvas: HTMLCanvasElement;
  private readonly titleEl: HTMLElement;
  private readonly subtitleEl: HTMLElement;
  private readonly nameLabelEl: HTMLElement;
  private readonly nameInputEl: HTMLInputElement;
  private readonly nextBtn: HTMLButtonElement;
  private readonly genderTitleEl: HTMLElement;
  private readonly femaleBtn: HTMLButtonElement;
  private readonly maleBtn: HTMLButtonElement;
  private readonly femaleCanvas: HTMLCanvasElement;
  private readonly maleCanvas: HTMLCanvasElement;
  private readonly femaleLabelEl: HTMLElement;
  private readonly maleLabelEl: HTMLElement;
  private readonly startBtn: HTMLButtonElement;

  private selectedGender: ChefGender = 'female';

  private readonly avatarService: IAvatarService;
  private readonly avatarRepo: IAvatarRepository;
  private readonly cafeStatus: ICafeStatusService;
  private readonly platform: IPlatformService;
  private readonly i18n: ILocalizationService;
  private readonly eventBus: IEventBus;

  constructor(
    avatarService: IAvatarService,
    avatarRepo: IAvatarRepository,
    cafeStatus: ICafeStatusService,
    platform: IPlatformService,
    i18n: ILocalizationService,
    eventBus: IEventBus,
  ) {
    this.avatarService = avatarService;
    this.avatarRepo = avatarRepo;
    this.cafeStatus = cafeStatus;
    this.platform = platform;
    this.i18n = i18n;
    this.eventBus = eventBus;

    this.dialog = document.getElementById('welcome-dialog') as HTMLDialogElement;
    this.stepIntroEl = document.getElementById('welcome-step-intro') as HTMLElement;
    this.stepGenderEl = document.getElementById('welcome-step-gender') as HTMLElement;
    this.langBtn = document.getElementById('btn-welcome-lang') as HTMLButtonElement;
    this.heroCanvas = document.getElementById('welcome-hero-canvas') as HTMLCanvasElement;
    this.titleEl = document.getElementById('welcome-title') as HTMLElement;
    this.subtitleEl = document.getElementById('welcome-subtitle') as HTMLElement;
    this.nameLabelEl = document.getElementById('welcome-name-label') as HTMLElement;
    this.nameInputEl = document.getElementById('welcome-cafe-name') as HTMLInputElement;
    this.nextBtn = document.getElementById('btn-welcome-next') as HTMLButtonElement;
    this.genderTitleEl = document.getElementById('welcome-gender-title') as HTMLElement;
    this.femaleBtn = document.getElementById('btn-gender-female') as HTMLButtonElement;
    this.maleBtn = document.getElementById('btn-gender-male') as HTMLButtonElement;
    this.femaleCanvas = document.getElementById('welcome-female-canvas') as HTMLCanvasElement;
    this.maleCanvas = document.getElementById('welcome-male-canvas') as HTMLCanvasElement;
    this.femaleLabelEl = document.getElementById('welcome-female-label') as HTMLElement;
    this.maleLabelEl = document.getElementById('welcome-male-label') as HTMLElement;
    this.startBtn = document.getElementById('btn-welcome-start') as HTMLButtonElement;
  }

  public init(): void {
    DialogHelpers.enhanceModal(this.dialog, this.platform);
    this.selectedGender = this.avatarService.getLoadout().gender;

    this.langBtn.addEventListener('click', () => {
      const next = this.i18n.getLocale() === 'en' ? 'tr' : 'en';
      this.i18n.setLocale(next);
    });

    this.nextBtn.addEventListener('click', () => {
      this.stepIntroEl.hidden = true;
      this.stepGenderEl.hidden = false;
      this.renderGenderStep();
    });

    this.femaleBtn.addEventListener('click', () => {
      this.selectedGender = 'female';
      this.avatarService.setGender('female');
      this.renderGenderCardsSelection();
    });

    this.maleBtn.addEventListener('click', () => {
      this.selectedGender = 'male';
      this.avatarService.setGender('male');
      this.renderGenderCardsSelection();
    });

    this.startBtn.addEventListener('click', () => this.finishSetup());
    this.dialog.addEventListener('close', () => {
      if (!this.avatarService.hasCompletedSetup) {
        this.applyPendingChoices();
        this.avatarService.completeSetup();
      }
    });

    this.eventBus.on('assets:loaded', () => {
      if (this.dialog.open) this.renderAll();
    });
    this.eventBus.on('locale:changed', () => {
      if (this.dialog.open) this.renderAll();
    });

    if (!this.avatarService.hasCompletedSetup) {
      this.stepIntroEl.hidden = false;
      this.stepGenderEl.hidden = true;
      this.nameInputEl.value = this.cafeStatus.cafeName;
      this.renderAll();
      DialogHelpers.openModal(this.dialog, this.platform);
    }
  }

  private finishSetup(): void {
    this.applyPendingChoices();
    this.avatarService.completeSetup();
    this.dialog.close('started');
  }

  private applyPendingChoices(): void {
    this.avatarService.setGender(this.selectedGender);
    const entered = this.nameInputEl.value.trim();
    if (entered.length > 0 && entered !== this.cafeStatus.cafeName) {
      this.cafeStatus.setCafeName(entered);
    }
  }

  private renderAll(): void {
    this.langBtn.textContent = this.i18n.getLocale().toUpperCase();
    this.titleEl.textContent = this.i18n.t('welcome.title');
    this.subtitleEl.textContent = this.i18n.t('welcome.subtitle');
    this.nameLabelEl.textContent = this.i18n.t('welcome.cafeNameLabel');
    this.nameInputEl.placeholder = this.i18n.t('rename.placeholder');
    this.nextBtn.textContent = `${this.i18n.t('welcome.nextBtn')} →`;
    this.drawHeroCrest();
    this.renderGenderStep();
  }

  private renderGenderStep(): void {
    this.genderTitleEl.textContent = this.i18n.t('welcome.chooseChef');
    this.femaleLabelEl.textContent = `👩‍🍳 ${this.i18n.t('welcome.femaleChef')}`;
    this.maleLabelEl.textContent = `👨‍🍳 ${this.i18n.t('welcome.maleChef')}`;
    this.startBtn.textContent = `☕ ${this.i18n.t('welcome.startBtn')}`;
    this.renderGenderCardsSelection();
    this.drawGenderPortrait(this.femaleCanvas, 'female');
    this.drawGenderPortrait(this.maleCanvas, 'male');
  }

  private renderGenderCardsSelection(): void {
    this.femaleBtn.classList.toggle('is-selected', this.selectedGender === 'female');
    this.maleBtn.classList.toggle('is-selected', this.selectedGender === 'male');
  }

  private drawHeroCrest(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = 128;
    const cssH = 92;
    this.heroCanvas.width = cssW * dpr;
    this.heroCanvas.height = cssH * dpr;
    const ctx = this.heroCanvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    ctx.fillStyle = '#fde68a';
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cssW * 0.5, cssH * 0.52, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const base = this.avatarService.getLoadout();
    ChefAvatarRenderer.drawChef(
      ctx,
      cssW * 0.5,
      cssH * 0.88,
      0.95,
      base,
      this.avatarRepo,
      false,
    );
  }

  private drawGenderPortrait(canvas: HTMLCanvasElement, gender: ChefGender): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = 120;
    const cssH = 136;
    canvas.width = cssW * dpr;
    canvas.height = cssH * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    ctx.fillStyle = gender === 'female' ? '#fdf2f8' : '#eff6ff';
    ctx.beginPath();
    ctx.arc(cssW * 0.5, cssH * 0.52, 48, 0, Math.PI * 2);
    ctx.fill();

    const previewLoadout = {
      ...this.avatarService.getLoadout(),
      gender,
      hairId: gender === 'female' ? 'hair_brown' : 'hair_midnight',
      hatId: 'hat_toque',
      apronId: 'apron_white',
    };
    ChefAvatarRenderer.drawChef(ctx, cssW * 0.5, cssH * 0.89, 1.38, previewLoadout, this.avatarRepo, true);
  }
}
