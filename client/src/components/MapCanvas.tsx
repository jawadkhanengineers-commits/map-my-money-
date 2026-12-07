import { useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';
import L from 'leaflet';
import type { MapEnvConfig } from '../config/mapEnv';
import type { ResolvedLocation, Venue } from '../types/recommendation';
import { clusterVenues } from '../utils/clusterVenues';
import { formatCoordinate } from '../utils/formatters';
import {
  buildTooltipHtml,
  createClusterDivIcon,
  createOriginDivIcon,
  createUserLocationDivIcon,
  createVenueDivIcon,
} from '../utils/markerIcons';

export interface UserLocationPin {
  latitude: number;
  longitude: number;
  label: string;
  source: 'gps' | 'pin';
}

export interface MapCanvasHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  flyToPoint: (lat: number, lng: number, zoom?: number) => void;
  fitAllVenues: () => void;
}

interface MapCanvasProps {
  envConfig: MapEnvConfig;
  venues: Venue[];
  userLocation: UserLocationPin | null;
  resolvedLocation: ResolvedLocation | null;
  searchRadiusMeters: number;
  selectedVenueId: string | null;
  currentZoom: number;
  isPinDropMode: boolean;
  onZoomChange: (zoom: number) => void;
  onSelectVenue: (venueId: string) => void;
  onMapPickLocation: (lat: number, lng: number) => void;
  onClearSelection: () => void;
}

export const MapCanvas = forwardRef<MapCanvasHandle, MapCanvasProps>(function MapCanvas(
  {
    envConfig,
    venues,
    userLocation,
    resolvedLocation,
    searchRadiusMeters,
    selectedVenueId,
    currentZoom,
    isPinDropMode,
    onZoomChange,
    onSelectVenue,
    onMapPickLocation,
    onClearSelection,
  },
  ref
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const overlayLayerRef = useRef<L.LayerGroup | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);
  const [tileErrorCount, setTileErrorCount] = useState<number>(0);

  const onZoomChangeRef = useRef(onZoomChange);
  const onSelectVenueRef = useRef(onSelectVenue);
  const onMapPickLocationRef = useRef(onMapPickLocation);
  const onClearSelectionRef = useRef(onClearSelection);
  const isPinDropModeRef = useRef(isPinDropMode);

  onZoomChangeRef.current = onZoomChange;
  onSelectVenueRef.current = onSelectVenue;
  onMapPickLocationRef.current = onMapPickLocation;
  onClearSelectionRef.current = onClearSelection;
  isPinDropModeRef.current = isPinDropMode;

  useImperativeHandle(
    ref,
    () => ({
      zoomIn: () => {
        mapRef.current?.zoomIn(1, { animate: true });
      },
      zoomOut: () => {
        mapRef.current?.zoomOut(1, { animate: true });
      },
      flyToPoint: (lat: number, lng: number, zoom?: number) => {
        const map = mapRef.current;
        if (!map) return;
        const targetZoom = typeof zoom === 'number' ? zoom : Math.max(map.getZoom(), 15);
        map.flyTo([lat, lng], targetZoom, { duration: 0.75, easeLinearity: 0.25 });
      },
      fitAllVenues: () => {
        const map = mapRef.current;
        if (!map) return;

        const points: L.LatLngExpression[] = [];
        for (const v of venues) {
          if (v.coordinates) {
            points.push([v.coordinates.latitude, v.coordinates.longitude]);
          }
        }
        if (resolvedLocation?.latitude != null && resolvedLocation?.longitude != null) {
          points.push([resolvedLocation.latitude, resolvedLocation.longitude]);
        }
        if (userLocation) {
          points.push([userLocation.latitude, userLocation.longitude]);
        }

        if (points.length >= 2) {
          map.flyToBounds(L.latLngBounds(points), {
            paddingTopLeft: [440, 80],
            paddingBottomRight: [60, 60],
            duration: 0.8,
            maxZoom: 16,
          });
        } else if (points.length === 1 && points[0]) {
          map.flyTo(points[0], envConfig.defaultZoom, { duration: 0.75 });
        } else {
          map.flyTo([envConfig.defaultLat, envConfig.defaultLng], envConfig.defaultZoom, { duration: 0.75 });
        }
      },
    }),
    [venues, resolvedLocation, userLocation, envConfig]
  );

  // SSR-safe Leaflet initialization and strict unmount cleanup
  useEffect(() => {
    if (typeof window === 'undefined' || !containerRef.current) {
      return;
    }

    if (mapRef.current) {
      return;
    }

    const containerEl = containerRef.current as HTMLDivElement & { _leaflet_id?: number };
    if (containerEl._leaflet_id) {
      delete containerEl._leaflet_id;
    }

    const map = L.map(containerEl, {
      center: [envConfig.defaultLat, envConfig.defaultLng],
      zoom: envConfig.defaultZoom,
      zoomControl: false,
      attributionControl: false,
      fadeAnimation: false,
      preferCanvas: true,
    });

    const tileLayer = L.tileLayer(envConfig.tileUrl, {
      attribution: envConfig.attribution,
      maxZoom: 19,
    }).addTo(map);

    let loadedAnyTile = false;
    const handleTileLoad = () => {
      loadedAnyTile = true;
      setTileErrorCount(0);
    };
    const handleTileError = () => {
      if (!loadedAnyTile) {
        setTileErrorCount((prev) => prev + 1);
      }
    };

    tileLayer.on('tileload', handleTileLoad);
    tileLayer.on('tileerror', handleTileError);

    const overlayLayer = L.layerGroup().addTo(map);
    const userLayer = L.layerGroup().addTo(map);
    const markersLayer = L.layerGroup().addTo(map);

    const handleZoomEnd = () => {
      onZoomChangeRef.current(map.getZoom());
    };

    const handleMapClick = (event: L.LeafletMouseEvent) => {
      if (isPinDropModeRef.current) {
        onMapPickLocationRef.current(
          Number(event.latlng.lat.toFixed(6)),
          Number(event.latlng.lng.toFixed(6))
        );
      } else {
        onClearSelectionRef.current();
      }
    };

    map.on('zoomend', handleZoomEnd);
    map.on('click', handleMapClick);
    onZoomChangeRef.current(map.getZoom());

    mapRef.current = map;
    overlayLayerRef.current = overlayLayer;
    userLayerRef.current = userLayer;
    markersLayerRef.current = markersLayer;

    const rafId = window.requestAnimationFrame(() => {
      map.invalidateSize({ pan: false });
    });

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            map.invalidateSize({ pan: false });
          })
        : null;
    resizeObserver?.observe(containerEl);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      tileLayer.off('tileload', handleTileLoad);
      tileLayer.off('tileerror', handleTileError);
      map.off('zoomend', handleZoomEnd);
      map.off('click', handleMapClick);
      overlayLayer.clearLayers();
      userLayer.clearLayers();
      markersLayer.clearLayers();
      map.remove();
      if (containerEl._leaflet_id) {
        delete containerEl._leaflet_id;
      }
      mapRef.current = null;
      overlayLayerRef.current = null;
      userLayerRef.current = null;
      markersLayerRef.current = null;
    };
  }, [envConfig]);

  // Render the user's own location pin ("You" / "Pinned")
  useEffect(() => {
    const userLayer = userLayerRef.current;
    if (!userLayer) return;

    userLayer.clearLayers();
    if (!userLocation) return;

    const marker = L.marker([userLocation.latitude, userLocation.longitude], {
      icon: createUserLocationDivIcon(userLocation.label),
      zIndexOffset: 900,
    });

    marker.bindTooltip(
      `<strong>${userLocation.source === 'gps' ? 'Your Current Location' : 'Pinned Location'}</strong><br/><span class="mono-num">${formatCoordinate(userLocation.latitude, 'lat')}, ${formatCoordinate(userLocation.longitude, 'lng')}</span>`,
      {
        direction: 'top',
        offset: [0, -24],
        className: 'mmm-tooltip',
      }
    );

    marker.addTo(userLayer);
  }, [userLocation]);

  // Render search center & radius ring whenever resolvedLocation or radius changes
  useEffect(() => {
    const map = mapRef.current;
    const overlayLayer = overlayLayerRef.current;
    if (!map || !overlayLayer) return;

    overlayLayer.clearLayers();

    if (resolvedLocation?.latitude != null && resolvedLocation?.longitude != null) {
      const center: L.LatLngExpression = [resolvedLocation.latitude, resolvedLocation.longitude];

      L.circle(center, {
        radius: searchRadiusMeters,
        color: '#0f766e',
        weight: 1.5,
        dashArray: '6 6',
        fillColor: '#0f766e',
        fillOpacity: 0.06,
        interactive: false,
      }).addTo(overlayLayer);

      const matchesUserLocation =
        userLocation &&
        Math.abs(userLocation.latitude - resolvedLocation.latitude) < 0.0002 &&
        Math.abs(userLocation.longitude - resolvedLocation.longitude) < 0.0002;

      if (!matchesUserLocation) {
        const originMarker = L.marker(center, {
          icon: createOriginDivIcon(),
          zIndexOffset: 200,
        });
        originMarker.bindTooltip(`Search Center: ${resolvedLocation.formattedAddress}`, {
          direction: 'top',
          offset: [0, -12],
          className: 'mmm-tooltip',
        });
        originMarker.addTo(overlayLayer);
      }
    }
  }, [resolvedLocation, searchRadiusMeters, userLocation]);

  // Fit bounds when new venue search results arrive
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const points: L.LatLngExpression[] = [];
    for (const v of venues) {
      if (v.coordinates) {
        points.push([v.coordinates.latitude, v.coordinates.longitude]);
      }
    }
    if (resolvedLocation?.latitude != null && resolvedLocation?.longitude != null) {
      points.push([resolvedLocation.latitude, resolvedLocation.longitude]);
    }

    if (points.length >= 2) {
      const isDesktop = window.innerWidth >= 900;
      map.flyToBounds(L.latLngBounds(points), {
        paddingTopLeft: isDesktop ? [448, 84] : [32, 72],
        paddingBottomRight: isDesktop ? [64, 64] : [32, 220],
        duration: 0.8,
        maxZoom: 16,
      });
    } else if (resolvedLocation?.latitude != null && resolvedLocation?.longitude != null) {
      map.flyTo([resolvedLocation.latitude, resolvedLocation.longitude], 14, { duration: 0.8 });
    }
  }, [venues, resolvedLocation]);

  // Pan smoothly to selected venue whenever selection changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedVenueId) return;

    const target = venues.find((v) => v.id === selectedVenueId);
    if (!target?.coordinates) return;

    map.flyTo([target.coordinates.latitude, target.coordinates.longitude], Math.max(map.getZoom(), 15), {
      duration: 0.7,
      easeLinearity: 0.25,
    });
  }, [selectedVenueId, venues]);

  // Synchronize clustered & individual activity markers
  useEffect(() => {
    const map = mapRef.current;
    const markersLayer = markersLayerRef.current;
    if (!map || !markersLayer) return;

    markersLayer.clearLayers();
    const renderItems = clusterVenues(venues, currentZoom, selectedVenueId);

    for (const item of renderItems) {
      if (item.type === 'cluster') {
        const clusterMarker = L.marker([item.latitude, item.longitude], {
          icon: createClusterDivIcon(item.count, item.dominantTierKey),
          zIndexOffset: 300,
        });

        clusterMarker.bindTooltip(`${item.count} activities in this area — click to zoom`, {
          direction: 'top',
          offset: [0, -24],
          className: 'mmm-tooltip',
        });

        clusterMarker.on('click', () => {
          const bounds = L.latLngBounds(
            item.venues
              .filter((v): v is Venue & { coordinates: NonNullable<Venue['coordinates']> } => Boolean(v.coordinates))
              .map((v) => [v.coordinates.latitude, v.coordinates.longitude] as L.LatLngExpression)
          );
          map.flyToBounds(bounds, {
            padding: [80, 80],
            maxZoom: 17,
            duration: 0.6,
          });
        });

        clusterMarker.addTo(markersLayer);
        continue;
      }

      const venue = item.venue;
      const isSelected = venue.id === selectedVenueId;
      const marker = L.marker([item.latitude, item.longitude], {
        icon: createVenueDivIcon(venue, isSelected),
        zIndexOffset: isSelected ? 1000 : 450,
      });

      marker.bindTooltip(buildTooltipHtml(venue), {
        direction: 'top',
        offset: [0, -34],
        className: 'mmm-tooltip',
      });

      marker.on('click', () => {
        onSelectVenueRef.current(venue.id);
      });

      marker.addTo(markersLayer);
    }
  }, [venues, currentZoom, selectedVenueId]);

  return (
    <div className="map-layer" role="region" aria-label="Interactive budget venue map">
      <div ref={containerRef} className={`map-canvas ${isPinDropMode ? 'map-canvas--pin-mode' : ''}`} />
      {isPinDropMode && (
        <div
          role="status"
          style={{
            position: 'absolute',
            top: 72,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 22,
            padding: '8px 14px',
            borderRadius: 'var(--radius-pill)',
            background: 'var(--ink-primary)',
            color: 'var(--ink-inverse)',
            fontSize: 'var(--text-xs)',
            fontWeight: 600,
            boxShadow: 'var(--shadow-hud)',
            pointerEvents: 'none',
          }}
        >
          Click anywhere on the map to set your location pin
        </div>
      )}
      {tileErrorCount >= 3 && (
        <div
          role="status"
          style={{
            position: 'absolute',
            bottom: 56,
            right: 16,
            zIndex: 16,
            maxWidth: 320,
            padding: '10px 14px',
            borderRadius: 'var(--radius-md)',
            background: 'var(--danger-bg)',
            border: '1px solid var(--danger-border)',
            color: 'var(--danger-fg)',
            fontSize: 'var(--text-xs)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          Map tiles could not be loaded. Check your network connection or <code>VITE_LEAFLET_TILE_URL</code> in{' '}
          <code>client/.env</code>.
        </div>
      )}
    </div>
  );
});
