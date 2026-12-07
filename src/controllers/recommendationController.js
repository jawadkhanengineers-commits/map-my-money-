const geoService = require('../services/geoService');
const budgetAnalyzerService = require('../services/budgetAnalyzerService');

/**
 * Factory for recommendation controller handlers (enables clean unit/integration testing).
 */
function createRecommendationController({
  geo = geoService,
  budgetAnalyzer = budgetAnalyzerService,
} = {}) {
  async function getRecommendations(req, res) {
    const { budget, currency, latitude, longitude, location, radius, category, limit } = req.validatedBody;

    const discovery = await geo.discoverVenues({
      latitude,
      longitude,
      location,
      radius,
      category,
      limit,
      budget,
      currency,
    });

    const analysis = budgetAnalyzer.analyzeBudget({
      venues: discovery.venues,
      budget,
      currency,
    });

    return res.status(200).json({
      success: true,
      data: {
        query: {
          budget,
          currency,
          radius,
          category,
          limit,
          resolvedLocation: discovery.resolvedLocation,
          provider: discovery.provider,
        },
        summary: analysis.summary,
        tiers: analysis.tiers,
        recommendations: analysis.recommendations,
      },
    });
  }

  return {
    getRecommendations,
  };
}

const defaultController = createRecommendationController();

module.exports = {
  createRecommendationController,
  getRecommendations: defaultController.getRecommendations,
};
