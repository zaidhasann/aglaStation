'use client';

import React from 'react';
import { Station, Track } from 'agla-station-shared';
import { DeliveryTracker } from './DeliveryTracker';
import { PlatformDisplayPanel } from '../audio/PlatformDisplayPanel';
import { Equalizer } from '../audio/Equalizer';
import { Users, FastForward, MessageSquare } from 'lucide-react';
import { getLineTheme } from '@/lib/metroThemes';

interface NowPlayingCardProps {
  lineId: string;
  stations: Station[];
  currentStation: Station | null;
  nextStation: Station | null;
  stationIndex: number;
  stationCounts?: Record<string, number>;
  track: Track | null;
  listenersCount: number;
  isPlaying: boolean;
  isUnlocked: boolean;
  computeTargetSeek: () => number;
  onAdvanceStation: () => void;
  onPlayStateChange: (playing: boolean) => void;
  onOpenChat: () => void;
  chatBadge?: number;
}

export function NowPlayingCard({
  lineId,
  stations,
  currentStation,
  nextStation,
  stationIndex,
  stationCounts = {},
  track,
  listenersCount,
  isPlaying,
  isUnlocked,
  computeTargetSeek,
  onAdvanceStation,
  onPlayStateChange,
  onOpenChat,
  chatBadge = 0,
}: NowPlayingCardProps) {
  const theme = getLineTheme(lineId);

  return (
    <div className="flex flex-col text-neutral-100 w-full space-y-3">
      {/* ── SECTION 1: HEADER & LIVE LISTENER SUMMARY ── */}
      <div className="bg-[#18181B] border border-[#27272A] rounded-xl p-4 flex items-center justify-between text-left shadow-sm">
        <div className="flex items-center space-x-3">
          <span
            className="w-3.5 h-3.5 rounded-full shrink-0"
            style={{ backgroundColor: theme.hex }}
            aria-hidden="true"
          />
          <div>
            <span className="text-xs font-bold text-white tracking-wide block uppercase">
              {theme.name}
            </span>
            <span className="text-[11px] text-neutral-400">
              {listenersCount > 1
                ? `${listenersCount} riders listening on this line`
                : "You're the first on this line"}
            </span>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <Equalizer isPlaying={isPlaying} />
          <div className="flex items-center text-xs text-neutral-400 bg-neutral-800/80 px-2.5 py-1 rounded-full border border-neutral-700/60">
            <Users className="w-3.5 h-3.5 mr-1.5 text-neutral-400" />
            <span className="font-semibold text-white tabular-nums">{listenersCount}</span>
          </div>
        </div>
      </div>

      {/* ── SECTION 2: BILINGUAL CURRENT STATION BOARD ── */}
      <div className="bg-[#18181B] border border-[#27272A] rounded-xl p-4 text-left shadow-sm">
        <span className="text-[11px] uppercase font-bold tracking-wider text-neutral-400 block mb-1">
          Next Station / अगला स्टेशन
        </span>
        <div className="flex items-baseline gap-2.5 flex-wrap">
          <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
            {currentStation?.name || 'Departing Station'}
          </h2>
          {currentStation?.hindi && (
            <span className="text-xl sm:text-2xl font-bold text-neutral-300 font-hindi">
              {currentStation.hindi}
            </span>
          )}
        </div>

        {nextStation && (
          <div className="mt-2 pt-2 border-t border-neutral-800 flex items-center justify-between text-xs text-neutral-400">
            <span>Following: <strong className="text-neutral-200">{nextStation.name}</strong></span>
            {nextStation.hindi && <span className="font-hindi text-neutral-400">{nextStation.hindi}</span>}
          </div>
        )}
      </div>

      {/* ── SECTION 3: DELIVERY-APP STYLE ROUTE TRACKER ── */}
      <DeliveryTracker
        stations={stations}
        currentIndex={stationIndex}
        accentColor={theme.hex}
        stationCounts={stationCounts}
      />

      {/* ── SECTION 4: PLATFORM DISPLAY AUDIO PANEL (YouTube stays visible) ── */}
      <PlatformDisplayPanel
        track={track}
        stationName={currentStation?.name || 'In Transit'}
        stationNameHindi={currentStation?.hindi}
        computeTargetSeek={computeTargetSeek}
        isUnlocked={isUnlocked}
        onPlayStateChange={onPlayStateChange}
        accentColor={theme.hex}
      />

      {/* ── SECTION 5: ONE-HANDED BOTTOM CONTROLS & CHAT ── */}
      <div className="grid grid-cols-2 gap-2 pt-1 pb-2">
        <button
          onClick={onAdvanceStation}
          className="tap-target px-4 py-3 bg-[#1C1C21] hover:bg-[#25252B] active:bg-[#18181D] border border-[#2E2E38] rounded-xl text-xs font-bold text-neutral-200 flex items-center justify-center gap-2 transition shadow-sm"
          aria-label="Advance station manually"
        >
          <FastForward className="w-4 h-4 text-neutral-400" />
          <span>Next Stop</span>
        </button>

        <button
          onClick={onOpenChat}
          className="tap-target px-4 py-3 bg-[#1C1C21] hover:bg-[#25252B] active:bg-[#18181D] border border-[#2E2E38] rounded-xl text-xs font-bold text-neutral-200 flex items-center justify-center gap-2 transition shadow-sm relative"
          aria-label="Open co-rider chat sheet"
        >
          <MessageSquare className="w-4 h-4 text-neutral-400" />
          <span>Co-Riders</span>
          {chatBadge > 0 && (
            <span
              className="ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold"
              style={{ backgroundColor: theme.hex, color: theme.onLine }}
            >
              {chatBadge}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}
