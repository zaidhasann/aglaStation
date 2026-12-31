'use client';

import React, { useEffect, useState, useRef } from 'react';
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
import { getStoredSpotifyToken, isSpotifyConfigured, startSpotifyLogin } from '@/lib/spotifyAuth';

interface SpotifyPlayerCardProps {
  selectedPlaylist?: SpotifyPlaylistConfig;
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

export function SpotifyPlayerCard({ selectedPlaylist }: SpotifyPlayerCardProps) {
  const playlist = selectedPlaylist || SPOTIFY_PLAYLISTS[0];
  const [token, setToken] = useState<string | null>(null);
  const [sdkReady, setSdkReady] = useState(false);
  const [fallbackReason, setFallbackReason] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(true);
  const [trackName, setTrackName] = useState(playlist.title);
  const [artistName, setArtistName] = useState(playlist.subtitle);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [liked, setLiked] = useState(false);
  const playerRef = useRef<any>(null);

  useEffect(() => {
    const stored = getStoredSpotifyToken();
    if (!stored || stored.expires_at <= Date.now()) {
      setFallbackReason('Connect Spotify Premium for full playback, or use the preview below.');
      return;
    }
    setToken(stored.access_token);
  }, []);

  useEffect(() => {
    if (!token) return;

    const initPlayer = () => {
      if (!window.Spotify) return;
      const player = new window.Spotify.Player({
        name: 'aglaStation Web Player',
        getOAuthToken: (cb: (t: string) => void) => cb(token),
        volume: 0.7,
      });

      player.addListener('ready', () => {
        setSdkReady(true);
        setFallbackReason(null);
      });

      player.addListener('account_error', () => {
        setFallbackReason('Spotify Premium is required for full playback. Showing official embed.');
      });

      player.addListener('initialization_error', () => {
        setFallbackReason('Browser does not support Spotify Web Playback SDK. Showing official embed.');
      });

      player.addListener('player_state_changed', (state: any) => {
        if (!state) return;
        setIsPaused(state.paused);
        const current = state.track_window?.current_track;
        if (current) {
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
  }, [token, playlist.title, playlist.subtitle]);

  const spotifyUrl = `https://open.spotify.com/playlist/${playlist.playlistId}`;

  return (
    <section className="agla-card p-4 flex flex-col gap-3">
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
            <button
              type="button"
              onClick={() => setLiked((v) => !v)}
              aria-label="Like track"
              className="p-1 text-[#8FA6AB] hover:text-[#14D3BC]"
            >
              <Heart className="w-4 h-4" fill={liked ? '#14D3BC' : 'none'} stroke={liked ? '#14D3BC' : 'currentColor'} />
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 mt-1.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#1DB954]">
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
              </svg>
              Playing on Spotify
            </span>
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
        <div className="flex items-center justify-between px-2 pt-1">
          <button type="button" aria-label="Shuffle" className="p-2 text-[#8FA6AB] hover:text-[#F2F7F8]">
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
            onClick={() => playerRef.current?.togglePlay?.()}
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
          <button type="button" aria-label="Repeat" className="p-2 text-[#8FA6AB] hover:text-[#F2F7F8]">
            <Repeat className="w-4 h-4" />
          </button>
        </div>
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
          {!token && isSpotifyConfigured() && (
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
