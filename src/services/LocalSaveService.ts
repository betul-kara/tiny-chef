import { GameSaveSnapshot, ISaveService } from '../core/interfaces/ISimulationServices';

const STORAGE_KEY = 'tiny_chef_save_v1';

export class LocalSaveService implements ISaveService {
  public save(snapshot: GameSaveSnapshot): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // Ignore quota/private-mode storage errors cleanly.
    }
  }

  public load(): GameSaveSnapshot | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as GameSaveSnapshot;
      if (!parsed || parsed.version !== 1) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  public clear(): void {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors cleanly.
    }
  }
}
