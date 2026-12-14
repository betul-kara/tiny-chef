/**
 * Centralized Tiny Chef Economy Configuration.
 * Single Source of Truth for dish pricing, batch cook costs, additive revenue caps,
 * dynamic furniture inflation, team upgrade costs/level gates, and cafe expansions.
 */
export interface TierUpgradeSpec {
  readonly lv: number;
  readonly cost: number;
  readonly reqLevel: number;
}

export interface CountHireSpec {
  readonly count: number;
  readonly cost: number;
  readonly reqLevel: number;
}

export interface ExpansionConfigEntry {
  readonly tier: number;
  readonly id: string;
  readonly size: number;
  readonly cost: number;
  readonly reqLevel: number;
  readonly isPatio?: boolean;
}

export const ECONOMY_CONFIG = {
  economyRules: {
    batchCookCostRatio: 0.35,
    multiplierMode: 'additive' as const,
    maxNormalMultiplier: 2.2,
    maxComboBonus: 0.30,
    rushHourBonus: 0.40,
    vipPriceMultiplier: 1.8,
    vipDiamondReward: 1,
    achievementRewardType: 'diamonds_primary' as const,
    dailyRewardType: 'diamonds_primary' as const,
  },
  dynamicPricing: {
    servingCounter: { base: 35, step: 10, maxCost: 115 },
    diningTable: { base: 40, step: 15, maxCost: 220 },
    kitchenMachine: { growth: 1.5, maxMultiplier: 6 },
  },
  levelXpThresholds: [0, 100, 180, 300, 440, 620, 840, 1100, 1400, 1750, 2150] as readonly number[],
  dishPrices: {
    espresso: 12,
    croissant: 16,
    cupcake: 22,
    burger: 30,
    pasta: 38,
    pizza: 48,
    matcha: 58,
    sushi: 72,
    souffle: 88,
    steak: 105,
  } as Readonly<Record<string, number>>,
  teamUpgrades: {
    chefSpeed: [
      { lv: 1, cost: 75, reqLevel: 1 },
      { lv: 2, cost: 180, reqLevel: 2 },
      { lv: 3, cost: 400, reqLevel: 4 },
      { lv: 4, cost: 850, reqLevel: 6 },
      { lv: 5, cost: 1600, reqLevel: 8 },
    ] as readonly TierUpgradeSpec[],
    multiPlateTray: [
      { lv: 1, cost: 120, reqLevel: 2 },
      { lv: 2, cost: 450, reqLevel: 5 },
      { lv: 3, cost: 1200, reqLevel: 7 },
    ] as readonly TierUpgradeSpec[],
    waiter: [
      { count: 1, cost: 180, reqLevel: 3 },
      { count: 2, cost: 650, reqLevel: 5 },
      { count: 3, cost: 1800, reqLevel: 8 },
    ] as readonly CountHireSpec[],
    waiterSpeed: [
      { lv: 1, cost: 150, reqLevel: 3 },
      { lv: 2, cost: 350, reqLevel: 4 },
      { lv: 3, cost: 750, reqLevel: 6 },
      { lv: 4, cost: 1400, reqLevel: 8 },
      { lv: 5, cost: 2500, reqLevel: 9 },
    ] as readonly TierUpgradeSpec[],
    sousChef: [
      { lv: 1, cost: 1600, reqLevel: 7 },
      { lv: 2, cost: 3200, reqLevel: 9 },
    ] as readonly TierUpgradeSpec[],
  },
  expansions: [
    { tier: 0, id: '6x6', size: 6, cost: 0, reqLevel: 1 },
    { tier: 1, id: '8x8', size: 8, cost: 360, reqLevel: 3 },
    { tier: 2, id: '10x10', size: 10, cost: 950, reqLevel: 5 },
    { tier: 3, id: '12x12', size: 12, cost: 2800, reqLevel: 8 },
    { tier: 4, id: 'patio', size: 14, cost: 6000, reqLevel: 10, isPatio: true },
  ] as readonly ExpansionConfigEntry[],
} as const;

export function computeXpForNextLevel(level: number): number {
  const thresholds = ECONOMY_CONFIG.levelXpThresholds;
  if (level < thresholds.length) return thresholds[level];
  return Math.round(thresholds[thresholds.length - 1] + (level - (thresholds.length - 1)) * 450);
}

export function computeBatchCookCost(sellPrice: number, portions: number): number {
  return Math.max(1, Math.round(sellPrice * portions * ECONOMY_CONFIG.economyRules.batchCookCostRatio));
}

export function computeDynamicFurnitureCost(
  definitionId: string,
  baseCost: number,
  ownedCount: number,
): number {
  const n = Math.max(0, ownedCount);
  if (definitionId === 'counter') {
    const { base, step, maxCost } = ECONOMY_CONFIG.dynamicPricing.servingCounter;
    return Math.min(maxCost, base + n * step);
  }
  if (definitionId === 'table') {
    const { base, step, maxCost } = ECONOMY_CONFIG.dynamicPricing.diningTable;
    return Math.min(maxCost, base + n * step);
  }
  if (definitionId === 'espresso_machine' || definitionId === 'bakery_oven' || definitionId === 'stove') {
    const { growth, maxMultiplier } = ECONOMY_CONFIG.dynamicPricing.kitchenMachine;
    return Math.min(baseCost * maxMultiplier, Math.round(baseCost * Math.pow(growth, n)));
  }
  return baseCost;
}

export interface ServeRevenueInput {
  readonly basePrice: number;
  readonly masteryBonus: number;
  readonly freshBonus: number;
  readonly ambianceBonus: number;
  readonly starBonus: number;
  readonly comboBonus: number;
  readonly rushHourActive: boolean;
  readonly isVip: boolean;
  readonly adCashMultiplier: number;
  readonly patienceBonus: number;
}

/**
 * Pure additive revenue calculation capped at maxNormalMultiplier (2.2x)
 * before VIP multiplier (1.8x) and rewarded-ad x2 Cash booster.
 */
export function computeAdditiveServeRevenue(input: ServeRevenueInput): number {
  const rules = ECONOMY_CONFIG.economyRules;
  const clampedCombo = Math.max(0, Math.min(rules.maxComboBonus, input.comboBonus));
  const rushBonus = input.rushHourActive ? rules.rushHourBonus : 0;
  const rawMultiplier =
    1 +
    Math.max(0, input.masteryBonus) +
    Math.max(0, input.freshBonus) +
    Math.max(0, input.ambianceBonus) +
    Math.max(0, input.starBonus) +
    clampedCombo +
    rushBonus;

  const normalMultiplier = Math.min(rules.maxNormalMultiplier, rawMultiplier);
  const vipMult = input.isVip ? rules.vipPriceMultiplier : 1;
  const adMult = Math.max(1, input.adCashMultiplier);
  return Math.round((input.basePrice + Math.max(0, input.patienceBonus)) * normalMultiplier * vipMult * adMult);
}

export interface DisplayedProfitInput {
  readonly basePrice: number;
  readonly portions: number;
  readonly cookCost: number;
  readonly masteryBonus: number;
  readonly ambianceBonus: number;
  readonly starBonus: number;
}

export function computeDisplayedPlatePrice(
  input: Omit<DisplayedProfitInput, 'portions' | 'cookCost'>,
): number {
  return computeAdditiveServeRevenue({
    basePrice: input.basePrice,
    masteryBonus: input.masteryBonus,
    freshBonus: 0,
    ambianceBonus: input.ambianceBonus,
    starBonus: input.starBonus,
    comboBonus: 0,
    rushHourActive: false,
    isVip: false,
    adCashMultiplier: 1,
    patienceBonus: 0,
  });
}

export function computeBatchNetProfit(input: DisplayedProfitInput): number {
  return computeDisplayedPlatePrice(input) * Math.max(1, input.portions) - Math.max(0, input.cookCost);
}
