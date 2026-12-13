import { IEventBus } from '../core/interfaces/IEventBus';
import { IAudioService, IEconomyService, ILocalizationService } from '../core/interfaces/IServices';
import {
  IWallDecorRepository,
  IWallDecorService,
  WallDecorDefinition,
  WallSlotId,
} from '../core/interfaces/IWallDecor';

const VALID_SLOTS = new Set<WallSlotId>(['L1', 'L2', 'R1', 'R2', 'R3']);

/**
 * Manages wall-mounted decorations placed on fixed back-wall slots (no floor footprint blocking)
 * and computes their Ambiance bonus contributions.
 */
export class WallDecorService implements IWallDecorService {
  private readonly placedBySlot = new Map<WallSlotId, string>();
  private _selectedWallDecorId: string | null = null;

  private readonly repo: IWallDecorRepository;
  private readonly economy: IEconomyService;
  private readonly eventBus: IEventBus;
  private readonly audio: IAudioService;
  private readonly i18n: ILocalizationService;

  constructor(
    repo: IWallDecorRepository,
    economy: IEconomyService,
    eventBus: IEventBus,
    audio: IAudioService,
    i18n: ILocalizationService,
  ) {
    this.repo = repo;
    this.economy = economy;
    this.eventBus = eventBus;
    this.audio = audio;
    this.i18n = i18n;
  }

  public get selectedWallDecorId(): string | null {
    return this._selectedWallDecorId;
  }

  public selectWallDecor(id: string | null): void {
    this._selectedWallDecorId = id;
    if (id) this.audio.playClick();
    this.eventBus.emit('wallDecor:changed', undefined);
  }

  public getPlacedAtSlot(slotId: WallSlotId): WallDecorDefinition | undefined {
    const id = this.placedBySlot.get(slotId);
    return id ? this.repo.getById(id) : undefined;
  }

  public getAllPlaced(): ReadonlyMap<WallSlotId, WallDecorDefinition> {
    const result = new Map<WallSlotId, WallDecorDefinition>();
    for (const [slot, id] of this.placedBySlot.entries()) {
      const def = this.repo.getById(id);
      if (def) result.set(slot, def);
    }
    return result;
  }

  public placeOrRemoveAtSlot(slotId: WallSlotId): boolean {
    const existingId = this.placedBySlot.get(slotId);
    if (!this._selectedWallDecorId) {
      return existingId ? this.removeAtSlot(slotId) : false;
    }

    if (existingId === this._selectedWallDecorId) {
      return this.removeAtSlot(slotId);
    }

    const def = this.repo.getById(this._selectedWallDecorId);
    if (!def) return false;

    if (!this.economy.spend(def.cashCost, def.gemCost)) {
      this.audio.playError();
      this.eventBus.emit('ui:toast', { message: this.i18n.t('toast.notEnoughCurrency'), tone: 'warning' });
      return false;
    }

    if (existingId) {
      this.refundHalf(existingId);
    }

    this.placedBySlot.set(slotId, def.id);
    this.audio.playCash();
    this.eventBus.emit('wallDecor:changed', undefined);
    this.eventBus.emit('build:itemPlaced', { definitionId: def.id, isNewPurchase: true });
    return true;
  }

  public removeAtSlot(slotId: WallSlotId): boolean {
    const existingId = this.placedBySlot.get(slotId);
    if (!existingId) return false;

    this.placedBySlot.delete(slotId);
    this.refundHalf(existingId);
    this.audio.playClick();
    this.eventBus.emit('wallDecor:changed', undefined);
    return true;
  }

  public isDecorBonusActive(decorId: string): boolean {
    for (const id of this.placedBySlot.values()) {
      if (id === decorId) return true;
    }
    return false;
  }

  public getDistinctPlacedIds(): Set<string> {
    return new Set(this.placedBySlot.values());
  }

  public getAmbianceTotals(): { patienceBonusSec: number; tipBonusPct: number } {
    let patienceBonusSec = 0;
    let tipBonusPct = 0;
    for (const id of this.getDistinctPlacedIds()) {
      const def = this.repo.getById(id);
      if (!def) continue;
      patienceBonusSec += def.patienceBonusSec;
      tipBonusPct += def.tipBonusPct;
    }
    return { patienceBonusSec, tipBonusPct };
  }

  public serialize(): Record<string, string> {
    return Object.fromEntries(this.placedBySlot.entries());
  }

  public hydrate(data: Record<string, string> | undefined): void {
    this.placedBySlot.clear();
    if (!data) return;
    for (const [slot, id] of Object.entries(data)) {
      if (VALID_SLOTS.has(slot as WallSlotId) && this.repo.getById(id)) {
        this.placedBySlot.set(slot as WallSlotId, id);
      }
    }
    this.eventBus.emit('wallDecor:changed', undefined);
  }

  private refundHalf(decorId: string): void {
    const prev = this.repo.getById(decorId);
    if (!prev) return;
    if (prev.gemCost > 0) {
      this.economy.addGems(Math.max(1, Math.floor(prev.gemCost * 0.5)));
    } else if (prev.cashCost > 0) {
      this.economy.addCash(Math.max(5, Math.floor(prev.cashCost * 0.5)), false);
    }
  }
}
