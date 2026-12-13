import { IEventBus } from '../core/interfaces/IEventBus';
import { IMissionRepository } from '../core/interfaces/IRepositories';
import {
  IAudioService,
  IEconomyService,
  ILocalizationService,
  IMissionService,
  MissionSaveData,
} from '../core/interfaces/IServices';
import { ICookingService } from '../core/interfaces/ISimulationServices';
import { MissionSnapshot } from '../core/types/DomainModels';
import { MissionMetric } from '../core/types/GameEnums';

export class MissionService implements IMissionService {
  private currentIndex = 0;
  private readonly counters = new Map<MissionMetric, number>();

  private readonly missionRepo: IMissionRepository;
  private readonly economy: IEconomyService;
  private readonly cooking: ICookingService;
  private readonly eventBus: IEventBus;
  private readonly audio: IAudioService;
  private readonly i18n: ILocalizationService;

  constructor(
    missionRepo: IMissionRepository,
    economy: IEconomyService,
    cooking: ICookingService,
    eventBus: IEventBus,
    audio: IAudioService,
    i18n: ILocalizationService,
  ) {
    this.missionRepo = missionRepo;
    this.economy = economy;
    this.cooking = cooking;
    this.eventBus = eventBus;
    this.audio = audio;
    this.i18n = i18n;
    this.counters.set(MissionMetric.BranchesUnlocked, 1);
    this.subscribeToGameEvents();
  }

  public getActiveMission(): MissionSnapshot | undefined {
    const all = this.missionRepo.getAll();
    const def = all[this.currentIndex];
    if (!def) return undefined;

    const progress = this.getMetricValue(def.metric);
    return {
      definition: def,
      progress: Math.min(progress, def.target),
      isCompleted: progress >= def.target,
      isClaimed: false,
    };
  }

  public claimActiveMission(): boolean {
    const active = this.getActiveMission();
    if (!active || !active.isCompleted) return false;

    const { definition } = active;
    this.economy.addCash(definition.cashReward, false);
    this.economy.addGems(definition.gemReward);
    this.economy.addXp(definition.xpReward);
    this.currentIndex += 1;

    this.audio.playMissionComplete();
    this.eventBus.emit('mission:claimed', {
      missionId: definition.id,
      cashReward: definition.cashReward,
      gemReward: definition.gemReward,
    });
    this.eventBus.emit('ui:toast', {
      message: this.i18n.t('toast.missionClaimed', { cash: definition.cashReward }),
      tone: 'success',
    });
    this.eventBus.emit('mission:updated', undefined);
    return true;
  }

  public serialize(): MissionSaveData {
    const record: Record<string, number> = {};
    for (const [metric, value] of this.counters.entries()) {
      record[metric] = value;
    }
    return { currentIndex: this.currentIndex, counters: record };
  }

  public hydrate(data: MissionSaveData): void {
    this.currentIndex = data.currentIndex;
    this.counters.clear();
    for (const [key, value] of Object.entries(data.counters)) {
      this.counters.set(key as MissionMetric, value);
    }
    this.counters.set(
      MissionMetric.BranchesUnlocked,
      Math.max(1, this.getMetricValue(MissionMetric.BranchesUnlocked)),
    );
    this.eventBus.emit('mission:updated', undefined);
  }

  private subscribeToGameEvents(): void {
    this.eventBus.on('cooking:collected', () => this.increment(MissionMetric.DishesCooked, 1));
    this.eventBus.on('customer:served', ({ revenue }) => {
      this.increment(MissionMetric.CustomersServed, 1);
      this.increment(MissionMetric.CashEarned, revenue);
    });
    this.eventBus.on('build:itemPlaced', ({ isNewPurchase }) => {
      if (isNewPurchase) this.increment(MissionMetric.ItemsPlaced, 1);
    });
    this.eventBus.on('staff:hired', () => this.increment(MissionMetric.WaitersHired, 1));
    this.eventBus.on('staff:sousChefHired', () => this.increment(MissionMetric.SousChefHired, 1));
    this.eventBus.on('branch:unlocked', ({ unlockedCount }) => {
      if (unlockedCount > this.getMetricValue(MissionMetric.BranchesUnlocked)) {
        const wasDone = this.getActiveMission()?.isCompleted ?? false;
        this.counters.set(MissionMetric.BranchesUnlocked, unlockedCount);
        this.eventBus.emit('mission:updated', undefined);
        if (!wasDone && this.getActiveMission()?.isCompleted) {
          this.notifyMissionReady();
        }
      }
    });
    this.eventBus.on('counter:assigned', () => {
      const variety = this.cooking.getAssignedRecipeIds().length;
      if (variety > this.getMetricValue(MissionMetric.MenuVariety)) {
        const wasDone = this.getActiveMission()?.isCompleted ?? false;
        this.counters.set(MissionMetric.MenuVariety, variety);
        this.eventBus.emit('mission:updated', undefined);
        if (!wasDone && this.getActiveMission()?.isCompleted) {
          this.notifyMissionReady();
        }
      }
    });
  }

  private increment(metric: MissionMetric, delta: number): void {
    const wasDone = this.getActiveMission()?.isCompleted ?? false;
    const next = this.getMetricValue(metric) + delta;
    this.counters.set(metric, next);
    this.eventBus.emit('mission:updated', undefined);
    if (!wasDone && this.getActiveMission()?.isCompleted) {
      this.notifyMissionReady();
    }
  }

  private notifyMissionReady(): void {
    this.audio.playDishReady();
    this.eventBus.emit('ui:toast', {
      message: this.i18n.t('toast.missionReady'),
      tone: 'success',
    });
  }

  private getMetricValue(metric: MissionMetric): number {
    return this.counters.get(metric) ?? 0;
  }
}
