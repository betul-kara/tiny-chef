import { IExpansionRepository } from '../core/interfaces/IRepositories';
import { RoomExpansionTier } from '../core/types/DomainModels';

const EXPANSION_TIERS: readonly RoomExpansionTier[] = [
  { tier: 0, size: 6, cashCost: 0, requiredLevel: 1 },
  { tier: 1, size: 8, cashCost: 360, requiredLevel: 4 },
  { tier: 2, size: 10, cashCost: 950, requiredLevel: 7 },
];

export class ExpansionRepository implements IExpansionRepository {
  public getAll(): readonly RoomExpansionTier[] {
    return EXPANSION_TIERS;
  }

  public getByTier(tier: number): RoomExpansionTier | undefined {
    return EXPANSION_TIERS.find((t) => t.tier === tier);
  }
}
