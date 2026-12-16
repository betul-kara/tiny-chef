import { IEventBus } from '../core/interfaces/IEventBus';
import { IBoosterService, IRecipeMasteryService } from '../core/interfaces/IFeatureServices';
import { IGridMap } from '../core/interfaces/IGridMap';
import { IRecipeRepository } from '../core/interfaces/IRepositories';
import { IAudioService, IEconomyService, ILocalizationService } from '../core/interfaces/IServices';
import {
  BatchPickupResult,
  CounterStockSaveData,
  ICookingService,
  StoveSaveData,
} from '../core/interfaces/ISimulationServices';
import { BranchId, CookingStationType, RecipeDefinition } from '../core/types/DomainModels';
import { StoveState } from '../core/types/GameEnums';
import { CounterLayoutHelper } from '../rendering/CounterLayoutHelper';
import { CounterEntity } from '../entities/CounterEntity';
import { StoveEntity } from '../entities/StoveEntity';

export class CookingService implements ICookingService {
  private readonly stoves = new Map<string, StoveEntity>();
  private readonly counters = new Map<string, CounterEntity>();
  private readonly stockedOnceRecipes = new Set<string>();
  private _activeBranchId: BranchId = 'shop_bistro';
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

    this.eventBus.on('build:itemPlaced', () => this.syncCornerCounters());
    this.eventBus.on('build:inventoryChanged', () => this.syncCornerCounters());
  }

  public isCornerCounter(furnitureId: string): boolean {
    const item = this.gridMap.getFurnitureById(furnitureId);
    if (!item || item.definitionId !== 'counter') return false;
    return CounterLayoutHelper.isCornerCounterAt(this.gridMap, item.position);
  }

  private syncCornerCounters(): void {
    for (const counter of this.counters.values()) {
      if (counter.isEmpty && counter.assignedRecipeId && this.isCornerCounter(counter.furnitureId)) {
        counter.assignRecipe(null);
        this.eventBus.emit('counter:assigned', { counterId: counter.furnitureId, recipeId: null });
      }
    }
  }

  public get activeBranchId(): BranchId {
    return this._activeBranchId;
  }

  public get lastCookedRecipeId(): string {
    return this._lastCookedRecipeId;
  }

  public setActiveBranch(branchId: BranchId): void {
    this._activeBranchId = branchId;
    const first = this.recipeRepo.getByBranch(branchId)[0];
    if (first) this._lastCookedRecipeId = first.id;
  }

  public resetForBranch(branchId: BranchId): void {
    this.stoves.clear();
    this.counters.clear();
    this.stockedOnceRecipes.clear();
    this.steamEmitTimer = 0;
    this.setActiveBranch(branchId);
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

  public autoAssignNewCounter(furnitureId: string): void {
    this.syncCornerCounters();
    const counter = this.counters.get(furnitureId);
    if (!counter || counter.assignedRecipeId !== null || this.isCornerCounter(furnitureId)) return;

    const unassigned = this.getUnassignedUnlockedRecipes();
    if (unassigned.length === 0) return;

    const ownedStations = this.getOwnedStationTypes();
    const target = unassigned.find((r) => ownedStations.has(r.station)) ?? unassigned[0];
    counter.assignRecipe(target.id);
    this.eventBus.emit('counter:assigned', { counterId: furnitureId, recipeId: target.id });
    this.eventBus.emit('ui:toast', {
      message: this.i18n.t('toast.counterAutoAssigned', { recipe: this.i18n.t(target.nameKey) }),
      tone: 'info',
    });
  }

  public unregisterCounter(furnitureId: string): boolean {
    const counter = this.counters.get(furnitureId);
    if (!counter || !counter.isEmpty) return false;
    const hadAssignment = counter.assignedRecipeId !== null;
    this.counters.delete(furnitureId);
    if (hadAssignment) {
      this.eventBus.emit('counter:assigned', { counterId: furnitureId, recipeId: null });
    }
    return true;
  }

  public getStoves(): readonly StoveEntity[] {
    return Array.from(this.stoves.values());
  }

  public getStove(furnitureId: string): StoveEntity | undefined {
    return this.stoves.get(furnitureId);
  }

  public getCounter(furnitureId: string): CounterEntity | undefined {
    return this.counters.get(furnitureId);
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
    return this.findUnassignedCounter() !== undefined;
  }

  public findUnassignedCounter(): CounterEntity | undefined {
    for (const counter of this.counters.values()) {
      if (this.isCornerCounter(counter.furnitureId)) continue;
      if (counter.assignedRecipeId === null && counter.isEmpty) return counter;
    }
    return undefined;
  }

  public assignCounterRecipe(counterId: string, recipeId: string | null): boolean {
    const counter = this.counters.get(counterId);
    if (!counter) return false;
    counter.assignRecipe(recipeId);
    this.audio.playClick();
    this.eventBus.emit('vfx:bounce', { instanceId: counterId });
    this.eventBus.emit('counter:assigned', { counterId, recipeId });
    return true;
  }

  public getAssignedRecipeIds(): string[] {
    const ownedStations = this.getOwnedStationTypes();
    const distinct = new Set<string>();
    for (const counter of this.counters.values()) {
      if (!counter.assignedRecipeId) continue;
      const recipe = this.recipeRepo.getById(counter.assignedRecipeId);
      if (recipe && (ownedStations.size === 0 || ownedStations.has(recipe.station))) {
        distinct.add(recipe.id);
      }
    }
    return Array.from(distinct);
  }

  public hasRecipeBeenStockedOnce(recipeId: string): boolean {
    return this.stockedOnceRecipes.has(recipeId) || this.getTotalStockForRecipe(recipeId) > 0;
  }

  public getOrderableAssignedRecipeIds(): string[] {
    return this.getAssignedRecipeIds().filter((id) => this.hasRecipeBeenStockedOnce(id));
  }

  public serializeStockedOnce(): string[] {
    return Array.from(this.stockedOnceRecipes);
  }

  public hydrateStockedOnce(ids?: string[]): void {
    this.stockedOnceRecipes.clear();
    if (Array.isArray(ids)) {
      for (const id of ids) {
        if (this.recipeRepo.getById(id)) {
          this.stockedOnceRecipes.add(id);
        }
      }
    } else {
      for (const counter of this.counters.values()) {
        if (counter.assignedRecipeId && this.mastery.getCookCount(counter.assignedRecipeId) > 0) {
          this.stockedOnceRecipes.add(counter.assignedRecipeId);
        }
      }
    }
    for (const counter of this.counters.values()) {
      if (!counter.isEmpty && counter.stock && counter.stock.portions > 0) {
        this.stockedOnceRecipes.add(counter.stock.recipeId);
      }
    }
  }

  public getUnassignedUnlockedRecipes(): readonly RecipeDefinition[] {
    const assigned = new Set<string>();
    for (const counter of this.counters.values()) {
      if (counter.assignedRecipeId) {
        assigned.add(counter.assignedRecipeId);
      }
    }
    return this.recipeRepo
      .getUnlockedByBranch(this._activeBranchId, this.economy.level)
      .filter((r) => !assigned.has(r.id));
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
      .getByBranch(this._activeBranchId)
      .filter(
        (r) =>
          r.station === station &&
          r.unlockLevel <= this.economy.level &&
          this.mastery.getCookCount(r.id) === 0,
      );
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

  public findCounterWithAvailableRecipe(recipeId: string): CounterEntity | undefined {
    for (const counter of this.counters.values()) {
      if (!counter.isEmpty && counter.stock?.recipeId === recipeId && counter.availablePortions > 0) {
        return counter;
      }
    }
    return undefined;
  }

  public reservePortionOnCounter(counterId: string): boolean {
    const counter = this.counters.get(counterId);
    return counter ? counter.reservePortion() : false;
  }

  public releasePortionReservation(counterId: string): void {
    this.counters.get(counterId)?.releaseReservation();
  }

  public takePortionFromCounter(
    counterId: string,
    consumeReservation = false,
  ): { recipeId: string; isFresh: boolean } | null {
    const counter = this.counters.get(counterId);
    return counter ? counter.takeOnePortion(consumeReservation) : null;
  }

  public returnPortionToCounter(recipeId: string, isFresh: boolean): boolean {
    const target = this.findTargetCounterForRecipe(recipeId);
    return target ? target.returnTakenPortion(recipeId, isFresh) : false;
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

  public handleCounterClick(furnitureId: string): void {
    const counter = this.counters.get(furnitureId);
    if (!counter) return;
    if (this.isCornerCounter(furnitureId) && counter.isEmpty) {
      this.audio.playClick();
      this.eventBus.emit('vfx:bounce', { instanceId: furnitureId });
      this.eventBus.emit('ui:toast', { message: this.i18n.t('toast.cornerCounterDecor'), tone: 'info' });
      return;
    }
    this.audio.playClick();
    this.eventBus.emit('ui:openCounterModal', { counterId: furnitureId });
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

  public pickupReadyBatchFromStove(stoveId: string): BatchPickupResult | null {
    const stove = this.stoves.get(stoveId);
    if (!stove || !stove.isReady || !stove.activeRecipeId) return null;

    const recipe = this.recipeRepo.getById(stove.activeRecipeId);
    if (!recipe) return null;

    const target = this.findTargetCounterForRecipe(recipe.id);
    if (!target) {
      this.audio.playError();
      this.eventBus.emit('ui:toast', {
        message: this.i18n.t('toast.needAssignedCounter', { recipe: this.i18n.t(recipe.nameKey) }),
        tone: 'warning',
      });
      return null;
    }

    const isFresh = stove.isFresh;
    stove.clear();
    this.audio.playClick();
    this.eventBus.emit('vfx:bounce', { instanceId: stoveId });
    return {
      recipeId: recipe.id,
      portions: recipe.portions,
      isFresh,
      targetCounterId: target.furnitureId,
    };
  }

  public depositBatchToCounter(
    counterId: string,
    recipeId: string,
    portions: number,
    isFresh: boolean,
    stoveId = '',
  ): boolean {
    const preferred = this.counters.get(counterId);
    const target =
      preferred && preferred.canAccept(recipeId) ? preferred : this.findTargetCounterForRecipe(recipeId);
    if (!target) return false;

    const wasUnassigned = target.assignedRecipeId === null;
    if (!target.addStock(recipeId, portions, isFresh)) return false;

    this.stockedOnceRecipes.add(recipeId);
    if (wasUnassigned) {
      this.eventBus.emit('counter:assigned', { counterId: target.furnitureId, recipeId });
    }
    this.mastery.recordBatchCooked(recipeId);
    this.audio.playClick();
    this.eventBus.emit('vfx:bounce', { instanceId: target.furnitureId });
    this.emitCollectionFeedback(target.furnitureId, isFresh);
    this.eventBus.emit('cooking:collected', {
      stoveId,
      counterId: target.furnitureId,
      recipeId,
      isFresh,
    });
    return true;
  }

  public restoreBatchToStove(stoveId: string, recipeId: string, isFresh: boolean): boolean {
    const stove = this.stoves.get(stoveId);
    if (!stove || stove.state !== StoveState.Idle) return false;
    stove.restoreReadyBatch(recipeId, isFresh);
    return true;
  }

  public getStationType(stoveId: string): CookingStationType | null {
    if (!this.stoves.has(stoveId)) return null;
    return this.resolveStationType(stoveId);
  }

  public serializeCounters(): Record<string, string> {
    const record: Record<string, string> = {};
    for (const [id, counter] of this.counters.entries()) {
      if (counter.assignedRecipeId) {
        record[id] = counter.assignedRecipeId;
      }
    }
    return record;
  }

  public hydrateCounters(assignments: Record<string, string>): void {
    for (const [id, recipeId] of Object.entries(assignments)) {
      const counter = this.counters.get(id);
      if (counter && this.recipeRepo.getById(recipeId)) {
        counter.assignRecipe(recipeId);
      }
    }
    this.eventBus.emit('counter:assigned', { counterId: '', recipeId: null });
  }

  public serializeCounterStocks(): Record<string, CounterStockSaveData> {
    const record: Record<string, CounterStockSaveData> = {};
    for (const [id, counter] of this.counters.entries()) {
      if (!counter.isEmpty && counter.stock && counter.stock.portions > 0) {
        record[id] = {
          recipeId: counter.stock.recipeId,
          portions: counter.stock.portions,
          isFresh: counter.stock.isFresh,
        };
      }
    }
    return record;
  }

  public hydrateCounterStocks(data?: Record<string, CounterStockSaveData>): void {
    if (!data) return;
    for (const [id, raw] of Object.entries(data)) {
      const counter = this.counters.get(id);
      if (!counter || !raw || raw.portions <= 0 || !this.recipeRepo.getById(raw.recipeId)) continue;
      counter.placeStock(raw.recipeId, raw.portions, Boolean(raw.isFresh));
      this.stockedOnceRecipes.add(raw.recipeId);
    }
    this.eventBus.emit('counter:assigned', { counterId: '', recipeId: null });
  }

  public serializeStoves(): Record<string, StoveSaveData> {
    const record: Record<string, StoveSaveData> = {};
    for (const [id, stove] of this.stoves.entries()) {
      if (stove.state === StoveState.Idle || !stove.activeRecipeId) continue;
      record[id] = {
        state: stove.state,
        activeRecipeId: stove.activeRecipeId,
        elapsedSeconds: stove.elapsedSeconds,
        totalCookSeconds: stove.totalCookSeconds,
        freshRemainingSeconds: stove.freshRemainingSeconds,
      };
    }
    return record;
  }

  public hydrateStoves(data?: Record<string, StoveSaveData>): void {
    if (!data) return;
    for (const [id, raw] of Object.entries(data)) {
      const stove = this.stoves.get(id);
      if (!stove || !raw || !raw.activeRecipeId || !this.recipeRepo.getById(raw.activeRecipeId)) continue;
      stove.restoreState(raw);
    }
  }

  public collectFromStove(stoveId: string, silent = false): boolean {
    const stove = this.stoves.get(stoveId);
    if (!stove || !stove.isReady || !stove.activeRecipeId) return false;

    const recipe = this.recipeRepo.getById(stove.activeRecipeId);
    if (!recipe) return false;

    const targetCounter = this.findTargetCounterForRecipe(recipe.id);
    if (!targetCounter) {
      if (!silent) {
        this.audio.playError();
        this.eventBus.emit('ui:toast', {
          message: this.i18n.t('toast.needAssignedCounter', { recipe: this.i18n.t(recipe.nameKey) }),
          tone: 'warning',
        });
      }
      return false;
    }

    const isFresh = stove.isFresh;
    stove.clear();
    this.eventBus.emit('vfx:bounce', { instanceId: stoveId });
    return this.depositBatchToCounter(targetCounter.furnitureId, recipe.id, recipe.portions, isFresh, stoveId);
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
      if (this.isCornerCounter(counter.furnitureId) && counter.isEmpty) continue;
      if (counter.assignedRecipeId === recipeId && counter.canAccept(recipeId)) {
        return counter;
      }
    }
    return this.findUnassignedCounter();
  }
}
