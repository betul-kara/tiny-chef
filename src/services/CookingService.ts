import { IEventBus } from '../core/interfaces/IEventBus';
import { IGridMap } from '../core/interfaces/IGridMap';
import { IRecipeRepository } from '../core/interfaces/IRepositories';
import { IAudioService, IEconomyService, ILocalizationService } from '../core/interfaces/IServices';
import { ICookingService } from '../core/interfaces/ISimulationServices';
import { StoveState } from '../core/types/GameEnums';
import { CounterEntity } from '../entities/CounterEntity';
import { StoveEntity } from '../entities/StoveEntity';

export class CookingService implements ICookingService {
  private readonly stoves = new Map<string, StoveEntity>();
  private readonly counters = new Map<string, CounterEntity>();

  private readonly gridMap: IGridMap;
  private readonly recipeRepo: IRecipeRepository;
  private readonly economy: IEconomyService;
  private readonly eventBus: IEventBus;
  private readonly audio: IAudioService;
  private readonly i18n: ILocalizationService;

  constructor(
    gridMap: IGridMap,
    recipeRepo: IRecipeRepository,
    economy: IEconomyService,
    eventBus: IEventBus,
    audio: IAudioService,
    i18n: ILocalizationService,
  ) {
    this.gridMap = gridMap;
    this.recipeRepo = recipeRepo;
    this.economy = economy;
    this.eventBus = eventBus;
    this.audio = audio;
    this.i18n = i18n;
  }

  public registerStove(furnitureId: string): void {
    if (!this.stoves.has(furnitureId)) {
      this.stoves.set(furnitureId, new StoveEntity(furnitureId));
    }
  }

  public registerCounter(furnitureId: string): void {
    if (!this.counters.has(furnitureId)) {
      this.counters.set(furnitureId, new CounterEntity(furnitureId));
    }
  }

  public getStoves(): readonly StoveEntity[] {
    return Array.from(this.stoves.values());
  }

  public getStove(furnitureId: string): StoveEntity | undefined {
    return this.stoves.get(furnitureId);
  }

  public getCounters(): readonly CounterEntity[] {
    return Array.from(this.counters.values());
  }

  public findCounterWithFood(preferredRecipeId?: string): CounterEntity | undefined {
    let fallback: CounterEntity | undefined;
    for (const counter of this.counters.values()) {
      if (counter.isEmpty || !counter.stock) continue;
      if (preferredRecipeId && counter.stock.recipeId === preferredRecipeId) {
        return counter;
      }
      if (!fallback) fallback = counter;
    }
    return fallback;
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
      this.eventBus.emit('ui:openRecipeModal', { stoveId: furnitureId });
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

    if (!this.economy.spend(recipe.cookCost)) {
      this.audio.playError();
      this.eventBus.emit('ui:toast', { message: this.i18n.t('toast.notEnoughCash'), tone: 'warning' });
      return false;
    }

    stove.startCooking(recipe.id, recipe.cookSeconds);
    this.audio.playCookStart();
    this.eventBus.emit('cooking:started', { stoveId, recipeId: recipe.id });
    return true;
  }

  public collectFromStove(stoveId: string): boolean {
    const stove = this.stoves.get(stoveId);
    if (!stove || !stove.isReady || !stove.activeRecipeId) return false;

    const targetCounter = this.findEmptyCounter();
    if (!targetCounter) {
      this.audio.playError();
      this.eventBus.emit('ui:toast', { message: this.i18n.t('toast.noCounterSpace'), tone: 'warning' });
      return false;
    }

    const recipe = this.recipeRepo.getById(stove.activeRecipeId);
    if (!recipe) return false;

    const isFresh = stove.isFresh;
    targetCounter.placeStock(recipe.id, recipe.portions, isFresh);
    stove.clear();

    this.audio.playClick();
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
    for (const stove of this.stoves.values()) {
      const becameReady = stove.tick(deltaSeconds);
      if (becameReady && stove.activeRecipeId) {
        this.handleDishReady(stove);
      }
    }
  }

  private handleDishReady(stove: StoveEntity): void {
    this.audio.playDishReady();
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
  }

  private findEmptyCounter(): CounterEntity | undefined {
    for (const counter of this.counters.values()) {
      if (counter.isEmpty) return counter;
    }
    return undefined;
  }
}
