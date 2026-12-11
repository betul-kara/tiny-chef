import { IMissionRepository } from '../core/interfaces/IRepositories';
import { MissionDefinition } from '../core/types/DomainModels';
import { MissionMetric } from '../core/types/GameEnums';

const MISSIONS: readonly MissionDefinition[] = [
  {
    id: 'cook_first',
    descriptionKey: 'mission.cookFirst',
    metric: MissionMetric.DishesCooked,
    target: 1,
    cashReward: 20,
    gemReward: 1,
    xpReward: 18,
  },
  {
    id: 'serve_three',
    descriptionKey: 'mission.serveTwo',
    metric: MissionMetric.CustomersServed,
    target: 3,
    cashReward: 30,
    gemReward: 1,
    xpReward: 28,
  },
  {
    id: 'earn_cash',
    descriptionKey: 'mission.earnCash',
    metric: MissionMetric.CashEarned,
    target: 85,
    cashReward: 40,
    gemReward: 2,
    xpReward: 35,
  },
  {
    id: 'decorate_cafe',
    descriptionKey: 'mission.decorate',
    metric: MissionMetric.ItemsPlaced,
    target: 1,
    cashReward: 45,
    gemReward: 2,
    xpReward: 42,
  },
  {
    id: 'menu_two',
    descriptionKey: 'mission.menuTwo',
    metric: MissionMetric.MenuVariety,
    target: 2,
    cashReward: 60,
    gemReward: 3,
    xpReward: 50,
  },
  {
    id: 'hire_waiter',
    descriptionKey: 'mission.hireWaiter',
    metric: MissionMetric.WaitersHired,
    target: 1,
    cashReward: 65,
    gemReward: 3,
    xpReward: 55,
  },
  {
    id: 'serve_fifteen',
    descriptionKey: 'mission.serveTen',
    metric: MissionMetric.CustomersServed,
    target: 15,
    cashReward: 110,
    gemReward: 4,
    xpReward: 95,
  },
  {
    id: 'cook_eight',
    descriptionKey: 'mission.cookSix',
    metric: MissionMetric.DishesCooked,
    target: 8,
    cashReward: 150,
    gemReward: 5,
    xpReward: 120,
  },
  {
    id: 'earn_six_hundred',
    descriptionKey: 'mission.earnFourHundred',
    metric: MissionMetric.CashEarned,
    target: 600,
    cashReward: 240,
    gemReward: 7,
    xpReward: 180,
  },
  {
    id: 'serve_forty',
    descriptionKey: 'mission.serveThirty',
    metric: MissionMetric.CustomersServed,
    target: 40,
    cashReward: 420,
    gemReward: 10,
    xpReward: 280,
  },
];

export class MissionRepository implements IMissionRepository {
  public getAll(): readonly MissionDefinition[] {
    return MISSIONS;
  }
}
