import { Station } from './types';

export interface RiderPosition {
  currentIndex: number;
  currentStation: Station | null;
  nextStation: Station | null;
  secondsToNext: number;
  arrived: boolean;
}

/**
 * Computes a rider's estimated position along orderedStations from timestamps.
 * Clamps at destIndex (no wrap-around).
 */
export function computeRiderPosition(params: {
  orderedStations: Station[];
  startIndex: number;
  destIndex: number;
  startedAt: number;
  now: number;
}): RiderPosition {
  const { orderedStations, startIndex, destIndex, startedAt, now } = params;

  if (!orderedStations || orderedStations.length === 0) {
    return {
      currentIndex: 0,
      currentStation: null,
      nextStation: null,
      secondsToNext: 0,
      arrived: false,
    };
  }

  const safeStart = Math.max(0, Math.min(startIndex, orderedStations.length - 1));
  const safeDest = Math.max(safeStart, Math.min(destIndex, orderedStations.length - 1));

  if (safeStart >= safeDest) {
    return {
      currentIndex: safeDest,
      currentStation: orderedStations[safeDest],
      nextStation: null,
      secondsToNext: 0,
      arrived: true,
    };
  }

  let elapsedSec = Math.max(0, (now - startedAt) / 1000);
  let idx = safeStart;

  while (idx < safeDest) {
    const segSec = orderedStations[idx]?.interstationSec || 120;
    if (elapsedSec < segSec) {
      const secondsToNext = Math.max(0, Math.ceil(segSec - elapsedSec));
      return {
        currentIndex: idx,
        currentStation: orderedStations[idx],
        nextStation: orderedStations[idx + 1] || null,
        secondsToNext,
        arrived: false,
      };
    }
    elapsedSec -= segSec;
    idx++;
  }

  return {
    currentIndex: safeDest,
    currentStation: orderedStations[safeDest],
    nextStation: null,
    secondsToNext: 0,
    arrived: true,
  };
}
