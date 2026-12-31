'use client';

import React, { useState, useEffect } from 'react';
import { Direction, MetroLine, PresenceRider, Sponsor, Station, Track } from 'agla-station-shared';
import { SelectionFlow } from '@/components/metro/SelectionFlow';
import { VisualMetroMap } from '@/components/metro/VisualMetroMap';
import { SpotifyPlayerCard } from '@/components/audio/SpotifyPlayerCard';
import { findForwardStationByGps } from '@/lib/gpsPosition';
import {
  ChevronRight,
  MessageSquare,
  Train,
  Users,
  X,
} from 'lucide-react';
import { getLineTheme } from '@/lib/metroThemes';

interface HomeTabProps {
  rideConfig: {
    lineId: string;
    direction: Direction;
    startStationId: string;
    destStationId: string;
    userName?: string;
  } | null;
  onStartRide: (config: {
    lineId: string;
    direction: Direction;
    startStationId: string;
    destStationId: string;
    userName?: string;
  }) => void;
  onLeaveRide: () => void;
  activeLine: MetroLine;
  orderedStations: Station[];
  currentStation: Station | null;
  nextStation: Station | null;
  destStation: Station;
  stationIndex: number;
  startedAt: number;
  interstationSec: number;
  listenersCount: number;
  roomRiders: PresenceRider[];
  stationCounts: Record<string, number>;
  track: Track | null;
  currentSponsor: Sponsor | null;
  isPlaying: boolean;
  isAudioUnlocked: boolean;
  arrivalDismissed: boolean;
  onDismissArrival: () => void;
  activeView: 'strip' | 'route';
  onChangeView: (view: 'strip' | 'route') => void;
  computeTargetSeek: () => number;
  onAdvanceStation: () => void;
  onPlayStateChange: (playing: boolean) => void;
  onOpenChat: () => void;
  onSponsorAction: (sponsorId: string, stationId: string, action: 'impression' | 'dismiss' | 'tap') => void;
  roomRidersCount: number;
}

export function HomeTab({
  rideConfig,
  onStartRide,
  onLeaveRide,
  orderedStations,
  currentStation,
  nextStation,
  destStation,
  stationIndex,
  startedAt,
  interstationSec,
  listenersCount,
  roomRiders,
  stationCounts,
  arrivalDismissed,
  onDismissArrival,
  onAdvanceStation,
  onOpenChat,
}: HomeTabProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [correctOpen, setCorrectOpen] = useState(false);
  const [overrideStartIndex, setOverrideStartIndex] = useState<number | null>(null);
  const [overrideStartedAt, setOverrideStartedAt] = useState<number | null>(null);
  const [gpsEnabled, setGpsEnabled] = useState(false);
  const [minutesLeft, setMinutesLeft] = useState<number>(2);

  useEffect(() => {
    if (!gpsEnabled || typeof navigator === 'undefined' || !navigator.geolocation) return;
    const destIdx = orderedStations.findIndex((s) => s.id === destStation?.id);
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const matchedIdx = findForwardStationByGps({
          orderedStations,
          currentIndex: overrideStartIndex ?? stationIndex,
          destIndex: destIdx >= 0 ? destIdx : orderedStations.length - 1,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracyMeters: pos.coords.accuracy,
        });
        if (matchedIdx !== null && matchedIdx > (overrideStartIndex ?? stationIndex)) {
          setOverrideStartIndex(matchedIdx);
          setOverrideStartedAt(Date.now());
        }
      },
      () => {
        // Fall back silently to time estimate
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 10000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [gpsEnabled, orderedStations, destStation?.id, overrideStartIndex, stationIndex]);

  const effectiveStartedAt = overrideStartedAt ?? startedAt;

  useEffect(() => {
    const update = () => {
      const elapsedSec = Math.max(0, Math.floor((Date.now() - effectiveStartedAt) / 1000));
      const remSec = Math.max(0, (interstationSec || 120) - elapsedSec);
      setMinutesLeft(Math.max(1, Math.ceil(remSec / 60)));
    };
    update();
    const id = setInterval(update, 5000);
    return () => clearInterval(id);
  }, [effectiveStartedAt, interstationSec]);

  if (!rideConfig) {
    return <SelectionFlow onComplete={onStartRide} />;
  }

  const theme = getLineTheme(rideConfig.lineId);
  const terminusName = orderedStations[orderedStations.length - 1]?.name || 'Terminus';
  const visibleAvatars = roomRiders.slice(0, 4);
  const extraCount = Math.max(0, listenersCount - visibleAvatars.length);

  return (
    <div className="flex flex-col gap-3">
      {currentStation?.id === rideConfig.destStationId && !arrivalDismissed && (
        <div role="status" className="agla-card p-3.5 border-[#14D3BC]/50 flex flex-col gap-2.5">
          <div>
            <p className="text-sm font-bold text-[#F2F7F8]">Arrived at {currentStation.name}</p>
            <p className="text-xs text-[#8FA6AB]">This is your selected destination.</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={onDismissArrival}
              className="tap-target flex-1 px-3 py-2 text-xs font-semibold border border-[#1E353B] bg-[#13262B] text-[#F2F7F8] rounded-full"
            >
              Stay on train
            </button>
            <button
              onClick={onLeaveRide}
              className="tap-target flex-1 px-3 py-2 text-xs font-bold rounded-full bg-[#14D3BC] text-[#050D10]"
            >
              Leave train
            </button>
          </div>
        </div>
      )}

      {/* 1. Hero Card */}
      <button
        type="button"
        onClick={() => setSheetOpen(true)}
        className="agla-card relative overflow-hidden p-4 text-left flex flex-col gap-3 w-full"
        style={{
          backgroundImage:
            'linear-gradient(90deg, rgba(5,13,16,0.96) 0%, rgba(14,28,33,0.86) 55%, rgba(19,38,43,0.45) 100%), url(/images/metro-platform-hero.webp)',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#13262B] border border-[#14D3BC]/30 text-[10px] font-semibold tracking-wider text-[#14D3BC]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#14D3BC]" />
            LIVE RIDE
          </span>
        </div>

        <div>
          <p className="text-xs text-[#8FA6AB]">Towards</p>
          <h2 className="text-lg font-bold text-[#F2F7F8] leading-snug flex items-center gap-1">
            {terminusName}
            <ChevronRight className="w-4 h-4 text-[#8FA6AB]" />
          </h2>
        </div>

        {/* 4-node route line */}
        <div className="flex items-center gap-1.5 pt-1">
          <span className="w-2.5 h-2.5 rounded-full bg-[#14D3BC] shrink-0" />
          <div className="h-0.5 flex-1 bg-[#14D3BC]" />
          <span className="w-2 h-2 rounded-full bg-[#14D3BC]/70 shrink-0" />
          <div className="h-0.5 flex-1 bg-[#1E353B]" />
          <span className="w-2 h-2 rounded-full bg-[#1E353B] shrink-0" />
          <div className="h-0.5 flex-1 bg-[#1E353B]" />
          <span className="w-2.5 h-2.5 rounded-full border-2 border-[#14D3BC] bg-[#0E1C21] shrink-0" />
        </div>

        <div className="flex justify-between text-[11px] text-[#8FA6AB]">
          <span className="truncate max-w-[45%]">{currentStation?.name || 'Boarding'}</span>
          <span className="truncate max-w-[45%] text-right">{destStation?.name}</span>
        </div>

        <div className="flex justify-center pt-1">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#050D10]/70 border border-[#1E353B] text-[11px] font-medium text-[#F2F7F8]">
            <Train className="w-3.5 h-3.5 text-[#14D3BC]" />
            Est. Next stop · {minutesLeft} min
          </span>
        </div>
      </button>

      {/* 2. Spotify Player Card */}
      <SpotifyPlayerCard />

      {/* 3. Co-riders Card */}
      <section className="agla-card p-3.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div>
            <p className="text-[11px] text-[#8FA6AB] flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-[#14D3BC]" /> On this ride
            </p>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-[#F2F7F8] tabular-nums">{listenersCount}</span>
              <span className="text-[11px] text-[#8FA6AB]">Co-riders</span>
            </div>
          </div>

          <div className="flex items-center -space-x-2">
            {visibleAvatars.map((r) => (
              <span
                key={r.id}
                className="w-7 h-7 rounded-full bg-[#13262B] border-2 border-[#0E1C21] text-[10px] font-bold text-[#14D3BC] flex items-center justify-center"
              >
                {r.name.slice(0, 1).toUpperCase()}
              </span>
            ))}
            {extraCount > 0 && (
              <span className="w-7 h-7 rounded-full bg-[#13262B] border-2 border-[#0E1C21] text-[10px] font-bold text-[#F2F7F8] flex items-center justify-center">
                +{extraCount}
              </span>
            )}
          </div>
        </div>

        <div className="h-8 w-px bg-[#1E353B]" />

        <button
          onClick={onOpenChat}
          className="tap-target px-3 py-2 rounded-xl bg-[#13262B] border border-[#1E353B] text-xs font-semibold text-[#F2F7F8] flex items-center gap-1.5 shrink-0"
        >
          <MessageSquare className="w-4 h-4 text-[#14D3BC]" />
          Open Chat
          <ChevronRight className="w-3.5 h-3.5 text-[#8FA6AB]" />
        </button>
      </section>

      {/* 4. Next Station Card */}
      <section className="agla-card p-3.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex flex-col items-center">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: theme.hex }} />
            <span className="w-0.5 h-6 bg-[#1E353B]" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] text-[#8FA6AB]">Next Station</p>
            <p className="text-base font-bold text-[#F2F7F8] truncate">
              {nextStation?.name || currentStation?.name || 'Terminus'}
            </p>
            {(nextStation?.hindi || currentStation?.hindi) && (
              <p className="text-xs text-[#8FA6AB] font-devanagari truncate">
                {nextStation?.hindi || currentStation?.hindi}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="px-2.5 py-1 rounded-full bg-[#13262B] border border-[#14D3BC]/30 text-[11px] font-semibold text-[#14D3BC]">
            Est. {minutesLeft} min
          </span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/station-landmark.webp"
            alt=""
            className="w-12 h-12 rounded-xl object-cover border border-[#1E353B]"
          />
        </div>
      </section>

      {/* Bottom Sheet for Change line, Next Stop, Live Track */}
      {sheetOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-end justify-center" role="dialog" aria-modal="true">
          <div className="w-full max-w-[390px] bg-[#0E1C21] border-t border-[#1E353B] rounded-t-2xl p-4 max-h-[80vh] overflow-y-auto flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#F2F7F8]">Ride Controls &amp; Live Track</h3>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                aria-label="Close"
                className="tap-target flex items-center justify-center text-[#8FA6AB]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setGpsEnabled((v) => !v)}
                className="tap-target flex-1 px-3 py-2 rounded-full bg-[#13262B] border border-[#1E353B] text-xs font-semibold text-[#F2F7F8]"
              >
                {gpsEnabled ? 'GPS On' : 'Use my location'}
              </button>
              <button
                type="button"
                onClick={() => setCorrectOpen((v) => !v)}
                className="tap-target flex-1 px-3 py-2 rounded-full bg-[#13262B] border border-[#14D3BC]/40 text-xs font-semibold text-[#14D3BC]"
              >
                We&apos;re at…
              </button>
              <button
                type="button"
                onClick={() => {
                  setSheetOpen(false);
                  onLeaveRide();
                }}
                className="tap-target flex-1 px-3 py-2 rounded-full bg-[#13262B] border border-[#1E353B] text-xs font-semibold text-[#F2F7F8]"
              >
                Change line
              </button>
              <button
                type="button"
                onClick={onAdvanceStation}
                className="tap-target flex-1 px-3 py-2 rounded-full bg-[#14D3BC] text-[#050D10] text-xs font-bold"
              >
                Next Stop
              </button>
            </div>

            {correctOpen && (
              <div className="flex flex-col gap-1.5 max-h-40 overflow-y-auto border border-[#1E353B] rounded-xl p-2 bg-[#050D10]">
                {orderedStations.slice(0, orderedStations.findIndex((s) => s.id === destStation.id) + 1).map((st, idx) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      setOverrideStartIndex(idx);
                      setOverrideStartedAt(Date.now());
                      setCorrectOpen(false);
                    }}
                    className={`text-left px-3 py-2 rounded-lg text-xs ${
                      (overrideStartIndex ?? stationIndex) === idx
                        ? 'bg-[#14D3BC] text-[#050D10] font-bold'
                        : 'text-[#F2F7F8] hover:bg-[#13262B]'
                    }`}
                  >
                    {st.name}
                  </button>
                ))}
              </div>
            )}

            <VisualMetroMap
              lineId={rideConfig.lineId}
              stations={orderedStations}
              currentIndex={stationIndex}
              direction={rideConfig.direction}
              stationCounts={stationCounts}
            />
          </div>
        </div>
      )}
    </div>
  );
}
