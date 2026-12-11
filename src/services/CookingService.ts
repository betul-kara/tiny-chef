import { IEventBus } from '../core/interfaces/IEventBus';
import { IBoosterService, IRecipeMasteryService } from '../core/interfaces/IFeatureServices';
import { IGridMap } from '../core/interfaces/IGridMap';
import { IRecipeRepository } from '../core/interfaces/IRepositories';
import { IAudioService, IEconomyService, ILocalizationService } from '../core/interfaces/IServices';
import { ICookingService } from '../core/interfaces/ISimulationServices';
import { CookingStationType, RecipeDefinition } from '../core/types/DomainModels';
import { StoveState } from '../core/types/GameEnums';
import { CounterEntity } from '../entities/CounterEntity';
import { StoveEntity } from '../entities/StoveEntity';

export class CookingService implements ICookingService {
  private readonly stoves = new Map<string, StoveEntity>();
  private readonly counters = new Map<string, CounterEntity>();
  private _lastCookedRecipeId = 'espresso';
  private steamEmitTimer = 0;

  private readonly gridMap: IGridMap;
  private readonly recipeRepo: IRecipeRepository;
  private readonly economy: IEconomyService;
  private readonly mastery: IRecipeMasteryService;
  private readonly boosters: IBoosterService;
  private readonly eventBus: IEventBus;
  private readonly audio: IAudioService;
  private readonly i18n: ILocalizationService;

  constructor(
    gridMap: IGridMap,
    recipeRepo: IRecipeRepository,
    economy: IEconomyService,
    mastery: IRecipeMasteryService,
    boosters: IBoosterService,
    eventBus: IEventBus,
    audio: IAudioService,
    i18n: ILocalizationService,
  ) {
    this.gridMap = gridMap;
    this.recipeRepo = recipeRepo;
    this.economy = economy;
    this.mastery = mastery;
    this.boosters = boosters;
    this.eventBus = eventBus;
    this.audio = audio;
    this.i18n = i18n;
  }

  public get lastCookedRecipeId(): string {
    return this._lastCookedRecipeId;
  }

  public registerStove(furnitureId: string): void {
    if (!this.stoves.has(furnitureId)) {
      this.stoves.set(furnitureId, new StoveEntity(furnitureId));
    }
  }

  public unregisterStove(furnitureId: string): boolean {
    const stove = this.stoves.get(furnitureId);
    if (!stove || stove.state !== StoveState.Idle) return false;
    this.stoves.delete(furnitureId);
    return true;
  }

  public registerCounter(furnitureId: string): void {
    if (!this.counters.has(furnitureId)) {
      this.counters.set(furnitureId, new CounterEntity(furnitureId));
    }
  }

  public unregisterCounter(furnitureId: string): boolean {
    const counter = this.counters.get(furnitureId);
    if (!counter || !counter.isEmpty) return false;
    this.counters.delete(furnitureId);
    return true;
  }

  public getStoves(): readonly StoveEntity[] {
    return Array.from(this.stoves.values());
  }

  public getStove(furnitureId: string): StoveEntity | undefined {
    return this.stoves.get(furnitureId);
  }

  public getOwnedStationTypes(): Set<CookingStationType> {
    const owned = new Set<CookingStationType>();
    for (const stoveId of this.stoves.keys()) {
      owned.add(this.resolveStationType(stoveId));
    }
    return owned;
  }

  public findIdleStove(): StoveEntity | undefined {
    for (const stove of this.stoves.values()) {
      if (stove.state === StoveState.Idle) return stove;
    }
    return undefined;
  }

  public findIdleStoveForStation(station: CookingStationType): StoveEntity | undefined {
    for (const stove of this.stoves.values()) {
      if (stove.state === StoveState.Idle && this.resolveStationType(stove.furnitureId) === station) {
        return stove;
      }
    }
    return undefined;
  }

  public hasEmptyCounter(): boolean {
    return this.findEmptyCounter() !== undefined;
  }

  public canAcceptRecipeOnCounters(recipeId: string): boolean {
    return this.findTargetCounterForRecipe(recipeId) !== undefined;
  }

  public getTotalStockForRecipe(recipeId: string): number {
    let total = 0;
    for (const counter of this.counters.values()) {
      if (!counter.isEmpty && counter.stock?.recipeId === recipeId) {
        total += counter.stock.portions;
      }
    }
    return total;
  }

  public getUncookedUnlockedRecipesForStation(station: CookingStationType): readonly RecipeDefinition[] {
    return this.recipeRepo
      .getByStation(station)
      .filter((r) => r.unlockLevel <= this.economy.level && this.mastery.getCookCount(r.id) === 0);
  }

  public hasActiveCooking(): boolean {
    for (const stove of this.stoves.values()) {
      if (stove.state === StoveState.Cooking) return true;
    }
    return false;
  }

  public getCounters(): readonly CounterEntity[] {
    return Array.from(this.counters.values());
  }

  public getStockedRecipeIds(): string[] {
    const distinct = new Set<string>();
    for (const counter of this.counters.values()) {
      if (!counter.isEmpty && counter.stock) {
        distinct.add(counter.stock.recipeId);
      }
    }
    return Array.from(distinct);
  }

  public findCounterWithFood(preferredRecipeId?: string): CounterEntity | undefined {
    const nonEmpty: CounterEntity[] = [];
    for (const counter of this.counters.values()) {
      if (counter.isEmpty || !counter.stock) continue;
      if (preferredRecipeId && counter.stock.recipeId === preferredRecipeId) {
        return counter;
      }
      nonEmpty.push(counter);
    }
    if (nonEmpty.length === 0) return undefined;
    return nonEmpty[Math.floor(Math.random() * nonEmpty.length)];
  }

  public findCounterWithExactRecipe(recipeId: string): CounterEntity | undefined {
    for (const counter of this.counters.values()) {
      if (!counter.isEmpty && counter.stock?.recipeId === recipeId) {
        return counter;
      }
    }
    return undefined;
  }

  public takePortionFromCounter(counterId: string): { recipeId: string; isFresh: boolean } | null {
    const counter = this.counters.get(counterId);
    return counter ? counter.takeOnePortion() : null;
  }

  public handleStoveClick(furnitureId: string): void {
    const stove = this.stoves.get(furnitureId);
    if (!stove) return;

    if (stove.state === StoveState.Idle) {
      this.audio.playClick();
      this.eventBus.emit('ui:openRecipeModal', {
        stoveId: furnitureId,
        stationType: this.resolveStationType(furnitureId),
      });
      return;
    }

    if (stove.isReady) {
      this.collectFromStove(furnitureId);
    }
  }

  public startCooking(stoveId: string, recipeId: string): boolean {
    const stove = this.stoves.get(stoveId);
    const recipe = this.recipeRepo.getById(recipeId);
    if (!stove || !recipe || stove.state !== StoveState.Idle) return false;
    if (this.resolveStationType(stoveId) !== recipe.station) return false;

    if (!this.economy.spend(recipe.cookCost)) {
      this.audio.playError();
      this.eventBus.emit('ui:toast', { message: this.i18n.t('toast.notEnoughCash'), tone: 'warning' });
      return false;
    }

    const effectiveTime = Math.max(2, recipe.cookSeconds * this.mastery.getCookTimeMultiplier(recipe.id));
    stove.startCooking(recipe.id, effectiveTime);
    this._lastCookedRecipeId = recipe.id;
    this.audio.playCookStart();
    this.eventBus.emit('vfx:bounce', { instanceId: stoveId });
    this.eventBus.emit('cooking:started', { stoveId, recipeId: recipe.id });
    return true;
  }

  public collectFromStove(stoveId: string, silent = false): boolean {
    const stove = this.stoves.get(stoveId);
    if (!stove || !stove.isReady || !stove.activeRecipeId) return false;

    const targetCounter = this.findTargetCounterForRecipe(stove.activeRecipeId);
    if (!targetCounter) {
      if (!silent) {
        this.audio.playError();
        this.eventBus.emit('ui:toast', { message: this.i18n.t('toast.noCounterSpace'), tone: 'warning' });
      }
      return false;
    }

    const recipe = this.recipeRepo.getById(stove.activeRecipeId);
    if (!recipe) return false;

    const isFresh = stove.isFresh;
    if (!targetCounter.addStock(recipe.id, recipe.portions, isFresh)) return false;
    stove.clear();

    this.mastery.recordBatchCooked(recipe.id);
    this.audio.playClick();
    this.eventBus.emit('vfx:bounce', { instanceId: stoveId });
    this.eventBus.emit('vfx:bounce', { instanceId: targetCounter.furnitureId });
    this.emitCollectionFeedback(targetCounter.furnitureId, isFresh);
    this.eventBus.emit('cooking:collected', {
      stoveId,
      counterId: targetCounter.furnitureId,
      recipeId: recipe.id,
      isFresh,
    });
    return true;
  }

  public update(deltaSeconds: number): void {
    const cookSpeed = this.boosters.getSpeedMultiplier();
    this.steamEmitTimer -= deltaSeconds;
    const shouldEmitSteam = this.steamEmitTimer <= 0;
    if (shouldEmitSteam) this.steamEmitTimer = 0.65;

    for (const stove of this.stoves.values()) {
      const scaledDelta = stove.state === StoveState.Cooking ? deltaSeconds * cookSpeed : deltaSeconds;
      const becameReady = stove.tick(scaledDelta);
      if (becameReady && stove.activeRecipeId) {
        this.handleDishReady(stove);
      } else if (shouldEmitSteam && stove.state === StoveState.Cooking) {
        this.emitStoveSteam(stove.furnitureId);
      }
    }
  }

  private resolveStationType(furnitureId: string): CookingStationType {
    const defId = this.gridMap.getFurnitureById(furnitureId)?.definitionId;
    if (defId === 'espresso_machine' || defId === 'bakery_oven' || defId === 'stove') {
      return defId;
    }
    return 'stove';
  }

  private emitStoveSteam(stoveId: string): void {
    const item = this.gridMap.getFurnitureById(stoveId);
    if (!item) return;
    this.eventBus.emit('vfx:burst', { col: item.position.col, row: item.position.row, kind: 'steam' });
  }

  private handleDishReady(stove: StoveEntity): void {
    this.audio.playDishReady();
    const item = this.gridMap.getFurnitureById(stove.furnitureId);
    if (item) {
      this.eventBus.emit('vfx:burst', { col: item.position.col, row: item.position.row, kind: 'sparkle' });
    }
    const recipe = stove.activeRecipeId ? this.recipeRepo.getById(stove.activeRecipeId) : undefined;
    const recipeLabel = recipe ? this.i18n.t(recipe.nameKey) : '';
    this.eventBus.emit('cooking:ready', {
      stoveId: stove.furnitureId,
      recipeId: stove.activeRecipeId ?? '',
    });
    this.eventBus.emit('ui:toast', {
      message: this.i18n.t('toast.dishReady', { recipe: recipeLabel }),
      tone: 'info',
    });
  }

  private emitCollectionFeedback(counterId: string, isFresh: boolean): void {
    const item = this.gridMap.getFurnitureById(counterId);
    if (!item || !isFresh) return;
    this.eventBus.emit('vfx:floatingText', {
      col: item.position.col,
      row: item.position.row,
      text: 'FRESH! ✨',
      color: '#f59e0b',
    });
    this.eventBus.emit('vfx:burst', { col: item.position.col, row: item.position.row, kind: 'sparkle' });
  }

  private findTargetCounterForRecipe(recipeId: string): CounterEntity | undefined {
    for (const counter of this.counters.values()) {
      if (!counter.isEmpty && counter.stock?.recipeId === recipeId && counter.canAccept(recipeId)) {
        return counter;
      }
    }
    return this.findEmptyCounter();
  }

  private findEmptyCounter(): CounterEntity | undefined {
    for (const counter of this.counters.values()) {
      if (counter.isEmpty) return counter;
    }
    return undefined;
  }
}
