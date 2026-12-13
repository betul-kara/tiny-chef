import { IMissionRepository } from '../core/interfaces/IRepositories';
import { MissionDefinition } from '../core/types/DomainModels';
import { MissionMetric } from '../core/types/GameEnums';

const MISSIONS: readonly MissionDefinition[] = [
  {
    id: 'cook_first',
    descriptionKey: 'mission.cookFirst',
    metric: MissionMetric.DishesCooked,
    target: 1,
    cashReward: 25,
    gemReward: 1,
    xpReward: 18,
  },
  {
    id: 'serve_three',
    descriptionKey: 'mission.serveTwo',
    metric: MissionMetric.CustomersServed,
    target: 3,
    cashReward: 35,
    gemReward: 1,
    xpReward: 28,
  },
  {
    id: 'earn_cash',
    descriptionKey: 'mission.earnCash',
    metric: MissionMetric.CashEarned,
    target: 95,
    cashReward: 45,
    gemReward: 1,
    xpReward: 35,
  },
  {
    id: 'decorate_cafe',
    descriptionKey: 'mission.decorate',
    metric: MissionMetric.ItemsPlaced,
    target: 1,
    cashReward: 50,
    gemReward: 1,
    xpReward: 42,
  },
  {
    id: 'menu_two',
    descriptionKey: 'mission.menuTwo',
    metric: MissionMetric.MenuVariety,
    target: 2,
    cashReward: 70,
    gemReward: 1,
    xpReward: 52,
  },
  {
    id: 'hire_waiter',
    descriptionKey: 'mission.hireWaiter',
    metric: MissionMetric.WaitersHired,
    target: 1,
    cashReward: 95,
    gemReward: 2,
    xpReward: 65,
  },
  {
    id: 'serve_fifteen',
    descriptionKey: 'mission.serveTen',
    metric: MissionMetric.CustomersServed,
    target: 15,
    cashReward: 140,
    gemReward: 2,
    xpReward: 100,
  },
  {
    id: 'cook_twelve',
    descriptionKey: 'mission.cookSix',
    metric: MissionMetric.DishesCooked,
    target: 12,
    cashReward: 210,
    gemReward: 2,
    xpReward: 135,
  },
  {
    id: 'hire_sous_chef',
    descriptionKey: 'mission.hireSousChef',
    metric: MissionMetric.SousChefHired,
    target: 1,
    cashReward: 260,
    gemReward: 2,
    xpReward: 170,
  },
  {
    id: 'unlock_trattoria',
    descriptionKey: 'mission.unlockTrattoria',
    metric: MissionMetric.BranchesUnlocked,
    target: 2,
    cashReward: 350,
    gemReward: 3,
    xpReward: 220,
  },
  {
    id: 'serve_forty',
    descriptionKey: 'mission.serveThirty',
    metric: MissionMetric.CustomersServed,
    target: 40,
    cashReward: 520,
    gemReward: 3,
    xpReward: 300,
  },
  {
    id: 'unlock_sakura',
    descriptionKey: 'mission.unlockSakura',
    metric: MissionMetric.BranchesUnlocked,
    target: 3,
    cashReward: 750,
    gemReward: 3,
    xpReward: 420,
  },
];

export class MissionRepository implements IMissionRepository {
  public getAll(): readonly MissionDefinition[] {
    return MISSIONS;
  }
}
