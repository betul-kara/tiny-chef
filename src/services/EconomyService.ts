import { IEventBus } from '../core/interfaces/IEventBus';
import { EconomySaveData, IEconomyService } from '../core/interfaces/IServices';

const BASE_XP_PER_LEVEL = 90;
const XP_GROWTH_FACTOR = 1.55;

export class EconomyService implements IEconomyService {
  private _cash = 35;
  private _gems = 3;
  private _xp = 0;
  private _level = 1;
  private _totalEarnedCash = 0;

  private readonly eventBus: IEventBus;

  constructor(eventBus: IEventBus) {
    this.eventBus = eventBus;
  }

  public get cash(): number {
    return this._cash;
  }

  public get gems(): number {
    return this._gems;
  }

  public get xp(): number {
    return this._xp;
  }

  public get level(): number {
    return this._level;
  }

  public get totalEarnedCash(): number {
    return this._totalEarnedCash;
  }

  public get xpForNextLevel(): number {
    return Math.round(BASE_XP_PER_LEVEL * Math.pow(XP_GROWTH_FACTOR, this._level - 1));
  }

  public canAfford(cashAmount: number, gemAmount = 0): boolean {
    return this._cash >= cashAmount && this._gems >= gemAmount;
  }

  public spend(cashAmount: number, gemAmount = 0): boolean {
    if (!this.canAfford(cashAmount, gemAmount)) return false;
    this._cash -= cashAmount;
    this._gems -= gemAmount;
    this.eventBus.emit('economy:changed', undefined);
    return true;
  }

  public addCash(amount: number, countAsRevenue = true): void {
    if (amount <= 0) return;
    this._cash += amount;
    if (countAsRevenue) {
      this._totalEarnedCash += amount;
    }
    this.eventBus.emit('economy:changed', undefined);
  }

  public addGems(amount: number): void {
    if (amount <= 0) return;
    this._gems += amount;
    this.eventBus.emit('economy:changed', undefined);
  }

  public addXp(amount: number): void {
    if (amount <= 0) return;
    this._xp += amount;
    this.checkLevelUps();
    this.eventBus.emit('economy:changed', undefined);
  }

  public serialize(): EconomySaveData {
    return {
      cash: this._cash,
      gems: this._gems,
      xp: this._xp,
      level: this._level,
      totalEarnedCash: this._totalEarnedCash,
    };
  }

  public hydrate(state: EconomySaveData): void {
    this._cash = state.cash;
    this._gems = state.gems;
    this._xp = state.xp;
    this._level = state.level;
    this._totalEarnedCash = state.totalEarnedCash;
    this.eventBus.emit('economy:changed', undefined);
  }

  private checkLevelUps(): void {
    while (this._xp >= this.xpForNextLevel) {
      this._xp -= this.xpForNextLevel;
      this._level += 1;
      this._gems += 2;
      this.eventBus.emit('economy:levelUp', { level: this._level });
    }
  }
}
