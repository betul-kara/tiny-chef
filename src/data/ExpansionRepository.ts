import { ECONOMY_CONFIG } from './EconomyConfig';
import { IExpansionRepository } from '../core/interfaces/IRepositories';
import { RoomExpansionTier } from '../core/types/DomainModels';

const EXPANSION_TIERS: readonly RoomExpansionTier[] = ECONOMY_CONFIG.expansions.map((entry) => ({
  tier: entry.tier,
  id: entry.id,
  size: entry.size,
  cashCost: entry.cost,
  requiredLevel: entry.reqLevel,
  isPatio: entry.isPatio,
}));

export class ExpansionRepository implements IExpansionRepository {
  public getAll(): readonly RoomExpansionTier[] {
    return EXPANSION_TIERS;
  }

  public getByTier(tier: number): RoomExpansionTier | undefined {
    return EXPANSION_TIERS.find((t) => t.tier === tier);
  }
}
