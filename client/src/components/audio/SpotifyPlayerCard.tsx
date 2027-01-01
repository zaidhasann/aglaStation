'use client';

import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  ExternalLink,
  Heart,
  Music,
  Pause,
  Play,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { SPOTIFY_PLAYLISTS, SpotifyPlaylistConfig } from '@/config/spotifyPlaylists';
import {
  getValidSpotifyToken,
  isSpotifyConfigured,
  startSpotifyLogin,
} from '@/lib/spotifyAuth';

interface SpotifyPlayerCardProps {
  selectedPlaylist: SpotifyPlaylistConfig;
  onSelectPlaylist?: (playlist: SpotifyPlaylistConfig) => void;
}

declare global {
  interface Window {
    onSpotifyWebPlaybackSDKReady?: () => void;
    Spotify?: {
      Player: new (opts: {
        name: string;
        getOAuthToken: (cb: (token: string) => void) => void;
        volume?: number;
      }) => any;
    };
  }
}

function formatTime(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function SpotifyPlayerCard({ selectedPlaylist, onSelectPlaylist }: SpotifyPlayerCardProps) {
  const playlist = selectedPlaylist || SPOTIFY_PLAYLISTS[0];
  const [hasToken, setHasToken] = useState(false);
  const [sdkReady, setSdkReady] = useState(false);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [fallbackReason, setFallbackReason] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(true);
  const [trackId, setTrackId] = useState<string | null>(null);
  const [trackName, setTrackName] = useState(playlist.title);
  const [artistName, setArtistName] = useState(playlist.subtitle);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [liked, setLiked] = useState(false);
  const [shuffleOn, setShuffleOn] = useState(false);
  const [repeatMode, setRepeatMode] = useState<0 | 1 | 2>(0); // 0=off, 1=context, 2=track
  const [positionMs, setPositionMs] = useState(0);
  const [durationMs, setDurationMs] = useState(0);
  const [hasStartedPlaylist, setHasStartedPlaylist] = useState(false);
  const playerRef = useRef<any>(null);

  useEffect(() => {
    getValidSpotifyToken().then((t) => {
      if (!t) {
        setHasToken(false);
        setFallbackReason('Connect Spotify Premium for full playback, or use the preview below.');
      } else {
        setHasToken(true);
        setFallbackReason(null);
      }
    });
  }, []);

  useEffect(() => {
    if (!hasToken) return;

    const initPlayer = () => {
      if (!window.Spotify) return;
      const player = new window.Spotify.Player({
        name: 'aglaStation Web Player',
        getOAuthToken: (cb: (t: string) => void) => {
          getValidSpotifyToken().then((t) => {
            if (t) cb(t);
            else setHasToken(false);
          });
        },
        volume: 0.7,
      });

      player.addListener('ready', async ({ device_id }: { device_id: string }) => {
        setDeviceId(device_id);
        setSdkReady(true);
        setFallbackReason(null);
        const t = await getValidSpotifyToken();
        if (t) {
          await fetch('https://api.spotify.com/v1/me/player', {
            method: 'PUT',
            headers: {
              Authorization: `Bearer ${t}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ device_ids: [device_id], play: false }),
          }).catch(() => {});
        }
      });

      player.addListener('account_error', () => {
        setSdkReady(false);
        setFallbackReason('Spotify Premium is required for full playback. Showing official embed.');
      });

      player.addListener('initialization_error', () => {
        setSdkReady(false);
        setFallbackReason('Browser does not support Spotify Web Playback SDK. Showing official embed.');
      });

      player.addListener('player_state_changed', (state: any) => {
        if (!state) return;
        setIsPaused(state.paused);
        setShuffleOn(Boolean(state.shuffle));
        setRepeatMode((state.repeat_mode as 0 | 1 | 2) || 0);
        setPositionMs(state.position || 0);
        setDurationMs(state.duration || 0);
        const current = state.track_window?.current_track;
        if (current) {
          setTrackId(current.id || null);
          setTrackName(current.name || playlist.title);
          setArtistName(current.artists?.map((a: any) => a.name).join(', ') || playlist.subtitle);
          setCoverUrl(current.album?.images?.[0]?.url || null);
        }
      });

      player.connect();
      playerRef.current = player;
    };

    if (window.Spotify) {
      initPlayer();
    } else {
      window.onSpotifyWebPlaybackSDKReady = initPlayer;
      const script = document.createElement('script');
      script.src = 'https://sdk.scdn.co/spotify-player.js';
      script.async = true;
      document.body.appendChild(script);
    }

    return () => {
      playerRef.current?.disconnect?.();
    };
  }, [hasToken, playlist.title, playlist.subtitle]);

  // Reset playlist started flag when user switches playlist
  useEffect(() => {
    setHasStartedPlaylist(false);
    setTrackName(playlist.title);
    setArtistName(playlist.subtitle);
  }, [playlist.id, playlist.title, playlist.subtitle]);

  // Tick elapsed time while playing
  useEffect(() => {
    if (isPaused || !sdkReady) return;
    const id = setInterval(() => {
      setPositionMs((prev) => Math.min(durationMs, prev + 1000));
    }, 1000);
    return () => clearInterval(id);
  }, [isPaused, sdkReady, durationMs]);

  // Check if current track is saved in user's library
  useEffect(() => {
    if (!trackId || !hasToken) return;
    getValidSpotifyToken().then((t) => {
      if (!t) return;
      fetch(`https://api.spotify.com/v1/me/tracks/contains?ids=${encodeURIComponent(trackId)}`, {
        headers: { Authorization: `Bearer ${t}` },
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((arr) => {
          if (Array.isArray(arr)) setLiked(Boolean(arr[0]));
        })
        .catch(() => {});
    });
  }, [trackId, hasToken]);

  const handlePlayPause = useCallback(async () => {
    if (!sdkReady || !deviceId) return;
    if (!hasStartedPlaylist) {
      const t = await getValidSpotifyToken();
      if (!t) return;
      await fetch(`https://api.spotify.com/v1/me/player/play?device_id=${encodeURIComponent(deviceId)}`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${t}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ context_uri: playlist.uri }),
      });
      setHasStartedPlaylist(true);
    } else {
      playerRef.current?.togglePlay?.();
    }
  }, [sdkReady, deviceId, hasStartedPlaylist, playlist.uri]);

  const handleToggleShuffle = async () => {
    const t = await getValidSpotifyToken();
    if (!t || !deviceId) return;
    const next = !shuffleOn;
    const res = await fetch(
      `https://api.spotify.com/v1/me/player/shuffle?state=${next}&device_id=${encodeURIComponent(deviceId)}`,
      { method: 'PUT', headers: { Authorization: `Bearer ${t}` } }
    );
    if (res.ok) setShuffleOn(next);
  };

  const handleToggleRepeat = async () => {
    const t = await getValidSpotifyToken();
    if (!t || !deviceId) return;
    const nextMode: 0 | 1 | 2 = repeatMode === 0 ? 1 : repeatMode === 1 ? 2 : 0;
    const stateStr = nextMode === 0 ? 'off' : nextMode === 1 ? 'context' : 'track';
    const res = await fetch(
      `https://api.spotify.com/v1/me/player/repeat?state=${stateStr}&device_id=${encodeURIComponent(deviceId)}`,
      { method: 'PUT', headers: { Authorization: `Bearer ${t}` } }
    );
    if (res.ok) setRepeatMode(nextMode);
  };

  const handleToggleLike = async () => {
    if (!trackId) return;
    const t = await getValidSpotifyToken();
    if (!t) return;
    const method = liked ? 'DELETE' : 'PUT';
    const res = await fetch(`https://api.spotify.com/v1/me/tracks?ids=${encodeURIComponent(trackId)}`, {
      method,
      headers: { Authorization: `Bearer ${t}` },
    });
    if (res.ok) setLiked(!liked);
  };

  const spotifyUrl = `https://open.spotify.com/playlist/${playlist.playlistId}`;
  const progressPct = durationMs > 0 ? Math.min(100, (positionMs / durationMs) * 100) : 0;

  return (
    <section className="agla-card p-4 flex flex-col gap-3">
      {/* Playlist selector pills */}
      {onSelectPlaylist && (
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {SPOTIFY_PLAYLISTS.map((pl) => (
            <button
              key={pl.id}
              type="button"
              onClick={() => onSelectPlaylist(pl)}
              className="px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 border transition-colors"
              style={{
                backgroundColor: pl.id === playlist.id ? '#14D3BC' : '#050D10',
                color: pl.id === playlist.id ? '#050D10' : '#8FA6AB',
                borderColor: pl.id === playlist.id ? '#14D3BC' : '#1E353B',
              }}
            >
              {pl.title}
            </button>
          ))}
        </div>
      )}

      <div className="flex items-center gap-3">
        <div className="w-16 h-16 rounded-xl bg-[#13262B] border border-[#1E353B] overflow-hidden flex items-center justify-center shrink-0">
          {coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={coverUrl} alt={trackName} className="w-full h-full object-cover" />
          ) : (
            <Music className="w-7 h-7 text-[#14D3BC]" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[#F2F7F8] truncate">{trackName}</h3>
              <p className="text-xs text-[#8FA6AB] truncate">{artistName}</p>
            </div>
            {sdkReady && trackId && (
              <button
                type="button"
                onClick={handleToggleLike}
                aria-label={liked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
                className="p-1 text-[#8FA6AB] hover:text-[#14D3BC]"
              >
                <Heart className="w-4 h-4" fill={liked ? '#14D3BC' : 'none'} stroke={liked ? '#14D3BC' : 'currentColor'} />
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 mt-1.5">
            {!isPaused && sdkReady ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#1DB954]">
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
                </svg>
                Playing on Spotify
              </span>
            ) : (
              <span className="text-[11px] text-[#8FA6AB]">Spotify</span>
            )}
            <a
              href={spotifyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] text-[#8FA6AB] hover:text-[#F2F7F8] inline-flex items-center gap-1"
            >
              Open <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </div>

      {sdkReady ? (
        <>
          <div className="flex flex-col gap-1">
            <input
              type="range"
              min={0}
              max={durationMs || 1}
              value={positionMs}
              onChange={(e) => {
                const ms = Number(e.target.value);
                setPositionMs(ms);
                playerRef.current?.seek?.(ms);
              }}
              aria-label="Seek track"
              className="w-full h-1 accent-[#14D3BC] bg-[#1E353B] rounded-full cursor-pointer"
              style={{
                background: `linear-gradient(to right, #14D3BC ${progressPct}%, #1E353B ${progressPct}%)`,
              }}
            />
            <div className="flex justify-between text-[10px] text-[#8FA6AB] tabular-nums">
              <span>{formatTime(positionMs)}</span>
              <span>{formatTime(durationMs)}</span>
            </div>
          </div>

          <div className="flex items-center justify-between px-2 pt-1">
            <button
              type="button"
              onClick={handleToggleShuffle}
              aria-label="Shuffle"
              aria-pressed={shuffleOn}
              className="p-2"
              style={{ color: shuffleOn ? '#14D3BC' : '#8FA6AB' }}
            >
              <Shuffle className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => playerRef.current?.previousTrack?.()}
              aria-label="Previous"
              className="p-2 text-[#F2F7F8]"
            >
              <SkipBack className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={handlePlayPause}
              aria-label={isPaused ? 'Play' : 'Pause'}
              className="w-11 h-11 rounded-full bg-[#14D3BC] text-[#050D10] flex items-center justify-center"
            >
              {isPaused ? <Play className="w-5 h-5 ml-0.5" /> : <Pause className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => playerRef.current?.nextTrack?.()}
              aria-label="Next"
              className="p-2 text-[#F2F7F8]"
            >
              <SkipForward className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={handleToggleRepeat}
              aria-label="Repeat"
              aria-pressed={repeatMode > 0}
              className="p-2 relative"
              style={{ color: repeatMode > 0 ? '#14D3BC' : '#8FA6AB' }}
            >
              <Repeat className="w-4 h-4" />
              {repeatMode === 2 && (
                <span className="absolute top-1 right-1 text-[8px] font-bold text-[#14D3BC]">1</span>
              )}
            </button>
          </div>
        </>
      ) : (
        <div className="flex flex-col gap-2">
          {fallbackReason && <p className="text-[11px] text-[#8FA6AB]">{fallbackReason}</p>}
          <iframe
            title={`Spotify ${playlist.title}`}
            src={`https://open.spotify.com/embed/playlist/${playlist.playlistId}?utm_source=generator&theme=0`}
            width="100%"
            height="152"
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
            loading="lazy"
            className="rounded-xl border border-[#1E353B]"
          />
          {!hasToken && isSpotifyConfigured() && (
            <button
              type="button"
              onClick={() => startSpotifyLogin()}
              className="tap-target w-full px-4 py-2 rounded-full bg-[#1DB954] text-[#050D10] text-xs font-bold"
            >
              Connect Spotify Premium
            </button>
          )}
        </div>
      )}
    </section>
  );
}
