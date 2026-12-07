import { randomInt, randomUUID } from 'node:crypto';
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { WebSocket, WebSocketServer } from 'ws';
import { STEP, clamp, type Hero, type Input } from '../shared/game.js';
import { isMapId } from '../shared/maps.js';
import { ROOM_CAP } from '../shared/switchyard.js';
import { Room } from './room.js';

const port = Number(process.env.PORT ?? 3001);
const webRoot = resolve('dist/client');
const rooms = new Map<string, Room>();
const contentTypes: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webp': 'image/webp',
};
const server = createServer((req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
    if (pathname === '/health') {
      res.writeHead(200, { 'Content-Type': 'text/plain' }).end('ok');
      return;
    }
    const file = resolve(webRoot, pathname === '/' ? 'index.html' : `.${pathname}`);
    if (!file.startsWith(webRoot + sep) || !statSync(file).isFile()) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'Content-Type': contentTypes[extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).on('error', () => res.destroy()).pipe(res);
  } catch {
    res.writeHead(404).end('In development, open the Vite URL printed by npm run dev.');
  }
});

const sockets = new WebSocketServer({ server, path: '/socket', maxPayload: 4096, perMessageDeflate: false });
type Session = { id: string; socket: WebSocket; room?: Room; alive: boolean };
const clients = new Set<Session>();

function send(session: Session, message: object) {
  if (session.socket.readyState === WebSocket.OPEN && session.socket.bufferedAmount < 128 * 1024) {
    session.socket.send(JSON.stringify(message));
  }
}

function codeForRoom() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code: string;
  do {
    code = Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('');
  } while (rooms.has(code));
  return code;
}

function leave(session: Session) {
  const room = session.room;
  session.room = undefined;
  if (!room) return;
  room.remove(session.id);
  if (!room.humans.length) rooms.delete(room.code);
}

function parseInput(packet: Record<string, unknown>): Input | undefined {
  const { x, y, seq, aim, pitch } = packet;
  if (typeof x !== 'number' || typeof y !== 'number' || typeof seq !== 'number'
    || typeof aim !== 'number' || typeof pitch !== 'number' || ![x, y, aim, pitch].every(Number.isFinite)
    || !Number.isSafeInteger(seq) || seq < 1) return;
  return {
    x: clamp(x, -1, 1), y: clamp(y, -1, 1), seq, aim: aim % (2 * Math.PI), pitch: clamp(pitch, -1.48, 1.48),
    jump: packet.jump === true, sprint: packet.sprint === true,
    fire: packet.fire === true, ads: packet.ads === true, firePress: packet.firePress === true, shift: packet.shift === true, ability: packet.ability === true, reload: packet.reload === true,
  };
}

function message(session: Session, packet: Record<string, unknown>) {
  const error = (text: string) => send(session, { type: 'error', text });
  const hero: Hero = packet.hero === 'rift' ? 'rift' : 'volt';
  const weapon = packet.weapon === 'sniper' ? 'sniper' : 'carbine';
  if (packet.type === 'create' || packet.type === 'join') {
    const name = (typeof packet.name === 'string' ? packet.name : '').trim().replace(/\s+/g, ' ').slice(0, 18) || 'Guest';
    const code = typeof packet.code === 'string' ? packet.code.toUpperCase().trim() : '';
    let room: Room;
    if (packet.type === 'join') {
      const existing = rooms.get(code);
      if (!existing) return error('Room code expired or incorrect.');
      if (existing === session.room) return;
      if (existing.humans.length >= (existing.mode === 'duel' ? 2 : ROOM_CAP)) return error('That room is full.');
      if (existing.mode === 'practice' && (existing.phase === 'live' || existing.phase === 'countdown')) {
        return error('Your friend is in a solo drill. Ask them to return to the room.');
      }
      room = existing;
    } else {
      room = new Room(codeForRoom(), session.id, isMapId(packet.map) ? packet.map : undefined);
      rooms.set(room.code, room);
    }
    leave(session);
    session.room = room;
    room.add(session.id, name, hero, weapon);
    if (packet.type === 'create' && packet.mode === 'duel') room.selectMode('duel');
    send(session, { type: 'joined', state: room.state() });
    return;
  }
  if (packet.type === 'leave') {
    leave(session);
    return;
  }
  const room = session.room;
  if (!room) return;
  if (packet.type === 'input') {
    const input = parseInput(packet);
    if (input) room.enqueue(session.id, input);
    return;
  }
  if (packet.type === 'hero' && (room.phase === 'lobby' || room.phase === 'results')) {
    const player = room.players.get(session.id);
    if (player) player.hero = hero;
    return;
  }
  if (packet.type === 'weapon' && (room.phase === 'lobby' || room.phase === 'results')) {
    const player = room.players.get(session.id);
    if (player) player.weapon = weapon;
    return;
  }
  if (packet.type === 'team' && (packet.team === 'blue' || packet.team === 'red')) {
    if (!room.switchTeam(session.id, packet.team)) error('This team has no open slots.');
    return;
  }
  if (room.host !== session.id) return;
  if (packet.type === 'mode' && (packet.mode === 'duel' || packet.mode === 'ffa' || packet.mode === 'teams')) {
    if (!room.selectMode(packet.mode)) error('1v1 requires a room with at most two players.');
    return;
  }
  if (packet.type === 'map' && room.phase === 'lobby' && isMapId(packet.map)) room.map = packet.map;
  if (packet.type === 'start' && (room.phase === 'lobby' || room.phase === 'results')) {
    const mode = packet.mode === 'teams' || packet.mode === 'ffa' || packet.mode === 'practice' || packet.mode === 'duel' ? packet.mode : undefined;
    if ((mode ?? room.mode) === 'duel' && room.humans.length !== 2) return error('Invite one opponent to start 1v1.');
    if (mode === 'practice' && room.humans.length > 1) return error('Solo Hunt requires one player.');
    if (mode === 'teams' && packet.fill === false && new Set(room.humans.map(player => player.team)).size < 2) {
      return error('Put a player on each team or enable AI fill.');
    }
    room.start(mode, typeof packet.fill === 'boolean' ? packet.fill : undefined);
  }
  if (packet.type === 'lobby') room.lobby();
  if (packet.type === 'finish' && room.mode === 'practice' && room.phase === 'live') room.finish();
}

sockets.on('connection', socket => {
  const session: Session = { id: randomUUID(), socket, alive: true };
  clients.add(session);
  send(session, { type: 'hello', id: session.id });
  socket.on('pong', () => { session.alive = true; });
  socket.on('error', () => socket.terminate());
  socket.on('close', () => {
    leave(session);
    clients.delete(session);
  });
  socket.on('message', (data, binary) => {
    if (binary) return;
    try {
      const packet: unknown = JSON.parse(data.toString());
      if (packet && typeof packet === 'object' && !Array.isArray(packet)) message(session, packet as Record<string, unknown>);
    } catch {
      send(session, { type: 'error', text: 'Invalid room message.' });
    }
  });
});

const heartbeat = setInterval(() => {
  for (const client of clients) {
    if (!client.alive) client.socket.terminate();
    else {
      client.alive = false;
      client.socket.ping();
    }
  }
}, 15_000);
heartbeat.unref();

let nextTick = performance.now();
let frame = 0;
setInterval(() => {
  const now = performance.now();
  let steps = 0;
  while (now >= nextTick && steps++ < 5) {
    nextTick += STEP * 1000;
    frame++;
    for (const room of rooms.values()) room.step();
    if (frame % 3 !== 0) continue;
    const states = new Map<Room, string>();
    for (const { room, socket } of clients) {
      if (!room || socket.readyState !== WebSocket.OPEN || socket.bufferedAmount > 128 * 1024) continue;
      let snapshot = states.get(room);
      if (!snapshot) {
        snapshot = JSON.stringify({ type: 'state', state: room.state() });
        states.set(room, snapshot);
      }
      socket.send(snapshot);
    }
    for (const room of rooms.values()) room.effects = [];
  }
  if (nextTick < now - STEP * 1000 * 5) nextTick = now;
}, 4);

server.listen(port, '0.0.0.0', () => console.log(`Crossline room service listening on http://localhost:${port}`));
