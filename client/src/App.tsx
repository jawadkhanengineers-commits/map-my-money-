import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronUp } from 'lucide-react';
import { loadMapEnvConfig } from './config/mapEnv';
import { MapCanvas, type MapCanvasHandle, type UserLocationPin } from './components/MapCanvas';
import { MapHud } from './components/MapHud';
import { SearchPanel, type SearchFormState } from './components/SearchPanel';
import { SummaryBar } from './components/SummaryBar';
import { VenueDetailCard } from './components/VenueDetailCard';
import { VenueList } from './components/VenueList';
import { ApiRequestError, fetchRecommendations } from './services/apiClient';
import type { RecommendationData, RecommendationRequestPayload, TierFilter, Venue } from './types/recommendation';

function EnvErrorFallback({ message, missingKeys }: { message: string; missingKeys: string[] }) {
  return (
    <main className="env-error-screen" role="alert">
      <div className="env-error-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--danger-fg)', marginBottom: 12 }}>
          <AlertTriangle size={22} aria-hidden="true" />
          <h1 style={{ margin: 0, fontSize: 'var(--text-xl)', fontFamily: 'var(--font-display)' }}>
            Map Environment Not Configured
          </h1>
        </div>
        <p style={{ margin: '0 0 12px', color: 'var(--ink-secondary)', fontSize: 'var(--text-sm)' }}>{message}</p>
        <div
          style={{
            padding: '12px 14px',
            borderRadius: 'var(--radius-md)',
            background: 'var(--surface-subtle)',
            border: '1px solid var(--border-hairline)',
            fontSize: 'var(--text-xs)',
          }}
        >
          <strong style={{ display: 'block', marginBottom: 6 }}>Required keys:</strong>
          <ul style={{ margin: 0, paddingLeft: 18 }} className="mono-num">
            {missingKeys.map((key) => (
              <li key={key}>{key}</li>
            ))}
          </ul>
        </div>
      </div>
    </main>
  );
}

export function App() {
  const envResult = useMemo(() => loadMapEnvConfig(), []);

  if (!envResult.ok) {
    return <EnvErrorFallback message={envResult.message} missingKeys={envResult.missingKeys} />;
  }

  return <MapMyMoneyWorkspace envConfig={envResult.config} />;
}

function MapMyMoneyWorkspace({ envConfig }: { envConfig: Extract<ReturnType<typeof loadMapEnvConfig>, { ok: true }>['config'] }) {
  const mapHandleRef = useRef<MapCanvasHandle | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const [form, setForm] = useState<SearchFormState>({
    budget: '1500',
    currency: 'INR',
    locationMode: 'text',
    locationText: '',
    latitude: String(envConfig.defaultLat),
    longitude: String(envConfig.defaultLng),
    radius: 5000,
    category: 'all',
  });

  const [currentZoom, setCurrentZoom] = useState<number>(envConfig.defaultZoom);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [isPinDropMode, setIsPinDropMode] = useState<boolean>(false);
  const [userLocation, setUserLocation] = useState<UserLocationPin | null>(null);
  const [hasSearched, setHasSearched] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [resultData, setResultData] = useState<RecommendationData | null>(null);
  const [activeTier, setActiveTier] = useState<TierFilter>('all');
  const [selectedVenueId, setSelectedVenueId] = useState<string | null>(null);
  const [isMobileSheetCollapsed, setIsMobileSheetCollapsed] = useState<boolean>(false);

  // Silently mark the user's GPS location on initial mount if permission is already granted or allowed
  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        setUserLocation({
          latitude: lat,
          longitude: lng,
          label: 'You',
          source: 'gps',
        });
        setForm((prev) => ({
          ...prev,
          locationMode: prev.locationText.trim().length === 0 ? 'coords' : prev.locationMode,
          latitude: String(lat),
          longitude: String(lng),
        }));
        mapHandleRef.current?.flyToPoint(lat, lng, 15);
      },
      () => {
        // Silent fallback on mount; user can click Locate Me or Drop Pin manually
      },
      { enableHighAccuracy: false, timeout: 6000 }
    );
  }, []);

  const handleFormPatch = useCallback((patch: Partial<SearchFormState>) => {
    setForm((prev) => ({ ...prev, ...patch }));
  }, []);

  const filteredVenues = useMemo(() => {
    if (!resultData) return [];
    if (activeTier === 'all') return resultData.recommendations;
    return resultData.recommendations.filter((v) => v.budgetBreakdown.tierKey === activeTier);
  }, [resultData, activeTier]);

  const selectedVenue = useMemo(
    () => resultData?.recommendations.find((v) => v.id === selectedVenueId) ?? null,
    [resultData, selectedVenueId]
  );

  const executeSearch = useCallback(async () => {
    const parsedBudget = Number(form.budget);
    if (!Number.isFinite(parsedBudget) || parsedBudget <= 0) {
      setErrorMessage('Enter a valid positive budget amount.');
      setHasSearched(true);
      return;
    }

    const payload: RecommendationRequestPayload = {
      budget: parsedBudget,
      currency: form.currency,
      radius: form.radius,
      category: form.category,
      limit: 25,
    };

    if (form.locationMode === 'coords') {
      const lat = Number(form.latitude);
      const lng = Number(form.longitude);
      if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
        setErrorMessage('Enter valid coordinates: latitude (-90 to 90) and longitude (-180 to 180).');
        setHasSearched(true);
        return;
      }
      payload.latitude = lat;
      payload.longitude = lng;
    } else {
      const trimmed = form.locationText.trim();
      if (trimmed.length < 2) {
        setErrorMessage('Enter a neighborhood, city, or address to search.');
        setHasSearched(true);
        return;
      }
      payload.location = trimmed;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsLoading(true);
    setErrorMessage(null);
    setHasSearched(true);

    try {
      const data = await fetchRecommendations(envConfig.apiBaseUrl, payload, controller.signal);
      setResultData(data);
      setActiveTier('all');
      setSelectedVenueId(null);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      if (err instanceof ApiRequestError) {
        const detailText = err.details?.map((d) => `${d.field}: ${d.message}`).join(' • ');
        setErrorMessage(detailText ? `${err.message} (${detailText})` : err.message);
      } else {
        setErrorMessage('Network error while contacting the Map My Money API. Ensure the backend server is running.');
      }
    } finally {
      setIsLoading(false);
    }
  }, [envConfig.apiBaseUrl, form]);

  const handleLocateMe = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setErrorMessage('Browser geolocation is not supported in this environment.');
      setHasSearched(true);
      return;
    }

    setIsLocating(true);
    setErrorMessage(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        setUserLocation({
          latitude: lat,
          longitude: lng,
          label: 'You',
          source: 'gps',
        });
        setForm((prev) => ({
          ...prev,
          locationMode: 'coords',
          latitude: String(lat),
          longitude: String(lng),
        }));
        setIsPinDropMode(false);
        mapHandleRef.current?.flyToPoint(lat, lng, 15);
        setIsLocating(false);
      },
      () => {
        setErrorMessage('Location permission denied or unavailable. Enter an area name or coordinates manually.');
        setHasSearched(true);
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }, []);

  const handleMapPickLocation = useCallback((lat: number, lng: number) => {
    setUserLocation({
      latitude: lat,
      longitude: lng,
      label: 'You (Pin)',
      source: 'pin',
    });
    setForm((prev) => ({
      ...prev,
      locationMode: 'coords',
      latitude: String(lat),
      longitude: String(lng),
    }));
    setIsPinDropMode(false);
    setErrorMessage(null);
  }, []);

  const handleSelectVenue = useCallback((venueId: string) => {
    setSelectedVenueId(venueId);
    if (window.innerWidth < 900) {
      setIsMobileSheetCollapsed(true);
    }
  }, []);

  const handleFocusVenueOnMap = useCallback((venue: Venue) => {
    if (venue.coordinates) {
      mapHandleRef.current?.flyToPoint(venue.coordinates.latitude, venue.coordinates.longitude, 16);
    }
  }, []);

  return (
    <div className="app-shell">
      <MapCanvas
        ref={mapHandleRef}
        envConfig={envConfig}
        venues={filteredVenues}
        userLocation={userLocation}
        resolvedLocation={resultData?.query.resolvedLocation ?? null}
        searchRadiusMeters={resultData?.query.radius ?? form.radius}
        selectedVenueId={selectedVenueId}
        currentZoom={currentZoom}
        isPinDropMode={isPinDropMode}
        onZoomChange={setCurrentZoom}
        onSelectVenue={handleSelectVenue}
        onMapPickLocation={handleMapPickLocation}
        onClearSelection={() => setSelectedVenueId(null)}
      />

      <SummaryBar
        summary={resultData?.summary ?? null}
        resolvedLocation={resultData?.query.resolvedLocation ?? null}
        activeTier={activeTier}
        onSelectTier={(tier) => {
          setActiveTier(tier);
          setSelectedVenueId(null);
        }}
      />

      <MapHud
        currentZoom={currentZoom}
        attribution={envConfig.attribution}
        isLocating={isLocating}
        isPinDropMode={isPinDropMode}
        hasVenues={filteredVenues.length > 0}
        onZoomIn={() => mapHandleRef.current?.zoomIn()}
        onZoomOut={() => mapHandleRef.current?.zoomOut()}
        onLocateMe={handleLocateMe}
        onTogglePinDropMode={() => setIsPinDropMode((prev) => !prev)}
        onFitVenues={() => mapHandleRef.current?.fitAllVenues()}
      />

      <aside
        className={`sidebar-panel ${isMobileSheetCollapsed ? 'sidebar-panel--collapsed' : ''}`}
        aria-label="Budget search and venue recommendations"
      >
        <button
          type="button"
          className="sheet-handle-bar"
          onClick={() => setIsMobileSheetCollapsed((prev) => !prev)}
          aria-expanded={!isMobileSheetCollapsed}
          aria-label={isMobileSheetCollapsed ? 'Expand search panel' : 'Collapse search panel'}
        >
          <span className="sheet-handle-pill" aria-hidden="true" />
          <span className="sr-only">Toggle panel</span>
          {isMobileSheetCollapsed ? (
            <ChevronUp size={14} style={{ marginLeft: 8, color: 'var(--ink-muted)' }} aria-hidden="true" />
          ) : (
            <ChevronDown size={14} style={{ marginLeft: 8, color: 'var(--ink-muted)' }} aria-hidden="true" />
          )}
        </button>

        <SearchPanel
          form={form}
          isLoading={isLoading}
          isLocating={isLocating}
          onChange={handleFormPatch}
          onLocateMe={handleLocateMe}
          onSubmit={executeSearch}
        />

        <VenueList
          venues={filteredVenues}
          summary={resultData?.summary ?? null}
          selectedVenueId={selectedVenueId}
          isLoading={isLoading}
          errorMessage={errorMessage}
          hasSearched={hasSearched}
          onSelectVenue={handleSelectVenue}
          onRetry={executeSearch}
        />
      </aside>

      <VenueDetailCard
        venue={selectedVenue}
        onClose={() => setSelectedVenueId(null)}
        onFocusOnMap={handleFocusVenueOnMap}
      />
    </div>
  );
}
export default App;
