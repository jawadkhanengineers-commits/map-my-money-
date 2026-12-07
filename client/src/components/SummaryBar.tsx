import { MapPin } from 'lucide-react';
import type { RecommendationSummary, ResolvedLocation, TierFilter } from '../types/recommendation';
import { formatCurrency } from '../utils/formatters';

interface SummaryBarProps {
  summary: RecommendationSummary | null;
  resolvedLocation: ResolvedLocation | null;
  activeTier: TierFilter;
  onSelectTier: (tier: TierFilter) => void;
}

export function SummaryBar({
  summary,
  resolvedLocation,
  activeTier,
  onSelectTier,
}: SummaryBarProps) {
  if (!summary || !resolvedLocation) {
    return null;
  }

  const filters: { key: TierFilter; label: string; count: number }[] = [
    { key: 'all', label: 'All Affordable', count: summary.totalAffordable },
    { key: 'budget_friendly', label: 'Budget Friendly', count: summary.tierCounts.budgetFriendly },
    { key: 'fully_covered', label: 'Fully Covered', count: summary.tierCounts.fullyCovered },
    { key: 'splurge', label: 'Splurge', count: summary.tierCounts.splurge },
  ];

  return (
    <div className="summary-bar-wrapper">
      <div className="summary-bar" role="region" aria-label="Budget summary and tier filters">
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            paddingRight: 8,
            borderRight: '1px solid var(--border-hairline)',
            fontSize: 'var(--text-xs)',
            fontWeight: 600,
            color: 'var(--ink-primary)',
          }}
        >
          <MapPin size={14} style={{ color: 'var(--accent-primary)', flexShrink: 0 }} aria-hidden="true" />
          <span
            style={{
              maxWidth: 180,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
            title={resolvedLocation.formattedAddress}
          >
            {resolvedLocation.formattedAddress}
          </span>
          <span className="tabular-nums" style={{ color: 'var(--ink-muted)', fontWeight: 500 }}>
            &middot; {formatCurrency(summary.budget, summary.currency)}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }} role="tablist" aria-label="Filter results by affordability tier">
          {filters.map((item) => {
            const isActive = activeTier === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelectTier(item.key)}
                className={`pill-chip tabular-nums ${isActive ? 'pill-chip--active' : ''}`}
                style={{ padding: '4px 9px', fontSize: 'var(--text-2xs)' }}
              >
                {item.label} ({item.count})
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
