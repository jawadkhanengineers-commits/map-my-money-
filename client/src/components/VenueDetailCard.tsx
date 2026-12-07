import { useEffect } from 'react';
import { ExternalLink, MapPin, Navigation, Star, X } from 'lucide-react';
import type { Venue } from '../types/recommendation';
import { formatCoordinate, formatCurrency, formatDistance } from '../utils/formatters';

interface VenueDetailCardProps {
  venue: Venue | null;
  onClose: () => void;
  onFocusOnMap: (venue: Venue) => void;
}

export function VenueDetailCard({ venue, onClose, onFocusOnMap }: VenueDetailCardProps) {
  useEffect(() => {
    if (!venue) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [venue, onClose]);

  if (!venue) return null;

  const { pricing, budgetBreakdown } = venue;
  const estCostText =
    pricing.estimatedCost === 0 ? 'Free' : formatCurrency(pricing.estimatedCost, pricing.currency);
  const rangeMinText = formatCurrency(pricing.estimatedRange.min, pricing.currency);
  const rangeMaxText = formatCurrency(pricing.estimatedRange.max, pricing.currency);
  const remainingText = formatCurrency(budgetBreakdown.remainingBudget, pricing.currency);

  const mapsQuery = venue.coordinates
    ? `${venue.coordinates.latitude},${venue.coordinates.longitude}`
    : encodeURIComponent(`${venue.name} ${venue.address}`);

  return (
    <aside className="venue-detail-drawer" aria-label={`Details for ${venue.name}`}>
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 'var(--space-3)',
          padding: 'var(--space-4)',
          borderBottom: '1px solid var(--border-hairline)',
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
            <span className={`tier-badge tier-badge--${budgetBreakdown.tierKey}`}>
              {budgetBreakdown.tier}
            </span>
            <span
              style={{
                fontSize: 'var(--text-2xs)',
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                color: 'var(--ink-muted)',
              }}
            >
              {venue.category}
            </span>
            {venue.isOpenNow !== null && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: 'var(--text-2xs)',
                  fontWeight: 600,
                  color: venue.isOpenNow ? 'var(--status-open)' : 'var(--status-closed)',
                }}
              >
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    backgroundColor: 'currentColor',
                  }}
                />
                {venue.isOpenNow ? 'Open now' : 'Closed'}
              </span>
            )}
          </div>
          <h2
            style={{
              margin: 0,
              fontFamily: 'var(--font-display)',
              fontSize: 'var(--text-lg)',
              fontWeight: 700,
              lineHeight: 1.25,
            }}
          >
            {venue.name}
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: 'var(--text-xs)', color: 'var(--ink-muted)' }}>
            {venue.address}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close venue details"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 32,
            height: 32,
            flexShrink: 0,
            borderRadius: 'var(--radius-sm)',
            border: '1px solid var(--border-hairline)',
            background: 'var(--surface-elevated)',
            color: 'var(--ink-secondary)',
            cursor: 'pointer',
          }}
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      <div style={{ padding: 'var(--space-4)', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
        {venue.description && (
          <p
            style={{
              margin: 0,
              fontSize: 'var(--text-sm)',
              color: 'var(--ink-secondary)',
              lineHeight: 1.5,
            }}
          >
            {venue.description}
          </p>
        )}

        <div
          style={{
            padding: 'var(--space-3)',
            borderRadius: 'var(--radius-md)',
            background: 'var(--surface-subtle)',
            border: '1px solid var(--border-hairline)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <span style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--ink-secondary)' }}>
              Estimated Spend ({pricing.priceLevelLabel})
            </span>
            <strong className="tabular-nums" style={{ fontSize: 'var(--text-xl)', fontFamily: 'var(--font-display)' }}>
              {estCostText}
            </strong>
          </div>

          <div className="utilization-track" style={{ marginTop: 10 }}>
            <div
              className={`utilization-fill utilization-fill--${budgetBreakdown.tierKey}`}
              style={{ width: `${Math.min(100, Math.max(4, budgetBreakdown.budgetUtilizationPercent))}%` }}
            />
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              marginTop: 8,
              fontSize: 'var(--text-2xs)',
              color: 'var(--ink-muted)',
            }}
            className="tabular-nums"
          >
            <span>Range: {rangeMinText} – {rangeMaxText}</span>
            <span>{budgetBreakdown.budgetUtilizationPercent}% of budget</span>
          </div>

          <p style={{ margin: '10px 0 0', fontSize: 'var(--text-xs)', color: 'var(--ink-secondary)' }}>
            {budgetBreakdown.affordabilityNote} Remaining: <strong className="tabular-nums">{remainingText}</strong>
          </p>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 'var(--space-2)',
          }}
        >
          <div
            style={{
              padding: 'var(--space-2) var(--space-3)',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-hairline)',
            }}
          >
            <div style={{ fontSize: 'var(--text-2xs)', color: 'var(--ink-muted)', fontWeight: 600 }}>RATING</div>
            <div className="tabular-nums" style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 700, marginTop: 2 }}>
              <Star size={14} fill="#f59e0b" color="#f59e0b" aria-hidden="true" />
              {venue.rating !== null ? venue.rating.toFixed(1) : 'N/A'}
              {venue.ratingCount !== null && (
                <span style={{ fontWeight: 500, color: 'var(--ink-muted)', fontSize: 'var(--text-2xs)' }}>
                  ({venue.ratingCount.toLocaleString()})
                </span>
              )}
            </div>
          </div>

          <div
            style={{
              padding: 'var(--space-2) var(--space-3)',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-hairline)',
            }}
          >
            <div style={{ fontSize: 'var(--text-2xs)', color: 'var(--ink-muted)', fontWeight: 600 }}>DISTANCE</div>
            <div className="mono-num" style={{ fontWeight: 700, marginTop: 2 }}>
              {formatDistance(venue.distanceMeters)}
            </div>
          </div>
        </div>

        {venue.coordinates && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: 'var(--text-2xs)',
              color: 'var(--ink-muted)',
              padding: '6px 10px',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--surface-subtle)',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <MapPin size={12} aria-hidden="true" />
              Coordinates
            </span>
            <span className="mono-num">
              {formatCoordinate(venue.coordinates.latitude, 'lat')},{' '}
              {formatCoordinate(venue.coordinates.longitude, 'lng')}
            </span>
          </div>
        )}

        <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
          <button
            type="button"
            onClick={() => onFocusOnMap(venue)}
            style={{
              flex: 1,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              height: 36,
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-strong)',
              background: 'var(--surface-elevated)',
              color: 'var(--ink-primary)',
              fontSize: 'var(--text-xs)',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <Navigation size={14} aria-hidden="true" />
            Center Map
          </button>

          <a
            href={`https://www.google.com/maps/search/?api=1&query=${mapsQuery}`}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              flex: 1,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              height: 36,
              borderRadius: 'var(--radius-sm)',
              background: 'var(--accent-primary)',
              color: 'var(--ink-inverse)',
              fontSize: 'var(--text-xs)',
              fontWeight: 600,
              textDecoration: 'none',
            }}
          >
            <ExternalLink size={14} aria-hidden="true" />
            Open Maps
          </a>
        </div>
      </div>
    </aside>
  );
}
