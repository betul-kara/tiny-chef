import { CoachTipCard, ITipCoachService } from '../core/interfaces/ICafeSoulServices';
import { IEventBus } from '../core/interfaces/IEventBus';

const TIP_DEFINITIONS: Record<string, CoachTipCard> = {
  decor_bonus: {
    id: 'decor_bonus',
    icon: '🪴',
    titleKey: 'coach.decorTitle',
    bodyKey: 'coach.decorBody',
    steps: [
      { icon: '🪴', labelKey: 'coach.stepDecor1' },
      { icon: '⏳', labelKey: 'coach.stepDecor2' },
      { icon: '💰', labelKey: 'coach.stepDecor3' },
    ],
  },
  counter_rule: {
    id: 'counter_rule',
    icon: '🍽️',
    titleKey: 'coach.counterTitle',
    bodyKey: 'coach.counterBody',
    steps: [
      { icon: '🥐', labelKey: 'coach.stepCounter1' },
      { icon: '🍽️', labelKey: 'coach.stepCounter2' },
      { icon: '🛎️', labelKey: 'coach.stepCounter3' },
    ],
  },
  staff_tray: {
    id: 'staff_tray',
    icon: '🤵',
    titleKey: 'coach.staffTitle',
    bodyKey: 'coach.staffBody',
    steps: [
      { icon: '🤵', labelKey: 'coach.stepStaff1' },
      { icon: '🍽️', labelKey: 'coach.stepStaff2' },
      { icon: '🧑‍🍳', labelKey: 'coach.stepStaff3' },
    ],
  },
  multi_stove: {
    id: 'multi_stove',
    icon: '🔥',
    titleKey: 'coach.multiStoveTitle',
    bodyKey: 'coach.multiStoveBody',
    steps: [
      { icon: '📖', labelKey: 'coach.stepMulti1' },
      { icon: '➕', labelKey: 'coach.stepMulti2' },
      { icon: '⚡', labelKey: 'coach.stepMulti3' },
    ],
  },
  rush_rule: {
    id: 'rush_rule',
    icon: '🔥',
    titleKey: 'coach.rushTitle',
    bodyKey: 'coach.rushBody',
    steps: [
      { icon: '🍔', labelKey: 'coach.stepRush1' },
      { icon: '🔥', labelKey: 'coach.stepRush2' },
      { icon: '💵', labelKey: 'coach.stepRush3' },
    ],
  },
  booster_ads: {
    id: 'booster_ads',
    icon: '🎬',
    titleKey: 'coach.boosterTitle',
    bodyKey: 'coach.boosterBody',
    steps: [
      { icon: '🎬', labelKey: 'coach.stepBoost1' },
      { icon: '⚡', labelKey: 'coach.stepBoost2' },
      { icon: '💰', labelKey: 'coach.stepBoost3' },
    ],
  },
};

/**
 * Triggers concise, one-at-a-time rule coaching cards at meaningful milestone moments
 * without interrupting gameplay or repeating already-dismissed tips.
 */
export class TipCoachService implements ITipCoachService {
  private readonly seenTips = new Set<string>();
  private readonly pendingQueue: CoachTipCard[] = [];
  private activeTip: CoachTipCard | null = null;
  private readonly eventBus: IEventBus;

  constructor(eventBus: IEventBus) {
    this.eventBus = eventBus;
    this.subscribeTriggers();
  }

  public getActiveTip(): CoachTipCard | null {
    return this.activeTip;
  }

  public dismissActiveTip(): void {
    if (!this.activeTip) return;
    this.seenTips.add(this.activeTip.id);
    this.activeTip = this.pendingQueue.shift() ?? null;
    this.eventBus.emit('coach:changed', undefined);
  }

  public serialize(): string[] {
    return Array.from(this.seenTips);
  }

  public hydrate(seenIds: string[] | undefined): void {
    this.seenTips.clear();
    this.pendingQueue.length = 0;
    this.activeTip = null;
    if (seenIds) {
      for (const id of seenIds) {
        this.seenTips.add(id);
      }
    }
    this.eventBus.emit('coach:changed', undefined);
  }

  private subscribeTriggers(): void {
    this.eventBus.on('build:modeChanged', ({ active }) => {
      if (active) this.enqueueTip('decor_bonus');
    });

    this.eventBus.on('economy:levelUp', ({ level }) => {
      if (level >= 2) this.enqueueTip('counter_rule');
      if (level >= 3) this.enqueueTip('multi_stove');
    });

    this.eventBus.on('feature:unlocked', ({ feature }) => {
      if (feature === 'staff') this.enqueueTip('staff_tray');
      else if (feature === 'rushHour') this.enqueueTip('rush_rule');
      else if (feature === 'boosters') this.enqueueTip('booster_ads');
    });
  }

  private enqueueTip(tipId: string): void {
    if (this.seenTips.has(tipId)) return;
    if (this.activeTip?.id === tipId || this.pendingQueue.some((t) => t.id === tipId)) return;

    const card = TIP_DEFINITIONS[tipId];
    if (!card) return;

    if (!this.activeTip) {
      this.activeTip = card;
      this.eventBus.emit('coach:changed', undefined);
    } else {
      this.pendingQueue.push(card);
    }
  }
}
