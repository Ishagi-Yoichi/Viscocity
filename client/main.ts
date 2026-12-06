import './style.css';
import { BOOST_SPEED, HP, KILL_GOAL, MAG, SPEED, STEP, clamp, distance, heroes, neutralInput, walk,
  type Body, type Fighter, type Hero, type Input, type RoomState } from '../shared/game.js';
import { AudioRack } from './audio.js';
import { abilityIcon, portrait, speaker } from './icons.js';
import { Renderer } from './renderer.js';

const node = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = node<HTMLCanvasElement>('view');
const nickname = node<HTMLInputElement>('nickname');
const codeInput = node<HTMLInputElement>('join-code');
const quality = node<HTMLSelectElement>('quality');
const audio = new AudioRack();
const frames: RoomState[] = [];
const keys = new Set<string>();
const edges = { shift: false, ability: false, jump: false, reload: false };
const feed: { text: string; expires: number }[] = [];
let renderer: Renderer | undefined;
let state: RoomState | undefined;
let clientId = '';
let socket: WebSocket;
let selected: Hero = 'volt';
let sequence = 0;
let pending: Input[] = [];
let body: Body | undefined;
let lastSnapshot = 0;
let yaw = 0;
let pitch = 0;
let firing = false;
let trigger = false;
let soloRequested = false;
let shootAt = -1000;
let stepAt = -1000;
let hitAt = 0;
let hitKill = false;
let damageAt = 0;
let lobbyKey = '';
let resultKey = '';
let feedKey = '';
let hudHero: Hero | undefined;
let playStarted = false;

const stored = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const remember = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* Storage is optional. */ } };
const text = (element: HTMLElement, value: string) => { if (element.textContent !== value) element.textContent = value; };
const show = (id: string, visible: boolean) => { node(id).hidden = !visible; };
const self = (room = state) => room?.players.find(player => player.id === clientId);
const inMatch = () => state?.phase === 'live' || state?.phase === 'countdown';
const locked = () => document.pointerLockElement === canvas;
const invite = (code?: string) => {
  const url = new URL(location.href);
  url.search = '';
  if (code) url.searchParams.set('room', code);
  return url;
};
const inform = (message: string) => text(node('notice'), message);
const reset = () => {
  keys.clear();
  firing = trigger = false;
  edges.shift = edges.ability = edges.jump = edges.reload = false;
};

nickname.value = stored('crossline-name') ?? '';
codeInput.value = new URL(location.href).searchParams.get('room')?.toUpperCase().slice(0, 6) ?? '';
quality.value = stored('crossline-quality') ?? '1';
selected = stored('crossline-hero') === 'rift' ? 'rift' : 'volt';
audio.muted = stored('crossline-mute') === 'true';
try {
  renderer = new Renderer(canvas);
  renderer.setQuality(Number(quality.value));
} catch {
  inform('This game needs WebGL 2. Check that graphics acceleration is enabled in your browser.');
}

function send(data: object) {
  if (socket?.readyState !== WebSocket.OPEN) {
    inform('Connecting to the room server. Try again in a moment.');
    return false;
  }
  socket.send(JSON.stringify(data));
  return true;
}

function capture() {
  if (!renderer) return;
  try { audio.enable(); } catch { /* The game can run muted. */ }
  if (locked()) return;
  try {
    const request = canvas.requestPointerLock();
    void request?.catch(() => {
      text(node('pause-copy'), 'Mouse capture was blocked. Click Deploy to try again.');
      refreshView();
    });
  } catch {
    text(node('pause-copy'), 'Mouse capture was blocked. Click Deploy to try again.');
  }
}

function release() {
  reset();
  if (socket?.readyState === WebSocket.OPEN && inMatch()) send({ type: 'input', ...neutralInput(++sequence), aim: yaw, pitch });
}

function refreshView() {
  const live = inMatch();
  const results = state?.phase === 'results';
  const menu = !live && !results;
  show('menu', menu); show('shade', menu); show('header', menu || (live && !locked())); show('footer', menu);
  show('hud', live); show('pause-panel', live && !locked()); show('results', results);
  show('entry', !state); show('room', !!state);
  if (live && !locked()) {
    text(node('pause-title'), playStarted ? 'Ready to continue?' : 'Ready to deploy?');
    text(node('resume'), playStarted ? 'Resume ↗' : 'Deploy ↗');
    text(node('end-match'), state?.host === clientId ? state?.mode === 'practice' ? 'End Hunt' : 'Back to Room' : 'Leave Room');
  }
  if (!state) {
    lobbyKey = resultKey = '';
    return;
  }
  if (menu) {
    const roster = state.players.filter(player => !player.dummy);
    const key = JSON.stringify([state.code, state.host, roster.map(player => [player.id, player.hero, player.name])]);
    if (key !== lobbyKey) {
      lobbyKey = key;
      text(node('code'), state.code);
      node('roster').replaceChildren(...roster.map(player => {
        const li = document.createElement('li');
        const name = document.createElement('span');
        const role = document.createElement('small');
        name.textContent = player.name + (player.id === clientId ? ' (you)' : '');
        role.textContent = heroes[player.hero].name + (player.id === state?.host ? ' · Host' : '');
        li.append(name, role);
        return li;
      }));
      const start = node<HTMLButtonElement>('start');
      start.disabled = state.host !== clientId || !renderer;
      text(start, state.host !== clientId ? 'Waiting for host' : roster.length > 1 ? 'Start FFA ↗' : 'Start Hunt ↗');
    }
  }
  if (results) {
    const roster = state.players.filter(player => !player.dummy).sort((a, b) => b.kills - a.kills);
    const key = JSON.stringify([state.code, state.host, state.winners, roster.map(player => [player.id, player.kills])]);
    if (key !== resultKey) {
      resultKey = key;
      text(node('result-title'), state.mode === 'practice' ? 'Hunt complete' : state.winners.length > 1 ? 'Shared win' : `${state.winners[0] ?? 'Nobody'} wins`);
      node('result-players').replaceChildren(...roster.map(player => {
        const row = document.createElement('p');
        const name = document.createElement('span');
        name.textContent = player.name;
        const score = document.createElement('strong');
        score.textContent = `${player.kills} ${state?.mode === 'practice' ? 'sentinels' : 'kills'}`;
        row.append(name, score);
        return row;
      }));
      show('rematch', state.host === clientId); show('back-room', state.host === clientId);
    }
  }
}

function leaveRoom() {
  send({ type: 'leave' });
  state = undefined;
  frames.length = 0;
  pending = [];
  body = undefined;
  codeInput.value = '';
  history.replaceState({}, '', invite());
  if (locked()) document.exitPointerLock();
  reset();
  renderer?.reset();
  inform('');
  refreshView();
}

function setHero(next: Hero, submit: boolean) {
  selected = next;
  remember('crossline-hero', selected);
  for (const button of node('heroes').querySelectorAll('button')) button.setAttribute('aria-pressed', String(button.dataset.hero === next));
  if (state && submit) send({ type: 'hero', hero: selected });
}

for (const hero of ['volt', 'rift'] as const) {
  const button = document.createElement('button');
  button.className = 'secondary hero';
  button.style.setProperty('--hero', heroes[hero].color);
  button.dataset.hero = hero;
  button.innerHTML = `${portrait(hero)}<span>${heroes[hero].name}</span>`;
  button.addEventListener('click', () => setHero(hero, true));
  node('heroes').append(button);
}
setHero(selected, false);
if (codeInput.value && renderer) inform(`You’ve been invited to room ${codeInput.value}.`);

const sound = node<HTMLButtonElement>('sound');
function paintSound() {
  sound.innerHTML = speaker(audio.muted);
  sound.setAttribute('aria-label', audio.muted ? 'Unmute audio' : 'Mute audio');
  sound.setAttribute('aria-pressed', String(audio.muted));
}
paintSound();
sound.addEventListener('click', () => {
  audio.muted = !audio.muted;
  remember('crossline-mute', String(audio.muted));
  paintSound();
});
quality.addEventListener('change', () => {
  renderer?.setQuality(Number(quality.value));
  remember('crossline-quality', quality.value);
});

function create(solo: boolean) {
  if (!renderer) return;
  remember('crossline-name', nickname.value.trim());
  inform('');
  soloRequested = solo;
  if (send({ type: 'create', name: nickname.value, hero: selected }) && solo) capture();
}
node('practice').addEventListener('click', () => create(true));
node('create').addEventListener('click', () => create(false));
node('join-form').addEventListener('submit', event => {
  event.preventDefault();
  if (!renderer) return;
  const code = codeInput.value.trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) return inform('Enter the six-character room code.');
  remember('crossline-name', nickname.value.trim());
  soloRequested = false;
  send({ type: 'join', name: nickname.value, hero: selected, code });
});
node('copy').addEventListener('click', async () => {
  if (!state) return;
  const url = invite(state.code).toString();
  try { await navigator.clipboard.writeText(url); inform('Invite copied.'); }
  catch { window.prompt('Copy the invite link:', url); }
});
function start() { if (send({ type: 'start' })) capture(); }
node('start').addEventListener('click', start);
node('rematch').addEventListener('click', start);
node('resume').addEventListener('click', capture);
node('pause').addEventListener('click', () => { if (locked()) document.exitPointerLock(); });
node('leave').addEventListener('click', leaveRoom);
node('leave-result').addEventListener('click', leaveRoom);
node('back-room').addEventListener('click', () => send({ type: 'lobby' }));
node('end-match').addEventListener('click', () => {
  if (state?.host !== clientId) leaveRoom();
  else send({ type: state.mode === 'practice' && state.phase === 'live' ? 'finish' : 'lobby' });
});

function snapshot(room: RoomState) {
  const now = performance.now();
  const previous = state;
  const player = self(room);
  const old = self(previous);
  const changingRoom = previous?.code !== room.code;
  const newRound = room.phase === 'countdown' && previous?.phase !== 'countdown';
  if (newRound || changingRoom) {
    frames.length = 0; pending = []; feed.length = 0;
    renderer?.reset();
    playStarted = false;
    reset();
  }
  const respawn = player?.hp && old && !old.hp;
  if (player && (changingRoom || newRound || respawn || (previous?.phase === 'lobby' && room.phase === 'live'))) {
    yaw = player.aim;
    pitch = player.pitch;
    pending = [];
  }
  state = room;
  lastSnapshot = now;
  frames.push(room);
  if (frames.length > 9) frames.shift();
  if (player) {
    const pose = { x: player.x, y: player.y, h: player.h, vertical: player.vertical, grounded: player.grounded };
    const immobilized = room.tells.some(tell => tell.owner === clientId && (tell.kind === 'phase' || tell.kind === 'arcTell'));
    pending = room.phase === 'live' && player.hp && !immobilized ? pending.filter(input => input.seq > player.ack) : [];
    body = pending.reduce((position, input) => walk(position, input, speed(player, input, room.tick)), pose);
  }
  if (room.phase === 'live' || room.phase === 'results') for (const effect of room.effects) {
    renderer?.accept(effect, room.players, clientId, now);
    const local = effect.owner === clientId || effect.target === clientId;
    if (effect.kind !== 'shot' || effect.owner !== clientId || now - shootAt > 220) {
      if (local || (player && distance(player, effect) < 22)) audio.effect(effect.kind, local);
    }
    if ((effect.kind === 'hit' || effect.kind === 'elim') && effect.owner === clientId) {
      hitAt = now + (effect.kind === 'elim' ? 240 : 125);
      hitKill = effect.kind === 'elim';
    }
    if (effect.kind === 'hit' && effect.target === clientId) damageAt = now + 285;
    if (effect.kind === 'elim') {
      const source = room.players.find(item => item.id === effect.owner);
      const target = room.players.find(item => item.id === effect.target);
      if (source && target) feed.unshift({ text: `${source.name}  ›  ${target.name}`, expires: now + 2600 });
      feed.length = Math.min(feed.length, 4);
    }
  }
  if (room.phase === 'results' && locked()) document.exitPointerLock();
  if (room.phase === 'lobby' && previous && inPreviousMatch(previous) && locked()) document.exitPointerLock();
  refreshView();
}

function inPreviousMatch(room: RoomState) { return room.phase === 'live' || room.phase === 'countdown'; }

function connect() {
  const badge = node('connection');
  text(badge, 'Connecting');
  socket = new WebSocket(`${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/socket`);
  socket.addEventListener('open', () => {
    badge.classList.add('online');
    text(badge, 'Online');
  });
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    if (message.type === 'hello') clientId = message.id;
    if (message.type === 'joined') {
      inform('');
      snapshot(message.state);
      history.replaceState({}, '', invite(message.state.code));
      if (soloRequested) send({ type: 'start' });
      soloRequested = false;
    }
    if (message.type === 'state' && message.state.code === state?.code) snapshot(message.state);
    if (message.type === 'error') {
      soloRequested = false;
      inform(message.text);
      if (locked() && !inMatch()) document.exitPointerLock();
    }
  });
  socket.addEventListener('close', () => {
    badge.classList.remove('online');
    text(badge, 'Offline');
    if (state) codeInput.value = state.code;
    state = undefined;
    if (locked()) document.exitPointerLock();
    reset();
    refreshView();
    inform('Room connection lost. Join again when the server is online.');
    window.setTimeout(connect, 1600);
  });
}
connect();
refreshView();

const controlKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight', 'KeyR', 'KeyE', 'Space', 'ControlLeft', 'ControlRight']);
window.addEventListener('keydown', event => {
  if (!locked() || !inMatch() || !controlKeys.has(event.code)) return;
  event.preventDefault();
  keys.add(event.code);
  if (event.repeat) return;
  if (event.code.startsWith('Shift')) edges.shift = true;
  if (event.code === 'Space') edges.jump = true;
  if (event.code === 'KeyE') edges.ability = true;
  if (event.code === 'KeyR') edges.reload = true;
});
window.addEventListener('keyup', event => keys.delete(event.code));
window.addEventListener('mousemove', event => {
  if (!locked() || !inMatch()) return;
  yaw = (yaw + clamp(event.movementX, -200, 200) * .00225) % (Math.PI * 2);
  pitch = clamp(pitch - clamp(event.movementY, -200, 200) * .00225, -1.48, 1.48);
});
canvas.addEventListener('mousedown', event => {
  if (event.button !== 0 || !locked() || !inMatch()) return;
  firing = trigger = true;
});
window.addEventListener('mouseup', event => { if (event.button === 0) firing = false; });
window.addEventListener('blur', release);
document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });
document.addEventListener('pointerlockchange', () => {
  if (!locked()) release();
  else if (inMatch()) playStarted = true;
  refreshView();
});
document.addEventListener('pointerlockerror', () => {
  text(node('pause-copy'), 'Mouse capture was blocked. Click Deploy to try again.');
  refreshView();
});

function speed(player: Fighter, input: Input, tick: number) {
  return player.boost > tick ? BOOST_SPEED : input.sprint && !input.fire ? SPEED * 1.23 : SPEED;
}
function sprinting() { return keys.has('ControlLeft') || keys.has('ControlRight'); }
function moving() { return Number(['KeyW', 'KeyA', 'KeyS', 'KeyD'].some(key => keys.has(key))); }

function inputTick(now: number) {
  const player = self();
  if (state?.phase !== 'live' || !player?.hp || !body || !locked()) {
    edges.shift = edges.ability = edges.jump = edges.reload = false;
    return;
  }
  const forward = Number(keys.has('KeyW')) - Number(keys.has('KeyS'));
  const side = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
  const input: Input = {
    seq: ++sequence, x: Math.cos(yaw) * forward - Math.sin(yaw) * side,
    y: Math.sin(yaw) * forward + Math.cos(yaw) * side, aim: yaw, pitch, ...edges,
    sprint: sprinting(), fire: firing || trigger,
  };
  trigger = false;
  edges.shift = edges.ability = edges.jump = edges.reload = false;
  if (socket.readyState !== WebSocket.OPEN || socket.bufferedAmount > 16_000) return;
  socket.send(JSON.stringify({ type: 'input', ...input }));
  const casts = state.tells.filter(tell => tell.owner === clientId);
  if (!casts.some(tell => tell.kind === 'phase' || tell.kind === 'arcTell')) {
    body = walk(body, input, speed(player, input, state.tick));
    pending.push(input);
    if (pending.length > 16) pending.shift();
  }
  if (input.fire && player.ammo && !player.reload && !casts.length && now - shootAt >= 132) {
    shootAt = now;
    renderer?.fire(now);
    audio.effect('shot', true);
  }
  if ((forward || side) && body.grounded && now - stepAt > (input.sprint ? 255 : 370)) {
    stepAt = now;
    audio.footstep();
  }
}

function remotePlayers(room: RoomState, tick: number) {
  const after = frames.find(sample => sample.tick >= tick) ?? room;
  const before = frames.filter(sample => sample.tick <= tick).at(-1) ?? after;
  const t = before.tick === after.tick ? 1 : clamp((tick - before.tick) / (after.tick - before.tick), 0, 1);
  return room.players.map(player => {
    if (player.id === clientId) return player;
    const a = before.players.find(item => item.id === player.id);
    const b = after.players.find(item => item.id === player.id);
    if (!a?.hp || !b?.hp || distance(a, b) > 1.8) return player;
    const angle = Math.atan2(Math.sin(b.aim - a.aim), Math.cos(b.aim - a.aim));
    return {
      ...player, x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, h: a.h + (b.h - a.h) * t,
      aim: a.aim + angle * t, pitch: a.pitch + (b.pitch - a.pitch) * t,
    };
  });
}

function updateHud(room: RoomState, player: Fighter, tick: number, now: number) {
  if (hudHero !== player.hero) {
    hudHero = player.hero;
    const info = heroes[player.hero];
    node('portrait').innerHTML = portrait(player.hero);
    node('portrait').style.setProperty('--hero', info.color);
    text(node('operator-name'), info.name);
    node('abilities').style.setProperty('--hero', info.color);
    node('abilities').innerHTML = (['shift', 'ability'] as const).map(slot =>
      `<div class="ability"><i></i>${abilityIcon(player.hero, slot)}<div><strong>${info[slot]}</strong><kbd>${slot === 'shift' ? 'SHIFT' : 'E'}</kbd><small></small></div></div>`,
    ).join('');
  }
  const practice = room.mode === 'practice';
  const seconds = Math.max(0, Math.ceil((room.ends - tick) / 60));
  text(node('health'), String(player.hp));
  text(node('ammo'), String(player.ammo).padStart(2, '0'));
  node('health-bar').style.width = `${player.hp / HP * 100}%`;
  node('mag-bar').style.width = `${player.ammo / MAG * 100}%`;
  text(node('mode'), practice ? 'SOLO HUNT' : 'FREE-FOR-ALL');
  text(node('score'), practice ? `${player.kills} ELIMS` : `${player.kills} / ${KILL_GOAL}`);
  text(node('clock'), practice ? `${room.players.filter(item => item.dummy && item.hp > 0).length} SENTINELS ACTIVE` : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`);
  text(node('objective'), practice ? 'Track the sentinels' : 'First to 15 eliminations');
  text(node('sector'), player.h > 2.2 && player.y < 11 ? 'NORTH GALLERY' : player.y > 30 ? 'SOUTH SERVICE YARD'
    : player.x < 15 ? 'WEST DEPOT' : player.x > 41 ? 'EAST CARGO YARD' : 'CENTRAL LOADING HALL');
  const bearing = ((yaw * 180 / Math.PI + 90) % 360 + 360) % 360;
  const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const index = Math.round(bearing / 45) % 8;
  text(node('compass').children[0] as HTMLElement, directions[(index + 7) % 8]);
  text(node('compass').children[1] as HTMLElement, `${directions[index]} ${Math.floor(bearing)}°`);
  text(node('compass').children[2] as HTMLElement, directions[(index + 1) % 8]);
  for (const [index, slot] of (['shift', 'ability'] as const).entries()) {
    const card = node('abilities').children[index] as HTMLElement;
    const remainder = Math.max(0, player[slot] - tick);
    const max = slot === 'shift' ? heroes[player.hero].shiftTicks : heroes[player.hero].abilityTicks;
    card.classList.toggle('ready', remainder <= 0);
    card.querySelector('i')!.style.height = `${clamp(remainder / max, 0, 1) * 100}%`;
    text(card.querySelector('small')!, remainder ? `${Math.ceil(remainder / 6) / 10}s` : 'Ready');
  }
  const crosshair = node('crosshair');
  crosshair.classList.toggle('hit', now < hitAt);
  crosshair.classList.toggle('kill', hitKill && now < hitAt);
  crosshair.style.setProperty('--gap', `${5 + moving() * 2 + Math.max(0, 1 - (now - shootAt) / 145) * 7}px`);
  node('damage').style.opacity = String(Math.max(0, (damageAt - now) / 285) * .72);
  const announcement = room.phase === 'countdown' ? String(Math.max(1, seconds)) : player.hp <= 0
    ? `Respawning in ${Math.max(1, Math.ceil((player.respawn - tick) / 60))}` : player.reload > tick ? 'Reloading' : '';
  show('announcement', Boolean(announcement));
  text(node('announcement'), announcement);
  const recent = feed.filter(item => item.expires > now);
  const signature = recent.map(item => item.text).join('\n');
  if (signature !== feedKey) {
    feedKey = signature;
    node('feed').replaceChildren(...recent.map(item => {
      const row = document.createElement('div');
      text(row, item.text);
      return row;
    }));
  }
}

let priorFrame = performance.now();
let accumulator = 0;
function frame(now: number) {
  accumulator += Math.min(.075, (now - priorFrame) / 1000);
  priorFrame = now;
  while (accumulator >= STEP) { inputTick(now); accumulator -= STEP; }
  const room = state;
  const player = self(room);
  if (room && player && body && (inMatch() || room.phase === 'results')) {
    const tick = room.tick + Math.min(4, (now - lastSnapshot) / (STEP * 1000));
    const reload = Math.max(0, (player.reload - tick) * STEP);
    const pace = player.grounded && locked() ? moving() : 0;
    renderer?.draw(now, remotePlayers(room, tick - 3), room.tells, clientId, { ...body, aim: yaw, pitch },
      pace, sprinting() && !firing, reload, player.hp > 0 && inMatch());
    if (inMatch()) updateHud(room, player, tick, now);
  } else renderer?.draw(now, [], [], '', undefined, 0, false, 0, false);
  requestAnimationFrame(frame);
}
if (renderer) requestAnimationFrame(frame);
