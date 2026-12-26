import { io, Socket } from 'socket.io-client';
import { SOCKET_EVENTS, RoomStatePayload } from 'agla-station-shared';

const SERVER_URL = process.env.SERVER_URL || 'http://localhost:4000';
const RIDER_COUNT = 30;

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function connectRider(index: number): Promise<Socket> {
  const socket = io(SERVER_URL, {
    reconnection: false,
    timeout: 5000,
    auth: { sessionId: `sim_sess_${index}_${Date.now()}` },
  });

  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Rider ${index} connect timeout`)), 5000);
    socket.once('connect', () => {
      clearTimeout(timer);
      resolve();
    });
    socket.once('connect_error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });

  return socket;
}

async function runSimulation() {
  console.log(`Starting 30-rider simulation against ${SERVER_URL}...`);
  const riders: Socket[] = [];

  try {
    // 1. Connect 30 riders and join yellow:up or blue:up
    for (let i = 0; i < RIDER_COUNT; i++) {
      const s = await connectRider(i);
      riders.push(s);

      const lineId = i % 2 === 0 ? 'yellow' : 'blue';
      const destStationId = lineId === 'yellow' ? 'rajiv-chowk' : 'mandi-house';
      s.emit(SOCKET_EVENTS.ROOM_JOIN, {
        lineId,
        direction: 'up',
        destStationId,
        name: `SimRider_${i}`,
      });
    }
    await wait(500);
    console.log(`Connected and joined ${riders.length} riders.`);

    // 2. Room switching for 10 riders
    for (let i = 0; i < 10; i++) {
      riders[i].emit(SOCKET_EVENTS.ROOM_JOIN, {
        lineId: 'violet',
        direction: 'up',
        destStationId: 'kalkaji-mandir',
        name: `SimRider_${i}`,
      });
    }
    await wait(400);
    console.log('10 riders switched rooms to violet:up.');

    // 3. Reconnect 5 riders
    for (let i = 10; i < 15; i++) {
      riders[i].disconnect();
      const reconnected = await connectRider(i);
      riders[i] = reconnected;
      reconnected.emit(SOCKET_EVENTS.ROOM_JOIN, {
        lineId: 'yellow',
        direction: 'up',
        destStationId: 'rajiv-chowk',
        name: `SimRider_${i}`,
      });
    }
    await wait(400);
    console.log('5 riders disconnected and reconnected.');

    // 4. Test manual advance gate: must fail with a clear message (not hang) when ENABLE_DEV_TOOLS is off
    const probe = riders[0];
    const devResult = await new Promise<'advanced' | 'blocked'>((resolve) => {
      const timer = setTimeout(() => resolve('blocked'), 2000);
      probe.once('error:notice', (err: { message?: string }) => {
        clearTimeout(timer);
        console.log(`Manual advance blocked as expected: "${err?.message}"`);
        resolve('blocked');
      });
      probe.once(SOCKET_EVENTS.STATION_ADVANCE, () => {
        clearTimeout(timer);
        resolve('advanced');
      });
      probe.emit(SOCKET_EVENTS.STATION_ADVANCE_MANUAL);
    });

    if (devResult !== 'advanced') {
      throw new Error('Station advance did not happen: ENABLE_DEV_TOOLS is off or advance was blocked.');
    }
    console.log('Manual advance succeeded (ENABLE_DEV_TOOLS=true).');

    console.log('Simulation completed successfully.');
  } finally {
    for (const s of riders) {
      if (s.connected) s.disconnect();
    }
  }
}

runSimulation().catch((err) => {
  console.error('Simulation failed:', err.message || err);
  process.exit(1);
});
