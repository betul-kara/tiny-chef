import { ECONOMY_CONFIG } from '../data/EconomyConfig';
import { CafeReputationSaveData, ICafeReputationService, StarRatingBreakdown } from '../core/interfaces/ICafeSoulServices';
import { IEventBus } from '../core/interfaces/IEventBus';
import { IGridMap } from '../core/interfaces/IGridMap';
import { IFurnitureRepository } from '../core/interfaces/IRepositories';
import { FurnitureCategory } from '../core/types/GameEnums';
import { ICookingService } from '../core/interfaces/ISimulationServices';
import { IWallDecorService } from '../core/interfaces/IWallDecor';

const MIN_POPULARITY = 15;
const MAX_POPULARITY = 100;
const DEFAULT_POPULARITY = 34;
const COMBO_WINDOW_SECONDS = 22;
const MAX_PATIENCE_BONUS_SEC = 22;
const MAX_TIP_BONUS_PCT = 30;
const STAR_MENU_TARGET = 6;
const STAR_DECOR_TARGET = 10;

/**
 * Manages Goodgame-Cafe-style Popularity Rating (👍), fast-service combos,
 * distinct decor Ambiance Bonuses (+patience / +tip), and dynamic flow pacing.
 */
export class CafeReputationService implements ICafeReputationService {
  private _popularity = DEFAULT_POPULARITY;
  private _comboCount = 0;
  private comboResetTimer = 0;
  private lastAnnouncedStarTier = 2;

  private readonly gridMap: IGridMap;
  private readonly furnitureRepo: IFurnitureRepository;
  private readonly cooking: ICookingService;
  private readonly wallDecor: IWallDecorService;
  private readonly eventBus: IEventBus;

  constructor(
    gridMap: IGridMap,
    furnitureRepo: IFurnitureRepository,
    cooking: ICookingService,
    wallDecor: IWallDecorService,
    eventBus: IEventBus,
  ) {
    this.gridMap = gridMap;
    this.furnitureRepo = furnitureRepo;
    this.cooking = cooking;
    this.wallDecor = wallDecor;
    this.eventBus = eventBus;
    this.subscribeEvents();
  }

  public get popularity(): number {
    return this._popularity;
  }

  public get starRating(): number {
    const satNorm = Math.max(0, Math.min(1, (this._popularity - MIN_POPULARITY) / (MAX_POPULARITY - MIN_POPULARITY)));
    const menuCount = this.cooking.getOrderableAssignedRecipeIds().length;
    const menuNorm = Math.min(1, menuCount / STAR_MENU_TARGET);
    const decorNorm = Math.min(1, this.distinctDecorCount / STAR_DECOR_TARGET);
    const raw = 1.0 + satNorm * 2.2 + menuNorm * 0.9 + decorNorm * 0.9;
    return Number(Math.max(1.0, Math.min(5.0, raw)).toFixed(1));
  }

  public getStarBreakdown(): StarRatingBreakdown {
    const satNorm = Math.max(0, Math.min(1, (this._popularity - MIN_POPULARITY) / (MAX_POPULARITY - MIN_POPULARITY)));
    return {
      satisfactionPct: Math.round(satNorm * 100),
      menuCount: this.cooking.getOrderableAssignedRecipeIds().length,
      menuTarget: STAR_MENU_TARGET,
      decorCount: this.distinctDecorCount,
      decorTarget: STAR_DECOR_TARGET,
    };
  }

  public get starTier(): 1 | 2 | 3 | 4 | 5 {
    return Math.max(1, Math.min(5, Math.floor(this.starRating + 1e-9))) as 1 | 2 | 3 | 4 | 5;
  }

  public getStarTipBonusPct(): number {
    if (this.starTier >= 5) return 25;
    if (this.starTier >= 4) return 15;
    return 0;
  }

  public get comboCount(): number {
    return this._comboCount;
  }

  public get distinctDecorCount(): number {
    return this.getDistinctDecorDefinitionIds().size + this.wallDecor.getDistinctPlacedIds().size;
  }

  public getPatienceBonusSeconds(): number {
    let total = this.wallDecor.getAmbianceTotals().patienceBonusSec;
    for (const defId of this.getDistinctDecorDefinitionIds()) {
      total += this.furnitureRepo.getById(defId)?.patienceBonusSec ?? 0;
    }
    return Math.min(MAX_PATIENCE_BONUS_SEC, total);
  }

  public getAmbianceTipBonusPct(): number {
    let total = this.wallDecor.getAmbianceTotals().tipBonusPct;
    for (const defId of this.getDistinctDecorDefinitionIds()) {
      total += this.furnitureRepo.getById(defId)?.tipBonusPct ?? 0;
    }
    return Math.min(MAX_TIP_BONUS_PCT, total);
  }

  public getComboBonus(): number {
    const stepBonus = Math.max(0, (this._comboCount - 1) * 0.04);
    return Math.min(ECONOMY_CONFIG.economyRules.maxComboBonus, stepBonus);
  }

  public getTotalTipMultiplier(): number {
    const ambianceAndStars = (this.getAmbianceTipBonusPct() + this.getStarTipBonusPct()) / 100;
    return 1 + ambianceAndStars + this.getComboBonus();
  }

  public getCustomerPatienceSeconds(): number {
    const base = 30 - ((this._popularity - DEFAULT_POPULARITY) / 50) * 3;
    return Math.max(24, base + this.getPatienceBonusSeconds());
  }

  public getSpawnIntervalSeconds(): number {
    const ratio = (this._popularity - MIN_POPULARITY) / (MAX_POPULARITY - MIN_POPULARITY);
    return Number((4.4 - ratio * 2.35).toFixed(2));
  }

  public getVipChance(): number {
    const starBonus = this.starTier >= 3 ? 0.08 : 0;
    return 0.12 + (this._popularity / MAX_POPULARITY) * 0.16 + starBonus;
  }

  public isDecorBonusActive(definitionId: string): boolean {
    return this.getDistinctDecorDefinitionIds().has(definitionId);
  }

  public update(deltaSeconds: number): void {
    if (this._comboCount <= 0) return;
    this.comboResetTimer = Math.max(0, this.comboResetTimer - deltaSeconds);
    if (this.comboResetTimer === 0) {
      this._comboCount = 0;
      this.eventBus.emit('reputation:changed', undefined);
    }
  }

  public serialize(): CafeReputationSaveData {
    return { popularity: Number(this._popularity.toFixed(1)) };
  }

  public hydrate(data: CafeReputationSaveData): void {
    const raw = data.popularity ?? DEFAULT_POPULARITY;
    this._popularity = Math.max(MIN_POPULARITY, Math.min(MAX_POPULARITY, raw));
    this._comboCount = 0;
    this.comboResetTimer = 0;
    this.lastAnnouncedStarTier = Math.max(2, this.starTier);
    this.eventBus.emit('reputation:changed', undefined);
  }

  private subscribeEvents(): void {
    this.eventBus.on('customer:served', ({ wasFresh, wasVip }) => {
      this._comboCount += 1;
      this.comboResetTimer = COMBO_WINDOW_SECONDS;

      const assignedCount = this.cooking.getOrderableAssignedRecipeIds().length;
      const unassignedCount = this.cooking.getUnassignedUnlockedRecipes().length;
      const varietyBonus = Math.min(0.45, Math.max(0, assignedCount - 1) * 0.1);
      const rawGain = (wasVip ? 2.1 : wasFresh ? 1.3 : 0.85) + varietyBonus;
      const taper = this._popularity >= 80 ? 0.4 : this._popularity >= 60 ? 0.68 : 1.0;
      const netGain = rawGain * taper;

      // Single-dish soft cap encourages expanding menu variety onto new counters
      const softCap = unassignedCount > 0 && assignedCount <= 1 ? 62 : MAX_POPULARITY;
      this._popularity = Math.min(softCap, Math.max(this._popularity, Math.min(MAX_POPULARITY, this._popularity + netGain)));
      const currentTier = this.starTier;
      if (currentTier > this.lastAnnouncedStarTier) {
        this.lastAnnouncedStarTier = currentTier;
        if (currentTier >= 3) {
          this.eventBus.emit('reputation:starUp', { stars: currentTier });
        }
      }
      this.eventBus.emit('reputation:changed', undefined);
    });

    this.eventBus.on('customer:walkedOut', () => {
      this._popularity = Math.max(MIN_POPULARITY, this._popularity - 5.5);
      this._comboCount = 0;
      this.comboResetTimer = 0;
      this.eventBus.emit('reputation:changed', undefined);
    });

    this.eventBus.on('build:itemPlaced', () => this.eventBus.emit('reputation:changed', undefined));
    this.eventBus.on('build:inventoryChanged', () => this.eventBus.emit('reputation:changed', undefined));
    this.eventBus.on('counter:assigned', () => this.eventBus.emit('reputation:changed', undefined));
    this.eventBus.on('wallDecor:changed', () => this.eventBus.emit('reputation:changed', undefined));
  }

  private getDistinctDecorDefinitionIds(): Set<string> {
    const ids = new Set<string>();
    for (const item of this.gridMap.getFurnitureByCategory(FurnitureCategory.Decor)) {
      ids.add(item.definitionId);
    }
    return ids;
  }
}
