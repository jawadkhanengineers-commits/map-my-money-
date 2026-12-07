import type {
  ApiErrorDetail,
  ApiErrorResponse,
  RecommendationData,
  RecommendationRequestPayload,
} from '../types/recommendation';

export class ApiRequestError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: ApiErrorDetail[];

  constructor(message: string, statusCode: number, code: string, details?: ApiErrorDetail[]) {
    super(message);
    this.name = 'ApiRequestError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

function buildUrl(apiBaseUrl: string, path: string): string {
  return apiBaseUrl ? `${apiBaseUrl}${path}` : path;
}

export async function fetchRecommendations(
  apiBaseUrl: string,
  payload: RecommendationRequestPayload,
  signal?: AbortSignal
): Promise<RecommendationData> {
  const response = await fetch(buildUrl(apiBaseUrl, '/api/v1/recommendations'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
    signal,
  });

  const body = (await response.json().catch(() => null)) as
    | { success: true; data: RecommendationData }
    | ApiErrorResponse
    | null;

  if (!response.ok || !body || !body.success) {
    const errPayload = body && !body.success ? body.error : null;
    throw new ApiRequestError(
      errPayload?.message || `Request failed with status ${response.status}`,
      response.status,
      errPayload?.code || 'REQUEST_FAILED',
      errPayload?.details
    );
  }

  return body.data;
}
