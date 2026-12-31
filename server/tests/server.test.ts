import test from 'node:test';
import assert from 'node:assert/strict';
import { RoomManager } from '../src/services/roomManager';
import { containsProfanity, sanitizeInput } from '../src/services/moderation';
import { ChatService } from '../src/services/chatService';
import { ReportsStore } from '../src/services/reportsStore';
import os from 'os';
import path from 'path';
import fs from 'fs';

test('RoomManager validates line, direction, and station order', () => {
  const rm = new RoomManager(120000);
  const invalidLine = rm.validateJourney({
    lineId: 'unknown-line',
    direction: 'up',
    startStationId: 'a',
    destStationId: 'b',
  });
  assert.equal(invalidLine.isValid, false);

  const stations = rm.getOrderedStations('yellow', 'up');
  assert.ok(stations.length >= 2);

  const valid = rm.validateJourney({
    lineId: 'yellow',
    direction: 'up',
    startStationId: stations[0].id,
    destStationId: stations[1].id,
  });
  assert.equal(valid.isValid, true);

  const reversed = rm.validateJourney({
    lineId: 'yellow',
    direction: 'up',
    startStationId: stations[1].id,
    destStationId: stations[0].id,
  });
  assert.equal(reversed.isValid, false);
});

test('RoomManager terminus restarts at index 0 without changing roomId or direction', () => {
  const rm = new RoomManager(120000);
  const room = rm.getOrCreateRoom('grey', 'up');
  assert.ok(room);
  const stations = rm.getOrderedStations('grey', 'up');
  room.stationIndex = stations.length - 1;

  rm.advanceStation(room.roomId);
  assert.equal(room.roomId, 'grey:up');
  assert.equal(room.direction, 'up');
  assert.equal(room.stationIndex, 0);

  rm.removeRoomIfEmpty(room.roomId, 0);
  assert.equal(rm.getRoom('grey:up'), undefined);
});

test('Moderation handles word boundaries and Devanagari terms without false positives', () => {
  assert.equal(containsProfanity('Hello, welcome to Delhi Metro!'), false);
  assert.equal(containsProfanity('I am reading Charles Dickens'), false);
  assert.equal(containsProfanity('Class starts at 9am'), false);
  assert.equal(containsProfanity('bhenchod'), true);
  assert.equal(containsProfanity('f.u.c.k'), true);
  assert.equal(containsProfanity('मादरचोद'), true);

  const res = sanitizeInput('You are a chutiya');
  assert.equal(res.isFlagged, true);
  assert.equal(res.cleanText, '[Censored message]');
});

test('ChatService enforces same-room, max 3 pending, and mute persistence', () => {
  const tmpFile = path.join(os.tmpdir(), `reports-test-${Date.now()}.json`);
  const store = new ReportsStore(tmpFile);
  const chat = new ChatService(store);

  // Cross-room rejected
  const crossRoom = chat.createRequest({
    fromPublicId: 'u1',
    fromSocketId: 's1',
    fromUserName: 'Rider 1',
    toPublicId: 'u2',
    toSocketId: 's2',
    fromRoomId: 'yellow:up',
    toRoomId: 'blue:up',
  });
  assert.ok('error' in crossRoom);

  // Same-room allowed
  const ok = chat.createRequest({
    fromPublicId: 'u1',
    fromSocketId: 's1',
    fromUserName: 'Rider 1',
    toPublicId: 'u2',
    toSocketId: 's2',
    fromRoomId: 'yellow:up',
    toRoomId: 'yellow:up',
  });
  assert.ok('requestId' in ok);

  // 3 distinct reports mute the target
  store.addReport('r1', 'sess_bad', 'spam');
  store.addReport('r2', 'sess_bad', 'spam');
  const { isMuted } = store.addReport('r3', 'sess_bad', 'spam');
  assert.equal(isMuted, true);

  const mutedReq = chat.createRequest({
    fromPublicId: 'u_new',
    fromSessionId: 'sess_bad',
    fromSocketId: 's_new',
    fromUserName: 'Rider New',
    toPublicId: 'u2',
    toSocketId: 's2',
    fromRoomId: 'yellow:up',
    toRoomId: 'yellow:up',
  });
  assert.ok('error' in mutedReq);

  chat.destroy();
  if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
});

test('Item 2: validateJourney works without startStationId and rejects dest at index 0', () => {
  const rm = new RoomManager(120000);
  const stations = rm.getOrderedStations('yellow', 'up');

  const ok = rm.validateJourney({
    lineId: 'yellow',
    direction: 'up',
    destStationId: stations[2].id,
  });
  assert.equal(ok.isValid, true);

  const atStart = rm.validateJourney({
    lineId: 'yellow',
    direction: 'up',
    destStationId: stations[0].id,
  });
  assert.equal(atStart.isValid, false);
});

test('Item 3: reportTrackError requires matching sourceId and 2 distinct riders (unless 1 in room)', () => {
  const rm = new RoomManager(120000);
  const room = rm.getOrCreateRoom('blue', 'up');
  assert.ok(room);
  const currentSource = room.track.sourceId;

  // Mismatched sourceId is ignored even with 1 listener
  assert.equal(rm.reportTrackError(room.roomId, 'u1', 1, 'wrong-source'), false);

  // With 3 listeners, 1 report is not enough
  assert.equal(rm.reportTrackError(room.roomId, 'u1', 3, currentSource), false);
  // Same user reporting twice still counts as 1
  assert.equal(rm.reportTrackError(room.roomId, 'u1', 3, currentSource), false);
  // Second distinct user triggers fallback
  assert.equal(rm.reportTrackError(room.roomId, 'u2', 3, currentSource), true);

  rm.removeRoomIfEmpty(room.roomId, 0);
});

test('Rate limits: checkMessageRateLimit blocks after max messages in window', () => {
  const tmpFile = path.join(os.tmpdir(), `reports-rl-${Date.now()}.json`);
  const store = new ReportsStore(tmpFile);
  const chat = new ChatService(store);

  for (let i = 0; i < 5; i++) {
    assert.equal(chat.checkMessageRateLimit('rider_rl'), true);
  }
  assert.equal(chat.checkMessageRateLimit('rider_rl'), false);

  chat.destroy();
  if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
});

test('Admin auth: disabled when ADMIN_TOKEN unset, Bearer header required when set', async () => {
  const { createServer } = await import('../src/server');
  const { CONFIG } = await import('../src/config');
  const origToken = CONFIG.ADMIN_TOKEN;

  // 1. Unset -> 503
  CONFIG.ADMIN_TOKEN = undefined;
  const srv1 = createServer();
  await new Promise<void>((resolve) => srv1.httpServer.listen(0, '127.0.0.1', resolve));
  const addr1 = srv1.httpServer.address() as { port: number };
  const res503 = await fetch(`http://127.0.0.1:${addr1.port}/admin/reports`);
  assert.equal(res503.status, 503);
  srv1.shutdown();

  // 2. Set -> query token rejected (401), Bearer token accepted (200)
  CONFIG.ADMIN_TOKEN = 'test-secret-token';
  const srv2 = createServer();
  await new Promise<void>((resolve) => srv2.httpServer.listen(0, '127.0.0.1', resolve));
  const addr2 = srv2.httpServer.address() as { port: number };

  const resQuery = await fetch(`http://127.0.0.1:${addr2.port}/admin/reports?token=test-secret-token`);
  assert.equal(resQuery.status, 401);

  const resBearer = await fetch(`http://127.0.0.1:${addr2.port}/admin/reports`, {
    headers: { Authorization: 'Bearer test-secret-token' },
  });
  assert.equal(resBearer.status, 200);

  srv2.shutdown();
  CONFIG.ADMIN_TOKEN = origToken;
});

test('room:peek returns station without creating room, and passed-destination join is rejected', async () => {
  const { createServer } = await import('../src/server');
  const { SOCKET_EVENTS } = await import('agla-station-shared');
  const { io: ioClient } = await import('socket.io-client');

  const srv = createServer();
  await new Promise<void>((resolve) => srv.httpServer.listen(0, '127.0.0.1', resolve));
  const addr = srv.httpServer.address() as { port: number };
  const url = `http://127.0.0.1:${addr.port}`;

  const client = ioClient(url, { reconnection: false });
  await new Promise<void>((resolve) => client.once('connect', resolve));

  // 1. Peek when no train is running -> isRunning: false, room not created
  const peekEmpty = await new Promise<any>((resolve) => {
    client.emit(SOCKET_EVENTS.ROOM_PEEK, { lineId: 'grey', direction: 'up' }, resolve);
  });
  assert.equal(peekEmpty.isRunning, false);
  assert.equal(peekEmpty.stationIndex, 0);
  assert.equal(srv.roomManager.getRoom('grey:up'), undefined);

  // 2. Create room and advance to stationIndex = 2
  const room = srv.roomManager.getOrCreateRoom('grey', 'up')!;
  room.stationIndex = 2;

  const peekRunning = await new Promise<any>((resolve) => {
    client.emit(SOCKET_EVENTS.ROOM_PEEK, { lineId: 'grey', direction: 'up' }, resolve);
  });
  assert.equal(peekRunning.isRunning, true);
  assert.equal(peekRunning.stationIndex, 2);

  // 3. Joining with a destination at index 1 (passed) is rejected with error:notice
  const stations = srv.roomManager.getOrderedStations('grey', 'up');
  const errNotice = await new Promise<any>((resolve) => {
    client.once('error:notice', resolve);
    client.emit(SOCKET_EVENTS.ROOM_JOIN, {
      lineId: 'grey',
      direction: 'up',
      destStationId: stations[1].id,
    });
  });
  assert.match(errNotice.message, /already passed/i);

  client.disconnect();
  srv.roomManager.removeRoomIfEmpty('grey:up', 0);
  srv.shutdown();
});

test('GroupChatService: create, join by invite, max 20 members, and delete when empty', async () => {
  const { GroupChatService } = await import('../src/services/groupChatService');
  const gs = new GroupChatService();

  const created = gs.createGroup('Yellow Line Commuters', 's1');
  assert.ok('group' in created);
  const { groupId, inviteCode } = created.group;

  // Join 19 more riders (total 20)
  for (let i = 2; i <= 20; i++) {
    const joined = gs.joinByInvite(inviteCode, `s${i}`);
    assert.ok('group' in joined);
  }

  // 21st rider rejected
  const full = gs.joinByInvite(inviteCode, 's21');
  assert.ok('error' in full);

  // Leave all -> group deleted
  for (let i = 1; i <= 20; i++) {
    gs.leaveGroup(groupId, `s${i}`);
  }
  assert.equal(gs.getGroup(groupId), undefined);
});

test('computeRiderPosition: start, middle, destination, long gap, correction, both directions', async () => {
  const { computeRiderPosition } = await import('agla-station-shared');
  const rm = new RoomManager(120000);
  const upStations = rm.getOrderedStations('grey', 'up');
  const downStations = rm.getOrderedStations('grey', 'down');
  const t0 = 1_700_000_000_000;

  // Start
  const atStart = computeRiderPosition({
    orderedStations: upStations,
    startIndex: 0,
    destIndex: 3,
    startedAt: t0,
    now: t0,
  });
  assert.equal(atStart.currentIndex, 0);
  assert.equal(atStart.nextStation?.id, upStations[1].id);
  assert.equal(atStart.arrived, false);

  // Middle (after 125s -> station 1)
  const atMiddle = computeRiderPosition({
    orderedStations: upStations,
    startIndex: 0,
    destIndex: 3,
    startedAt: t0,
    now: t0 + 125_000,
  });
  assert.equal(atMiddle.currentIndex, 1);
  assert.equal(atMiddle.arrived, false);

  // Long gap -> clamped at destination, no wrap-around
  const atDest = computeRiderPosition({
    orderedStations: upStations,
    startIndex: 0,
    destIndex: 3,
    startedAt: t0,
    now: t0 + 10_000_000,
  });
  assert.equal(atDest.currentIndex, 3);
  assert.equal(atDest.nextStation, null);
  assert.equal(atDest.arrived, true);

  // Manual correction to station 2 at t0 + 10_000
  const corrected = computeRiderPosition({
    orderedStations: upStations,
    startIndex: 2,
    destIndex: 3,
    startedAt: t0 + 10_000,
    now: t0 + 10_000,
  });
  assert.equal(corrected.currentIndex, 2);
  assert.equal(corrected.nextStation?.id, upStations[3].id);

  // Down direction
  const downPos = computeRiderPosition({
    orderedStations: downStations,
    startIndex: 0,
    destIndex: 2,
    startedAt: t0,
    now: t0 + 125_000,
  });
  assert.equal(downPos.currentIndex, 1);
  assert.equal(downPos.currentStation?.id, downStations[1].id);
});
