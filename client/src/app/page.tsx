'use client';

import React, { useState, useCallback, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { useSync } from '@/hooks/useSync';
import { useSocket } from '@/context/SocketContext';
import { Station, Direction, MetroLine } from 'agla-station-shared';
import { SelectionFlow } from '@/components/metro/SelectionFlow';
import { NowPlayingCard } from '@/components/metro/NowPlayingCard';
import { VisualMetroMap } from '@/components/metro/VisualMetroMap';
import { AudioGateModal } from '@/components/audio/AudioGateModal';
import { StationAdvanceToast } from '@/components/metro/StationAdvanceToast';
import { ReconnectingBanner } from '@/components/ui/ReconnectingBanner';
import { InstallPrompt } from '@/components/pwa/InstallPrompt';
import { ChatDrawer } from '@/components/chat/ChatDrawer';
import { ChatRequestModal } from '@/components/chat/ChatRequestModal';
import { useChat } from '@/hooks/useChat';
import { SponsorCard } from '@/components/sponsor/SponsorCard';
import {
  Home as HomeIcon,
  Compass,
  MessageSquare,
  User,
  Train,
  ArrowLeft,
  ChevronRight,
  Users,
  Shield,
  Music,
  MapPin,
} from 'lucide-react';
import { getLineTheme } from '@/lib/metroThemes';
import allLinesData from '@/data/lines.json';

const ALL_LINES = allLinesData as Record<string, MetroLine>;
type NavTab = 'home' | 'explore' | 'chat' | 'profile';

export default function Home() {
  const [rideConfig, setRideConfig] = useState<{
    lineId: string;
    direction: Direction;
    startStationId: string;
    destStationId: string;
    userName?: string;
  } | null>(null);

  const [navTab, setNavTab] = useState<NavTab>('home');
  const [isAudioUnlocked, setIsAudioUnlocked] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeView, setActiveView] = useState<'strip' | 'route'>('strip');
  const [toastStation, setToastStation] = useState<string | null>(null);
  const [showToast, setShowToast] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [arrivalDismissed, setArrivalDismissed] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [exploreFilter, setExploreFilter] = useState<'all' | 'music' | 'stations' | 'offers'>('all');
  const { socket } = useSocket();

  useEffect(() => {
    if (!socket) return;
    const handleErrorNotice = (payload: { message?: string }) => {
      if (payload?.message) {
        setServerError(payload.message);
        setRideConfig(null);
        setTimeout(() => setServerError(null), 6000);
      }
    };
    socket.on('error:notice', handleErrorNotice);
    return () => {
      socket.off('error:notice', handleErrorNotice);
    };
  }, [socket]);

  const {
    roomRiders,
    conversations,
    activeChatId,
    chatPartnerId,
    chatPartnerName,
    messages,
    incomingRequest,
    outgoingRequestTarget,
    errorNotice,
    sendRequest,
    acceptRequest,
    declineRequest,
    sendMessage,
    endChat,
    blockUser,
    reportUser,
    selectConversation,
  } = useChat();

  const activeLine = rideConfig ? ALL_LINES[rideConfig.lineId] || ALL_LINES['yellow'] : ALL_LINES['yellow'];
  const theme = getLineTheme(rideConfig?.lineId || 'yellow');

  const handleStationAdvance = useCallback((current: Station) => {
    setToastStation(current.name);
    setShowToast(true);
    setTimeout(() => setShowToast(false), 4000);
  }, []);

  const {
    currentStation,
    nextStation,
    track,
    stationIndex,
    listenersCount,
    stationCounts,
    currentSponsor,
    emitSponsorAction,
    computeTargetSeek,
    advanceStation,
    isConnected,
  } = useSync({
    lineId: rideConfig?.lineId || 'yellow',
    direction: rideConfig?.direction || 'up',
    startStationId: rideConfig?.startStationId || activeLine.stations[0].id,
    destStationId: rideConfig?.destStationId || activeLine.stations[activeLine.stations.length - 1].id,
    userName: rideConfig?.userName,
    onStationAdvance: handleStationAdvance,
  });

  const orderedStations = useMemo(() => {
    const list = [...activeLine.stations];
    if (rideConfig?.direction === 'down') {
      return list.reverse();
    }
    return list;
  }, [activeLine, rideConfig?.direction]);

  const destStation = useMemo(
    () => orderedStations.find((s) => s.id === rideConfig?.destStationId) || orderedStations[orderedStations.length - 1],
    [orderedStations, rideConfig?.destStationId]
  );

  const terminusName = orderedStations[orderedStations.length - 1]?.name || 'Terminus';

  return (
    <div className="min-h-screen bg-[#071112] text-[#E8F1F2] flex flex-col font-sans pb-20">
      <ReconnectingBanner isConnected={isConnected} />

      <StationAdvanceToast
        stationName={toastStation}
        isVisible={showToast}
        onDismiss={() => setShowToast(false)}
      />

      <AudioGateModal
        isOpen={rideConfig !== null && !isAudioUnlocked}
        onJoinRide={() => setIsAudioUnlocked(true)}
        lineHex={theme.hex}
        onLineHex={theme.onLine}
      />

      <ChatRequestModal
        request={incomingRequest}
        onAccept={acceptRequest}
        onDecline={declineRequest}
        accentColor={theme.hex}
        onLineColor={theme.onLine}
      />

      <ChatDrawer
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
        conversations={conversations}
        activeChatId={activeChatId}
        chatPartnerId={chatPartnerId}
        chatPartnerName={chatPartnerName}
        messages={messages}
        roomRiders={roomRiders}
        outgoingRequestTarget={outgoingRequestTarget}
        onSendRequest={sendRequest}
        onSendMessage={sendMessage}
        onEndChat={endChat}
        onBlockUser={() => blockUser(chatPartnerId ?? '')}
        onReportUser={(reason) => reportUser(chatPartnerId ?? '', reason)}
        onSelectConversation={selectConversation}
        accentColor={theme.hex}
        onLineColor={theme.onLine}
      />

      {(serverError || errorNotice) && (
        <div
          role="alert"
          className="fixed top-12 left-4 right-4 max-w-sm mx-auto z-50 bg-[#D0021B] text-white p-3 text-xs font-semibold shadow-xl text-center rounded-lg"
        >
          {serverError || errorNotice}
        </div>
      )}

      <InstallPrompt />

      <main className="flex-1 max-w-md w-full mx-auto px-4 pt-3 pb-4 flex flex-col gap-3">
        {/* Top Header */}
        <header className="flex items-center justify-between py-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0F2426] border border-[#1B3A3D] flex items-center justify-center">
              <Train className="w-5 h-5 text-[#18C99E]" />
            </div>
            <div>
              <h1 className="text-base font-extrabold tracking-tight font-brand leading-none text-white">
                agla<span className="text-[#18C99E]">Station</span>
              </h1>
              <p className="text-[11px] text-[#8BA3A6] mt-0.5">Your ride. Your soundtrack.</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 bg-[#0F2022] border border-[#1B3639] px-2.5 py-1.5 rounded-full">
              <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-[#18C99E]' : 'bg-[#D0021B]'}`} />
              <span className="text-[11px] text-[#A8C0C3] font-medium">{isConnected ? 'Live' : 'Offline'}</span>
            </div>
            <button
              onClick={() => setNavTab('profile')}
              aria-label="Profile"
              className="w-9 h-9 rounded-full bg-[#13282A] border border-[#1B3639] text-xs font-bold text-[#18C99E] flex items-center justify-center"
            >
              {(rideConfig?.userName?.[0] || 'R').toUpperCase()}
            </button>
          </div>
        </header>

        {/* TAB 1: HOME */}
        {navTab === 'home' && (
          <>
            {!rideConfig ? (
              <SelectionFlow
                onComplete={(config) => {
                  setArrivalDismissed(false);
                  setRideConfig(config);
                }}
              />
            ) : (
              <div className="flex flex-col gap-3">
                {/* Arrival Banner */}
                {currentStation?.id === rideConfig.destStationId && !arrivalDismissed && (
                  <div
                    role="status"
                    className="p-3.5 bg-[#0F2022] border border-[#18C99E]/50 rounded-2xl flex flex-col gap-2.5"
                  >
                    <div>
                      <p className="text-sm font-bold text-white">Arrived at {currentStation.name}</p>
                      <p className="text-xs text-[#8BA3A6]">This is your selected destination.</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setArrivalDismissed(true)}
                        className="min-h-[44px] flex-1 px-3 py-2 text-xs font-semibold border border-[#1B3639] bg-[#13282A] text-white rounded-xl"
                      >
                        Stay on train
                      </button>
                      <button
                        onClick={() => {
                          setArrivalDismissed(false);
                          setRideConfig(null);
                        }}
                        className="min-h-[44px] flex-1 px-3 py-2 text-xs font-bold rounded-xl bg-[#18C99E] text-[#071112]"
                      >
                        Leave train
                      </button>
                    </div>
                  </div>
                )}

                {/* Live Ride Hero Card */}
                <section className="rounded-2xl bg-[#0F2022] border border-[#1B3639] p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#132E2D] border border-[#18C99E]/30 text-[11px] font-semibold text-[#18C99E]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#18C99E]" />
                      LIVE RIDE
                    </span>
                    <button
                      onClick={() => setRideConfig(null)}
                      className="min-h-[36px] text-xs text-[#8BA3A6] hover:text-white flex items-center gap-1"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" /> Change line
                    </button>
                  </div>

                  <div>
                    <p className="text-xs text-[#8BA3A6]">Towards</p>
                    <h2 className="text-lg font-bold text-white leading-snug">{terminusName}</h2>
                  </div>

                  {/* Horizontal route progress */}
                  <div className="flex items-center gap-2 pt-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#18C99E] shrink-0" />
                    <div className="h-0.5 flex-1 bg-[#1B3639] relative overflow-hidden rounded">
                      <div
                        className="h-full bg-[#18C99E] transition-all duration-300"
                        style={{
                          width: `${Math.min(100, Math.round(((stationIndex + 1) / orderedStations.length) * 100))}%`,
                        }}
                      />
                    </div>
                    <span className="w-2.5 h-2.5 rounded-full border-2 border-[#18C99E] bg-[#0F2022] shrink-0" />
                  </div>
                  <div className="flex justify-between text-[11px] text-[#8BA3A6]">
                    <span className="truncate max-w-[45%]">{currentStation?.name || 'Boarding...'}</span>
                    <span className="truncate max-w-[45%] text-right">{destStation?.name}</span>
                  </div>
                </section>

                {/* Co-riders & Open Chat Card */}
                <section className="rounded-2xl bg-[#0F2022] border border-[#1B3639] p-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#13282A] flex items-center justify-center text-[#18C99E]">
                      <Users className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs text-[#8BA3A6]">On this ride</p>
                      <p className="text-base font-bold text-white tabular-nums">
                        {listenersCount} {listenersCount === 1 ? 'Co-rider' : 'Co-riders'}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setIsChatOpen(true)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#13282A] border border-[#18C99E]/40 text-xs font-semibold text-[#18C99E] flex items-center gap-1.5"
                  >
                    Open Chat <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </section>

                {/* View Switcher: Now Playing vs Live Track */}
                <div className="grid grid-cols-2 gap-1 p-1 bg-[#0F2022] border border-[#1B3639] rounded-xl text-xs font-semibold">
                  <button
                    onClick={() => setActiveView('strip')}
                    className="min-h-[40px] rounded-lg transition-colors"
                    style={{
                      backgroundColor: activeView === 'strip' ? '#18C99E' : 'transparent',
                      color: activeView === 'strip' ? '#071112' : '#8BA3A6',
                    }}
                  >
                    Player &amp; Strip
                  </button>
                  <button
                    onClick={() => setActiveView('route')}
                    className="min-h-[40px] rounded-lg flex items-center justify-center gap-1.5 transition-colors"
                    style={{
                      backgroundColor: activeView === 'route' ? '#18C99E' : 'transparent',
                      color: activeView === 'route' ? '#071112' : '#8BA3A6',
                    }}
                  >
                    <MapPin className="w-3.5 h-3.5" /> Live Track
                  </button>
                </div>

                {activeView === 'strip' ? (
                  <NowPlayingCard
                    lineId={rideConfig.lineId}
                    stations={orderedStations}
                    currentStation={currentStation}
                    nextStation={nextStation}
                    stationIndex={stationIndex}
                    stationCounts={stationCounts}
                    track={track}
                    listenersCount={listenersCount}
                    isPlaying={isPlaying}
                    isUnlocked={isAudioUnlocked}
                    computeTargetSeek={computeTargetSeek}
                    onAdvanceStation={advanceStation}
                    onPlayStateChange={setIsPlaying}
                    onOpenChat={() => setIsChatOpen(true)}
                    chatBadge={roomRiders.length}
                  />
                ) : (
                  <VisualMetroMap
                    lineId={rideConfig.lineId}
                    stations={orderedStations}
                    currentIndex={stationIndex}
                    direction={rideConfig.direction}
                    stationCounts={stationCounts}
                  />
                )}

                <SponsorCard sponsor={currentSponsor} accentColor="#18C99E" onAction={emitSponsorAction} />
              </div>
            )}
          </>
        )}

        {/* TAB 2: EXPLORE */}
        {navTab === 'explore' && (
          <section className="flex flex-col gap-3">
            <div>
              <h2 className="text-lg font-bold text-white">Explore</h2>
              <p className="text-xs text-[#8BA3A6]">Discover more on your metro ride</p>
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {(['all', 'music', 'stations', 'offers'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setExploreFilter(f)}
                  className="min-h-[36px] px-3.5 rounded-full text-xs font-semibold capitalize border transition-colors"
                  style={{
                    backgroundColor: exploreFilter === f ? '#18C99E' : '#0F2022',
                    color: exploreFilter === f ? '#071112' : '#A8C0C3',
                    borderColor: exploreFilter === f ? '#18C99E' : '#1B3639',
                  }}
                >
                  {f}
                </button>
              ))}
            </div>

            {(exploreFilter === 'all' || exploreFilter === 'music') && (
              <div className="rounded-2xl bg-[#0F2022] border border-[#1B3639] p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-[#18C99E] font-semibold">Line Soundtrack</p>
                  <p className="text-sm font-bold text-white mt-0.5">{activeLine.name}</p>
                  <p className="text-xs text-[#8BA3A6] mt-0.5">
                    {track ? `${track.title} — ${track.artist || 'Demo'}` : 'Board a line to sync music'}
                  </p>
                </div>
                <Music className="w-6 h-6 text-[#18C99E]" />
              </div>
            )}

            {(exploreFilter === 'all' || exploreFilter === 'stations') && (
              <div className="rounded-2xl bg-[#0F2022] border border-[#1B3639] p-4">
                <p className="text-xs font-semibold text-[#8BA3A6] mb-2">Current Station Info</p>
                <p className="text-sm font-bold text-white">{currentStation?.name || 'Not boarded'}</p>
                {currentStation?.hindi && <p className="text-xs text-[#A8C0C3]">{currentStation.hindi}</p>}
              </div>
            )}

            {(exploreFilter === 'all' || exploreFilter === 'offers') && (
              <SponsorCard sponsor={currentSponsor} accentColor="#18C99E" onAction={emitSponsorAction} />
            )}
          </section>
        )}

        {/* TAB 3: CHAT */}
        {navTab === 'chat' && (
          <section className="flex flex-col gap-3">
            <div>
              <h2 className="text-lg font-bold text-white">Chat</h2>
              <p className="text-xs text-[#8BA3A6]">Connect with fellow commuters</p>
            </div>
            <button
              onClick={() => setIsChatOpen(true)}
              className="w-full rounded-2xl bg-[#0F2022] border border-[#1B3639] p-4 flex items-center justify-between text-left"
            >
              <div>
                <p className="text-sm font-bold text-white">Chat anonymously</p>
                <p className="text-xs text-[#8BA3A6] mt-0.5">
                  {roomRiders.length} co-riders on this line • Opens only when accepted
                </p>
              </div>
              <ChevronRight className="w-5 h-5 text-[#18C99E]" />
            </button>
          </section>
        )}

        {/* TAB 4: PROFILE */}
        {navTab === 'profile' && (
          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-bold text-white">Profile &amp; Safety</h2>
            <div className="rounded-2xl bg-[#0F2022] border border-[#1B3639] p-4 flex flex-col gap-2 text-xs">
              <p className="text-[#8BA3A6]">
                Active line: <span className="text-white font-semibold">{rideConfig ? activeLine.name : 'None'}</span>
              </p>
              <Link
                href="/privacy"
                className="min-h-[44px] mt-2 px-3 py-2 rounded-xl bg-[#13282A] border border-[#1B3639] text-white font-semibold flex items-center justify-between"
              >
                <span className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-[#18C99E]" /> Privacy &amp; Safety
                </span>
                <ChevronRight className="w-4 h-4 text-[#8BA3A6]" />
              </Link>
            </div>
          </section>
        )}
      </main>

      {/* Bottom 4-Tab Navigation */}
      <nav
        aria-label="Primary navigation"
        className="fixed bottom-0 left-0 right-0 z-40 bg-[#071112]/95 border-t border-[#1B3639]"
      >
        <div className="max-w-md mx-auto grid grid-cols-4">
          {(
            [
              { id: 'home', label: 'Home', icon: HomeIcon },
              { id: 'explore', label: 'Explore', icon: Compass },
              { id: 'chat', label: 'Chat', icon: MessageSquare },
              { id: 'profile', label: 'Profile', icon: User },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = navTab === id;
            return (
              <button
                key={id}
                onClick={() => setNavTab(id)}
                className="min-h-[56px] flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors"
                style={{ color: active ? '#18C99E' : '#8BA3A6' }}
              >
                <Icon className="w-5 h-5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
