const { z } = require('zod');
const { config } = require('../config/env');
const { ValidationError } = require('./errorHandler');

const ALLOWED_CATEGORIES = ['all', 'food', 'entertainment', 'adventure', 'culture', 'shopping', 'nightlife'];

const recommendationRequestSchema = z
  .object({
    budget: z
      .number({
        error: (issue) => (issue.input === undefined ? 'budget is required' : 'budget must be a valid number'),
      })
      .finite('budget must be a finite number')
      .positive('budget must be greater than 0')
      .max(1_000_000_000, 'budget exceeds maximum supported limit'),

    currency: z
      .string({
        error: (issue) => (issue.input === undefined ? 'currency is required' : 'currency must be a string'),
      })
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{3}$/, 'currency must be a valid 3-letter ISO 4217 code (e.g., USD, INR, EUR)'),

    latitude: z
      .number({ error: 'latitude must be a valid number' })
      .finite('latitude must be a finite number')
      .min(-90, 'latitude must be between -90 and 90')
      .max(90, 'latitude must be between -90 and 90')
      .optional(),

    longitude: z
      .number({ error: 'longitude must be a valid number' })
      .finite('longitude must be a finite number')
      .min(-180, 'longitude must be between -180 and 180')
      .max(180, 'longitude must be between -180 and 180')
      .optional(),

    location: z
      .string({ error: 'location must be a string' })
      .trim()
      .min(2, 'location must be at least 2 characters long')
      .max(200, 'location must not exceed 200 characters')
      .optional(),

    radius: z
      .number({ error: 'radius must be a valid number' })
      .finite('radius must be a finite number')
      .min(100, 'radius must be at least 100 meters')
      .max(50000, 'radius must not exceed 50000 meters')
      .default(config.defaultSearchRadiusMeters),

    category: z
      .string({ error: 'category must be a string' })
      .trim()
      .toLowerCase()
      .pipe(
        z.enum(ALLOWED_CATEGORIES, {
          error: () => `category must be one of: ${ALLOWED_CATEGORIES.join(', ')}`,
        })
      )
      .default('all'),

    limit: z
      .number({ error: 'limit must be a valid number' })
      .int('limit must be an integer')
      .min(1, 'limit must be at least 1')
      .max(50, 'limit must not exceed 50')
      .default(20),
  })
  .superRefine((data, ctx) => {
    const hasLat = data.latitude !== undefined;
    const hasLng = data.longitude !== undefined;
    const hasLocation = typeof data.location === 'string' && data.location.length > 0;

    if (hasLat !== hasLng) {
      ctx.addIssue({
        code: 'custom',
        path: [hasLat ? 'longitude' : 'latitude'],
        message: 'Both latitude and longitude must be provided together when using coordinates.',
      });
    }

    if (!hasLat && !hasLng && !hasLocation) {
      ctx.addIssue({
        code: 'custom',
        path: ['location'],
        message: 'Provide either a location string or both latitude and longitude coordinates.',
      });
    }
  });

/**
 * Express middleware factory that validates req.body against a Zod schema.
 */
function validateRequest(schema) {
  return (req, res, next) => {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return next(new ValidationError('Request body must be a JSON object.'));
    }

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const details = parsed.error.issues.map((issue) => ({
        field: issue.path.join('.') || 'body',
        message: issue.message,
      }));
      return next(new ValidationError('Request validation failed.', details));
    }

    req.validatedBody = parsed.data;
    return next();
  };
}

module.exports = {
  ALLOWED_CATEGORIES,
  recommendationRequestSchema,
  validateRequest,
};
