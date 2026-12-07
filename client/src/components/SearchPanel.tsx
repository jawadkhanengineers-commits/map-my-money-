import { Compass, Crosshair, Loader2, Search, Wallet } from 'lucide-react';
import type { VenueCategory } from '../types/recommendation';
import { formatRadius } from '../utils/formatters';

export type LocationMode = 'text' | 'coords';

const CURRENCIES = ['USD', 'INR', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD', 'SGD'] as const;

const CATEGORIES: { value: VenueCategory; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'food', label: 'Food' },
  { value: 'entertainment', label: 'Entertainment' },
  { value: 'adventure', label: 'Adventure' },
  { value: 'culture', label: 'Culture' },
  { value: 'shopping', label: 'Shopping' },
  { value: 'nightlife', label: 'Nightlife' },
];

export interface SearchFormState {
  budget: string;
  currency: string;
  locationMode: LocationMode;
  locationText: string;
  latitude: string;
  longitude: string;
  radius: number;
  category: VenueCategory;
}

interface SearchPanelProps {
  form: SearchFormState;
  isLoading: boolean;
  isLocating: boolean;
  onChange: (patch: Partial<SearchFormState>) => void;
  onLocateMe: () => void;
  onSubmit: () => void;
}

export function SearchPanel({
  form,
  isLoading,
  isLocating,
  onChange,
  onLocateMe,
  onSubmit,
}: SearchPanelProps) {
  return (
    <div className="sidebar-header">
      <div className="brand-row">
        <div className="brand-title-group">
          <div className="brand-mark" aria-hidden="true">
            <Wallet size={18} />
          </div>
          <div>
            <h1 className="brand-title">Map My Money</h1>
            <p className="brand-subtitle">Real-world venues matched to your budget</p>
          </div>
        </div>
      </div>

      <form
        className="search-form"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
        noValidate
      >
        <div className="form-row-2">
          <div className="field-group">
            <label htmlFor="budget-input" className="field-label">
              <span>Budget</span>
            </label>
            <input
              id="budget-input"
              type="number"
              min="1"
              step="any"
              required
              className="text-input tabular-nums"
              value={form.budget}
              onChange={(e) => onChange({ budget: e.target.value })}
              placeholder="e.g. 1500"
            />
          </div>

          <div className="field-group">
            <label htmlFor="currency-select" className="field-label">
              <span>Currency</span>
            </label>
            <select
              id="currency-select"
              className="select-input tabular-nums"
              value={form.currency}
              onChange={(e) => onChange({ currency: e.target.value })}
            >
              {CURRENCIES.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field-group">
          <div className="field-label">
            <span>Location</span>
            <div className="segmented-toggle" role="tablist" aria-label="Location input mode">
              <button
                type="button"
                role="tab"
                aria-selected={form.locationMode === 'text'}
                className={`segmented-btn ${form.locationMode === 'text' ? 'segmented-btn--active' : ''}`}
                onClick={() => onChange({ locationMode: 'text' })}
              >
                Area / City
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={form.locationMode === 'coords'}
                className={`segmented-btn ${form.locationMode === 'coords' ? 'segmented-btn--active' : ''}`}
                onClick={() => onChange({ locationMode: 'coords' })}
              >
                Lat / Lng
              </button>
            </div>
          </div>

          {form.locationMode === 'text' ? (
            <div className="location-input-wrap">
              <input
                id="location-text-input"
                type="text"
                className="text-input"
                value={form.locationText}
                onChange={(e) => onChange({ locationText: e.target.value })}
                placeholder="e.g. Koramangala, Bengaluru"
                aria-label="City or neighborhood name"
              />
              <button
                type="button"
                className="icon-action-btn"
                onClick={onLocateMe}
                disabled={isLocating}
                aria-label="Use my current GPS coordinates"
                title="Use my current location"
              >
                {isLocating ? <Loader2 size={16} className="spin" /> : <Crosshair size={16} />}
              </button>
            </div>
          ) : (
            <div className="location-input-wrap">
              <div className="form-coords-2" style={{ flex: 1 }}>
                <input
                  id="latitude-input"
                  type="number"
                  step="any"
                  className="text-input mono-num"
                  value={form.latitude}
                  onChange={(e) => onChange({ latitude: e.target.value })}
                  placeholder="Lat (e.g. 12.9352)"
                  aria-label="Latitude"
                />
                <input
                  id="longitude-input"
                  type="number"
                  step="any"
                  className="text-input mono-num"
                  value={form.longitude}
                  onChange={(e) => onChange({ longitude: e.target.value })}
                  placeholder="Lng (e.g. 77.6245)"
                  aria-label="Longitude"
                />
              </div>
              <button
                type="button"
                className="icon-action-btn"
                onClick={onLocateMe}
                disabled={isLocating}
                aria-label="Detect my coordinates"
                title="Detect my coordinates"
              >
                {isLocating ? <Loader2 size={16} /> : <Compass size={16} />}
              </button>
            </div>
          )}
        </div>

        <div className="field-group">
          <div className="field-label">
            <label htmlFor="radius-slider">Search Radius</label>
            <span className="mono-num" style={{ color: 'var(--ink-primary)' }}>
              {formatRadius(form.radius)}
            </span>
          </div>
          <input
            id="radius-slider"
            type="range"
            min={500}
            max={25000}
            step={500}
            className="range-slider"
            value={form.radius}
            onChange={(e) => onChange({ radius: Number(e.target.value) })}
          />
        </div>

        <div className="field-group">
          <span className="field-label">Category</span>
          <div className="category-pills" role="radiogroup" aria-label="Venue category filter">
            {CATEGORIES.map((cat) => {
              const isActive = form.category === cat.value;
              return (
                <button
                  key={cat.value}
                  type="button"
                  role="radio"
                  aria-checked={isActive}
                  className={`pill-chip ${isActive ? 'pill-chip--active' : ''}`}
                  onClick={() => onChange({ category: cat.value })}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        <button type="submit" className="primary-submit-btn" disabled={isLoading}>
          {isLoading ? (
            <>
              <Loader2 size={16} aria-hidden="true" />
              <span>Analyzing local prices…</span>
            </>
          ) : (
            <>
              <Search size={16} aria-hidden="true" />
              <span>Explore Within Budget</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
}
