const dotenv = require('dotenv');
const { z } = require('zod');

dotenv.config({ quiet: true });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  PLACES_PROVIDER: z.enum(['gemini', 'google', 'foursquare']).default('gemini'),
  GEMINI_API_KEY: z.string().trim().optional().default(''),
  GEMINI_MODEL: z.string().trim().min(1).default('gemini-3.5-flash-lite'),
  PLACES_API_KEY: z.string().trim().optional().default(''),
  GEOCODING_API_KEY: z.string().trim().optional().default(''),
  DEFAULT_SEARCH_RADIUS_METERS: z.coerce.number().int().min(100).max(50000).default(5000),
  REQUEST_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(25000),
  CORS_ORIGIN: z.string().trim().default('*'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(15 * 60 * 1000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().min(1).default(100),
});

function loadConfig(envSource = process.env) {
  const parsed = envSchema.safeParse(envSource);

  if (!parsed.success) {
    const formattedIssues = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${formattedIssues}`);
  }

  const data = parsed.data;

  return Object.freeze({
    nodeEnv: data.NODE_ENV,
    isProduction: data.NODE_ENV === 'production',
    isTest: data.NODE_ENV === 'test',
    port: data.PORT,
    placesProvider: data.PLACES_PROVIDER,
    geminiApiKey: data.GEMINI_API_KEY,
    geminiModel: data.GEMINI_MODEL,
    placesApiKey: data.PLACES_API_KEY,
    geocodingApiKey: data.GEOCODING_API_KEY || data.PLACES_API_KEY,
    defaultSearchRadiusMeters: data.DEFAULT_SEARCH_RADIUS_METERS,
    requestTimeoutMs: data.REQUEST_TIMEOUT_MS,
    corsOrigin: data.CORS_ORIGIN,
    rateLimitWindowMs: data.RATE_LIMIT_WINDOW_MS,
    rateLimitMaxRequests: data.RATE_LIMIT_MAX_REQUESTS,
  });
}

const config = loadConfig();

module.exports = {
  config,
  loadConfig,
};
