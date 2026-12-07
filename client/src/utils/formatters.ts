const ZERO_DECIMAL_CURRENCIES = new Set(['JPY', 'KRW', 'VND', 'IDR']);

export function formatCurrency(amount: number, currency: string): string {
  const upper = currency.toUpperCase();
  const maxFractionDigits = ZERO_DECIMAL_CURRENCIES.has(upper) ? 0 : Number.isInteger(amount) ? 0 : 2;

  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: upper,
      minimumFractionDigits: 0,
      maximumFractionDigits: maxFractionDigits,
    }).format(amount);
  } catch {
    return `${upper} ${amount.toLocaleString()}`;
  }
}

export function formatDistance(distanceMeters: number | null): string {
  if (distanceMeters === null || !Number.isFinite(distanceMeters)) {
    return '—';
  }
  if (distanceMeters < 1000) {
    return `${Math.round(distanceMeters)} m`;
  }
  return `${(distanceMeters / 1000).toFixed(1)} km`;
}

export function formatCoordinate(value: number, axis: 'lat' | 'lng'): string {
  const abs = Math.abs(value).toFixed(4);
  if (axis === 'lat') {
    return `${abs}° ${value >= 0 ? 'N' : 'S'}`;
  }
  return `${abs}° ${value >= 0 ? 'E' : 'W'}`;
}

export function formatRadius(meters: number): string {
  if (meters < 1000) {
    return `${meters} m`;
  }
  return `${(meters / 1000).toFixed(meters % 1000 === 0 ? 0 : 1)} km`;
}
