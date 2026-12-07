export type VenueCategory =
  | 'all'
  | 'food'
  | 'entertainment'
  | 'adventure'
  | 'culture'
  | 'shopping'
  | 'nightlife';

export type BudgetTier = 'Budget Friendly' | 'Fully Covered' | 'Splurge';
export type BudgetTierKey = 'budget_friendly' | 'fully_covered' | 'splurge';
export type TierFilter = 'all' | BudgetTierKey;

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface ResolvedLocation {
  latitude: number | null;
  longitude: number | null;
  formattedAddress: string;
  source: 'coordinates' | 'geocoded' | 'provider_resolved';
}

export interface VenuePricing {
  currency: string;
  estimatedCost: number;
  estimatedRange: {
    min: number;
    max: number;
  };
  priceLevelLabel: string;
  priceSource: 'api_price_level' | 'category_estimate' | 'gemini_estimate';
}

export interface VenueBudgetBreakdown {
  tier: BudgetTier;
  tierKey: BudgetTierKey;
  remainingBudget: number;
  budgetUtilizationPercent: number;
  affordabilityNote: string;
}

export interface Venue {
  id: string;
  name: string;
  category: Exclude<VenueCategory, 'all'> | string;
  rawCategories: string[];
  address: string;
  description?: string | null;
  rating: number | null;
  ratingCount: number | null;
  priceLevel: number | null;
  coordinates: Coordinates | null;
  distanceMeters: number | null;
  isOpenNow: boolean | null;
  pricing: VenuePricing;
  budgetBreakdown: VenueBudgetBreakdown;
}

export interface RecommendationSummary {
  budget: number;
  currency: string;
  totalDiscovered: number;
  totalAffordable: number;
  filteredOutOverBudget: number;
  tierCounts: {
    budgetFriendly: number;
    fullyCovered: number;
    splurge: number;
  };
  averageEstimatedCost: number | null;
  minEstimatedCost: number | null;
  maxEstimatedCost: number | null;
}

export interface RecommendationQuery {
  budget: number;
  currency: string;
  radius: number;
  category: VenueCategory;
  limit: number;
  resolvedLocation: ResolvedLocation;
  provider: 'gemini' | 'google' | 'foursquare';
}

export interface RecommendationData {
  query: RecommendationQuery;
  summary: RecommendationSummary;
  tiers: Record<BudgetTier, Venue[]>;
  recommendations: Venue[];
}

export interface RecommendationRequestPayload {
  budget: number;
  currency: string;
  latitude?: number;
  longitude?: number;
  location?: string;
  radius: number;
  category: VenueCategory;
  limit?: number;
}

export interface ApiErrorDetail {
  field: string;
  message: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetail[];
  };
}
