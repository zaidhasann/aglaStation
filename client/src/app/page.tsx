'use client';

import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { useSync } from '@/hooks/useSync';
import { useSocket } from '@/context/SocketContext';
import { Station, Direction, MetroLine } from 'agla-station-shared';
import { StationAdvanceToast } from '@/components/metro/StationAdvanceToast';
import { ReconnectingBanner } from '@/components/ui/ReconnectingBanner';
import { InstallPrompt } from '@/components/pwa/InstallPrompt';
import { ChatDrawer } from '@/components/chat/ChatDrawer';
import { ChatRequestModal } from '@/components/chat/ChatRequestModal';
import { useChat } from '@/hooks/useChat';
import { BottomNav, NavTab } from '@/components/layout/BottomNav';
import { HomeTab } from '@/components/home/HomeTab';
import { ExploreTab } from '@/components/explore/ExploreTab';
import { ChatTab } from '@/components/chat/ChatTab';
import { ProfileTab } from '@/components/profile/ProfileTab';
import { SPOTIFY_PLAYLISTS, SpotifyPlaylistConfig } from '@/config/spotifyPlaylists';
import { Train, Bell } from 'lucide-react';
import { getLineTheme } from '@/lib/metroThemes';
import allLinesData from '@/data/lines.json';

const ALL_LINES = allLinesData as Record<string, MetroLine>;

export default function Home() {
  const [rideConfig, setRideConfig] = useState<{
    lineId: string;
    direction: Direction;
    startStationId: string;
    destStationId: string;
    userName?: string;
  } | null>(null);

  const [navTab, setNavTab] = useState<NavTab>('home');
  const [selectedPlaylist, setSelectedPlaylist] = useState<SpotifyPlaylistConfig>(SPOTIFY_PLAYLISTS[0]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeView, setActiveView] = useState<'strip' | 'route'>('strip');
  const [toastStation, setToastStation] = useState<string | null>(null);
  const [showToast, setShowToast] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [arrivalDismissed, setArrivalDismissed] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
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
    roomState,
    currentStation,
    nextStation,
    track,
    stationIndex,
    secondsToNext,
    listenersCount,
    stationCounts,
    currentSponsor,
    emitSponsorAction,
    computeTargetSeek,
    correctPosition,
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

  const unreadChatCount = useMemo(
    () => conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0),
    [conversations]
  );

  return (
    <div className="min-h-screen bg-[#050D10] text-[#F2F7F8] flex flex-col font-sans pb-24">
      <ReconnectingBanner isConnected={isConnected} />

      <StationAdvanceToast
        stationName={toastStation}
        isVisible={showToast}
        onDismiss={() => setShowToast(false)}
      />

      <ChatRequestModal
        request={incomingRequest}
        onAccept={acceptRequest}
        onDecline={declineRequest}
        accentColor="#14D3BC"
        onLineColor="#050D10"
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
        accentColor="#14D3BC"
        onLineColor="#050D10"
      />

      {(serverError || errorNotice) && (
        <div
          role="alert"
          className="fixed top-12 left-4 right-4 max-w-sm mx-auto z-50 bg-[#FF3B3B] text-white p-3 text-xs font-semibold shadow-xl text-center rounded-2xl"
        >
          {serverError || errorNotice}
        </div>
      )}

      <InstallPrompt />

      <main className="flex-1 max-w-[390px] w-full mx-auto px-4 pt-3 pb-4 flex flex-col gap-3">
        <header className="flex items-center justify-between py-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0E1C21] border border-[#1E353B] flex items-center justify-center">
              <Train className="w-5 h-5 text-[#14D3BC]" />
            </div>
            <div>
              <h1 className="text-base font-extrabold tracking-tight leading-none text-[#F2F7F8]">
                agla<span className="text-[#14D3BC]">Station</span>
              </h1>
              <p className="text-[11px] text-[#8FA6AB] mt-0.5">Your ride. Your soundtrack.</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setNavTab('chat')}
              aria-label="Notifications"
              className="relative w-9 h-9 rounded-full bg-[#0E1C21] border border-[#1E353B] flex items-center justify-center text-[#F2F7F8]"
            >
              <Bell className="w-4 h-4" />
              {unreadChatCount > 0 && (
                <span className="absolute top-1.5 right-2 w-2 h-2 rounded-full bg-[#FF3B3B]" />
              )}
            </button>
            <button
              onClick={() => setNavTab('profile')}
              aria-label="Profile"
              className="w-9 h-9 rounded-full bg-[#13262B] border border-[#1E353B] text-xs font-bold text-[#14D3BC] flex items-center justify-center"
            >
              {(rideConfig?.userName?.[0] || 'R').toUpperCase()}
            </button>
          </div>
        </header>

        {navTab === 'home' && (
          <HomeTab
            rideConfig={rideConfig}
            onStartRide={(config) => {
              setArrivalDismissed(false);
              setRideConfig(config);
            }}
            onLeaveRide={() => {
              setArrivalDismissed(false);
              setRideConfig(null);
            }}
            activeLine={activeLine}
            orderedStations={orderedStations}
            currentStation={currentStation}
            nextStation={nextStation}
            destStation={destStation}
            stationIndex={stationIndex}
            secondsToNext={secondsToNext}
            startedAt={roomState?.startedAt || Date.now()}
            interstationSec={roomState?.interstationSec || 120}
            listenersCount={listenersCount}
            roomRiders={roomRiders}
            stationCounts={stationCounts}
            track={track}
            selectedPlaylist={selectedPlaylist}
            onSelectPlaylist={setSelectedPlaylist}
            currentSponsor={currentSponsor}
            isPlaying={isPlaying}
            isAudioUnlocked={true}
            arrivalDismissed={arrivalDismissed}
            onDismissArrival={() => setArrivalDismissed(true)}
            activeView={activeView}
            onChangeView={setActiveView}
            computeTargetSeek={computeTargetSeek}
            onCorrectPosition={correctPosition}
            onPlayStateChange={setIsPlaying}
            onOpenChat={() => setIsChatOpen(true)}
            onSponsorAction={emitSponsorAction}
            roomRidersCount={roomRiders.length}
          />
        )}

        {navTab === 'explore' && (
          <ExploreTab
            activeLine={activeLine}
            currentStation={currentStation}
            track={track}
            currentSponsor={currentSponsor}
            onSponsorAction={emitSponsorAction}
            onSelectPlaylist={(pl) => {
              setSelectedPlaylist(pl);
              setNavTab('home');
            }}
          />
        )}

        {navTab === 'chat' && (
          <ChatTab
            roomRiders={roomRiders}
            conversations={conversations}
            activeChatId={activeChatId}
            chatPartnerId={chatPartnerId}
            chatPartnerName={chatPartnerName}
            messages={messages}
            outgoingRequestTarget={outgoingRequestTarget}
            onSelectConversation={selectConversation}
            onSendRequest={sendRequest}
            onSendMessage={sendMessage}
            onEndChat={endChat}
            onBlockUser={() => blockUser(chatPartnerId ?? '')}
            onReportUser={(reason) => reportUser(chatPartnerId ?? '', reason)}
          />
        )}

        {navTab === 'profile' && (
          <ProfileTab activeLineName={rideConfig ? activeLine.name : null} />
        )}
      </main>

      <BottomNav activeTab={navTab} onSelect={setNavTab} unreadChatCount={unreadChatCount} />
    </div>
  );
}
