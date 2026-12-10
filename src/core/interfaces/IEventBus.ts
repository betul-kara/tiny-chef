import { GameEventMap } from '../types/DomainModels';

export type EventHandler<K extends keyof GameEventMap> = (payload: GameEventMap[K]) => void;

/**
 * Decoupled publish/subscribe event bus (Observer pattern).
 */
export interface IEventBus {
  on<K extends keyof GameEventMap>(event: K, handler: EventHandler<K>): () => void;
  emit<K extends keyof GameEventMap>(event: K, payload: GameEventMap[K]): void;
}
