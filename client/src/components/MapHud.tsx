import { Crosshair, MapPinPlus, Maximize2, Minus, Plus } from 'lucide-react';

interface MapHudProps {
  currentZoom: number;
  attribution: string;
  isLocating: boolean;
  isPinDropMode: boolean;
  hasVenues: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onLocateMe: () => void;
  onTogglePinDropMode: () => void;
  onFitVenues: () => void;
}

export function MapHud({
  currentZoom,
  attribution,
  isLocating,
  isPinDropMode,
  hasVenues,
  onZoomIn,
  onZoomOut,
  onLocateMe,
  onTogglePinDropMode,
  onFitVenues,
}: MapHudProps) {
  return (
    <>
      <nav className="map-hud-controls" aria-label="Map viewport controls">
        <div className="hud-group">
          <button
            type="button"
            className="hud-btn"
            onClick={onZoomIn}
            aria-label="Zoom in map"
            title="Zoom in"
          >
            <Plus size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="hud-btn"
            onClick={onZoomOut}
            aria-label="Zoom out map"
            title="Zoom out"
          >
            <Minus size={18} aria-hidden="true" />
          </button>
          <div className="hud-zoom-readout tabular-nums" aria-label={`Zoom level ${currentZoom}`}>
            Z{currentZoom}
          </div>
        </div>

        <div className="hud-group">
          <button
            type="button"
            className="hud-btn"
            onClick={onLocateMe}
            disabled={isLocating}
            aria-label="Mark my current GPS location"
            title="Mark my current location"
          >
            <Crosshair size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={`hud-btn ${isPinDropMode ? 'hud-btn--active' : ''}`}
            onClick={onTogglePinDropMode}
            aria-pressed={isPinDropMode}
            aria-label="Click map to pin my location"
            title={isPinDropMode ? 'Cancel pin drop' : 'Click map to set your location'}
          >
            <MapPinPlus size={17} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="hud-btn"
            onClick={onFitVenues}
            disabled={!hasVenues}
            aria-label="Fit all discovered activities in view"
            title="Fit all results"
          >
            <Maximize2 size={16} aria-hidden="true" />
          </button>
        </div>
      </nav>

      <div className="map-legend-pill" role="region" aria-label="Map marker legend">
        <span className="legend-item">
          <span className="legend-dot" style={{ background: '#4f46e5' }} aria-hidden="true" />
          You
        </span>
        <span className="legend-item">
          <span className="legend-dot" style={{ background: 'var(--tier-budget-solid)' }} aria-hidden="true" />
          Budget Friendly
        </span>
        <span className="legend-item">
          <span className="legend-dot" style={{ background: 'var(--tier-covered-solid)' }} aria-hidden="true" />
          Fully Covered
        </span>
        <span className="legend-item">
          <span className="legend-dot" style={{ background: 'var(--tier-splurge-solid)' }} aria-hidden="true" />
          Splurge
        </span>
      </div>

      <div
        className="map-attribution-pill"
        role="contentinfo"
        aria-label="Map tile attribution"
        dangerouslySetInnerHTML={{ __html: attribution }}
      />
    </>
  );
}
