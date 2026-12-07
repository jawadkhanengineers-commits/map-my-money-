const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { createApp } = require('../src/app');
const { ExternalApiError } = require('../src/middlewares/errorHandler');

function createTestApp({ mockDiscoverVenues, isProduction = false } = {}) {
  const defaultMockDiscover = async ({ latitude, longitude, location }) => ({
    provider: 'google',
    resolvedLocation: {
      latitude: latitude ?? 12.9352,
      longitude: longitude ?? 77.6245,
      formattedAddress: location || `${latitude}, ${longitude}`,
      source: location ? 'geocoded' : 'coordinates',
    },
    venues: [
      {
        id: 'v1',
        name: 'Artisan Coffee House',
        category: 'food',
        rawCategories: ['cafe'],
        address: '80 Feet Rd, Koramangala',
        rating: 4.6,
        ratingCount: 410,
        priceLevel: 1,
        coordinates: { latitude: 12.936, longitude: 77.626 },
        distanceMeters: 210,
        isOpenNow: true,
      },
      {
        id: 'v2',
        name: 'Boardgame Lounge',
        category: 'entertainment',
        rawCategories: ['entertainment'],
        address: 'Koramangala 4th Block',
        rating: 4.7,
        ratingCount: 280,
        priceLevel: 2,
        coordinates: { latitude: 12.934, longitude: 77.623 },
        distanceMeters: 350,
        isOpenNow: true,
      },
      {
        id: 'v3',
        name: 'Fine Dine Terrace',
        category: 'food',
        rawCategories: ['restaurant'],
        address: 'Indiranagar',
        rating: 4.9,
        ratingCount: 900,
        priceLevel: 4,
        coordinates: { latitude: 12.978, longitude: 77.64 },
        distanceMeters: 4800,
        isOpenNow: true,
      },
    ],
  });

  return createApp({
    runtimeConfig: {
      nodeEnv: isProduction ? 'production' : 'test',
      isProduction,
      isTest: true,
      placesProvider: 'google',
      corsOrigin: '*',
      rateLimitWindowMs: 60000,
      rateLimitMaxRequests: 100,
    },
    controllerDeps: {
      geo: {
        discoverVenues: mockDiscoverVenues || defaultMockDiscover,
      },
    },
  });
}

describe('Map My Money API integration tests', () => {
  it('GET /health returns 200 status', async () => {
    const app = createTestApp();
    const res = await request(app).get('/health');

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.service, 'map-my-money');
  });

  it('POST /api/v1/recommendations returns tiered affordable recommendations for coordinates', async () => {
    const app = createTestApp();
    const res = await request(app).post('/api/v1/recommendations').send({
      budget: 50,
      currency: 'usd',
      latitude: 37.7749,
      longitude: -122.4194,
      radius: 4000,
      category: 'all',
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.query.currency, 'USD');
    assert.equal(res.body.data.summary.totalDiscovered, 3);
    assert.equal(res.body.data.summary.totalAffordable, 2);
    assert.equal(res.body.data.summary.filteredOutOverBudget, 1);
    assert.equal(res.body.data.tiers['Budget Friendly'].length, 1);
    assert.equal(res.body.data.tiers['Fully Covered'].length, 1);
    assert.equal(res.body.data.tiers.Splurge.length, 0);
  });

  it('POST /api/v1/recommendations accepts a text location string', async () => {
    const app = createTestApp();
    const res = await request(app).post('/api/v1/recommendations').send({
      budget: 1500,
      currency: 'INR',
      location: 'Koramangala, Bengaluru',
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.data.query.resolvedLocation.source, 'geocoded');
    assert.equal(res.body.data.query.radius, 5000);
    assert.equal(res.body.data.summary.totalAffordable, 2);
  });

  it('returns 400 when coordinates are out of range or incomplete', async () => {
    const app = createTestApp();

    const invalidLat = await request(app).post('/api/v1/recommendations').send({
      budget: 100,
      currency: 'USD',
      latitude: 95,
      longitude: 10,
    });
    assert.equal(invalidLat.status, 400);
    assert.equal(invalidLat.body.error.code, 'VALIDATION_ERROR');

    const partialCoords = await request(app).post('/api/v1/recommendations').send({
      budget: 100,
      currency: 'USD',
      latitude: 12.9,
    });
    assert.equal(partialCoords.status, 400);
    assert.equal(partialCoords.body.error.code, 'VALIDATION_ERROR');
  });

  it('returns 400 when neither location nor coordinates are provided', async () => {
    const app = createTestApp();
    const res = await request(app).post('/api/v1/recommendations').send({
      budget: 100,
      currency: 'USD',
    });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error.code, 'VALIDATION_ERROR');
  });

  it('returns 400 for malformed JSON payloads', async () => {
    const app = createTestApp();
    const res = await request(app)
      .post('/api/v1/recommendations')
      .set('Content-Type', 'application/json')
      .send('{"budget": 100,');

    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'INVALID_JSON');
  });

  it('returns 404 for unknown routes', async () => {
    const app = createTestApp();
    const res = await request(app).get('/api/v1/unknown');

    assert.equal(res.status, 404);
    assert.equal(res.body.error.code, 'NOT_FOUND');
  });

  it('propagates upstream 429 rate-limit errors cleanly', async () => {
    const app = createTestApp({
      isProduction: true,
      mockDiscoverVenues: async () => {
        throw new ExternalApiError('Upstream rate limit exceeded', 429, 'UPSTREAM_RATE_LIMIT');
      },
    });

    const res = await request(app).post('/api/v1/recommendations').send({
      budget: 100,
      currency: 'USD',
      location: 'Austin, TX',
    });

    assert.equal(res.status, 429);
    assert.equal(res.body.error.code, 'UPSTREAM_RATE_LIMIT');
    assert.equal(res.body.error.stack, undefined);
  });
});
