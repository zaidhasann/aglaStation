// Socket event names used across client and server
export const SOCKET_EVENTS = {
  // Time sync
  TIME_PING: 'time:ping',
  TIME_PONG: 'time:pong',

  // Room lifecycle & sync
  ROOM_JOIN: 'room:join',
  ROOM_LEAVE: 'room:leave',
  ROOM_PEEK: 'room:peek',
  ROOM_STATE: 'room:state',
  ROOM_RESYNC: 'room:resync',
  STATION_ADVANCE: 'station:advance',
  STATION_ADVANCE_MANUAL: 'station:advance_manual',
  TRACK_ERROR: 'track:error',

  // Sponsors & Engagement
  SPONSOR_EVENT: 'sponsor:event',

  // Presence & Identity
  PRESENCE_UPDATE: 'presence:update',
  PROFILE_SET_NAME: 'profile:setName',

  // Chat & Moderation
  CHAT_REQUEST: 'chat:request',
  CHAT_ACCEPT: 'chat:accept',
  CHAT_DECLINE: 'chat:decline',
  CHAT_MESSAGE: 'chat:message',
  CHAT_END: 'chat:end',
  ROOM_CHAT_MESSAGE: 'roomChat:message',
  GROUP_CREATE: 'group:create',
  GROUP_JOIN: 'group:join',
  GROUP_LEAVE: 'group:leave',
  GROUP_MESSAGE: 'group:message',
  GROUP_LIST: 'group:list',
  USER_BLOCK: 'user:block',
  USER_REPORT: 'user:report',
} as const;

export type SocketEventName = typeof SOCKET_EVENTS[keyof typeof SOCKET_EVENTS];
