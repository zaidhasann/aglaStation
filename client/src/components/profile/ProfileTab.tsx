'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { Camera, Check, ChevronRight, Shuffle, Shield, Sparkles, UserX } from 'lucide-react';
import { SOCKET_EVENTS } from 'agla-station-shared';
import { useSocket } from '@/context/SocketContext';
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

const AVATAR_PRESETS = [
  { id: 'teal-pulse', label: 'Metro Pulse', bg: 'from-[#14D3BC] to-[#0E6B63]', ring: 'animate-pulse' },
  { id: 'amber-glow', label: 'Yellow Line', bg: 'from-[#F59E0B] to-[#B45309]', ring: 'animate-bounce' },
  { id: 'violet-wave', label: 'Violet Vibe', bg: 'from-[#8B5CF6] to-[#5B21B6]', ring: 'animate-pulse' },
  { id: 'blue-spark', label: 'Blue Spark', bg: 'from-[#3B82F6] to-[#1D4ED8]', ring: 'animate-pulse' },
  { id: 'pink-bloom', label: 'Pink Bloom', bg: 'from-[#EC4899] to-[#9D174D]', ring: 'animate-bounce' },
  { id: 'emerald-zen', label: 'Green Zen', bg: 'from-[#10B981] to-[#047857]', ring: 'animate-pulse' },
];

const FUN_HANDLES = ['MetroOwl', 'RajivRunner', 'YamunaWave', 'HauzKhasVibe', 'ChandniChiller', 'CyberRider'];
const RIDE_MOODS = ['Chill', 'Focus', 'Upbeat', 'Silent'] as const;

export function ProfileTab({ activeLineName, nickname }: ProfileTabProps) {
  const { socket } = useSocket();
  const [spotifyConnected, setSpotifyConnected] = useState(false);
  const [displayName, setDisplayName] = useState(nickname || 'Anonymous Rider');
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(displayName);
  const [selectedPreset, setSelectedPreset] = useState<string>('teal-pulse');
  const [customPhoto, setCustomPhoto] = useState<string | null>(null);
  const [mood, setMood] = useState<typeof RIDE_MOODS[number]>('Chill');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const token = getStoredSpotifyToken();
    setSpotifyConnected(Boolean(token && token.expires_at > Date.now()));
    try {
      const savedName = localStorage.getItem('agla_nickname');
      const savedPreset = localStorage.getItem('agla_avatar_preset');
      const savedPhoto = localStorage.getItem('agla_avatar_photo');
      const savedMood = localStorage.getItem('agla_ride_mood') as typeof RIDE_MOODS[number] | null;
      if (savedName) {
        setDisplayName(savedName);
        setNameInput(savedName);
      }
      if (savedPreset) setSelectedPreset(savedPreset);
      if (savedPhoto) setCustomPhoto(savedPhoto);
      if (savedMood && RIDE_MOODS.includes(savedMood)) setMood(savedMood);
    } catch {
      // ignore storage errors
    }
  }, []);

  const saveName = (newName: string) => {
    const clean = newName.trim().slice(0, 24);
    if (clean.length < 2) return;
    setDisplayName(clean);
    setNameInput(clean);
    setEditingName(false);
    try {
      localStorage.setItem('agla_nickname', clean);
    } catch {
      // ignore
    }
    socket?.emit(SOCKET_EVENTS.PROFILE_SET_NAME, { name: clean });
  };

  const handleRandomize = () => {
    const nextPreset = AVATAR_PRESETS[Math.floor(Math.random() * AVATAR_PRESETS.length)].id;
    const nextHandle = `${FUN_HANDLES[Math.floor(Math.random() * FUN_HANDLES.length)]}${Math.floor(10 + Math.random() * 89)}`;
    setCustomPhoto(null);
    setSelectedPreset(nextPreset);
    try {
      localStorage.removeItem('agla_avatar_photo');
      localStorage.setItem('agla_avatar_preset', nextPreset);
    } catch {
      // ignore
    }
    saveName(nextHandle);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : null;
      if (result) {
        setCustomPhoto(result);
        try {
          localStorage.setItem('agla_avatar_photo', result);
        } catch {
          // ignore if too large
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDisconnect = () => {
    disconnectSpotify();
    setSpotifyConnected(false);
  };

  const activePreset = AVATAR_PRESETS.find((p) => p.id === selectedPreset) || AVATAR_PRESETS[0];
  const initial = displayName.slice(0, 1).toUpperCase();

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-[#F2F7F8]">Profile &amp; Safety</h2>
        <button
          type="button"
          onClick={handleRandomize}
          className="min-h-[36px] px-3 py-1 rounded-full bg-[#0E1C21] border border-[#1E353B] text-xs font-semibold text-[#14D3BC] inline-flex items-center gap-1.5"
        >
          <Shuffle className="w-3.5 h-3.5" /> Randomize
        </button>
      </div>

      {/* Nickname & Avatar Card */}
      <div className="agla-card p-4 flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <div className="relative shrink-0">
            {customPhoto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={customPhoto}
                alt={displayName}
                className="w-14 h-14 rounded-full object-cover border-2 border-[#14D3BC]"
              />
            ) : (
              <div
                className={`w-14 h-14 rounded-full bg-gradient-to-br ${activePreset.bg} ${activePreset.ring} border-2 border-[#14D3BC]/60 text-lg font-extrabold text-white flex items-center justify-center`}
              >
                {initial}
              </div>
            )}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Upload profile photo"
              className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[#0E1C21] border border-[#1E353B] flex items-center justify-center text-[#14D3BC]"
            >
              <Camera className="w-3.5 h-3.5" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              className="hidden"
            />
          </div>

          <div className="min-w-0 flex-1">
            {editingName ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  maxLength={24}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="w-full bg-[#050D10] border border-[#1E353B] rounded-full px-3 py-1.5 text-xs text-[#F2F7F8]"
                />
                <button
                  type="button"
                  onClick={() => saveName(nameInput)}
                  aria-label="Save nickname"
                  className="w-8 h-8 rounded-full bg-[#14D3BC] text-[#050D10] flex items-center justify-center shrink-0"
                >
                  <Check className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setEditingName(true)}
                className="text-left group"
              >
                <p className="text-sm font-bold text-[#F2F7F8] truncate group-hover:text-[#14D3BC]">
                  {displayName}
                </p>
                <p className="text-[11px] text-[#8FA6AB]">Tap to edit nickname</p>
              </button>
            )}
            <p className="text-xs text-[#8FA6AB] truncate mt-0.5">
              Active line: {activeLineName || 'Not boarded'} • {mood}
            </p>
          </div>
        </div>

        {/* Animated Avatar Presets */}
        <div className="flex items-center gap-2 overflow-x-auto pt-1">
          {AVATAR_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setCustomPhoto(null);
                setSelectedPreset(p.id);
                try {
                  localStorage.removeItem('agla_avatar_photo');
                  localStorage.setItem('agla_avatar_preset', p.id);
                } catch {
                  // ignore
                }
              }}
              aria-label={p.label}
              className={`w-9 h-9 rounded-full bg-gradient-to-br ${p.bg} shrink-0 border-2 ${
                !customPhoto && selectedPreset === p.id ? 'border-white scale-105' : 'border-transparent opacity-75'
              }`}
            />
          ))}
        </div>

        {/* Ride Mood */}
        <div className="flex items-center gap-1.5 flex-wrap pt-1">
          <span className="text-[11px] text-[#8FA6AB] inline-flex items-center gap-1 mr-1">
            <Sparkles className="w-3 h-3 text-[#14D3BC]" /> Vibe:
          </span>
          {RIDE_MOODS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setMood(m);
                try {
                  localStorage.setItem('agla_ride_mood', m);
                } catch {
                  // ignore
                }
              }}
              className="px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors"
              style={{
                backgroundColor: mood === m ? '#14D3BC' : '#050D10',
                color: mood === m ? '#050D10' : '#8FA6AB',
                borderColor: mood === m ? '#14D3BC' : '#1E353B',
              }}
            >
              {m}
            </button>
          ))}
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
