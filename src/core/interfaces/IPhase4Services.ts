import { AchievementDefinition, AchievementSnapshot } from '../types/DomainModels';

export interface AchievementSaveData {
  counters: Record<string, number>;
  claimedIds: string[];
}

export interface IAchievementRepository {
  getAll(): readonly AchievementDefinition[];
}

export interface IAchievementService {
  hasClaimable(): boolean;
  getSnapshots(): readonly AchievementSnapshot[];
  claim(id: string): boolean;
  serialize(): AchievementSaveData;
  hydrate(data: AchievementSaveData): void;
}
