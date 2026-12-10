import { AchievementDefinition, AchievementSnapshot } from '../types/DomainModels';
import { IUpdatable } from './IServices';

export type DayPhase = 'day' | 'sunset' | 'evening';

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

export interface IDayCycleService extends IUpdatable {
  readonly normalizedTime: number;
  readonly phase: DayPhase;
  readonly eveningGlowStrength: number;
  getAmbientTint(): string | null;
}
