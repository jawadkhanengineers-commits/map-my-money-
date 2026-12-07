export interface MapEnvConfig {
  tileUrl: string;
  attribution: string;
  defaultLat: number;
  defaultLng: number;
  defaultZoom: number;
  apiBaseUrl: string;
}

export type MapEnvResult =
  | { ok: true; config: MapEnvConfig }
  | { ok: false; missingKeys: string[]; message: string };

const REQUIRED_KEYS = [
  'VITE_LEAFLET_TILE_URL',
  'VITE_LEAFLET_ATTRIBUTION',
  'VITE_DEFAULT_LAT',
  'VITE_DEFAULT_LNG',
  'VITE_DEFAULT_ZOOM',
] as const;

/**
 * Reads and validates Leaflet map configuration strictly from Vite environment variables.
 * Never falls back to hardcoded tile URLs, coordinates, or zoom levels.
 */
export function loadMapEnvConfig(): MapEnvResult {
  const env = import.meta.env;
  const missingKeys: string[] = [];

  for (const key of REQUIRED_KEYS) {
    const raw = env[key];
    if (typeof raw !== 'string' || raw.trim().length === 0) {
      missingKeys.push(key);
    }
  }

  if (missingKeys.length > 0) {
    return {
      ok: false,
      missingKeys,
      message: `Missing required environment variables: ${missingKeys.join(', ')}. Copy client/.env.example to client/.env and restart the dev server.`,
    };
  }

  const defaultLat = Number(env.VITE_DEFAULT_LAT);
  const defaultLng = Number(env.VITE_DEFAULT_LNG);
  const defaultZoom = Number(env.VITE_DEFAULT_ZOOM);

  if (
    !Number.isFinite(defaultLat) ||
    defaultLat < -90 ||
    defaultLat > 90 ||
    !Number.isFinite(defaultLng) ||
    defaultLng < -180 ||
    defaultLng > 180 ||
    !Number.isFinite(defaultZoom) ||
    defaultZoom < 1 ||
    defaultZoom > 20
  ) {
    return {
      ok: false,
      missingKeys: ['VITE_DEFAULT_LAT', 'VITE_DEFAULT_LNG', 'VITE_DEFAULT_ZOOM'],
      message:
        'Invalid map viewport environment values. Ensure VITE_DEFAULT_LAT (-90..90), VITE_DEFAULT_LNG (-180..180), and VITE_DEFAULT_ZOOM (1..20) are valid numbers.',
    };
  }

  const apiBaseUrl =
    typeof env.VITE_API_BASE_URL === 'string' ? env.VITE_API_BASE_URL.trim().replace(/\/+$/, '') : '';

  return {
    ok: true,
    config: {
      tileUrl: env.VITE_LEAFLET_TILE_URL.trim(),
      attribution: env.VITE_LEAFLET_ATTRIBUTION.trim(),
      defaultLat,
      defaultLng,
      defaultZoom,
      apiBaseUrl,
    },
  };
}
