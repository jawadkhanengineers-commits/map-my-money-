import type { BudgetTierKey, Venue } from '../types/recommendation';

export interface VenueMarkerItem {
  type: 'venue';
  id: string;
  latitude: number;
  longitude: number;
  venue: Venue;
}

export interface ClusterMarkerItem {
  type: 'cluster';
  id: string;
  latitude: number;
  longitude: number;
  count: number;
  venues: Venue[];
  dominantTierKey: BudgetTierKey;
}

export type MapRenderItem = VenueMarkerItem | ClusterMarkerItem;

/**
 * Separates co-located venues by a subtle radial micro-offset (~12-18m)
 * when rendered unclustered so every activity pin remains clickable.
 */
function spreadOverlappingVenues(
  venues: (Venue & { coordinates: NonNullable<Venue['coordinates']> })[]
): VenueMarkerItem[] {
  const groups = new Map<string, (Venue & { coordinates: NonNullable<Venue['coordinates']> })[]>();

  for (const venue of venues) {
    // Quantize to ~15m grid cells to detect exact/near-identical overlaps
    const key = `${Math.round(venue.coordinates.latitude * 7000)}:${Math.round(venue.coordinates.longitude * 7000)}`;
    const list = groups.get(key);
    if (list) {
      list.push(venue);
    } else {
      groups.set(key, [venue]);
    }
  }

  const result: VenueMarkerItem[] = [];
  for (const group of groups.values()) {
    if (group.length === 1 && group[0]) {
      result.push({
        type: 'venue',
        id: group[0].id,
        latitude: group[0].coordinates.latitude,
        longitude: group[0].coordinates.longitude,
        venue: group[0],
      });
      continue;
    }

    const radiusDeg = 0.00016;
    group.forEach((venue, index) => {
      const angle = (2 * Math.PI * index) / group.length;
      result.push({
        type: 'venue',
        id: venue.id,
        latitude: venue.coordinates.latitude + Math.sin(angle) * radiusDeg,
        longitude: venue.coordinates.longitude + Math.cos(angle) * radiusDeg,
        venue,
      });
    });
  }

  return result;
}

/**
 * Spatial grid clustering based on Web Mercator zoom projection.
 * Separates markers cleanly at zoom >= 16 and clusters nearby markers when zoomed out.
 */
export function clusterVenues(venues: Venue[], zoom: number, selectedVenueId: string | null): MapRenderItem[] {
  const mappable = venues.filter((v): v is Venue & { coordinates: NonNullable<Venue['coordinates']> } =>
    Boolean(v.coordinates)
  );

  if (zoom >= 16 || mappable.length <= 1) {
    return spreadOverlappingVenues(mappable);
  }

  const gridDegrees = 42 / Math.pow(2, zoom);
  const buckets = new Map<string, (Venue & { coordinates: NonNullable<Venue['coordinates']> })[]>();
  const unclustered: (Venue & { coordinates: NonNullable<Venue['coordinates']> })[] = [];

  for (const venue of mappable) {
    if (venue.id === selectedVenueId) {
      unclustered.push(venue);
      continue;
    }

    const gx = Math.floor(venue.coordinates.longitude / gridDegrees);
    const gy = Math.floor(venue.coordinates.latitude / gridDegrees);
    const key = `${gx}:${gy}`;
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.push(venue);
    } else {
      buckets.set(key, [venue]);
    }
  }

  const output: MapRenderItem[] = [];

  for (const [key, group] of buckets.entries()) {
    if (group.length === 1 && group[0]) {
      unclustered.push(group[0]);
      continue;
    }

    let sumLat = 0;
    let sumLng = 0;
    const tierFrequency: Record<BudgetTierKey, number> = {
      budget_friendly: 0,
      fully_covered: 0,
      splurge: 0,
    };

    for (const item of group) {
      sumLat += item.coordinates.latitude;
      sumLng += item.coordinates.longitude;
      tierFrequency[item.budgetBreakdown.tierKey] += 1;
    }

    let dominantTierKey: BudgetTierKey = 'budget_friendly';
    let highestCount = -1;
    for (const tierKey of ['budget_friendly', 'fully_covered', 'splurge'] as const) {
      if (tierFrequency[tierKey] > highestCount) {
        highestCount = tierFrequency[tierKey];
        dominantTierKey = tierKey;
      }
    }

    output.push({
      type: 'cluster',
      id: `cluster-${key}`,
      latitude: sumLat / group.length,
      longitude: sumLng / group.length,
      count: group.length,
      venues: group,
      dominantTierKey,
    });
  }

  return [...output, ...spreadOverlappingVenues(unclustered)];
}
