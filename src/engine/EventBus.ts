import { EventHandler, IEventBus } from '../core/interfaces/IEventBus';
import { GameEventMap } from '../core/types/DomainModels';

export class EventBus implements IEventBus {
  private readonly listeners = new Map<keyof GameEventMap, Set<EventHandler<never>>>();

  public on<K extends keyof GameEventMap>(event: K, handler: EventHandler<K>): () => void {
    const handlers = this.getOrCreateSet(event);
    handlers.add(handler as EventHandler<never>);
    return () => handlers.delete(handler as EventHandler<never>);
  }

  public emit<K extends keyof GameEventMap>(event: K, payload: GameEventMap[K]): void {
    const handlers = this.listeners.get(event);
    if (!handlers) return;
    for (const handler of handlers) {
      (handler as EventHandler<K>)(payload);
    }
  }

  private getOrCreateSet<K extends keyof GameEventMap>(event: K): Set<EventHandler<never>> {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set<EventHandler<never>>();
      this.listeners.set(event, set);
    }
    return set;
  }
}
