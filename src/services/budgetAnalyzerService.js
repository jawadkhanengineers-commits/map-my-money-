const PRICE_LEVEL_LABELS = {
  0: 'Free',
  1: 'Inexpensive',
  2: 'Moderate',
  3: 'Expensive',
  4: 'Very Expensive',
};

// Baseline cost curves per price_level (0-4) in local currency units (PPP-adjusted for realism)
const CURRENCY_PRICE_TABLES = {
  USD: { decimals: 2, levels: { 0: [0, 5], 1: [8, 18], 2: [20, 45], 3: [50, 95], 4: [100, 200] } },
  INR: { decimals: 2, levels: { 0: [0, 50], 1: [150, 350], 2: [500, 1100], 3: [1400, 2800], 4: [3200, 7000] } },
  EUR: { decimals: 2, levels: { 0: [0, 5], 1: [8, 16], 2: [18, 42], 3: [45, 88], 4: [95, 190] } },
  GBP: { decimals: 2, levels: { 0: [0, 4], 1: [7, 15], 2: [16, 38], 3: [40, 80], 4: [85, 175] } },
  CAD: { decimals: 2, levels: { 0: [0, 6], 1: [10, 22], 2: [25, 58], 3: [65, 125], 4: [135, 270] } },
  AUD: { decimals: 2, levels: { 0: [0, 7], 1: [12, 25], 2: [28, 65], 3: [70, 140], 4: [150, 300] } },
  SGD: { decimals: 2, levels: { 0: [0, 6], 1: [8, 20], 2: [24, 55], 3: [65, 130], 4: [140, 280] } },
  JPY: { decimals: 0, levels: { 0: [0, 500], 1: [800, 1800], 2: [2200, 5000], 3: [6000, 12000], 4: [14000, 30000] } },
  AED: { decimals: 2, levels: { 0: [0, 15], 1: [25, 60], 2: [70, 165], 3: [185, 360], 4: [400, 800] } },
  THB: { decimals: 2, levels: { 0: [0, 50], 1: [100, 280], 2: [350, 850], 3: [1000, 2200], 4: [2500, 5500] } },
};

// Approximate USD -> target currency multipliers for currencies not in CURRENCY_PRICE_TABLES
const FALLBACK_USD_RATES = {
  CHF: 0.88,
  CNY: 7.2,
  HKD: 7.8,
  KRW: 1380,
  MXN: 18,
  BRL: 5.5,
  ZAR: 18,
  NZD: 1.65,
  SEK: 10.5,
  NOK: 10.7,
  DKK: 6.9,
};

const ZERO_DECIMAL_CURRENCIES = new Set(['JPY', 'KRW', 'VND', 'IDR']);

const CATEGORY_MULTIPLIERS = {
  food: 1.0,
  culture: 0.75,
  entertainment: 1.0,
  adventure: 1.2,
  shopping: 1.1,
  nightlife: 1.15,
  all: 1.0,
};

function roundCurrency(amount, currency) {
  const decimals = CURRENCY_PRICE_TABLES[currency]?.decimals ?? (ZERO_DECIMAL_CURRENCIES.has(currency) ? 0 : 2);
  const factor = 10 ** decimals;
  return Math.round((amount + Number.EPSILON) * factor) / factor;
}

/**
 * Resolves a [min, max] cost range for a priceLevel (0-4) in the requested currency.
 */
function getCurrencyLevelRange(priceLevel, currency) {
  const normalizedCurrency = currency.toUpperCase();
  const clampedLevel = Math.min(4, Math.max(0, priceLevel));

  if (CURRENCY_PRICE_TABLES[normalizedCurrency]) {
    return CURRENCY_PRICE_TABLES[normalizedCurrency].levels[clampedLevel];
  }

  const usdRange = CURRENCY_PRICE_TABLES.USD.levels[clampedLevel];
  const rate = FALLBACK_USD_RATES[normalizedCurrency] || 1;
  return [roundCurrency(usdRange[0] * rate, normalizedCurrency), roundCurrency(usdRange[1] * rate, normalizedCurrency)];
}

/**
 * Estimates a default price level (0-4) when an external API omits price_level.
 */
function inferDefaultPriceLevel(venue) {
  const rawJoined = (venue.rawCategories || []).join(' ').toLowerCase();

  if (/(park|beach|trail|playground|garden|monument|plaza|viewpoint)/.test(rawJoined)) {
    return 0;
  }
  if (/(cafe|bakery|coffee|street_food|fast_food|museum|library|art_gallery)/.test(rawJoined)) {
    return 1;
  }
  if (/(night_club|casino|fine_dining|resort|steak_house|spa)/.test(rawJoined)) {
    return 3;
  }

  switch (venue.category) {
    case 'culture':
      return 1;
    case 'adventure':
    case 'entertainment':
    case 'food':
    case 'shopping':
    case 'nightlife':
    default:
      return 2;
  }
}

/**
 * Estimates venue cost and range based on price level, category, and currency.
 */
function estimateVenuePricing(venue, currency) {
  const hasApiPrice = typeof venue.priceLevel === 'number' && Number.isFinite(venue.priceLevel);
  const effectivePriceLevel = hasApiPrice ? venue.priceLevel : inferDefaultPriceLevel(venue);

  if (typeof venue.estimatedCostHint === 'number' && Number.isFinite(venue.estimatedCostHint) && venue.estimatedCostHint >= 0) {
    const estimatedCost = roundCurrency(venue.estimatedCostHint, currency);
    return {
      currency,
      effectivePriceLevel,
      priceLevelLabel: PRICE_LEVEL_LABELS[effectivePriceLevel] || 'Moderate',
      priceSource: 'gemini_estimate',
      estimatedCost,
      estimatedRange: {
        min: estimatedCost === 0 ? 0 : roundCurrency(estimatedCost * 0.8, currency),
        max: estimatedCost === 0 ? 0 : roundCurrency(estimatedCost * 1.2, currency),
      },
    };
  }

  const [baseMin, baseMax] = getCurrencyLevelRange(effectivePriceLevel, currency);

  const multiplier = CATEGORY_MULTIPLIERS[venue.category] ?? 1.0;
  const minCost = roundCurrency(baseMin * multiplier, currency);
  const maxCost = roundCurrency(baseMax * multiplier, currency);

  // Midpoint weighted slightly conservatively (45% towards max) for realistic single-person spend
  const estimatedCost =
    effectivePriceLevel === 0 ? 0 : roundCurrency(minCost + (maxCost - minCost) * 0.45, currency);

  return {
    currency,
    effectivePriceLevel,
    priceLevelLabel: PRICE_LEVEL_LABELS[effectivePriceLevel] || 'Moderate',
    priceSource: hasApiPrice ? 'api_price_level' : 'category_estimate',
    estimatedCost,
    estimatedRange: {
      min: minCost,
      max: maxCost,
    },
  };
}

/**
 * Assigns an affordability tier based on how much of the budget a venue consumes.
 */
function classifyBudgetTier(estimatedCost, budget) {
  const ratio = budget > 0 ? estimatedCost / budget : 1;

  if (ratio <= 0.4) {
    return {
      tier: 'Budget Friendly',
      tierKey: 'budget_friendly',
      description: 'Leaves plenty of change for other stops or savings.',
    };
  }
  if (ratio <= 0.75) {
    return {
      tier: 'Fully Covered',
      tierKey: 'fully_covered',
      description: 'Fits comfortably within your budget with a healthy buffer.',
    };
  }
  return {
    tier: 'Splurge',
    tierKey: 'splurge',
    description: 'Uses most of your budget for a treat-yourself experience.',
  };
}

function compareVenues(a, b) {
  const ratingA = a.rating ?? 0;
  const ratingB = b.rating ?? 0;
  if (ratingB !== ratingA) {
    return ratingB - ratingA;
  }

  const distA = a.distanceMeters ?? Number.MAX_SAFE_INTEGER;
  const distB = b.distanceMeters ?? Number.MAX_SAFE_INTEGER;
  if (distA !== distB) {
    return distA - distB;
  }

  return a.pricing.estimatedCost - b.pricing.estimatedCost;
}

/**
 * Analyzes discovered venues against the user's budget, filters unaffordable options,
 * groups matches into tiers, and computes remaining budget breakdowns.
 */
function analyzeBudget({ venues, budget, currency }) {
  const normalizedCurrency = currency.toUpperCase();
  const affordable = [];
  let filteredOutOverBudget = 0;

  for (const venue of venues) {
    const pricing = estimateVenuePricing(venue, normalizedCurrency);

    if (pricing.estimatedCost > budget) {
      filteredOutOverBudget += 1;
      continue;
    }

    const remainingBudget = roundCurrency(Math.max(0, budget - pricing.estimatedCost), normalizedCurrency);
    const utilizationPercent = Number(((pricing.estimatedCost / budget) * 100).toFixed(1));
    const remainingPercent = Number((100 - utilizationPercent).toFixed(1));
    const tierInfo = classifyBudgetTier(pricing.estimatedCost, budget);

    affordable.push({
      ...venue,
      priceLevel: pricing.effectivePriceLevel,
      pricing: {
        currency: normalizedCurrency,
        estimatedCost: pricing.estimatedCost,
        estimatedRange: pricing.estimatedRange,
        priceLevelLabel: pricing.priceLevelLabel,
        priceSource: pricing.priceSource,
      },
      budgetBreakdown: {
        tier: tierInfo.tier,
        tierKey: tierInfo.tierKey,
        remainingBudget,
        budgetUtilizationPercent: utilizationPercent,
        affordabilityNote:
          pricing.estimatedCost === 0
            ? `Free entry — keeps 100% (${remainingBudget} ${normalizedCurrency}) of your budget intact.`
            : `${tierInfo.description} Leaves ${remainingBudget} ${normalizedCurrency} (${remainingPercent}% of budget remaining).`,
      },
    });
  }

  affordable.sort(compareVenues);

  const tiers = {
    'Budget Friendly': [],
    'Fully Covered': [],
    Splurge: [],
  };

  for (const item of affordable) {
    tiers[item.budgetBreakdown.tier].push(item);
  }

  const costs = affordable.map((item) => item.pricing.estimatedCost);
  const averageEstimatedCost =
    costs.length > 0
      ? roundCurrency(costs.reduce((sum, cost) => sum + cost, 0) / costs.length, normalizedCurrency)
      : null;

  return {
    summary: {
      budget: roundCurrency(budget, normalizedCurrency),
      currency: normalizedCurrency,
      totalDiscovered: venues.length,
      totalAffordable: affordable.length,
      filteredOutOverBudget,
      tierCounts: {
        budgetFriendly: tiers['Budget Friendly'].length,
        fullyCovered: tiers['Fully Covered'].length,
        splurge: tiers.Splurge.length,
      },
      averageEstimatedCost,
      minEstimatedCost: costs.length > 0 ? Math.min(...costs) : null,
      maxEstimatedCost: costs.length > 0 ? Math.max(...costs) : null,
    },
    tiers,
    recommendations: affordable,
  };
}

module.exports = {
  analyzeBudget,
  estimateVenuePricing,
  classifyBudgetTier,
  getCurrencyLevelRange,
  roundCurrency,
};
