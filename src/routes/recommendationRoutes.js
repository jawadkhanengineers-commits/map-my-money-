const express = require('express');
const { createRecommendationController } = require('../controllers/recommendationController');
const { recommendationRequestSchema, validateRequest } = require('../middlewares/validateRequest');

function createRecommendationRouter(controllerDeps) {
  const router = express.Router();
  const controller = createRecommendationController(controllerDeps);

  router.post(
    '/recommendations',
    validateRequest(recommendationRequestSchema),
    controller.getRecommendations
  );

  return router;
}

module.exports = {
  createRecommendationRouter,
  recommendationRouter: createRecommendationRouter(),
};
