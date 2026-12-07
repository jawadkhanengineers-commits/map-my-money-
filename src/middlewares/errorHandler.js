const { ZodError } = require('zod');
const { config } = require('../config/env');

class AppError extends Error {
  /**
   * Base operational error for structured API error responses.
   */
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR', details = null) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

class ValidationError extends AppError {
  constructor(message = 'Invalid request payload', details = null) {
    super(message, 400, 'VALIDATION_ERROR', details);
  }
}

class NotFoundError extends AppError {
  constructor(message = 'Resource not found', details = null) {
    super(message, 404, 'NOT_FOUND', details);
  }
}

class RateLimitError extends AppError {
  constructor(message = 'Rate limit exceeded. Please try again later.', details = null) {
    super(message, 429, 'RATE_LIMIT_EXCEEDED', details);
  }
}

class ExternalApiError extends AppError {
  constructor(message = 'External service request failed', statusCode = 502, code = 'EXTERNAL_API_ERROR', details = null) {
    super(message, statusCode, code, details);
  }
}

/**
 * Middleware for unmatched routes.
 */
function notFoundHandler(req, res, next) {
  next(new NotFoundError(`Route not found: ${req.method} ${req.originalUrl}`));
}

/**
 * Centralized Express error-handling middleware.
 */
function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  let statusCode = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'An unexpected internal server error occurred.';
  let details = null;

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    code = err.code;
    message = err.message;
    details = err.details;
  } else if (err instanceof ZodError) {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = 'Request validation failed.';
    details = err.issues.map((issue) => ({
      field: issue.path.join('.') || 'body',
      message: issue.message,
    }));
  } else if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    statusCode = 400;
    code = 'INVALID_JSON';
    message = 'Malformed JSON in request body.';
  } else if (err && err.isAxiosError) {
    const upstreamStatus = err.response?.status;
    if (upstreamStatus === 429) {
      statusCode = 429;
      code = 'UPSTREAM_RATE_LIMIT';
      message = 'External location provider rate limit reached. Please retry shortly.';
    } else if (err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT') {
      statusCode = 504;
      code = 'UPSTREAM_TIMEOUT';
      message = 'External location provider timed out.';
    } else {
      statusCode = 502;
      code = 'EXTERNAL_API_ERROR';
      message = 'Failed to fetch data from the external location provider.';
    }
  } else if (err instanceof Error && !config.isProduction) {
    message = err.message || message;
  }

  const responsePayload = {
    success: false,
    error: {
      code,
      message,
      ...(details ? { details } : {}),
      ...(!config.isProduction && statusCode >= 500 && err?.stack ? { stack: err.stack } : {}),
    },
  };

  return res.status(statusCode).json(responsePayload);
}

module.exports = {
  AppError,
  ValidationError,
  NotFoundError,
  RateLimitError,
  ExternalApiError,
  notFoundHandler,
  errorHandler,
};
