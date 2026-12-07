/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_LEAFLET_TILE_URL: string;
  readonly VITE_LEAFLET_ATTRIBUTION: string;
  readonly VITE_DEFAULT_LAT: string;
  readonly VITE_DEFAULT_LNG: string;
  readonly VITE_DEFAULT_ZOOM: string;
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
