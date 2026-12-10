import { IEventBus } from '../core/interfaces/IEventBus';
import { IExpansionService, IPlatformService } from '../core/interfaces/IFeatureServices';
import { IGridMap } from '../core/interfaces/IGridMap';
import { IExpansionRepository } from '../core/interfaces/IRepositories';
import { IAudioService, IEconomyService, ILocalizationService } from '../core/interfaces/IServices';
import { RoomExpansionTier } from '../core/types/DomainModels';

export class ExpansionService implements IExpansionService {
  private _currentTier = 0;

  private readonly gridMap: IGridMap;
  private readonly expansionRepo: IExpansionRepository;
  private readonly economy: IEconomyService;
  private readonly eventBus: IEventBus;
  private readonly audio: IAudioService;
  private readonly i18n: ILocalizationService;
  private readonly platform: IPlatformService;

  constructor(
    gridMap: IGridMap,
    expansionRepo: IExpansionRepository,
    economy: IEconomyService,
    eventBus: IEventBus,
    audio: IAudioService,
    i18n: ILocalizationService,
    platform: IPlatformService,
  ) {
    this.gridMap = gridMap;
    this.expansionRepo = expansionRepo;
    this.economy = economy;
    this.eventBus = eventBus;
    this.audio = audio;
    this.i18n = i18n;
    this.platform = platform;
  }

  public get currentTier(): number {
    return this._currentTier;
  }

  public getNextTier(): RoomExpansionTier | undefined {
    return this.expansionRepo.getByTier(this._currentTier + 1);
  }

  public canExpand(): boolean {
    const next = this.getNextTier();
    if (!next) return false;
    return this.economy.level >= next.requiredLevel && this.economy.canAfford(next.cashCost);
  }

  public tryExpand(): boolean {
    const next = this.getNextTier();
    if (!next) return false;

    if (this.economy.level < next.requiredLevel) {
      this.audio.playError();
      this.eventBus.emit('ui:toast', {
        message: this.i18n.t('toast.expandLevelReq', { level: next.requiredLevel }),
        tone: 'warning',
      });
      return false;
    }

    if (!this.economy.spend(next.cashCost)) {
      this.audio.playError();
      this.eventBus.emit('ui:toast', { message: this.i18n.t('toast.notEnoughCash'), tone: 'warning' });
      return false;
    }

    this._currentTier = next.tier;
    this.gridMap.expand(next.size, next.size);
    this.audio.playMissionComplete();
    this.platform.happytime();

    this.eventBus.emit('room:expanded', { size: next.size, tier: next.tier });
    this.eventBus.emit('vfx:burst', { col: next.size * 0.5, row: next.size * 0.5, kind: 'confetti' });
    this.eventBus.emit('ui:toast', {
      message: this.i18n.t('toast.roomExpanded', { size: `${next.size}x${next.size}` }),
      tone: 'success',
    });
    return true;
  }

  public serialize(): number {
    return this._currentTier;
  }

  public hydrate(tier: number): void {
    this._currentTier = Math.max(0, tier);
    const config = this.expansionRepo.getByTier(this._currentTier);
    if (config && config.size > this.gridMap.cols) {
      this.gridMap.expand(config.size, config.size);
    }
  }
}
