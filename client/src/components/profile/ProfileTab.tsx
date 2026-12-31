'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ChevronRight, Shield, UserX } from 'lucide-react';
import {
  disconnectSpotify,
  getStoredSpotifyToken,
  isSpotifyConfigured,
  startSpotifyLogin,
} from '@/lib/spotifyAuth';

interface ProfileTabProps {
  activeLineName: string | null;
  nickname?: string;
}

export function ProfileTab({ activeLineName, nickname }: ProfileTabProps) {
  const [spotifyConnected, setSpotifyConnected] = useState(false);

  useEffect(() => {
    const token = getStoredSpotifyToken();
    setSpotifyConnected(Boolean(token && token.expires_at > Date.now()));
  }, []);

  const handleDisconnect = () => {
    disconnectSpotify();
    setSpotifyConnected(false);
  };

  const displayName = nickname || 'Anonymous Rider';
  const initial = displayName.slice(0, 1).toUpperCase();

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-bold text-[#F2F7F8]">Profile &amp; Safety</h2>

      {/* Nickname & Avatar Card */}
      <div className="agla-card p-4 flex items-center gap-3">
        <div className="w-12 h-12 rounded-full bg-[#13262B] border border-[#14D3BC]/40 text-base font-bold text-[#14D3BC] flex items-center justify-center shrink-0">
          {initial}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-bold text-[#F2F7F8] truncate">{displayName}</p>
          <p className="text-xs text-[#8FA6AB] truncate">
            Active line: {activeLineName || 'Not boarded'}
          </p>
        </div>
      </div>

      {/* Spotify Connection */}
      <div className="agla-card p-4 flex flex-col gap-3 text-xs">
        <p className="text-[#8FA6AB] font-semibold">Spotify</p>
        {spotifyConnected ? (
          <button
            type="button"
            onClick={handleDisconnect}
            className="tap-target px-4 py-2 rounded-full bg-[#13262B] border border-[#FF3B3B]/40 text-[#FF3B3B] font-semibold text-left"
          >
            Disconnect Spotify
          </button>
        ) : isSpotifyConfigured() ? (
          <button
            type="button"
            onClick={() => startSpotifyLogin()}
            className="tap-target px-4 py-2 rounded-full bg-[#1DB954] text-[#050D10] font-bold text-center"
          >
            Connect Spotify
          </button>
        ) : (
          <p className="text-[#8FA6AB]">Spotify client ID not configured. Using official embed.</p>
        )}
      </div>

      {/* Blocked Riders & Privacy */}
      <div className="agla-card p-4 flex flex-col gap-2 text-xs">
        <div className="flex items-center justify-between py-1 text-[#8FA6AB]">
          <span className="flex items-center gap-2">
            <UserX className="w-4 h-4 text-[#8FA6AB]" /> Blocked riders
          </span>
          <span className="text-[#F2F7F8] font-semibold">Managed per session</span>
        </div>

        <Link
          href="/privacy"
          className="tap-target mt-1 px-4 py-2 rounded-full bg-[#13262B] border border-[#1E353B] text-[#F2F7F8] font-semibold flex items-center justify-between"
        >
          <span className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#14D3BC]" /> Privacy &amp; Safety
          </span>
          <ChevronRight className="w-4 h-4 text-[#8FA6AB]" />
        </Link>
      </div>
    </section>
  );
}
