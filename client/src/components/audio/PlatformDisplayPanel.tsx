'use client';

import React from 'react';
import { Track } from 'agla-station-shared';
import { Player } from './Player';
import { Music2, ExternalLink } from 'lucide-react';

interface PlatformDisplayPanelProps {
  track: Track | null;
  stationName: string;
  stationNameHindi?: string;
  computeTargetSeek: () => number;
  isUnlocked: boolean;
  onPlayStateChange?: (isPlaying: boolean) => void;
  onTrackError?: () => void;
  accentColor: string;
}

export function PlatformDisplayPanel({
  track,
  stationName,
  stationNameHindi,
  computeTargetSeek,
  isUnlocked,
  onPlayStateChange,
  onTrackError,
  accentColor,
}: PlatformDisplayPanelProps) {
  return (
    <div className="bg-[#121215] border border-[#27272A] rounded-xl overflow-hidden shadow-sm my-2 text-left">
      {/* Overhead Header: Station Sync Display */}
      <div className="bg-[#18181D] px-3.5 py-2.5 border-b border-[#27272A] flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <span
            className="w-2 h-2 rounded-full animate-pulse shrink-0"
            style={{ backgroundColor: accentColor }}
          />
          <span className="text-[11px] uppercase font-bold tracking-wider text-neutral-400">
            In-Coach Overhead Audio
          </span>
        </div>

        <div className="text-right">
          <span className="text-xs font-semibold text-neutral-200">{stationName}</span>
          {stationNameHindi && (
            <span className="text-xs font-medium text-neutral-400 font-hindi ml-1.5">{stationNameHindi}</span>
          )}
        </div>
      </div>

      {/* YouTube Frame (Must stay visible per YouTube Terms of Service) */}
      <div className="w-full relative aspect-video bg-black">
        <Player
          track={track}
          computeTargetSeek={computeTargetSeek}
          isUnlocked={isUnlocked}
          onPlayStateChange={onPlayStateChange}
          onTrackError={onTrackError}
        />
      </div>

      {/* Track Metadata & Attributions */}
      <div className="p-3 bg-[#16161A] border-t border-[#27272A]">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Music2 className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
              <h4 className="text-xs font-semibold text-white truncate">
                {track?.title || 'Delhi Metro Synchronized Broadcast'}
              </h4>
            </div>
            <p className="text-[11px] text-neutral-400 mt-0.5 truncate pl-5">
              {track?.artist || 'Verified Artist'}
            </p>
          </div>

          {track?.sourceUrl && (
            <a
              href={track.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[10px] text-neutral-400 hover:text-white flex items-center gap-0.5 shrink-0 bg-neutral-800 px-2 py-1 rounded border border-neutral-700 transition"
            >
              <span>Source</span>
              <ExternalLink className="w-2.5 h-2.5" />
            </a>
          )}
        </div>

        {/* Attribution & License Notice */}
        {track?.attributionText && (
          <div className="mt-2 pt-2 border-t border-neutral-800/80 text-[10px] text-neutral-500 leading-tight">
            <span>Credit: {track.attributionText}</span>
            {track.license && <span className="ml-1.5 font-medium text-neutral-400">({track.license})</span>}
          </div>
        )}
      </div>
    </div>
  );
}
