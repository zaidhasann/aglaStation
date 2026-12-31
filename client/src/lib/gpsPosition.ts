import { Station } from 'agla-station-shared';

const EARTH_RADIUS_M = 6_371_000;

export function haversineDistanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * EARTH_RADIUS_M * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Finds a forward station matching the rider's GPS fix when accuracy < 100m and distance < 250m.
 * Returns null if coordinates are missing or thresholds are not met (caller falls back to time estimate).
 */
export function findForwardStationByGps(params: {
  orderedStations: Station[];
  currentIndex: number;
  destIndex: number;
  lat: number;
  lng: number;
  accuracyMeters: number;
}): number | null {
  const { orderedStations, currentIndex, destIndex, lat, lng, accuracyMeters } = params;
  if (accuracyMeters >= 100) return null;

  let bestIdx: number | null = null;
  let bestDist = 250;

  for (let i = Math.max(0, currentIndex); i <= Math.min(destIndex, orderedStations.length - 1); i++) {
    const st = orderedStations[i] as Station & { lat?: number; lng?: number };
    if (typeof st.lat !== 'number' || typeof st.lng !== 'number') continue;
    const dist = haversineDistanceMeters(lat, lng, st.lat, st.lng);
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }

  return bestIdx;
}
