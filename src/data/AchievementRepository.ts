import { IAchievementRepository } from '../core/interfaces/IPhase4Services';
import { AchievementDefinition } from '../core/types/DomainModels';

const ACHIEVEMENTS: readonly AchievementDefinition[] = [
  {
    id: 'ach_first_brew',
    titleKey: 'ach.firstBrewTitle',
    descKey: 'ach.firstBrewDesc',
    icon: '☕',
    target: 1,
    cashReward: 25,
    gemReward: 1,
  },
  {
    id: 'ach_guests_10',
    titleKey: 'ach.guests10Title',
    descKey: 'ach.guests10Desc',
    icon: '🍽️',
    target: 10,
    cashReward: 60,
    gemReward: 2,
  },
  {
    id: 'ach_guests_50',
    titleKey: 'ach.guests50Title',
    descKey: 'ach.guests50Desc',
    icon: '🌟',
    target: 50,
    cashReward: 200,
    gemReward: 5,
  },
  {
    id: 'ach_vip_3',
    titleKey: 'ach.vip3Title',
    descKey: 'ach.vip3Desc',
    icon: '👑',
    target: 3,
    cashReward: 180,
    gemReward: 6,
  },
  {
    id: 'ach_master_3star',
    titleKey: 'ach.master3Title',
    descKey: 'ach.master3Desc',
    icon: '👨‍🍳',
    target: 1,
    cashReward: 150,
    gemReward: 5,
  },
  {
    id: 'ach_full_kitchen',
    titleKey: 'ach.fullKitchenTitle',
    descKey: 'ach.fullKitchenDesc',
    icon: '🍳',
    target: 3,
    cashReward: 120,
    gemReward: 4,
  },
  {
    id: 'ach_decorator',
    titleKey: 'ach.decoratorTitle',
    descKey: 'ach.decoratorDesc',
    icon: '🪴',
    target: 8,
    cashReward: 100,
    gemReward: 3,
  },
  {
    id: 'ach_expand',
    titleKey: 'ach.expandTitle',
    descKey: 'ach.expandDesc',
    icon: '📐',
    target: 1,
    cashReward: 160,
    gemReward: 5,
  },
];

export class AchievementRepository implements IAchievementRepository {
  public getAll(): readonly AchievementDefinition[] {
    return ACHIEVEMENTS;
  }
}
