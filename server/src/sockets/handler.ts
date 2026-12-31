import { Server, Socket } from 'socket.io';
import {
  SOCKET_EVENTS,
  JoinRoomPayload,
  LeaveRoomPayload,
  TimePingPayload,
  TimePongPayload,
  ChatMessagePayload,
  ChatRequestPayload,
  ChatAcceptPayload,
  ChatDeclinePayload,
  ChatEndPayload,
  UserBlockPayload,
  UserReportPayload,
  SponsorEventPayload,
} from 'agla-station-shared';
import { RoomManager } from '../services/roomManager';
import { PresenceService } from '../services/presenceService';
import { ChatService } from '../services/chatService';
import { GroupChatService } from '../services/groupChatService';
import { sponsorService } from '../services/sponsorService';
import { analyticsStore } from '../services/analyticsStore';
import { CONFIG } from '../config';

// Track connection and join rate-limiting per IP
const connectionAttempts = new Map<string, number[]>();
const joinAttempts = new Map<string, number[]>();

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function isValidString(val: unknown, maxLen = 100, minLen = 1): val is string {
  return typeof val === 'string' && val.trim().length >= minLen && val.length <= maxLen;
}

function getClientIp(socket: Socket, trustedProxyHops: number): string {
  if (trustedProxyHops > 0) {
    const xff = socket.handshake.headers['x-forwarded-for'];
    const raw = Array.isArray(xff) ? xff.join(',') : xff;
    if (typeof raw === 'string' && raw.trim().length > 0) {
      const parts = raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const idx = parts.length - trustedProxyHops;
      if (idx >= 0 && parts[idx]) {
        return parts[idx];
      }
      if (parts.length > 0) {
        return parts[0];
      }
    }
  }
  return socket.handshake.address || 'unknown';
}

function checkIpRateLimit(ip: string, map: Map<string, number[]>, maxCount: number, windowMs: number): boolean {
  const now = Date.now();
  const timestamps = (map.get(ip) || []).filter((t) => now - t < windowMs);
  if (timestamps.length >= maxCount) {
    map.set(ip, timestamps);
    return false;
  }
  timestamps.push(now);
  map.set(ip, timestamps);
  return true;
}

function pruneRateLimitMap(map: Map<string, number[]>, windowMs: number) {
  const now = Date.now();
  for (const [key, timestamps] of map.entries()) {
    const active = timestamps.filter((t) => now - t < windowMs);
    if (active.length === 0) {
      map.delete(key);
    } else {
      map.set(key, active);
    }
  }
}

export function setupSocketHandlers(
  io: Server,
  roomManager: RoomManager,
  presenceService: PresenceService,
  chatService: ChatService
) {
  const groupChatService = new GroupChatService();
  // Hook station advancement callback to broadcast to rooms
  roomManager.setOnAdvance((room, currentStation, nextStation) => {
    const serverTime = Date.now();
    const sponsor = sponsorService.getSponsorForStation(currentStation.id);

    io.to(room.roomId).emit(SOCKET_EVENTS.STATION_ADVANCE, {
      stationIndex: room.stationIndex,
      currentStation,
      nextStation,
      track: room.track,
      startedAt: room.startedAt,
      serverTime,
      interstationSec: room.interstationSec,
      sponsor,
    });

    // Record presence analytics by line and current hour
    analyticsStore.recordListenerPresence(room.lineId);
  });

  // Hook fallback track substitution callback
  roomManager.setOnTrackFallback((room, fallbackTrack) => {
    const serverTime = Date.now();
    const { currentStation } = roomManager.getRoomStationDetails(room);
    const sponsor = sponsorService.getSponsorForStation(currentStation.id);

    io.to(room.roomId).emit(SOCKET_EVENTS.ROOM_RESYNC, {
      stationIndex: room.stationIndex,
      track: fallbackTrack,
      startedAt: room.startedAt,
      serverTime,
      interstationSec: room.interstationSec,
      sponsor,
    });
  });

  const rateLimitCleanupInterval = setInterval(() => {
    pruneRateLimitMap(connectionAttempts, 60000);
    pruneRateLimitMap(joinAttempts, 60000);
  }, 60000);

  io.on('connection', (socket: Socket) => {
    const socketId = socket.id;
    const clientIp = getClientIp(socket, CONFIG.TRUSTED_PROXY_HOPS);

    // Rate limit connections per IP
    if (!checkIpRateLimit(clientIp, connectionAttempts, 30, 60000)) {
      console.warn(`[SOCKET] Rate limit exceeded on connection for IP: ${clientIp}`);
      socket.emit('error:notice', { message: 'Too many connection attempts. Please slow down.' });
      socket.disconnect(true);
      return;
    }

    // Extract optional anonymous sessionId for mute persistence across reconnects
    const rawSessionId = socket.handshake.auth?.sessionId;
    const sessionId =
      typeof rawSessionId === 'string' && /^[a-zA-Z0-9_-]{8,64}$/.test(rawSessionId)
        ? rawSessionId
        : undefined;

    // Register user profile with opaque public ID
    const initialName = `Rider ${socketId.substring(0, 4).toUpperCase()}`;
    presenceService.registerUser(socketId, initialName, undefined, undefined, sessionId);

    // Track join timestamp for aggregate ride duration tracking
    let rideJoinedAt: number | null = null;

    // Helper: leave current room safely
    const performRoomLeave = () => {
      const rider = presenceService.getRiderBySocket(socketId);
      if (rider && rider.roomId) {
        const oldRoomId = rider.roomId;
        socket.leave(oldRoomId);
        presenceService.leaveRoom(socketId);

        // Record ride duration
        if (rideJoinedAt) {
          const durationSec = Math.round((Date.now() - rideJoinedAt) / 1000);
          analyticsStore.recordRideDuration(durationSec);
          rideJoinedAt = null;
        }

        const oldPresence = presenceService.getRoomPresence(oldRoomId);
        io.to(oldRoomId).emit(SOCKET_EVENTS.PRESENCE_UPDATE, oldPresence);
        roomManager.removeRoomIfEmpty(oldRoomId, oldPresence.listenersCount);
        console.log(`[ROOM_LEAVE] Rider ${rider.publicId} left ${oldRoomId} (Remaining: ${oldPresence.listenersCount})`);
      }
    };

    // 1. High-precision Time Sync (NTP-style ping/pong)
    socket.on(SOCKET_EVENTS.TIME_PING, (payload: unknown) => {
      const serverTime = Date.now();
      const clientSendTime =
        isPlainObject(payload) && typeof payload.clientSendTime === 'number' && Number.isFinite(payload.clientSendTime)
          ? payload.clientSendTime
          : 0;
      const response: TimePongPayload = {
        clientSendTime,
        serverTime,
      };
      socket.emit(SOCKET_EVENTS.TIME_PONG, response);
    });

    // 2. Profile name change (moderated)
    socket.on(SOCKET_EVENTS.PROFILE_SET_NAME, (payload: unknown) => {
      if (!isPlainObject(payload) || !isValidString(payload.name, 40, 2)) return;
      const sanitized = chatService.filterName(payload.name);
      presenceService.updateUserName(socketId, sanitized);
      const rider = presenceService.getRiderBySocket(socketId);
      if (rider && rider.roomId) {
        const presence = presenceService.getRoomPresence(rider.roomId);
        io.to(rider.roomId).emit(SOCKET_EVENTS.PRESENCE_UPDATE, presence);
      }
    });

    // 3. Room Join with validation
    socket.on(SOCKET_EVENTS.ROOM_JOIN, (payload: unknown) => {
      if (
        !isPlainObject(payload) ||
        !isValidString(payload.lineId, 32) ||
        (payload.direction !== 'up' && payload.direction !== 'down') ||
        !isValidString(payload.destStationId, 64)
      ) {
        socket.emit('error:notice', { message: 'Incomplete or invalid ride selection parameters.' });
        return;
      }

      const typedPayload = payload as unknown as JoinRoomPayload;

      if (!checkIpRateLimit(clientIp, joinAttempts, 20, 60000)) {
        console.warn(`[SOCKET] Rate limit exceeded on room join for IP: ${clientIp}`);
        socket.emit('error:notice', { message: 'Too many station switches. Please wait a moment.' });
        return;
      }

      // Validate inputs against lines.json (server decides startStationId)
      const validation = roomManager.validateJourney({
        lineId: payload.lineId,
        direction: payload.direction,
        destStationId: payload.destStationId,
      });

      if (!validation.isValid) {
        console.warn(`[VALIDATION_FAILED] ${validation.error} from ${clientIp}`);
        socket.emit('error:notice', { message: validation.error || 'Invalid train line or station selection.' });
        return;
      }

      // Leave existing room if switching
      performRoomLeave();

      const roomId = RoomManager.getRoomId(payload.lineId, payload.direction);
      const room = roomManager.getOrCreateRoom(payload.lineId, payload.direction);
      if (!room) {
        socket.emit('error:notice', { message: 'Failed to access requested train line.' });
        return;
      }

      // Server decides start station = train's current station; ensure destination is still ahead
      const orderedStations = roomManager.getOrderedStations(payload.lineId, payload.direction);
      const destIndex = orderedStations.findIndex((s) => s.id === typedPayload.destStationId);
      if (destIndex <= room.stationIndex) {
        socket.emit('error:notice', {
          message: 'The train has already passed your selected destination. Please pick a station ahead.',
        });
        return;
      }

      const { currentStation, nextStation } = roomManager.getRoomStationDetails(room);

      // Join socket room
      socket.join(roomId);
      rideJoinedAt = Date.now();

      // Update presence (moderate name on join!)
      if (isValidString(typedPayload.name, 40, 2)) {
        const sanitizedName = chatService.filterName(typedPayload.name);
        presenceService.updateUserName(socketId, sanitizedName);
      }
      presenceService.joinRoom(socketId, roomId, currentStation.id, typedPayload.destStationId);

      const presence = presenceService.getRoomPresence(roomId);
      const serverTime = Date.now();
      const sponsor = sponsorService.getSponsorForStation(currentStation.id);

      // Record active listener
      analyticsStore.recordListenerPresence(room.lineId);

      // Emit complete initial room state to joining client
      socket.emit(SOCKET_EVENTS.ROOM_STATE, {
        myPublicId: presenceService.getPublicId(socketId),
        room: {
          roomId: room.roomId,
          lineId: room.lineId,
          direction: room.direction,
        },
        stationIndex: room.stationIndex,
        currentStation,
        nextStation,
        track: room.track,
        startedAt: room.startedAt,
        serverTime,
        listenersCount: presence.listenersCount,
        stationCounts: presence.stationCounts,
        interstationSec: room.interstationSec,
        sponsor,
      });

      // Broadcast sanitized presence update to everyone in room
      io.to(roomId).emit(SOCKET_EVENTS.PRESENCE_UPDATE, presence);
      console.log(`[ROOM_JOIN] Rider joined ${roomId} (Listeners: ${presence.listenersCount})`);
    });

    // 4. Room Leave
    socket.on(SOCKET_EVENTS.ROOM_LEAVE, (_payload: LeaveRoomPayload) => {
      performRoomLeave();
    });

    // 4b. Room Peek: returns current station for line/direction without joining or creating a room
    socket.on(SOCKET_EVENTS.ROOM_PEEK, (payload: unknown, ack?: (res: unknown) => void) => {
      if (
        !isPlainObject(payload) ||
        !isValidString(payload.lineId, 32) ||
        (payload.direction !== 'up' && payload.direction !== 'down')
      ) {
        if (typeof ack === 'function') ack({ error: 'Invalid line or direction' });
        return;
      }

      const stations = roomManager.getOrderedStations(payload.lineId, payload.direction);
      if (stations.length === 0) {
        if (typeof ack === 'function') ack({ error: 'Unknown line' });
        return;
      }

      const roomId = RoomManager.getRoomId(payload.lineId, payload.direction);
      const room = roomManager.getRoom(roomId);
      const response = room
        ? {
            lineId: payload.lineId,
            direction: payload.direction,
            isRunning: true,
            stationIndex: room.stationIndex,
            currentStation: stations[room.stationIndex] || stations[0],
          }
        : {
            lineId: payload.lineId,
            direction: payload.direction,
            isRunning: false,
            stationIndex: 0,
            currentStation: stations[0],
          };

      if (typeof ack === 'function') {
        ack(response);
      } else {
        socket.emit(SOCKET_EVENTS.ROOM_PEEK, response);
      }
    });

    // 5. Room Resync request
    socket.on(SOCKET_EVENTS.ROOM_RESYNC, () => {
      const rider = presenceService.getRiderBySocket(socketId);
      const roomId = rider?.roomId;
      if (!roomId) return;

      const room = roomManager.getRoom(roomId);
      if (room) {
        const { currentStation } = roomManager.getRoomStationDetails(room);
        const sponsor = sponsorService.getSponsorForStation(currentStation.id);

        socket.emit(SOCKET_EVENTS.ROOM_RESYNC, {
          stationIndex: room.stationIndex,
          track: room.track,
          startedAt: room.startedAt,
          serverTime: Date.now(),
          interstationSec: room.interstationSec,
          sponsor,
        });
      }
    });

    // 6. Track Error Reporting from Client (Automatic Fallback Trigger)
    socket.on(SOCKET_EVENTS.TRACK_ERROR, (payload: unknown) => {
      if (!isPlainObject(payload) || !isValidString(payload.sourceId, 64)) return;
      const rider = presenceService.getRiderBySocket(socketId);
      const roomId = rider?.roomId;
      if (!roomId) return;

      const presence = presenceService.getRoomPresence(roomId);
      console.warn(`[SOCKET] Track error reported by rider ${rider.publicId} in ${roomId}: ${payload.sourceId}`);
      roomManager.reportTrackError(roomId, rider.publicId, presence.listenersCount, payload.sourceId);
    });

    // 7. Sponsor Engagement Events (aggregate analytics only)
    socket.on(SOCKET_EVENTS.SPONSOR_EVENT, (payload: SponsorEventPayload) => {
      if (payload && payload.sponsorId && payload.stationId && payload.action) {
        analyticsStore.recordSponsorAction(payload.sponsorId, payload.stationId, payload.action);
      }
    });

    // 8. Manual station advance: STRICTLY gated behind ENABLE_DEV_TOOLS
    socket.on(SOCKET_EVENTS.STATION_ADVANCE_MANUAL, () => {
      if (!CONFIG.ENABLE_DEV_TOOLS) {
        console.warn(`[DEV_GATE] Blocked manual station advance attempt from socket ${socketId}`);
        socket.emit('error:notice', { message: 'Manual station advance is disabled in production.' });
        return;
      }

      const rider = presenceService.getRiderBySocket(socketId);
      const roomId = rider?.roomId;
      if (roomId) {
        console.log(`[DEV_TOOL] Manual station advance triggered for room: ${roomId}`);
        roomManager.advanceStation(roomId);
      }
    });

    // 9. Chat Flow with Opaque Public IDs & Verification
    socket.on(SOCKET_EVENTS.CHAT_REQUEST, (payload: unknown) => {
      if (!isPlainObject(payload) || !isValidString(payload.toUserId, 64)) return;
      const toUserId = payload.toUserId;

      const fromRider = presenceService.getRiderBySocket(socketId);
      if (!fromRider || !fromRider.roomId) return;

      const toSocketId = presenceService.getSocketIdByPublicId(toUserId);
      if (!toSocketId) {
        socket.emit('chat:error', { error: 'Rider is no longer online.' });
        return;
      }

      const toRider = presenceService.getRiderBySocket(toSocketId);
      const result = chatService.createRequest({
        fromPublicId: fromRider.publicId,
        fromSessionId: fromRider.sessionId,
        fromSocketId: socketId,
        fromUserName: fromRider.name,
        toPublicId: toUserId,
        toSocketId,
        fromRoomId: fromRider.roomId,
        toRoomId: toRider?.roomId,
      });

      if ('error' in result) {
        socket.emit('chat:error', { error: result.error });
        return;
      }

      // Record aggregate sent metric
      analyticsStore.recordChatRequestSent();

      // Notify target user via socket using opaque fromUserId
      io.to(toSocketId).emit(SOCKET_EVENTS.CHAT_REQUEST, {
        requestId: result.requestId,
        fromUserId: fromRider.publicId,
        fromUserName: fromRider.name,
        toUserId,
      });
      console.log(`[CHAT_REQUEST] ${fromRider.publicId} -> ${toUserId} in ${fromRider.roomId}`);
    });

    socket.on(SOCKET_EVENTS.CHAT_ACCEPT, (payload: unknown) => {
      if (!isPlainObject(payload) || !isValidString(payload.requestId, 64)) return;
      const requestId = payload.requestId;
      const result = chatService.acceptRequest(requestId, socketId);
      if ('error' in result) {
        socket.emit('chat:error', { error: result.error });
        return;
      }

      // Record aggregate accepted metric
      analyticsStore.recordChatRequestAccepted();

      // Notify only the two participants
      const acceptPayload: ChatAcceptPayload = { requestId, chatId: result.chatId };
      io.to(result.session.socketIds[0]).emit(SOCKET_EVENTS.CHAT_ACCEPT, acceptPayload);
      io.to(result.session.socketIds[1]).emit(SOCKET_EVENTS.CHAT_ACCEPT, acceptPayload);
      console.log(`[CHAT_ACCEPT] Session started: ${result.chatId}`);
    });

    socket.on(SOCKET_EVENTS.CHAT_DECLINE, (payload: unknown) => {
      if (!isPlainObject(payload) || !isValidString(payload.requestId, 64)) return;
      const requestId = payload.requestId;
      const req = chatService.getRequest(requestId);
      if (req && req.toSocketId === socketId) {
        const fromSocketId = req.fromSocketId;
        chatService.declineRequest(requestId, socketId);
        io.to(fromSocketId).emit(SOCKET_EVENTS.CHAT_DECLINE, { requestId });
      }
    });

    socket.on(SOCKET_EVENTS.CHAT_MESSAGE, (payload: unknown) => {
      if (!isPlainObject(payload) || !isValidString(payload.chatId, 64) || !isValidString(payload.text, CONFIG.MAX_MESSAGE_LENGTH)) return;

      const fromRider = presenceService.getRiderBySocket(socketId);
      if (!fromRider) return;

      // Rate limit check
      if (!chatService.checkMessageRateLimit(fromRider.publicId)) {
        socket.emit('chat:error', { error: 'Rate limit exceeded. Please wait a moment.' });
        return;
      }

      // Membership check
      if (!chatService.isSocketInChat(payload.chatId, socketId)) {
        socket.emit('chat:error', { error: 'You are not a participant in this conversation.' });
        return;
      }

      // Profanity moderation and length sanitization
      const { cleanText } = chatService.sanitizeMessage(payload.text);
      if (!cleanText) return;

      const partnerSocketId = chatService.getChatPartnerSocketId(payload.chatId, socketId);
      const messagePayload: ChatMessagePayload = {
        chatId: payload.chatId,
        messageId: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        senderId: fromRider.publicId, // Opaque public ID
        text: cleanText,
        timestamp: Date.now(),
      };

      socket.emit(SOCKET_EVENTS.CHAT_MESSAGE, messagePayload);
      if (partnerSocketId) {
        io.to(partnerSocketId).emit(SOCKET_EVENTS.CHAT_MESSAGE, messagePayload);
      }
    });

    socket.on(SOCKET_EVENTS.CHAT_END, (payload: unknown) => {
      if (!isPlainObject(payload) || !isValidString(payload.chatId, 64)) return;
      const chatId = payload.chatId;
      const session = chatService.endChat(chatId, socketId);
      if (session) {
        const payload: ChatEndPayload = { chatId, reason: 'Chat ended by participant' };
        io.to(session.socketIds[0]).emit(SOCKET_EVENTS.CHAT_END, payload);
        io.to(session.socketIds[1]).emit(SOCKET_EVENTS.CHAT_END, payload);
        console.log(`[CHAT_END] ${chatId} closed`);
      }
    });

    socket.on(SOCKET_EVENTS.USER_BLOCK, (payload: unknown) => {
      if (!isPlainObject(payload) || !isValidString(payload.targetUserId, 64)) return;
      const targetUserId = payload.targetUserId;
      const rider = presenceService.getRiderBySocket(socketId);
      if (rider && targetUserId) {
        chatService.blockUser(rider.publicId, targetUserId);
        socket.emit('user:blocked', { targetUserId });
      }
    });

    socket.on(SOCKET_EVENTS.USER_REPORT, (payload: unknown) => {
      if (!isPlainObject(payload) || !isValidString(payload.targetUserId, 64) || !isValidString(payload.reason, 500)) return;
      const { targetUserId, reason } = payload;
      const rider = presenceService.getRiderBySocket(socketId);
      if (rider && targetUserId) {
        const targetSocketId = presenceService.getSocketIdByPublicId(targetUserId);
        const targetRider = targetSocketId ? presenceService.getRiderBySocket(targetSocketId) : undefined;
        const targetMuteKey = targetRider?.sessionId || targetUserId;
        const { isMuted } = chatService.addReport(rider.sessionId || rider.publicId, targetMuteKey, reason);
        socket.emit('user:reported', { targetUserId });
        if (isMuted && targetSocketId) {
          io.to(targetSocketId).emit('error:notice', {
            message: 'Your account has been temporarily muted due to multiple commuter reports.',
          });
        }
      }
    });

    // 9b. Room-wide Metro Riders Chat & Group Chats
    socket.on(SOCKET_EVENTS.ROOM_CHAT_MESSAGE, (payload: unknown) => {
      if (!isPlainObject(payload) || !isValidString(payload.text, CONFIG.MAX_MESSAGE_LENGTH)) return;
      const rider = presenceService.getRiderBySocket(socketId);
      if (!rider || !rider.roomId) return;

      if (!chatService.checkMessageRateLimit(rider.publicId)) {
        socket.emit('chat:error', { error: 'Rate limit exceeded. Please wait a moment.' });
        return;
      }

      const { cleanText } = chatService.sanitizeMessage(payload.text);
      if (!cleanText) return;

      io.to(rider.roomId).emit(SOCKET_EVENTS.ROOM_CHAT_MESSAGE, {
        messageId: `rmsg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        senderId: rider.publicId,
        senderName: rider.name,
        text: cleanText,
        timestamp: Date.now(),
      });
    });

    socket.on(SOCKET_EVENTS.GROUP_LIST, (_: unknown, ack?: (groups: unknown) => void) => {
      if (typeof ack === 'function') {
        ack(groupChatService.listGroupsForSocket(socketId));
      }
    });

    socket.on(SOCKET_EVENTS.GROUP_CREATE, (payload: unknown, ack?: (res: unknown) => void) => {
      if (!isPlainObject(payload) || !isValidString(payload.name, 40, 2)) {
        if (typeof ack === 'function') ack({ error: 'Group name must be 2–40 characters.' });
        return;
      }
      const res = groupChatService.createGroup(payload.name, socketId);
      if ('error' in res) {
        if (typeof ack === 'function') ack(res);
        return;
      }
      socket.join(`group:${res.group.groupId}`);
      if (typeof ack === 'function') {
        ack({
          groupId: res.group.groupId,
          name: res.group.name,
          inviteCode: res.group.inviteCode,
          memberCount: res.group.members.size,
        });
      }
    });

    socket.on(SOCKET_EVENTS.GROUP_JOIN, (payload: unknown, ack?: (res: unknown) => void) => {
      if (!isPlainObject(payload) || !isValidString(payload.inviteCode, 16, 2)) {
        if (typeof ack === 'function') ack({ error: 'Invalid invite code.' });
        return;
      }
      const res = groupChatService.joinByInvite(payload.inviteCode, socketId);
      if ('error' in res) {
        if (typeof ack === 'function') ack(res);
        return;
      }
      socket.join(`group:${res.group.groupId}`);
      if (typeof ack === 'function') {
        ack({
          groupId: res.group.groupId,
          name: res.group.name,
          inviteCode: res.group.inviteCode,
          memberCount: res.group.members.size,
        });
      }
    });

    socket.on(SOCKET_EVENTS.GROUP_LEAVE, (payload: unknown) => {
      if (!isPlainObject(payload) || !isValidString(payload.groupId, 64)) return;
      socket.leave(`group:${payload.groupId}`);
      groupChatService.leaveGroup(payload.groupId, socketId);
    });

    socket.on(SOCKET_EVENTS.GROUP_MESSAGE, (payload: unknown) => {
      if (!isPlainObject(payload) || !isValidString(payload.groupId, 64) || !isValidString(payload.text, CONFIG.MAX_MESSAGE_LENGTH)) return;
      const rider = presenceService.getRiderBySocket(socketId);
      if (!rider) return;

      const group = groupChatService.getGroup(payload.groupId);
      if (!group || (!group.isCommunity && !group.members.has(socketId))) {
        socket.emit('chat:error', { error: 'You are not a member of this group.' });
        return;
      }

      if (!chatService.checkMessageRateLimit(rider.publicId)) {
        socket.emit('chat:error', { error: 'Rate limit exceeded. Please wait a moment.' });
        return;
      }

      const { cleanText } = groupChatService.sanitizeGroupMessage(payload.text);
      if (!cleanText) return;

      io.to(`group:${group.groupId}`).emit(SOCKET_EVENTS.GROUP_MESSAGE, {
        groupId: group.groupId,
        messageId: `gmsg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        senderId: rider.publicId,
        senderName: rider.name,
        text: cleanText,
        timestamp: Date.now(),
      });
    });

    // 10. Disconnect handling: Scoped notifications only! Never io.emit!
    socket.on('disconnect', () => {
      groupChatService.removeSocketFromAllGroups(socketId);
      // Record ride duration if active
      if (rideJoinedAt) {
        const durationSec = Math.round((Date.now() - rideJoinedAt) / 1000);
        analyticsStore.recordRideDuration(durationSec);
        rideJoinedAt = null;
      }

      // End active chats and notify ONLY the other participant
      const endedChats = chatService.handleDisconnect(socketId);
      for (const item of endedChats) {
        io.to(item.partnerSocketId).emit(SOCKET_EVENTS.CHAT_END, {
          chatId: item.chatId,
          reason: 'Participant disconnected',
        });
      }

      // Clean up room presence and close room if empty
      const { roomId } = presenceService.removeUser(socketId);
      if (roomId) {
        const presence = presenceService.getRoomPresence(roomId);
        io.to(roomId).emit(SOCKET_EVENTS.PRESENCE_UPDATE, presence);
        roomManager.removeRoomIfEmpty(roomId, presence.listenersCount);
      }
      console.log(`[SOCKET] User disconnected: socket=${socketId}`);
    });
  });

  return () => {
    clearInterval(rateLimitCleanupInterval);
    connectionAttempts.clear();
    joinAttempts.clear();
  };
}
