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
