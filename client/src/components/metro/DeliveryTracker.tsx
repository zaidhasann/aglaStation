'use client';

import React, { useState } from 'react';
import { Station } from 'agla-station-shared';
import { ChevronDown, ChevronUp, MapPin } from 'lucide-react';

interface DeliveryTrackerProps {
  stations: Station[];
  currentIndex: number;
  destStationId?: string;
  accentColor: string;
  stationCounts?: Record<string, number>;
  timeRemainingSec?: number;
}

export function DeliveryTracker({
  stations,
  currentIndex,
  destStationId,
  accentColor,
  stationCounts = {},
  timeRemainingSec = 120,
}: DeliveryTrackerProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  if (!stations || stations.length === 0) return null;

  const currentStation = stations[currentIndex] || stations[0];
  const prevStation = currentIndex > 0 ? stations[currentIndex - 1] : null;

  // Find destination index (or default to terminus)
  const destIndex = destStationId
    ? stations.findIndex((s) => s.id === destStationId)
    : stations.length - 1;
  const targetDestIndex = destIndex >= 0 ? destIndex : stations.length - 1;
  const destinationStation = stations[targetDestIndex];

  // Upcoming 2-3 stations
  const nextStations = stations.slice(currentIndex + 1, Math.min(currentIndex + 4, targetDestIndex));
  const collapsedCount = Math.max(0, targetDestIndex - (currentIndex + 1) - nextStations.length);

  const formatCountdown = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const s = sec % 60;
    return `${mins}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className="bg-[#18181B] border border-[#27272A] rounded-xl p-4 my-2 text-left shadow-sm">
      {/* Top summary: e.g. "Station 6 of 14 • 18 min remaining" */}
      <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#27272A] text-xs">
        <span className="font-semibold text-neutral-300">
          Station <span className="tabular-nums font-bold text-white">{currentIndex + 1}</span> of{' '}
          <span className="tabular-nums">{targetDestIndex + 1}</span>
        </span>
        <span className="text-neutral-400 font-medium flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: accentColor }} />
          Est. <span className="tabular-nums font-semibold text-white">{Math.ceil(((targetDestIndex - currentIndex) * timeRemainingSec) / 60)} min</span> remaining
        </span>
      </div>

      {/* Vertical Route Line (Delivery-app style) */}
      <div className="relative pl-6 space-y-4">
        {/* Continuous track rail */}
        <div className="absolute left-[9px] top-2 bottom-3 w-[2px] bg-[#2E2E38]" />
        
        {/* Travelled segment */}
        <div
          className="absolute left-[9px] top-2 w-[2px] transition-all duration-500"
          style={{
            backgroundColor: accentColor,
            height: prevStation ? '24px' : '0px',
          }}
        />

        {/* 1. Previous Station (Dimmed) */}
        {prevStation && (
          <div className="relative flex items-center justify-between text-neutral-500 text-xs">
            <span
              className="absolute -left-[19px] w-3 h-3 rounded-full border-2 border-[#18181B] bg-neutral-600"
              aria-hidden="true"
            />
            <div className="flex items-baseline gap-2">
              <span className="line-through">{prevStation.name}</span>
              {prevStation.hindi && <span className="text-[11px] font-hindi line-through">{prevStation.hindi}</span>}
            </div>
            <span className="text-[10px] text-neutral-600">Departed</span>
          </div>
        )}

        {/* 2. Current / Next Station Target (Large, Emphasized) */}
        <div className="relative flex items-center justify-between py-1">
          <span
            className="absolute -left-[21px] w-4 h-4 rounded-full border-2 border-[#18181B] flex items-center justify-center transition-transform animate-pulse"
            style={{ backgroundColor: accentColor }}
            aria-hidden="true"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-black" />
          </span>

          <div className="pr-2">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-white tracking-tight">{currentStation.name}</span>
              {currentStation.hindi && (
                <span className="text-sm font-semibold text-neutral-300 font-hindi">{currentStation.hindi}</span>
              )}
            </div>
            <div className="text-[11px] text-neutral-400 mt-0.5">
              Current stop • Arriving in <span className="font-semibold text-white tabular-nums">{formatCountdown(timeRemainingSec)}</span>
            </div>
          </div>

          <div className="shrink-0">
            <span
              className="text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider"
              style={{ backgroundColor: accentColor, color: '#0A0A0A' }}
            >
              Next
            </span>
          </div>
        </div>

        {/* 3. Upcoming 2-3 Stations Ahead */}
        {nextStations.map((st, idx) => {
          const offCount = stationCounts[st.id] || 0;
          return (
            <div key={st.id} className="relative flex items-center justify-between text-neutral-300 text-xs">
              <span
                className="absolute -left-[18px] w-2.5 h-2.5 rounded-full border-2 border-[#18181B] bg-[#3F3F46]"
                aria-hidden="true"
              />
              <div className="flex items-baseline gap-2">
                <span>{st.name}</span>
                {st.hindi && <span className="text-[11px] text-neutral-400 font-hindi">{st.hindi}</span>}
              </div>
              <div className="text-[11px] text-neutral-400 flex items-center gap-2">
                {offCount > 0 && (
                  <span className="text-[10px] text-amber-400 font-medium">
                    {offCount} getting off
                  </span>
                )}
                <span className="tabular-nums">+{idx + 1} stop</span>
              </div>
            </div>
          );
        })}

        {/* 4. Collapsible Middle Stations */}
        {collapsedCount > 0 && !isExpanded && (
          <button
            onClick={() => setIsExpanded(true)}
            className="relative flex items-center gap-1.5 text-xs text-neutral-400 hover:text-white py-1 transition"
          >
            <span
              className="absolute -left-[17px] w-2 h-2 rounded-full border border-neutral-700 bg-neutral-800"
              aria-hidden="true"
            />
            <span className="font-medium underline decoration-neutral-600 underline-offset-4">
              +{collapsedCount} more stations
            </span>
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        )}

        {isExpanded && collapsedCount > 0 && (
          <div className="space-y-3 pt-1 border-t border-neutral-800/60">
            {stations.slice(currentIndex + 4, targetDestIndex).map((st) => (
              <div key={st.id} className="relative flex items-center justify-between text-neutral-400 text-xs">
                <span
                  className="absolute -left-[18px] w-2.5 h-2.5 rounded-full border-2 border-[#18181B] bg-[#333338]"
                  aria-hidden="true"
                />
                <div className="flex items-baseline gap-2">
                  <span>{st.name}</span>
                  {st.hindi && <span className="text-[11px] font-hindi">{st.hindi}</span>}
                </div>
              </div>
            ))}
            <button
              onClick={() => setIsExpanded(false)}
              className="flex items-center gap-1 text-[11px] text-neutral-500 hover:text-neutral-300 pt-1"
            >
              <span>Collapse list</span>
              <ChevronUp className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* 5. Destination Pinned At Bottom */}
        {destinationStation && targetDestIndex > currentIndex && (
          <div className="relative flex items-center justify-between pt-1">
            <span
              className="absolute -left-[19px] w-3 h-3 rounded-full border-2 border-[#18181B] bg-emerald-500"
              aria-hidden="true"
            />
            <div>
              <div className="flex items-center gap-1.5">
                <MapPin className="w-3 h-3 text-emerald-400 shrink-0" />
                <span className="text-xs font-bold text-white">{destinationStation.name}</span>
                {destinationStation.hindi && (
                  <span className="text-xs font-semibold text-neutral-300 font-hindi">{destinationStation.hindi}</span>
                )}
              </div>
              <span className="text-[10px] text-emerald-400 font-medium">Your Destination</span>
            </div>
            <span className="text-[10px] font-semibold text-neutral-400 uppercase tracking-wider bg-neutral-800 px-1.5 py-0.5 rounded">
              Terminus
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
