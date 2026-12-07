const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  analyzeBudget,
  classifyBudgetTier,
  estimateVenuePricing,
} = require('../src/services/budgetAnalyzerService');

describe('budgetAnalyzerService', () => {
  it('classifies venues into Budget Friendly, Fully Covered, and Splurge tiers', () => {
    assert.equal(classifyBudgetTier(20, 100).tier, 'Budget Friendly'); // 20%
    assert.equal(classifyBudgetTier(40, 100).tier, 'Budget Friendly'); // 40% boundary
    assert.equal(classifyBudgetTier(60, 100).tier, 'Fully Covered');   // 60%
    assert.equal(classifyBudgetTier(75, 100).tier, 'Fully Covered');   // 75% boundary
    assert.equal(classifyBudgetTier(90, 100).tier, 'Splurge');         // 90%
    assert.equal(classifyBudgetTier(100, 100).tier, 'Splurge');        // 100% boundary
  });

  it('filters out over-budget venues and computes accurate remaining budget and summary', () => {
    const venues = [
      {
        id: '1',
        name: 'Cubbon Park Walk',
        category: 'adventure',
        rawCategories: ['park'],
        address: 'Bengaluru',
        rating: 4.8,
        ratingCount: 1200,
        priceLevel: 0,
        coordinates: { latitude: 12.97, longitude: 77.59 },
        distanceMeters: 800,
        isOpenNow: true,
      },
      {
        id: '2',
        name: 'Third Wave Coffee',
        category: 'food',
        rawCategories: ['cafe'],
        address: 'Koramangala',
        rating: 4.5,
        ratingCount: 500,
        priceLevel: 1, // INR level 1: [150, 350] -> est 240
        coordinates: { latitude: 12.93, longitude: 77.62 },
        distanceMeters: 450,
        isOpenNow: true,
      },
      {
        id: '3',
        name: 'Koramangala Bistro',
        category: 'food',
        rawCategories: ['restaurant'],
        address: 'Koramangala',
        rating: 4.4,
        ratingCount: 300,
        priceLevel: 2, // INR level 2: [500, 1100] -> est 770
        coordinates: { latitude: 12.935, longitude: 77.625 },
        distanceMeters: 600,
        isOpenNow: true,
      },
      {
        id: '4',
        name: 'Luxury Tasting Room',
        category: 'food',
        rawCategories: ['restaurant'],
        address: 'UB City',
        rating: 4.9,
        ratingCount: 800,
        priceLevel: 4, // INR level 4: [3200, 7000] -> over 1000 budget
        coordinates: { latitude: 12.971, longitude: 77.596 },
        distanceMeters: 4200,
        isOpenNow: true,
      },
    ];

    const result = analyzeBudget({ venues, budget: 1000, currency: 'INR' });

    assert.equal(result.summary.totalDiscovered, 4);
    assert.equal(result.summary.totalAffordable, 3);
    assert.equal(result.summary.filteredOutOverBudget, 1);

    assert.equal(result.tiers['Budget Friendly'].length, 2);
    assert.equal(result.tiers['Fully Covered'].length, 0);
    assert.equal(result.tiers.Splurge.length, 1);

    const splurgeItem = result.tiers.Splurge[0];
    assert.equal(splurgeItem.name, 'Koramangala Bistro');
    assert.equal(splurgeItem.pricing.estimatedCost, 770);
    assert.equal(splurgeItem.budgetBreakdown.remainingBudget, 230);
    assert.equal(splurgeItem.budgetBreakdown.budgetUtilizationPercent, 77);
  });

  it('estimates pricing when external API omits priceLevel', () => {
    const venue = {
      id: 'museum-1',
      name: 'City Heritage Museum',
      category: 'culture',
      rawCategories: ['museum'],
      priceLevel: null,
    };

    const pricing = estimateVenuePricing(venue, 'USD');
    assert.equal(pricing.priceSource, 'category_estimate');
    assert.equal(pricing.effectivePriceLevel, 1);
    assert.ok(pricing.estimatedCost > 0);
  });

  it('respects zero-decimal currencies like JPY', () => {
    const pricing = estimateVenuePricing(
      {
        id: 'ramen-1',
        name: 'Tokyo Ramen',
        category: 'food',
        rawCategories: ['restaurant'],
        priceLevel: 1,
      },
      'JPY'
    );

    assert.equal(Number.isInteger(pricing.estimatedCost), true);
  });

  it('uses Gemini estimatedCostHint when provided', () => {
    const pricing = estimateVenuePricing(
      {
        id: 'gemini-1',
        name: 'Pottery Studio Workshop',
        category: 'culture',
        rawCategories: ['culture'],
        priceLevel: 2,
        estimatedCostHint: 850,
      },
      'INR'
    );

    assert.equal(pricing.priceSource, 'gemini_estimate');
    assert.equal(pricing.estimatedCost, 850);
    assert.equal(pricing.estimatedRange.min, 680);
    assert.equal(pricing.estimatedRange.max, 1020);
  });
});
