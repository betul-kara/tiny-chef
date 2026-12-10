import { IPlatformService } from '../core/interfaces/IFeatureServices';
import { GameSaveSnapshot, ISaveService } from '../core/interfaces/ISimulationServices';

const STORAGE_KEY = 'tiny_chef_save_v1';

export class LocalSaveService implements ISaveService {
  private readonly platform: IPlatformService;

  constructor(platform: IPlatformService) {
    this.platform = platform;
  }

  public save(snapshot: GameSaveSnapshot): void {
    this.platform.saveData(STORAGE_KEY, JSON.stringify(snapshot));
  }

  public load(): GameSaveSnapshot | null {
    try {
      const raw = this.platform.loadData(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as GameSaveSnapshot;
      if (!parsed || parsed.version !== 1) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  public clear(): void {
    this.platform.removeData(STORAGE_KEY);
  }
}
