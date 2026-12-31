'use client';

import React, { useMemo, useState } from 'react';
import { MetroLine, Sponsor, Station, Track } from 'agla-station-shared';
import { SPOTIFY_PLAYLISTS, SpotifyPlaylistConfig } from '@/config/spotifyPlaylists';
import { SponsorCard } from '@/components/sponsor/SponsorCard';
import { ChevronRight, MapPin, Search, X } from 'lucide-react';
import allLinesData from '@/data/lines.json';

const ALL_LINES = allLinesData as Record<string, MetroLine>;

interface ExploreTabProps {
  activeLine: MetroLine;
  currentStation: Station | null;
  track: Track | null;
  currentSponsor: Sponsor | null;
  onSponsorAction: (sponsorId: string, stationId: string, action: 'impression' | 'dismiss' | 'tap') => void;
  onSelectPlaylist?: (playlist: SpotifyPlaylistConfig) => void;
}

export function ExploreTab({
  activeLine,
  currentStation,
  currentSponsor,
  onSponsorAction,
  onSelectPlaylist,
}: ExploreTabProps) {
  const [filter, setFilter] = useState<'all' | 'music' | 'stations' | 'offers' | 'more'>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [seeAllSection, setSeeAllSection] = useState<'playlists' | 'offers' | 'stations' | null>(null);

  // Derive interchange lines for currentStation from lines.json
  const interchanges = useMemo(() => {
    if (!currentStation) return [];
    const lines: string[] = [];
    for (const line of Object.values(ALL_LINES)) {
      if (line.stations.some((s) => s.id === currentStation.id || s.name === currentStation.name)) {
        lines.push(line.name);
      }
    }
    return lines;
  }, [currentStation]);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return { playlists: [], stations: [] };
    const playlists = SPOTIFY_PLAYLISTS.filter(
      (p) => p.title.toLowerCase().includes(q) || p.subtitle.toLowerCase().includes(q)
    );
    const stations = activeLine.stations.filter(
      (s) => s.name.toLowerCase().includes(q) || (s.hindi && s.hindi.includes(q))
    );
    return { playlists, stations: stations.slice(0, 8) };
  }, [query, activeLine.stations]);

  return (
    <section className="flex flex-col gap-3">
      {/* Header with Search */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-[#F2F7F8]">Explore</h2>
          <p className="text-xs text-[#8FA6AB]">Discover more on your metro ride</p>
        </div>
        <button
          type="button"
          onClick={() => setSearchOpen((v) => !v)}
          aria-label="Search stations and playlists"
          className="tap-target w-10 h-10 rounded-full bg-[#0E1C21] border border-[#1E353B] flex items-center justify-center text-[#F2F7F8]"
        >
          {searchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
        </button>
      </div>

      {searchOpen && (
        <div className="agla-card p-3 flex flex-col gap-2">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search stations or playlists..."
            className="w-full bg-[#050D10] border border-[#1E353B] rounded-full px-3.5 py-2 text-xs text-[#F2F7F8] placeholder-[#8FA6AB]"
          />
          {query.trim() && (
            <div className="flex flex-col gap-1.5 text-xs">
              {searchResults.playlists.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectPlaylist?.(p)}
                  className="text-left px-2 py-1.5 rounded-lg hover:bg-[#13262B] text-[#F2F7F8]"
                >
                  Playlist: {p.title}
                </button>
              ))}
              {searchResults.stations.map((s) => (
                <div key={s.id} className="px-2 py-1.5 text-[#8FA6AB]">
                  Station: <span className="text-[#F2F7F8]">{s.name}</span>
                </div>
              ))}
              {searchResults.playlists.length === 0 && searchResults.stations.length === 0 && (
                <p className="text-[#8FA6AB] px-2 py-1">No matching stations or playlists.</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Filter pills */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {(['all', 'music', 'stations', 'offers', 'more'] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className="min-h-[36px] px-3.5 rounded-full text-xs font-semibold capitalize border transition-colors shrink-0"
            style={{
              backgroundColor: filter === f ? '#14D3BC' : '#0E1C21',
              color: filter === f ? '#050D10' : '#8FA6AB',
              borderColor: filter === f ? '#14D3BC' : '#1E353B',
            }}
          >
            {f}
          </button>
        ))}
      </div>

      {/* Hero Banner */}
      {(filter === 'all' || filter === 'music') && (
        <div
          className="agla-card p-4 flex items-center justify-between gap-3"
          style={{
            background: 'linear-gradient(135deg, #0E1C21 0%, #13262B 60%, rgba(20,211,188,0.18) 100%)',
          }}
        >
          <div className="flex flex-col gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#F2F7F8] leading-snug">
                Curated Playlists for Your Metro Ride
              </h3>
              <p className="text-xs text-[#8FA6AB] mt-0.5">Groove on the go</p>
            </div>
            <button
              type="button"
              onClick={() => onSelectPlaylist?.(SPOTIFY_PLAYLISTS[0])}
              className="self-start min-h-[36px] px-3.5 py-1.5 rounded-full bg-[#14D3BC] text-[#050D10] text-xs font-bold inline-flex items-center gap-1"
            >
              Listen Now <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="w-20 h-20 rounded-2xl overflow-hidden bg-[#050D10]/60 border border-[#1E353B] shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/explore-headphones.webp"
              alt="Curated playlists"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      )}

      {/* Popular Playlists */}
      {(filter === 'all' || filter === 'music') && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#F2F7F8]">Popular Playlists</h3>
            <button
              type="button"
              onClick={() => setSeeAllSection('playlists')}
              className="text-xs text-[#14D3BC] font-semibold inline-flex items-center gap-0.5"
            >
              See all <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex gap-2.5 overflow-x-auto pb-1">
            {SPOTIFY_PLAYLISTS.map((pl) => (
              <button
                key={pl.id}
                type="button"
                onClick={() => onSelectPlaylist?.(pl)}
                className="agla-card p-3 w-32 shrink-0 text-left flex flex-col gap-2"
              >
                <div className="w-full h-20 rounded-xl bg-[#13262B] border border-[#1E353B] overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/images/playlist-${pl.id}.webp`}
                    alt={pl.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <p className="text-xs font-bold text-[#F2F7F8] truncate">{pl.title}</p>
                  <p className="text-[11px] text-[#8FA6AB] truncate">{pl.subtitle}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Metro Deals & Offers */}
      {(filter === 'all' || filter === 'offers') && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#F2F7F8]">Metro Deals &amp; Offers</h3>
            <button
              type="button"
              onClick={() => setSeeAllSection('offers')}
              className="text-xs text-[#14D3BC] font-semibold inline-flex items-center gap-0.5"
            >
              See all <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {currentSponsor ? (
            <SponsorCard sponsor={currentSponsor} accentColor="#14D3BC" onAction={onSponsorAction} />
          ) : (
            <div className="agla-card p-3.5 text-xs text-[#8FA6AB]">
              Demo offer: No active station offers right now.
            </div>
          )}
        </div>
      )}

      {/* Station Info */}
      {(filter === 'all' || filter === 'stations' || filter === 'more') && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#F2F7F8]">Station Info</h3>
            <button
              type="button"
              onClick={() => setSeeAllSection('stations')}
              className="text-xs text-[#14D3BC] font-semibold inline-flex items-center gap-0.5"
            >
              See all <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="agla-card p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#13262B] flex items-center justify-center text-[#14D3BC] shrink-0">
                <MapPin className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#F2F7F8] truncate">
                  {currentStation?.name || activeLine.stations[0]?.name}
                </p>
                <p className="text-[11px] text-[#8FA6AB] truncate">
                  {interchanges.length > 0 ? `Interchange: ${interchanges.join(', ')}` : activeLine.name}
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#8FA6AB] shrink-0" />
          </div>
        </div>
      )}

      {/* See All Modal */}
      {seeAllSection && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-end justify-center" role="dialog" aria-modal="true">
          <div className="w-full max-w-[390px] bg-[#0E1C21] border-t border-[#1E353B] rounded-t-2xl p-4 max-h-[75vh] overflow-y-auto flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#F2F7F8] capitalize">{seeAllSection}</h3>
              <button
                type="button"
                onClick={() => setSeeAllSection(null)}
                aria-label="Close"
                className="tap-target flex items-center justify-center text-[#8FA6AB]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {seeAllSection === 'playlists' &&
              SPOTIFY_PLAYLISTS.map((pl) => (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => {
                    onSelectPlaylist?.(pl);
                    setSeeAllSection(null);
                  }}
                  className="agla-card p-3 text-left flex items-center justify-between"
                >
                  <div>
                    <p className="text-sm font-bold text-[#F2F7F8]">{pl.title}</p>
                    <p className="text-xs text-[#8FA6AB]">{pl.subtitle}</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#14D3BC]" />
                </button>
              ))}

            {seeAllSection === 'stations' &&
              activeLine.stations.map((s) => (
                <div key={s.id} className="agla-card p-3 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-bold text-[#F2F7F8]">{s.name}</p>
                    {s.hindi && <p className="text-xs text-[#8FA6AB] font-devanagari">{s.hindi}</p>}
                  </div>
                </div>
              ))}

            {seeAllSection === 'offers' && (
              <SponsorCard sponsor={currentSponsor} accentColor="#14D3BC" onAction={onSponsorAction} />
            )}
          </div>
        </div>
      )}
    </section>
  );
}
