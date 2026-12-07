import L from 'leaflet';
import type { BudgetTierKey, Venue } from '../types/recommendation';
import { formatCurrency } from './formatters';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getCategorySvg(category: string): string {
  switch (category) {
    case 'food':
      return `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>`;
    case 'adventure':
      return `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8 3 4 8 5-5 5 15H2L8 3z"/></svg>`;
    case 'culture':
      return `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 22h18"/><path d="M6 18v-7"/><path d="M10 18v-7"/><path d="M14 18v-7"/><path d="M18 18v-7"/><path d="M12 2 2 7h20L12 2z"/></svg>`;
    case 'nightlife':
      return `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 22h8"/><path d="M12 11v11"/><path d="m19 3-7 8-7-8Z"/></svg>`;
    case 'shopping':
      return `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>`;
    case 'entertainment':
    default:
      return `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
  }
}

export function createVenueDivIcon(venue: Venue, isSelected: boolean): L.DivIcon {
  const tierKey = venue.budgetBreakdown.tierKey;
  const priceLabel =
    venue.pricing.estimatedCost === 0
      ? 'Free'
      : formatCurrency(venue.pricing.estimatedCost, venue.pricing.currency);

  const selectedClass = isSelected ? 'mmm-marker--selected' : '';
  const pulseHtml = isSelected ? '<span class="mmm-pulse-ring" aria-hidden="true"></span>' : '';

  return L.divIcon({
    className: 'mmm-div-icon',
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    html: `
      <div class="mmm-marker mmm-marker--${escapeHtml(tierKey)} ${selectedClass}" role="button" aria-label="${escapeHtml(venue.name)}, ${escapeHtml(priceLabel)}">
        ${pulseHtml}
        ${getCategorySvg(venue.category)}
        <span class="tabular-nums">${escapeHtml(priceLabel)}</span>
      </div>
    `,
  });
}

export function createClusterDivIcon(count: number, dominantTierKey: BudgetTierKey): L.DivIcon {
  const ringColors: Record<BudgetTierKey, string> = {
    budget_friendly: '#059669',
    fully_covered: '#0284c7',
    splurge: '#d97706',
  };

  return L.divIcon({
    className: 'mmm-div-icon',
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    html: `
      <div class="mmm-cluster tabular-nums" style="border-color: ${ringColors[dominantTierKey]}" role="button" aria-label="${count} nearby venues">
        ${count}
      </div>
    `,
  });
}

export function createOriginDivIcon(): L.DivIcon {
  return L.divIcon({
    className: 'mmm-div-icon',
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    html: `<div class="mmm-origin-pin" aria-hidden="true"></div>`,
  });
}

export function createUserLocationDivIcon(label = 'You'): L.DivIcon {
  return L.divIcon({
    className: 'mmm-div-icon',
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    html: `
      <div class="mmm-user-pin-wrap" role="img" aria-label="User location: ${escapeHtml(label)}">
        <span class="mmm-user-label">${escapeHtml(label)}</span>
        <div class="mmm-user-dot"></div>
      </div>
    `,
  });
}

export function buildTooltipHtml(venue: Venue): string {
  const priceText =
    venue.pricing.estimatedCost === 0
      ? 'Free'
      : formatCurrency(venue.pricing.estimatedCost, venue.pricing.currency);

  return `<span>${escapeHtml(venue.name)}</span> &middot; <strong class="tabular-nums">${escapeHtml(priceText)}</strong>`;
}
