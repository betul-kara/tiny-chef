import { ECONOMY_CONFIG, computeAdditiveServeRevenue } from '../data/EconomyConfig';
import { ICafeReputationService, ICafeStatusService } from '../core/interfaces/ICafeSoulServices';
import { IEventBus } from '../core/interfaces/IEventBus';
import {
  IBoosterService,
  IRecipeMasteryService,
  IRushHourService,
} from '../core/interfaces/IFeatureServices';
import { IGridMap } from '../core/interfaces/IGridMap';
import { IPathfinder } from '../core/interfaces/IPathfinder';
import { IRecipeRepository } from '../core/interfaces/IRepositories';
import { IAudioService, IEconomyService, ILocalizationService } from '../core/interfaces/IServices';
import { ICounterStorage, ICustomerService } from '../core/interfaces/ISimulationServices';
import { CustomerState } from '../core/types/GameEnums';
import { CharacterAppearance, CustomerEntity } from '../entities/CustomerEntity';
import { TableEntity } from '../entities/TableEntity';
import { LinkedChairSlot, TableSeatLayout } from '../rendering/TableSeatLayout';

const FRESH_BONUS_RATE = 0.25;
const GUEST_NAMES: readonly string[] = [
  'Maya', 'Chloe', 'Leo', 'Mert', 'Maya', 'Selin', 'Can', 'Sam',
];

const APPEARANCES: readonly CharacterAppearance[] = [
  // 1. Maya (Female: chestnut long waves + sunny headband + coral cardigan + leggings + tan boots)
  {
    presetId: 'maya',
    gender: 'female',
    skinColor: '#fbd8be',
    hairColor: '#6d3b22',
    shirtColor: '#e76f51',
    pantsColor: '#475569',
    shoeColor: '#92400e',
    accentColor: '#fbbf24',
    hairStyle: 'waves',
  },
  // 2. Chloe (Female: blonde high ponytail + pink ribbon + sage dress)
  {
    presetId: 'chloe',
    gender: 'female',
    skinColor: '#fde6d6',
    hairColor: '#d99b26',
    shirtColor: '#2a9d8f',
    pantsColor: '#f5ebe0',
    shoeColor: '#be185d',
    accentColor: '#f472b6',
    hairStyle: 'ponytail',
  },
  // 3. Leo (Male: dark hair + stylish round glasses + sky blue jacket + khaki pants)
  {
    presetId: 'leo',
    gender: 'male',
    skinColor: '#e9b38c',
    hairColor: '#1f2421',
    shirtColor: '#3b82f6',
    pantsColor: '#d4a373',
    shoeColor: '#f8fafc',
    accentColor: '#bae6fd',
    hairStyle: 'glasses',
  },
  // 4. Mert (Male: caramel skin + cozy terracotta knit + mustard beanie + navy jeans)
  {
    presetId: 'mert',
    gender: 'male',
    skinColor: '#d49a73',
    hairColor: '#231917',
    shirtColor: '#c2410c',
    pantsColor: '#1e3a8a',
    shoeColor: '#451a03',
    accentColor: '#f59e0b',
    hairStyle: 'beanie',
  },
];

export class CustomerService implements ICustomerService {
  private readonly tables = new Map<string, TableEntity>();
  private readonly customers = new Map<string, CustomerEntity>();
  private spawnTimer = 1.1;
  private customerSeq = 1;
  private lastPickedRecipeId: string | null = null;

  private readonly gridMap: IGridMap;
  private readonly pathfinder: IPathfinder;
  private readonly counterStorage: ICounterStorage;
  private readonly recipeRepo: IRecipeRepository;
  private readonly economy: IEconomyService;
  private readonly mastery: IRecipeMasteryService;
  private readonly rushHour: IRushHourService;
  private readonly boosters: IBoosterService;
  private readonly cafeStatus: ICafeStatusService;
  private readonly reputation: ICafeReputationService;
  private readonly eventBus: IEventBus;
  private readonly audio: IAudioService;
  private readonly i18n: ILocalizationService;

  constructor(
    gridMap: IGridMap,
    pathfinder: IPathfinder,
    counterStorage: ICounterStorage,
    recipeRepo: IRecipeRepository,
    economy: IEconomyService,
    mastery: IRecipeMasteryService,
    rushHour: IRushHourService,
    boosters: IBoosterService,
    cafeStatus: ICafeStatusService,
    reputation: ICafeReputationService,
    eventBus: IEventBus,
    audio: IAudioService,
    i18n: ILocalizationService,
  ) {
    this.gridMap = gridMap;
    this.pathfinder = pathfinder;
    this.counterStorage = counterStorage;
    this.recipeRepo = recipeRepo;
    this.economy = economy;
    this.mastery = mastery;
    this.rushHour = rushHour;
    this.boosters = boosters;
    this.cafeStatus = cafeStatus;
    this.reputation = reputation;
    this.eventBus = eventBus;
    this.audio = audio;
    this.i18n = i18n;

    this.eventBus.on('build:modeChanged', ({ active }) => {
      if (!active) this.reconcileAfterLayoutChange();
    });
  }

  public registerTable(furnitureId: string): void {
    if (!this.tables.has(furnitureId)) {
      this.tables.set(furnitureId, new TableEntity(furnitureId));
    }
  }

  public unregisterTable(furnitureId: string): boolean {
    const table = this.tables.get(furnitureId);
    if (!table || table.hasAnyOccupant || table.isDirty) return false;
    this.tables.delete(furnitureId);
    return true;
  }

  public resetForBranch(): void {
    this.tables.clear();
    this.customers.clear();
    this.spawnTimer = 1.1;
    this.lastPickedRecipeId = null;
  }

  public getTables(): readonly TableEntity[] {
    return Array.from(this.tables.values());
  }

  public getTable(furnitureId: string): TableEntity | undefined {
    return this.tables.get(furnitureId);
  }

  public getCustomers(): readonly CustomerEntity[] {
    return Array.from(this.customers.values());
  }

  public getWaitingCustomersAtTable(tableId: string): readonly CustomerEntity[] {
    const list: CustomerEntity[] = [];
    for (const customer of this.customers.values()) {
      if (customer.tableId === tableId && customer.state === CustomerState.WaitingForFood) {
        list.push(customer);
      }
    }
    return list.sort((a, b) => a.seatIndex - b.seatIndex);
  }

  public getWaitingCustomerAtTable(tableId: string, preferredRecipeId?: string): CustomerEntity | undefined {
    const waiting = this.getWaitingCustomersAtTable(tableId);
    if (waiting.length === 0) return undefined;
    if (preferredRecipeId) {
      const exact = waiting.find((c) => c.desiredRecipeId === preferredRecipeId);
      if (exact) return exact;
    }
    return waiting[0];
  }

  public getWaitingCustomers(unclaimedOnly = false): readonly CustomerEntity[] {
    const list: CustomerEntity[] = [];
    for (const customer of this.customers.values()) {
      if (customer.state !== CustomerState.WaitingForFood) continue;
      const table = this.tables.get(customer.tableId);
      if (unclaimedOnly && table?.getSeatClaim(customer.seatIndex)) continue;
      list.push(customer);
    }
    return list;
  }

  public findWaitingCustomer(unclaimedOnly = false): CustomerEntity | undefined {
    return this.getWaitingCustomers(unclaimedOnly)[0];
  }

  public findDirtyTable(unclaimedOnly = false): TableEntity | undefined {
    for (const table of this.tables.values()) {
      if (!table.isDirty) continue;
      if (unclaimedOnly && table.cleanClaimedByWaiterId) continue;
      return table;
    }
    return undefined;
  }

  public handleTableClick(tableId: string): boolean {
    const table = this.tables.get(tableId);
    if (!table) return false;

    if (table.isDirty) {
      return this.cleanTable(tableId);
    }

    const waitingList = this.getWaitingCustomersAtTable(tableId);
    if (waitingList.length === 0) return false;

    for (const waiting of waitingList) {
      const counter = this.counterStorage.findCounterWithExactRecipe(waiting.desiredRecipeId);
      if (!counter) continue;
      const portion = this.counterStorage.takePortionFromCounter(counter.furnitureId);
      if (!portion) continue;
      return this.deliverDishToTable(tableId, portion.recipeId, portion.isFresh, waiting.seatIndex);
    }

    const wanted = this.recipeRepo.getById(waitingList[0].desiredRecipeId);
    const recipeName = wanted ? this.i18n.t(wanted.nameKey) : waitingList[0].desiredRecipeId;
    this.audio.playError();
    this.eventBus.emit('ui:toast', {
      message: this.i18n.t('toast.wrongDishMissing', { recipe: recipeName }),
      tone: 'warning',
    });
    return false;
  }

  public deliverDishToTable(
    tableId: string,
    recipeId: string,
    isFresh: boolean,
    targetSeatIndex?: 0 | 1,
  ): boolean {
    const table = this.tables.get(tableId);
    const waiting = this.getWaitingCustomersAtTable(tableId);
    const customer =
      (targetSeatIndex !== undefined
        ? waiting.find((c) => c.seatIndex === targetSeatIndex && c.desiredRecipeId === recipeId)
        : undefined) ?? waiting.find((c) => c.desiredRecipeId === recipeId);
    const recipe = this.recipeRepo.getById(recipeId);
    if (!table || !customer || !recipe) return false;

    const masteryBonus = Math.max(0, this.mastery.getSellPriceMultiplier(recipe.id) - 1);
    const patienceBonus = customer.patienceRatio > 0.55 ? 2 : 0;
    const revenue = computeAdditiveServeRevenue({
      basePrice: recipe.sellPrice,
      masteryBonus,
      freshBonus: isFresh ? FRESH_BONUS_RATE : 0,
      ambianceBonus: this.reputation.getAmbianceTipBonusPct() / 100,
      starBonus: this.reputation.getStarTipBonusPct() / 100,
      comboBonus: this.reputation.getComboBonus(),
      rushHourActive: this.rushHour.isActive,
      isVip: customer.isVip,
      adCashMultiplier: this.boosters.getCashMultiplier(),
      patienceBonus,
    });

    table.serveSeat(customer.seatIndex, recipe.id);
    customer.startEating();

    const wasFirstServe = this.cafeStatus.servedEverCount === 0;
    this.cafeStatus.recordServed();
    this.economy.addCash(revenue, true);
    this.economy.addXp(customer.isVip ? recipe.xpReward * 2 : recipe.xpReward);
    if (customer.isVip) {
      this.economy.addGems(ECONOMY_CONFIG.economyRules.vipDiamondReward);
      this.eventBus.emit('ui:toast', {
        message: this.i18n.t('toast.vipServed', { cash: revenue }),
        tone: 'success',
      });
    }
    this.rushHour.registerCustomerServed();
    this.audio.playCash();

    this.emitServeFeedback(tableId, revenue, isFresh, customer.isVip, wasFirstServe || Math.random() < 0.35);
    this.eventBus.emit('customer:served', {
      tableId,
      seatIndex: customer.seatIndex,
      recipeId: recipe.id,
      revenue,
      wasFresh: isFresh,
      wasVip: customer.isVip,
    });
    return true;
  }

  public cleanTable(tableId: string): boolean {
    const table = this.tables.get(tableId);
    if (!table || !table.isDirty) return false;

    table.clean();
    this.economy.addXp(3);
    this.audio.playClean();
    const furniture = this.gridMap.getFurnitureById(tableId);
    if (furniture) {
      this.eventBus.emit('vfx:floatingText', {
        col: furniture.position.col,
        row: furniture.position.row,
        text: '✨ +3 XP',
        color: '#10b981',
      });
      this.eventBus.emit('vfx:burst', {
        col: furniture.position.col,
        row: furniture.position.row,
        kind: 'sparkle',
      });
    }
    this.eventBus.emit('table:cleaned', { tableId });
    return true;
  }

  public update(deltaSeconds: number): void {
    this.updateSpawning(deltaSeconds);
    for (const customer of Array.from(this.customers.values())) {
      this.updateCustomer(customer, deltaSeconds);
    }
  }

  private updateSpawning(deltaSeconds: number): void {
    if (!this.cafeStatus.isOpen) return;

    this.spawnTimer -= deltaSeconds * this.rushHour.getSpawnSpeedMultiplier();
    if (this.spawnTimer > 0) return;

    this.spawnTimer = this.reputation.getSpawnIntervalSeconds();
    const assignedRecipes = this.counterStorage.getOrderableAssignedRecipeIds();
    if (assignedRecipes.length === 0) return;

    const openTable = this.findAvailableTable();
    if (!openTable) return;

    const tableItem = this.gridMap.getFurnitureById(openTable.furnitureId);
    if (!tableItem) return;

    const linkedChairs = TableSeatLayout.findLinkedChairsForTable(this.gridMap, tableItem.position);
    if (linkedChairs.length === 0) return;

    const isTutorialGuest = this.cafeStatus.servedEverCount === 0 && this.customers.size === 0;
    const hasVipSeated = Array.from(this.customers.values()).some((c) => c.isVip);
    const isVip =
      !isTutorialGuest &&
      !hasVipSeated &&
      this.cafeStatus.servedEverCount >= 4 &&
      Math.random() < this.reputation.getVipChance();

    const partySize =
      linkedChairs.length >= 2 && !isTutorialGuest && !isVip && Math.random() < 0.45 ? 2 : 1;
    const chosenSlots: readonly LinkedChairSlot[] =
      partySize === 2
        ? [linkedChairs[0], linkedChairs[1]]
        : [isTutorialGuest || linkedChairs.length === 1 ? linkedChairs[0] : linkedChairs[Math.floor(Math.random() * linkedChairs.length)]];

    for (let idx = 0; idx < chosenSlots.length; idx += 1) {
      const slot = chosenSlots[idx];
      const walkTarget = slot.chair.position;
      if (!this.gridMap.isWalkable(walkTarget)) continue;
      const memberPath = this.pathfinder.findPath(this.gridMap.entranceTile, walkTarget);
      if (memberPath.length === 0 && !this.gridMap.entranceTile.equals(walkTarget)) continue;

      const desiredRecipeId = this.pickDesiredRecipeId(isTutorialGuest && idx === 0, assignedRecipes);
      const appearance: CharacterAppearance =
        isVip && idx === 0
          ? {
              presetId: 'vip',
              gender: 'male',
              skinColor: '#fbd8be',
              hairColor: '#4a2c1d',
              shirtColor: '#7e22ce',
              pantsColor: '#1e1b4b',
              shoeColor: '#0f172a',
              accentColor: '#fbbf24',
              hairStyle: 'vip',
            }
          : APPEARANCES[(this.customerSeq + idx) % APPEARANCES.length];
      const guestName = isVip && idx === 0 ? 'VIP Gourmet' : GUEST_NAMES[(this.customerSeq + idx) % GUEST_NAMES.length];
      const id = `guest_${this.customerSeq++}`;
      const customer = new CustomerEntity(
        id,
        guestName,
        this.gridMap.entranceTile,
        openTable.furnitureId,
        desiredRecipeId,
        appearance,
        isTutorialGuest,
        isVip && idx === 0,
        this.reputation.getCustomerPatienceSeconds(),
        slot.seatIndex,
        idx * 0.55,
      );
      customer.mover.setPath(memberPath);
      openTable.reserveSeat(slot.seatIndex, id);
      this.customers.set(id, customer);
    }
  }

  private updateCustomer(customer: CustomerEntity, deltaSeconds: number): void {
    if (customer.startDelayRemaining > 0) {
      customer.startDelayRemaining = Math.max(0, customer.startDelayRemaining - deltaSeconds);
      return;
    }

    if (customer.state === CustomerState.WalkingToTable) {
      if (customer.advanceWalk(deltaSeconds)) {
        customer.startWaiting();
      }
      return;
    }

    if (customer.state === CustomerState.WaitingForFood) {
      if (customer.isTutorialGuest) return;
      customer.patienceSeconds = Math.max(0, customer.patienceSeconds - deltaSeconds);
      if (customer.patienceSeconds === 0) {
        customer.leftAngry = true;
        this.audio.playError();
        const tablePos = this.gridMap.getFurnitureById(customer.tableId)?.position;
        if (tablePos) {
          this.eventBus.emit('vfx:floatingText', {
            col: tablePos.col,
            row: tablePos.row,
            text: '💢 -4 👍',
            color: '#dc2626',
          });
        }
        this.eventBus.emit('customer:walkedOut', {
          tableId: customer.tableId,
          seatIndex: customer.seatIndex,
          recipeId: customer.desiredRecipeId,
        });
        this.dismissCustomer(customer, false);
      }
      return;
    }

    if (customer.state === CustomerState.Eating) {
      customer.eatRemainingSeconds -= deltaSeconds;
      if (customer.eatRemainingSeconds <= 0) {
        this.dismissCustomer(customer, true);
      }
      return;
    }

    if (customer.state === CustomerState.Leaving) {
      if (customer.advanceWalk(deltaSeconds)) {
        this.customers.delete(customer.id);
      }
    }
  }

  private dismissCustomer(customer: CustomerEntity, leftDirtyPlate: boolean): void {
    const table = this.tables.get(customer.tableId);
    table?.finishSeatMeal(customer.seatIndex, leftDirtyPlate);
    const exitPath = this.pathfinder.findPath(customer.mover.currentGridPoint, this.gridMap.entranceTile);
    if (exitPath.length === 0) {
      this.customers.delete(customer.id);
      return;
    }
    customer.startLeaving(exitPath);
  }

  private emitServeFeedback(
    tableId: string,
    revenue: number,
    isFresh: boolean,
    isVip: boolean,
    showQuip: boolean,
  ): void {
    const furniture = this.gridMap.getFurnitureById(tableId);
    if (!furniture) return;
    const suffix = isVip ? ' 👑+1💎' : this.rushHour.isActive ? ' 🔥⚡' : isFresh ? ' 🔥' : '';
    this.eventBus.emit('vfx:floatingText', {
      col: furniture.position.col,
      row: furniture.position.row,
      text: `+$${revenue}${suffix}`,
      color: isVip ? '#9333ea' : isFresh || this.rushHour.isActive ? '#f59e0b' : '#16a34a',
    });
    if (showQuip) {
      const quipIdx = Math.floor(Math.random() * 4);
      this.eventBus.emit('vfx:floatingText', {
        col: furniture.position.col - 0.3,
        row: furniture.position.row - 0.3,
        text: this.i18n.t(`quip.${quipIdx}`),
        color: '#be185d',
      });
    }
    if (isVip || isFresh || this.rushHour.isActive) {
      this.eventBus.emit('vfx:burst', {
        col: furniture.position.col,
        row: furniture.position.row,
        kind: isVip ? 'confetti' : 'sparkle',
      });
    }
  }

  private findAvailableTable(): TableEntity | undefined {
    for (const table of this.tables.values()) {
      if (!table.isAvailableForGuest) continue;
      const item = this.gridMap.getFurnitureById(table.furnitureId);
      if (item && TableSeatLayout.findLinkedChairsForTable(this.gridMap, item.position).length > 0) {
        return table;
      }
    }
    return undefined;
  }

  private reconcileAfterLayoutChange(): void {
    for (const customer of Array.from(this.customers.values())) {
      if (customer.state === CustomerState.WaitingForFood || customer.state === CustomerState.Eating) {
        const tableItem = this.gridMap.getFurnitureById(customer.tableId);
        const slots = tableItem ? TableSeatLayout.findLinkedChairsForTable(this.gridMap, tableItem.position) : [];
        const matchedSlot = slots.find((s) => s.seatIndex === customer.seatIndex);
        if (!matchedSlot || !this.gridMap.isWalkable(matchedSlot.chair.position)) {
          this.tables.get(customer.tableId)?.finishSeatMeal(customer.seatIndex, customer.state === CustomerState.Eating);
          this.customers.delete(customer.id);
          continue;
        }
        customer.mover.teleport(matchedSlot.chair.position);
        continue;
      }

      if (customer.state === CustomerState.WalkingToTable) {
        if (!this.gridMap.isWalkable(customer.mover.currentGridPoint)) {
          customer.mover.teleport(this.gridMap.findNearestWalkableTile(customer.mover.currentGridPoint));
        }
        const tableItem = this.gridMap.getFurnitureById(customer.tableId);
        const slots = tableItem ? TableSeatLayout.findLinkedChairsForTable(this.gridMap, tableItem.position) : [];
        const matchedSlot = slots.find((s) => s.seatIndex === customer.seatIndex);
        const seatTile = matchedSlot?.chair.position;
        if (!seatTile || !this.gridMap.isWalkable(seatTile)) {
          this.tables.get(customer.tableId)?.finishSeatMeal(customer.seatIndex, false);
          this.customers.delete(customer.id);
          continue;
        }
        if (customer.mover.currentGridPoint.equals(seatTile)) {
          customer.mover.clearPath();
          customer.startWaiting();
        } else {
          const path = this.pathfinder.findPath(customer.mover.currentGridPoint, seatTile);
          if (path.length > 0) {
            customer.mover.setPath(path);
          } else {
            customer.mover.teleport(seatTile);
            customer.startWaiting();
          }
        }
        continue;
      }

      if (customer.state === CustomerState.Leaving) {
        if (!this.gridMap.isWalkable(customer.mover.currentGridPoint)) {
          customer.mover.teleport(this.gridMap.findNearestWalkableTile(customer.mover.currentGridPoint));
        }
        const exitPath = this.pathfinder.findPath(customer.mover.currentGridPoint, this.gridMap.entranceTile);
        if (exitPath.length > 0) {
          customer.mover.setPath(exitPath);
        } else {
          this.customers.delete(customer.id);
        }
      }
    }
  }

  /**
   * Picks evenly across ONLY the dishes currently dedicated to Serving Counters
   * (with anti-repeat variety when 2+ dishes are assigned) so every order is solvable.
   */
  private pickDesiredRecipeId(isTutorialGuest: boolean, assignedRecipes: string[]): string {
    if (isTutorialGuest && assignedRecipes.length > 0) {
      const preferred = assignedRecipes.includes('espresso') ? 'espresso' : assignedRecipes[0];
      this.lastPickedRecipeId = preferred;
      return preferred;
    }

    let pool = [...assignedRecipes];
    if (pool.length === 0) {
      const branchFirst = this.recipeRepo.getByBranch(this.counterStorage.activeBranchId)[0]?.id ?? 'espresso';
      pool = [branchFirst];
    }

    if (pool.length > 1 && this.lastPickedRecipeId) {
      const varied = pool.filter((id) => id !== this.lastPickedRecipeId);
      if (varied.length > 0) pool = varied;
    }

    const picked = pool[Math.floor(Math.random() * pool.length)] ?? pool[0];
    this.lastPickedRecipeId = picked;
    return picked;
  }
}
