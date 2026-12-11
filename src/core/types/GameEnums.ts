export enum FurnitureCategory {
  Stove = 'stove',
  Counter = 'counter',
  Table = 'table',
  Decor = 'decor',
}

export enum FacingDirection {
  South = 0,
  West = 1,
  North = 2,
  East = 3,
}

export enum StoveState {
  Idle = 'idle',
  Cooking = 'cooking',
  ReadyFresh = 'ready_fresh',
  ReadyNormal = 'ready_normal',
}

export enum CustomerState {
  WalkingToTable = 'walking_to_table',
  WaitingForFood = 'waiting_for_food',
  Eating = 'eating',
  Leaving = 'leaving',
}

export enum WaiterState {
  Idle = 'idle',
  WalkingToCounter = 'walking_to_counter',
  DeliveringToTable = 'delivering_to_table',
  WalkingToClean = 'walking_to_clean',
}

export enum MissionMetric {
  DishesCooked = 'dishes_cooked',
  CustomersServed = 'customers_served',
  CashEarned = 'cash_earned',
  ItemsPlaced = 'items_placed',
  WaitersHired = 'waiters_hired',
  MenuVariety = 'menu_variety',
}

export type LocaleCode = 'en' | 'tr';
