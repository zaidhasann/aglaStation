'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useSocket } from '../context/SocketContext';
import {
  SOCKET_EVENTS,
  RoomStatePayload,
  RoomResyncPayload,
  PresenceUpdatePayload,
  Track,
  Station,
  Direction,
  Sponsor,
  MetroLine,
  computeRiderPosition,
} from 'agla-station-shared';
import allLinesData from '@/data/lines.json';

const ALL_LINES = allLinesData as Record<string, MetroLine>;
const POSITION_STORAGE_KEY = 'agla_rider_position';

export interface UseSyncOptions {
  lineId: string;
  direction: Direction;
  startStationId: string;
  destStationId: string;
  userName?: string;
  onStationAdvance?: (current: Station, next: Station | null) => void;
  onDestinationReached?: (destStation: Station) => void;
}

export function useSync(options: UseSyncOptions) {
  const { socket, isConnected, getServerNow } = useSocket();
  const [roomState, setRoomState] = useState<RoomStatePayload | null>(null);
  const [currentStation, setCurrentStation] = useState<Station | null>(null);
  const [nextStation, setNextStation] = useState<Station | null>(null);
  const [track, setTrack] = useState<Track | null>(null);
  const [stationIndex, setStationIndex] = useState<number>(0);
  const [secondsToNext, setSecondsToNext] = useState<number>(120);
  const [interstationSec, setInterstationSec] = useState<number>(120);
  const [listenersCount, setListenersCount] = useState<number>(1);
  const [stationCounts, setStationCounts] = useState<Record<string, number>>({});
  const [hasJoined, setHasJoined] = useState(false);
  const [isDestinationReached, setIsDestinationReached] = useState(false);
  const [currentSponsor, setCurrentSponsor] = useState<Sponsor | null>(null);

  // Reference to track epoch startedAt to avoid stale state in timers
  const startedAtRef = useRef<number>(0);
  const trackRef = useRef<Track | null>(null);

  // Calculate target seek position in seconds based on server epoch & track offsets
  const computeTargetSeek = useCallback((): number => {
    if (!startedAtRef.current) return 0;
    const serverNow = getServerNow();
    const elapsedSec = Math.max(0, (serverNow - startedAtRef.current) / 1000);
    const startOffset = trackRef.current?.startOffsetSec || 0;
    const playWindow = trackRef.current?.playSec || trackRef.current?.durationSec || 120;

    // Loop cleanly within segment if track is shorter than interstation interval
    return startOffset + (elapsedSec % playWindow);
  }, [getServerNow]);

  const { destStationId, onDestinationReached, onStationAdvance } = options;

  const orderedStations = useMemo(() => {
    const line = ALL_LINES[options.lineId] || ALL_LINES['yellow'];
    const list = [...line.stations];
    return options.direction === 'down' ? list.reverse() : list;
  }, [options.lineId, options.direction]);

  const initialStartIndex = useMemo(() => {
    const idx = orderedStations.findIndex((s) => s.id === options.startStationId);
    return idx >= 0 ? idx : 0;
  }, [orderedStations, options.startStationId]);

  const destIndex = useMemo(() => {
    const idx = orderedStations.findIndex((s) => s.id === destStationId);
    return idx >= 0 ? idx : orderedStations.length - 1;
  }, [orderedStations, destStationId]);

  const [riderStartIndex, setRiderStartIndex] = useState<number>(initialStartIndex);
  const [riderStartedAt, setRiderStartedAt] = useState<number>(() => Date.now());
  const prevIndexRef = useRef<number>(initialStartIndex);

  // Restore saved startIndex and startedAt on reload for the same ride
  useEffect(() => {
    try {
      const raw = localStorage.getItem(POSITION_STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (
          saved.lineId === options.lineId &&
          saved.direction === options.direction &&
          saved.destStationId === destStationId &&
          typeof saved.startIndex === 'number' &&
          typeof saved.startedAt === 'number'
        ) {
          setRiderStartIndex(saved.startIndex);
          setRiderStartedAt(saved.startedAt);
          prevIndexRef.current = saved.startIndex;
          return;
        }
      }
    } catch {
      // ignore storage errors
    }
    const now = Date.now();
    setRiderStartIndex(initialStartIndex);
    setRiderStartedAt(now);
    prevIndexRef.current = initialStartIndex;
    try {
      localStorage.setItem(
        POSITION_STORAGE_KEY,
        JSON.stringify({
          lineId: options.lineId,
          direction: options.direction,
          destStationId,
          startIndex: initialStartIndex,
          startedAt: now,
        })
      );
    } catch {
      // ignore
    }
  }, [options.lineId, options.direction, destStationId, initialStartIndex]);

  const correctPosition = useCallback(
    (newStartIndex: number) => {
      const now = Date.now();
      setRiderStartIndex(newStartIndex);
      setRiderStartedAt(now);
      try {
        localStorage.setItem(
          POSITION_STORAGE_KEY,
          JSON.stringify({
            lineId: options.lineId,
            direction: options.direction,
            destStationId,
            startIndex: newStartIndex,
            startedAt: now,
          })
        );
      } catch {
        // ignore
      }
    },
    [options.lineId, options.direction, destStationId]
  );

  // Check destination arrival
  const checkDestination = useCallback(
    (station: Station | null) => {
      if (!station || !destStationId) return;
      if (station.id === destStationId) {
        setIsDestinationReached(true);
        if (onDestinationReached) {
          onDestinationReached(station);
        }
      }
    },
    [destStationId, onDestinationReached]
  );

  // Derive currentStation, nextStation, stationIndex, secondsToNext from computeRiderPosition
  useEffect(() => {
    const updatePosition = () => {
      const pos = computeRiderPosition({
        orderedStations,
        startIndex: riderStartIndex,
        destIndex,
        startedAt: riderStartedAt,
        now: Date.now(),
      });
      setStationIndex(pos.currentIndex);
      setCurrentStation(pos.currentStation);
      setNextStation(pos.nextStation);
      setSecondsToNext(pos.secondsToNext);

      if (pos.currentIndex !== prevIndexRef.current && pos.currentStation) {
        prevIndexRef.current = pos.currentIndex;
        onStationAdvance?.(pos.currentStation, pos.nextStation);
      }
      if (pos.arrived) {
        checkDestination(pos.currentStation);
      }
    };

    updatePosition();
    const id = setInterval(updatePosition, 2000);
    return () => clearInterval(id);
  }, [orderedStations, riderStartIndex, destIndex, riderStartedAt, onStationAdvance, checkDestination]);

  // Fetch sponsor for the rider's own currentStation (not the room's station)
  useEffect(() => {
    if (!socket || !isConnected || !currentStation?.id) return;
    socket.emit(
      SOCKET_EVENTS.SPONSOR_GET,
      { stationId: currentStation.id },
      (res: { sponsor?: Sponsor | null } | undefined) => {
        if (res && res.sponsor !== undefined) {
          setCurrentSponsor(res.sponsor);
        }
      }
    );
  }, [socket, isConnected, currentStation?.id]);

  // Join room on mount or config change
  useEffect(() => {
    if (!socket || !isConnected) return;

    socket.emit(SOCKET_EVENTS.ROOM_JOIN, {
      lineId: options.lineId,
      direction: options.direction,
      startStationId: options.startStationId,
      destStationId: options.destStationId,
      name: options.userName,
    });
    setHasJoined(true);

    return () => {
      if (socket.connected) {
        socket.emit(SOCKET_EVENTS.ROOM_LEAVE);
      }
      setHasJoined(false);
    };
  }, [socket, isConnected, options.lineId, options.direction, options.startStationId, options.destStationId, options.userName]);

  // Listen for room updates
  useEffect(() => {
    if (!socket) return;

    const handleRoomState = (state: RoomStatePayload) => {
      setRoomState(state);
      setTrack(state.track);
      setListenersCount(state.listenersCount);
      setStationCounts(state.stationCounts);
      setCurrentSponsor(state.sponsor || null);
      if (state.interstationSec) setInterstationSec(state.interstationSec);
      startedAtRef.current = state.startedAt;
      trackRef.current = state.track;
    };

    const handleRoomResync = (resync: RoomResyncPayload) => {
      setTrack(resync.track);
      if (resync.sponsor !== undefined) setCurrentSponsor(resync.sponsor);
      if (resync.interstationSec) setInterstationSec(resync.interstationSec);
      startedAtRef.current = resync.startedAt;
      trackRef.current = resync.track;
    };

    const handlePresence = (presence: PresenceUpdatePayload) => {
      setListenersCount(presence.listenersCount);
      setStationCounts(presence.stationCounts);
    };

    socket.on(SOCKET_EVENTS.ROOM_STATE, handleRoomState);
    socket.on(SOCKET_EVENTS.ROOM_RESYNC, handleRoomResync);
    socket.on(SOCKET_EVENTS.PRESENCE_UPDATE, handlePresence);

    // Periodic 30-second re-sync trigger to ensure alignment
    const resyncInterval = setInterval(() => {
      if (socket.connected) {
        socket.emit(SOCKET_EVENTS.ROOM_RESYNC);
      }
    }, 30000);

    return () => {
      clearInterval(resyncInterval);
      socket.off(SOCKET_EVENTS.ROOM_STATE, handleRoomState);
      socket.off(SOCKET_EVENTS.ROOM_RESYNC, handleRoomResync);
      socket.off(SOCKET_EVENTS.PRESENCE_UPDATE, handlePresence);
    };
  }, [socket, options, checkDestination]);

  // Report embed playback error to server for automatic fallback
  const reportTrackError = useCallback((errorMsg?: string) => {
    if (socket && socket.connected && trackRef.current) {
      socket.emit(SOCKET_EVENTS.TRACK_ERROR, {
        sourceId: trackRef.current.sourceId,
        stationId: currentStation?.id,
        lineId: options.lineId,
        error: errorMsg,
      });
    }
  }, [socket, currentStation, options.lineId]);

  // Track sponsor aggregate events
  const emitSponsorAction = useCallback(
    (sponsorId: string, stationId: string, action: 'impression' | 'dismiss' | 'tap') => {
      if (socket && socket.connected) {
        socket.emit(SOCKET_EVENTS.SPONSOR_EVENT, { sponsorId, stationId, action });
      }
    },
    [socket]
  );

  return {
    roomState,
    currentStation,
    nextStation,
    track,
    stationIndex,
    secondsToNext,
    interstationSec,
    listenersCount,
    stationCounts,
    currentSponsor,
    emitSponsorAction,
    computeTargetSeek,
    correctPosition,
    reportTrackError,
    isDestinationReached,
    setIsDestinationReached,
    isConnected,
    hasJoined,
  };
}
