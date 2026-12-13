export type WallSlotId = 'L1' | 'L2' | 'R1' | 'R2' | 'R3';

export interface WallDecorDefinition {
  readonly id: string;
  readonly nameKey: string;
  readonly cashCost: number;
  readonly gemCost: number;
  readonly accentColor: string;
  readonly patienceBonusSec: number;
  readonly tipBonusPct: number;
}

export interface IWallDecorRepository {
  getAll(): readonly WallDecorDefinition[];
  getById(id: string): WallDecorDefinition | undefined;
}

export interface IWallDecorService {
  readonly selectedWallDecorId: string | null;
  selectWallDecor(id: string | null): void;
  getPlacedAtSlot(slotId: WallSlotId): WallDecorDefinition | undefined;
  getAllPlaced(): ReadonlyMap<WallSlotId, WallDecorDefinition>;
  placeOrRemoveAtSlot(slotId: WallSlotId): boolean;
  removeAtSlot(slotId: WallSlotId): boolean;
  isDecorBonusActive(decorId: string): boolean;
  getDistinctPlacedIds(): Set<string>;
  getAmbianceTotals(): { patienceBonusSec: number; tipBonusPct: number };
  serialize(): Record<string, string>;
  hydrate(data: Record<string, string> | undefined): void;
}
