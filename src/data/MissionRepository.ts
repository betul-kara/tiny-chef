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
    xpReward: 20,
  },
  {
    id: 'serve_two',
    descriptionKey: 'mission.serveTwo',
    metric: MissionMetric.CustomersServed,
    target: 2,
    cashReward: 35,
    gemReward: 2,
    xpReward: 30,
  },
  {
    id: 'earn_cash',
    descriptionKey: 'mission.earnCash',
    metric: MissionMetric.CashEarned,
    target: 50,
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
    gemReward: 3,
    xpReward: 40,
  },
  {
    id: 'hire_waiter',
    descriptionKey: 'mission.hireWaiter',
    metric: MissionMetric.WaitersHired,
    target: 1,
    cashReward: 65,
    gemReward: 4,
    xpReward: 50,
  },
  {
    id: 'serve_ten',
    descriptionKey: 'mission.serveTen',
    metric: MissionMetric.CustomersServed,
    target: 10,
    cashReward: 110,
    gemReward: 5,
    xpReward: 85,
  },
  {
    id: 'cook_six',
    descriptionKey: 'mission.cookSix',
    metric: MissionMetric.DishesCooked,
    target: 6,
    cashReward: 150,
    gemReward: 6,
    xpReward: 110,
  },
  {
    id: 'earn_400',
    descriptionKey: 'mission.earnFourHundred',
    metric: MissionMetric.CashEarned,
    target: 400,
    cashReward: 220,
    gemReward: 8,
    xpReward: 160,
  },
  {
    id: 'serve_thirty',
    descriptionKey: 'mission.serveThirty',
    metric: MissionMetric.CustomersServed,
    target: 30,
    cashReward: 350,
    gemReward: 10,
    xpReward: 240,
  },
];

export class MissionRepository implements IMissionRepository {
  public getAll(): readonly MissionDefinition[] {
    return MISSIONS;
  }
}
