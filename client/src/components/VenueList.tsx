import { useEffect, useRef } from 'react';
import { AlertCircle, MapPin, RefreshCw, Sparkles, Star } from 'lucide-react';
import type { RecommendationSummary, Venue } from '../types/recommendation';
import { formatCurrency, formatDistance } from '../utils/formatters';

interface VenueListProps {
  venues: Venue[];
  summary: RecommendationSummary | null;
  selectedVenueId: string | null;
  isLoading: boolean;
  errorMessage: string | null;
  hasSearched: boolean;
  onSelectVenue: (venueId: string) => void;
  onRetry: () => void;
}

export function VenueList({
  venues,
  summary,
  selectedVenueId,
  isLoading,
  errorMessage,
  hasSearched,
  onSelectVenue,
  onRetry,
}: VenueListProps) {
  const cardRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    if (!selectedVenueId) return;
    const el = cardRefs.current[selectedVenueId];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [selectedVenueId]);

  if (isLoading) {
    return (
      <div className="venue-list-scroll" aria-busy="true" aria-label="Loading recommendations">
        {[1, 2, 3, 4].map((index) => (
          <div key={index} className="skeleton-card">
            <div className="skeleton-line" style={{ width: '68%', height: 15, marginBottom: 8 }} />
            <div className="skeleton-line" style={{ width: '48%', marginBottom: 14 }} />
            <div className="skeleton-line" style={{ width: '100%', height: 6, marginBottom: 10 }} />
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <div className="skeleton-line" style={{ width: '28%' }} />
              <div className="skeleton-line" style={{ width: '24%' }} />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (errorMessage) {
    return (
      <div className="venue-list-scroll">
        <div className="state-card state-card--error" role="alert">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, marginBottom: 6 }}>
            <AlertCircle size={18} aria-hidden="true" />
            <span>Unable to fetch places</span>
          </div>
          <p style={{ margin: '0 0 12px', fontSize: 'var(--text-xs)', lineHeight: 1.5 }}>{errorMessage}</p>
          <button
            type="button"
            onClick={onRetry}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 12px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--danger-border)',
              background: '#ffffff',
              color: 'var(--danger-fg)',
              fontWeight: 600,
              fontSize: 'var(--text-xs)',
              cursor: 'pointer',
            }}
          >
            <RefreshCw size={13} aria-hidden="true" />
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (!hasSearched) {
    return (
      <div className="venue-list-scroll">
        <div className="state-card">
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 40,
              height: 40,
              borderRadius: 'var(--radius-md)',
              background: 'var(--accent-primary-soft)',
              color: 'var(--accent-primary)',
              marginBottom: 10,
            }}
          >
            <Sparkles size={20} aria-hidden="true" />
          </div>
          <h2 style={{ margin: '0 0 6px', fontSize: 'var(--text-base)', fontFamily: 'var(--font-display)' }}>
            Ready to map your budget
          </h2>
          <p style={{ margin: 0, fontSize: 'var(--text-xs)', color: 'var(--ink-muted)' }}>
            Enter how much you want to spend and pick a neighborhood or GPS point to reveal nearby venues grouped by affordability.
          </p>
        </div>
      </div>
    );
  }

  if (venues.length === 0) {
    return (
      <div className="venue-list-scroll">
        <div className="state-card">
          <MapPin size={22} style={{ color: 'var(--ink-muted)', marginBottom: 8 }} aria-hidden="true" />
          <h2 style={{ margin: '0 0 6px', fontSize: 'var(--text-base)', fontFamily: 'var(--font-display)' }}>
            No matching spots in this tier
          </h2>
          <p style={{ margin: 0, fontSize: 'var(--text-xs)', color: 'var(--ink-muted)' }}>
            {summary && summary.filteredOutOverBudget > 0
              ? `${summary.filteredOutOverBudget} venues were excluded because they exceeded your budget. Try increasing your budget or widening the radius.`
              : 'Try expanding the search radius, switching categories to All, or selecting another tier filter.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="venue-list-scroll" role="list" aria-label="Affordable venue recommendations">
      {venues.map((venue) => {
        const isSelected = venue.id === selectedVenueId;
        const estimatedText =
          venue.pricing.estimatedCost === 0
            ? 'Free'
            : formatCurrency(venue.pricing.estimatedCost, venue.pricing.currency);
        const remainingText = formatCurrency(venue.budgetBreakdown.remainingBudget, venue.pricing.currency);

        return (
          <button
            key={venue.id}
            ref={(el) => {
              cardRefs.current[venue.id] = el;
            }}
            type="button"
            role="listitem"
            className={`venue-card ${isSelected ? 'venue-card--selected' : ''}`}
            onClick={() => onSelectVenue(venue.id)}
            aria-pressed={isSelected}
          >
            <div className="venue-card-top">
              <div style={{ minWidth: 0 }}>
                <h3 className="venue-name">{venue.name}</h3>
                <p className="venue-address">{venue.address}</p>
                {venue.description && (
                  <p
                    style={{
                      margin: '6px 0 0',
                      fontSize: 'var(--text-xs)',
                      color: 'var(--ink-secondary)',
                      lineHeight: 1.4,
                    }}
                  >
                    {venue.description}
                  </p>
                )}
              </div>
              <span className={`tier-badge tier-badge--${venue.budgetBreakdown.tierKey}`}>
                {venue.budgetBreakdown.tier}
              </span>
            </div>

            <div className="utilization-track" aria-hidden="true">
              <div
                className={`utilization-fill utilization-fill--${venue.budgetBreakdown.tierKey}`}
                style={{ width: `${Math.min(100, Math.max(4, venue.budgetBreakdown.budgetUtilizationPercent))}%` }}
              />
            </div>

            <div className="venue-metrics-row">
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
                <strong className="tabular-nums" style={{ fontSize: 'var(--text-base)', color: 'var(--ink-primary)' }}>
                  {estimatedText}
                </strong>
                <span className="tabular-nums" style={{ fontSize: 'var(--text-2xs)', color: 'var(--ink-muted)' }}>
                  {remainingText} left
                </span>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  fontSize: 'var(--text-xs)',
                  color: 'var(--ink-secondary)',
                }}
              >
                {venue.rating !== null && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }} className="tabular-nums">
                    <Star size={12} fill="#f59e0b" color="#f59e0b" aria-hidden="true" />
                    {venue.rating.toFixed(1)}
                  </span>
                )}
                <span className="mono-num" style={{ color: 'var(--ink-muted)' }}>
                  {formatDistance(venue.distanceMeters)}
                </span>
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
