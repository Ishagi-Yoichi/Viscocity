import './style.css';
import { BEAM_RANGE, BEAM_TICKS, WALL_TICKS, SLIDE_TICKS, HP, KILL_GOAL, TEAM_GOAL, MAG, RELOAD_STAGES, SPEED, STEP, SURGE_TICKS,
  advanceOrb, canVaultWall, clamp, combatRay, distance, fighterEyes, gravityPull, heading, heroIds, heroes, isHero, neutralInput, raySurface, reloadProgress, stepControls, phaseTarget, previewOrb, shotDirection, weapons,
  type Effect, type Fighter, type GravityOrb, type Hero, type Input, type RoomState, type Telegraph, type Weapon, type Mode } from '../shared/game.js';
import { AudioRack } from './audio.js';
import { abilityIcon, portrait, speaker } from './icons.js';
import { Renderer } from './renderer.js';
import { Radar } from './radar.js';
import { defaultMap, isMapId, mapIds, maps, type MapId } from '../shared/maps.js';
import { ROOM_CAP } from '../shared/switchyard.js';

const node = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = node<HTMLCanvasElement>('view');
const nickname = node<HTMLInputElement>('nickname');
const codeInput = node<HTMLInputElement>('join-code');
const quality = node<HTMLSelectElement>('quality');
const audio = new AudioRack();
const radar = new Radar(node<HTMLCanvasElement>('radar'));
const weaponChoice = node<HTMLSelectElement>('weapon-choice');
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
let prediction: Fighter | undefined;
let predictionTick = 0;
let predictedOrb: GravityOrb | undefined;
const predictedShots = new Set<number>();
let lastSnapshot = 0;
let yaw = 0;
let pitch = 0;
let firing = false;
let aiming = false;
let cast: { slot: 'shift' | 'ability'; code: string } | undefined;
let scoreboardKey = '';
let weapon: Weapon = 'carbine';
let trigger = false;
let soloRequested = false;
let shootAt = -1000;
let lastFootstep = -1000;
let recoil = 0;
let recoilTarget = 0;
let hitAngle = 0;
let damageAngle = 0;
let reloadCue = 0;
let reloadActive = false;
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
const savedMap = stored('crossline-map');
let selectedMap = isMapId(savedMap) ? savedMap : defaultMap;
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
  firing = trigger = aiming = false;
  cast = undefined;
  show('scoreboard', false);
  edges.shift = edges.ability = edges.jump = edges.reload = false;
};

weapon = stored('crossline-weapon') === 'sniper' ? 'sniper' : 'carbine';
weaponChoice.value = weapon;
weaponChoice.addEventListener('change', () => {
  weapon = weaponChoice.value === 'sniper' ? 'sniper' : 'carbine';
  remember('crossline-weapon', weapon);
  if (state) send({ type: 'weapon', weapon });
});
nickname.value = stored('crossline-name') ?? '';
codeInput.value = new URL(location.href).searchParams.get('room')?.toUpperCase().slice(0, 6) ?? '';
const savedQuality = stored('crossline-quality');
quality.value = savedQuality && ['0', '1', '2'].includes(savedQuality) ? savedQuality : '1';
const savedHero = stored('crossline-hero');
selected = isHero(savedHero) ? savedHero : 'volt';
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

const mapOptions = node('map-options');
<<<<<<< Updated upstream
=======
const previousMap = node<HTMLButtonElement>('previous-map');
const nextMap = node<HTMLButtonElement>('next-map');
let pendingRoomMap: MapId | undefined;
let scrolledMap: MapId | undefined;
const currentMap = () => state?.phase === 'lobby' && state.host === clientId && pendingRoomMap
  ? pendingRoomMap : state?.map ?? selectedMap;

function selectMap(map: MapId) {
  if (currentMap() === map) return;
  if (state) {
    if (state.phase !== 'lobby' || state.host !== clientId || !send({ type: 'map', map })) return;
    pendingRoomMap = map;
  }
  selectedMap = map;
  remember('crossline-map', map);
  paintMap();
}

function stepMap(direction: number) {
  const map = mapIds[mapIds.indexOf(currentMap()) + direction];
  if (map) selectMap(map);
}

previousMap.addEventListener('click', () => stepMap(-1));
nextMap.addEventListener('click', () => stepMap(1));

function bindCarousel(strip: HTMLElement) {
  strip.addEventListener('wheel', event => {
    if (Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
    const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? strip.clientWidth : 1;
    const limit = strip.scrollWidth - strip.clientWidth;
    const delta = event.deltaY * unit;
    if (limit <= 0 || (delta < 0 ? strip.scrollLeft <= 0 : strip.scrollLeft >= limit - 1)) return;
    event.preventDefault();
    strip.scrollLeft += delta;
  }, { passive: false });
  new ResizeObserver(() => {
    if (strip.clientWidth) revealCard(strip, false);
  }).observe(strip);
}

function revealCard(strip: HTMLElement, animate: boolean) {
  const card = strip.querySelector('[aria-pressed="true"]');
  if (!card) return;
  const viewport = strip.getBoundingClientRect();
  const tile = card.getBoundingClientRect();
  const offset = tile.left < viewport.left ? tile.left - viewport.left : Math.max(0, tile.right - viewport.right);
  if (offset) strip.scrollTo({ left: strip.scrollLeft + offset,
    behavior: animate && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant' });
}

bindCarousel(mapOptions);

>>>>>>> Stashed changes
for (const map of mapIds) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'map-option';
  button.dataset.map = map;
  const thumbnail = document.createElement('img');
  thumbnail.src = `${import.meta.env.BASE_URL}maps/${map}.webp`;
  thumbnail.alt = '';
  thumbnail.width = 512;
  thumbnail.height = 256;
  const label = document.createElement('span');
  label.textContent = maps[map].name;
  button.append(thumbnail, label);
  button.addEventListener('click', () => {
    if (state && (state.phase !== 'lobby' || state.host !== clientId || !send({ type: 'map', map }))) return;
    selectedMap = map;
    remember('crossline-map', map);
    if (!state) refreshView();
  });
  mapOptions.append(button);
}

function paintMap() {
  const map = state?.map ?? selectedMap;
  const info = maps[map];
  const canSelect = !state || state.host === clientId;
  text(node('map-heading'), canSelect ? 'Select map' : 'Host selects map');
  for (const button of mapOptions.querySelectorAll('button')) {
    const pressed = String(button.dataset.map === map);
    if (button.getAttribute('aria-pressed') !== pressed) button.setAttribute('aria-pressed', pressed);
    button.disabled = !canSelect;
  }
<<<<<<< Updated upstream
=======
  if (map !== scrolledMap && mapOptions.clientWidth) {
    revealCard(mapOptions, Boolean(scrolledMap));
    scrolledMap = map;
  }
>>>>>>> Stashed changes
  text(node('map-location'), info.location);
  text(node('map-title-first'), info.title[0].toUpperCase());
  text(node('map-title-last'), info.title[1].toUpperCase());
  text(node('map-copy'), info.copy);
  text(node('pause-map'), info.name);
  text(node('result-map'), info.name);
  const announcement = `First-person view of ${info.name}`;
  if (canvas.getAttribute('aria-label') !== announcement) canvas.setAttribute('aria-label', announcement);
  const title = `Crossline — ${info.name}`;
  if (document.title !== title) document.title = title;
  renderer?.setMap(map);
  radar.setMap(map);
}

function refreshView() {
  const live = inMatch();
  const results = state?.phase === 'results';
  const menu = !live && !results;
  show('menu', menu); show('shade', menu); show('header', menu || (live && !locked()));
  show('hud', live); show('pause-panel', live && !locked()); show('results', results);
  show('entry', !state); show('room', !!state); show('practice', !state); show('start', Boolean(state && state.mode !== 'teams'));
  show('room-size', !!state);
  show('team-deploy', menu && state?.mode === 'teams' && Boolean(state?.host === clientId));
  paintMap();
  node('interface').classList.toggle('paused', live && !locked());
  if (live && !locked()) {
    text(node('pause-title'), playStarted ? 'Ready to continue?' : 'Ready to deploy?');
    text(node('resume'), playStarted ? 'Resume ↗' : 'Deploy ↗');
    text(node('end-match'), state?.host === clientId ? state?.mode === 'practice' ? 'End Hunt' : 'Back to Room' : 'Leave Room');
  }
  if (!state) {
    lobbyKey = resultKey = '';
    text(node('deploy-mode'), 'Roam & Hunt');
    text(node('deploy-copy'), 'Solo hunt with three sentinels.');
    return;
  }
  if (menu) {
    const roster = state.players.filter(player => !player.dummy);
    const key = JSON.stringify([state.code, state.host, state.mode, roster.map(player => [player.id, player.hero, player.name, player.team, player.weapon])]);
    if (key !== lobbyKey) {
      lobbyKey = key;
      text(node('code'), state.code);
      const duel = state.mode === 'duel';
      const teams = state.mode === 'teams';
      const modeChoice = node<HTMLSelectElement>('room-mode');
      modeChoice.value = duel ? 'duel' : teams ? 'teams' : 'ffa';
      modeChoice.disabled = state.host !== clientId;
      text(node('room-size'), `${roster.length} / ${duel ? 2 : ROOM_CAP}`);
      text(node('deploy-mode'), duel ? '1v1 Duel' : teams ? 'Private 4v4' : roster.length > 1 ? 'Private Free-for-All' : 'Roam & Hunt');
      text(node('deploy-copy'), duel ? roster.length < 2 ? 'Invite one opponent to start 1v1.' : `First to ${KILL_GOAL} eliminations wins.`
        : state.mode === 'teams' ? `First team to ${TEAM_GOAL} eliminations.`
        : roster.length > 1 ? `First to ${KILL_GOAL} eliminations wins.` : 'Solo hunt with three sentinels.');
      if (!teams) {
        node('roster').classList.remove('team-rosters');
        const list = document.createElement('ol');
        list.className = 'roster';
        list.setAttribute('aria-label', duel ? '1v1 players' : 'Room players');
        for (const player of roster) {
          const row = document.createElement('li');
          const name = document.createElement('span');
          const loadout = document.createElement('small');
          name.textContent = player.name + (player.id === clientId ? ' (you)' : '');
          loadout.textContent = heroes[player.hero].name + ' / ' + weapons[player.weapon].name;
          row.append(name, loadout);
          list.append(row);
        }
        node('roster').replaceChildren(list);
      } else {
        node('roster').classList.add('team-rosters');
        node('roster').replaceChildren(...(['blue', 'red'] as const).map(team => {
          const squad = document.createElement('section');
          const members = roster.filter(player => player.team === team);
          const title = document.createElement('strong');
          title.textContent = team === 'blue' ? 'Team Alpha' : 'Team Bravo';
          squad.dataset.team = team;
          const list = document.createElement('ul');
          for (let slot = 0; slot < ROOM_CAP / 2; slot++) {
            const row = document.createElement('li');
            const member = members[slot];
            row.textContent = member ? member.name + (member.id === clientId ? ' (you)' : '') : 'Open slot';
            if (member) row.title = heroes[member.hero].name + ' / ' + weapons[member.weapon].name;
            list.append(row);
          }
          const switchButton = document.createElement('button');
          switchButton.className = 'secondary';
          switchButton.textContent = roster.find(player => player.id === clientId)?.team === team ? 'Your team' : 'Join team';
          switchButton.disabled = switchButton.textContent === 'Your team' || members.length >= ROOM_CAP / 2;
          switchButton.addEventListener('click', () => send({ type: 'team', team }));
          squad.append(title, list, switchButton);
          return squad;
        }));
      }
      node<HTMLButtonElement>('start-teams').disabled = state.host !== clientId || !renderer;
      const start = node<HTMLButtonElement>('start');
      show('start', !teams);
      start.disabled = state.host !== clientId || !renderer || (duel && roster.length !== 2);
      text(start, state.host !== clientId ? 'Waiting for host' : duel ? 'Start 1v1 Match' : roster.length > 1 ? 'Start FFA ↗' : 'Start Hunt ↗');
    }
  }
  if (results) {
    const roster = state.players.filter(player => state?.mode === 'teams' || !player.dummy).sort((a, b) => b.kills - a.kills);
    const key = JSON.stringify([state.code, state.host, state.winners, roster.map(player => [player.id, player.kills])]);
    if (key !== resultKey) {
      resultKey = key;
      text(node('result-title'), state.mode === 'practice' ? 'Hunt complete' : state.mode === 'teams' && state.winners.length > 1
        ? '4v4 draw' : state.winners.length > 1 ? 'Shared win' : `${state.winners[0] ?? 'Nobody'} wins`);
      const summary = document.createElement('strong');
      if (state.mode === 'teams') summary.textContent = `Alpha ${state.scores.blue} · ${state.scores.red} Bravo`;
      node('result-players').replaceChildren(summary, ...roster.map(player => {
        const row = document.createElement('p');
        const name = document.createElement('span');
        name.textContent = state?.mode === 'teams' && player.team ? `${player.name} · ${player.team === 'blue' ? 'Blue' : 'Red'}` : player.name;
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
  clearPrediction();
  codeInput.value = '';
  history.replaceState({}, '', invite());
  if (locked()) document.exitPointerLock();
  reset();
  renderer?.reset();
  inform('');
  refreshView();
}

const heroOptions = node('heroes');
const previousHero = node<HTMLButtonElement>('previous-hero');
const nextHero = node<HTMLButtonElement>('next-hero');
bindCarousel(heroOptions);
function setHero(next: Hero, submit: boolean) {
  const info = heroes[next];
  selected = next;
  remember('crossline-hero', selected);
  renderer?.selectOperator(next);
  text(node('preview-name'), info.name);
  text(node('preview-role'), info.role);
  node('preview-name').style.setProperty('--hero', info.color);
  for (const button of heroOptions.querySelectorAll('button')) button.setAttribute('aria-pressed', String(button.dataset.hero === next));
  previousHero.disabled = next === heroIds[0];
  nextHero.disabled = next === heroIds.at(-1);
  revealCard(heroOptions, submit);
  if (state && submit) send({ type: 'hero', hero: selected, weapon });
}

function stepHero(direction: number) {
  const hero = heroIds[heroIds.indexOf(selected) + direction];
  if (hero) setHero(hero, true);
}
previousHero.addEventListener('click', () => stepHero(-1));
nextHero.addEventListener('click', () => stepHero(1));
for (const hero of heroIds) {
  const info = heroes[hero];
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'hero';
  button.style.setProperty('--hero', info.color);
  button.dataset.hero = hero;
  button.title = `Shift — ${info.shift} · E — ${info.ability}`;
  button.setAttribute('aria-description', button.title);
  button.innerHTML = `<span class="hero-portrait">${portrait(hero)}</span><span class="hero-copy"><strong>${info.name}</strong><small>${info.role}</small></span>`;
  button.addEventListener('click', () => setHero(hero, true));
  heroOptions.append(button);
}
setHero(selected, false);
text(node('mag-capacity'), ` / ${MAG}`);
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
  if (send({ type: 'create', name: nickname.value, hero: selected, weapon, map: selectedMap, mode: solo ? 'practice' : 'duel' }) && solo) capture();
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
  send({ type: 'join', name: nickname.value, hero: selected, weapon, code });
});
node('copy').addEventListener('click', async () => {
  if (!state) return;
  const url = invite(state.code).toString();
  try { await navigator.clipboard.writeText(url); inform('Invite copied.'); }
  catch { window.prompt('Copy the invite link:', url); }
});
function start(mode?: Mode) {
  const fill = mode === 'teams' ? node<HTMLInputElement>('fill-bots').checked : undefined;
  if (send({ type: 'start', mode, fill })) capture();
}
node('room-mode').addEventListener('change', () => {
  if (state?.host !== clientId) return;
  send({ type: 'mode', mode: node<HTMLSelectElement>('room-mode').value });
  lobbyKey = '';
  refreshView();
});
node('start').addEventListener('click', () => start(state?.mode === 'duel' ? 'duel' : state && state.players.filter(p => !p.dummy).length > 1 ? 'ffa' : 'practice'));
node('start-teams').addEventListener('click', () => start('teams'));
node('rematch').addEventListener('click', () => start());
node('resume').addEventListener('click', capture);
node('pause').addEventListener('click', () => { if (locked()) document.exitPointerLock(); });
node('leave').addEventListener('click', leaveRoom);
node('leave-result').addEventListener('click', leaveRoom);
node('back-room').addEventListener('click', () => send({ type: 'lobby' }));
node('end-match').addEventListener('click', () => {
  if (state?.host !== clientId) leaveRoom();
  else send({ type: state.mode === 'practice' && state.phase === 'live' ? 'finish' : 'lobby' });
});

function clearPrediction() {
  cast = undefined;
  aiming = false;
  prediction = undefined;
  predictedOrb = undefined;
  predictedShots.clear();
  predictionTick = recoil = recoilTarget = reloadCue = 0;
  lastFootstep = -1000;
  hitAt = damageAt = 0;
  reloadActive = false;
  shootAt = -1000;
}

function localShot(now: number, firedWeapon: Weapon) {
  shootAt = now;
  recoilTarget = Math.min(.052, recoilTarget + (firedWeapon === 'sniper' ? .039 : .018));
  renderer?.fire(now);
  audio.effect('shot', true, undefined, firedWeapon);
}

const aimPitch = () => clamp(pitch + recoil, -1.48, 1.48);
const bearingFrom = (source: { x: number; y: number }, target: { x: number; y: number }) => {
  const relative = Math.atan2(target.y - source.y, target.x - source.x) - yaw;
  return Math.atan2(Math.sin(relative), Math.cos(relative));
};

function matchEffect(effect: Effect, players: Fighter[], player: Fighter | undefined, now: number) {
  if (effect.kind === 'footstep') {
    if (player && effect.owner !== clientId) {
      const volume = (effect.muffled ? .13 : .53) * (1 - distance(player, effect) / 20);
      if (volume > 0) audio.footstep(effect.impact?.material, false, false, volume);
    }
    return;
  }
  const predicted = effect.kind === 'shot' && effect.owner === clientId && predictedShots.delete(effect.input ?? -1);
  renderer?.accept(effect, players, clientId, now, predicted);
  const local = effect.owner === clientId || effect.target === clientId;
  if (effect.kind === 'shot' && effect.owner === clientId) {
    if (!predicted) localShot(now, effect.weapon ?? 'carbine');
    if (effect.impact) audio.impact(effect.impact.material);
  } else if (local || (player && distance(player, effect) < 22)) {
    if (effect.target === clientId) audio.hurt(effect.kind === 'elim');
    else audio.effect(effect.kind, local, effect.impact?.material, effect.weapon);
  }
  if ((effect.kind === 'hit' || effect.kind === 'elim') && player) {
    if (effect.owner === clientId) {
      hitAt = now + (effect.kind === 'elim' ? 235 : 135);
      hitKill = effect.kind === 'elim';
      hitAngle = bearingFrom(player, effect);
    }
    if (effect.target === clientId) {
      damageAt = now + 310;
      damageAngle = effect.end ? bearingFrom(player, effect.end) : 0;
    }
  }
  if (effect.kind === 'elim') {
    const source = players.find(item => item.id === effect.owner);
    const target = players.find(item => item.id === effect.target);
    if (source && target) feed.unshift({ text: `${source.name}  ›  ${target.name}`, expires: now + 2600 });
    feed.length = Math.min(feed.length, 4);
  }
}

function snapshot(room: RoomState) {
  if (!isMapId(room.map)) {
    soloRequested = false;
    send({ type: 'leave' });
    state = undefined;
    pending = [];
    frames.length = 0;
    clearPrediction();
    renderer?.reset();
    if (locked()) document.exitPointerLock();
    reset();
    refreshView();
    inform('The room server needs an update to support map selection. Please try again after the deployment finishes.');
    return false;
  }
  room.walls ??= [];
  room.decoys ??= [];
  const now = performance.now();
  const previous = state;
  const player = self(room);
  const old = self(previous);
  const changingRoom = previous?.code !== room.code;
  const newRound = room.phase === 'countdown' && previous?.phase !== 'countdown';
  if (newRound || changingRoom) {
    frames.length = 0; pending = []; feed.length = 0;
    clearPrediction();
    renderer?.reset();
    playStarted = false;
    reset();
  }
  const respawn = player?.hp && old && !old.hp;
  if (player && (changingRoom || newRound || respawn || (previous?.phase === 'lobby' && room.phase === 'live'))) {
    yaw = player.aim;
    pitch = player.pitch;
    pending = [];
    if (respawn) clearPrediction();
  }
  state = room;
  lastSnapshot = now;
  frames.push(room);
  if (frames.length > 9) frames.shift();
  prediction = player;
  predictionTick = room.tick;
  predictedOrb = undefined;
  if (player) {
    pending = room.phase === 'live' && player.hp ? pending.filter(input => input.seq > player.ack) : [];
    for (const input of pending) {
      const tick = ++predictionTick;
      const next = stepControls(prediction!, input, tick, room.fields, room.map, room.walls.filter(wall => wall.until > tick), room.players);
      prediction = next.player;
      if (next.orb) predictedOrb = next.orb;
    }
  }
  if (room.phase === 'live' || room.phase === 'results') {
    for (const effect of room.effects) matchEffect(effect, room.players, player, now);
  }
  if (player) for (const seq of predictedShots) if (seq <= player.ack) predictedShots.delete(seq);
  if (room.phase === 'results' && locked()) document.exitPointerLock();
  if (room.phase === 'lobby' && previous && inPreviousMatch(previous) && locked()) document.exitPointerLock();
  refreshView();
  return true;
}

function inPreviousMatch(room: RoomState) { return room.phase === 'live' || room.phase === 'countdown'; }

function connect() {
  const badge = node('connection');
  text(badge, 'Connecting');
  const localSocket = `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/socket`;
  socket = new WebSocket(import.meta.env.VITE_ROOM_SOCKET_URL?.trim() || localSocket);
  socket.addEventListener('open', () => {
    badge.classList.add('online');
    text(badge, 'Online');
  });
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    if (message.type === 'hello') clientId = message.id;
    if (message.type === 'joined') {
      inform('');
      if (!snapshot(message.state)) return;
      history.replaceState({}, '', invite(message.state.code));
      if (soloRequested) send({ type: 'start', mode: 'practice' });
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
    pending = [];
    frames.length = 0;
    clearPrediction();
    renderer?.reset();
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
  if (!locked() || !inMatch()) return;
  if (event.code === 'Escape') { cast = undefined; aiming = false; return; }
  if (event.code === 'Tab') { event.preventDefault(); show('scoreboard', true); return; }
  if (!controlKeys.has(event.code)) return;
  event.preventDefault();
  keys.add(event.code);
  if (event.repeat) return;
  const slot = event.code.startsWith('Shift') ? 'shift' : event.code === 'KeyE' ? 'ability' : undefined;
  if (slot) {
    if (prediction?.hero === 'rift') {
      if (prediction[slot] <= predictionTick && !prediction.phaseCast && prediction.hp) {
        aiming = false;
        cast = { slot, code: event.code };
      }
    } else edges[slot] = true;
  }
  if (event.code === 'Space') edges.jump = true;
  if (event.code === 'KeyR') edges.reload = true;
});
window.addEventListener('keyup', event => {
  keys.delete(event.code);
  if (event.code === 'Tab') show('scoreboard', false);
  if (cast?.code === event.code) {
    if (locked() && state?.phase === 'live' && prediction?.hp) edges[cast.slot] = true;
    cast = undefined;
  }
});
window.addEventListener('mousemove', event => {
  if (!locked() || !inMatch()) return;
  const sensitivity = aiming ? prediction?.weapon === 'sniper' ? .00103 : .0017 : .00225;
  yaw = (yaw + clamp(event.movementX, -200, 200) * sensitivity) % (Math.PI * 2);
  pitch = clamp(pitch - clamp(event.movementY, -200, 200) * sensitivity, -1.48, 1.48);
});
canvas.addEventListener('mousedown', event => {
  if (!locked() || !inMatch()) return;
  if (event.button === 2) {
    if (cast) { cast = undefined; return; }
    aiming = true;
  }
  if (event.button === 0 && !cast) firing = trigger = true;
});
canvas.addEventListener('contextmenu', event => { if (locked()) event.preventDefault(); });
window.addEventListener('mouseup', event => {
  if (event.button === 0) firing = false;
  if (event.button === 2) aiming = false;
});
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

function sprinting() { return keys.has('ControlLeft') || keys.has('ControlRight'); }

function inputTick(now: number) {
  const player = prediction;
  if (state?.phase !== 'live' || !player?.hp || !locked()) {
    edges.shift = edges.ability = edges.jump = edges.reload = false;
    return;
  }
  if (socket.readyState !== WebSocket.OPEN || socket.bufferedAmount > 16_000 || pending.length >= 16) return;
  const forward = Number(keys.has('KeyW')) - Number(keys.has('KeyS'));
  const side = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
  const input: Input = {
    seq: ++sequence, x: Math.cos(yaw) * forward - Math.sin(yaw) * side,
    y: Math.sin(yaw) * forward + Math.cos(yaw) * side, aim: yaw, pitch: aimPitch(), ...edges,
    sprint: sprinting(), fire: !cast && (firing || trigger), firePress: !cast && trigger, ads: aiming && !cast,
  };
  trigger = false;
  edges.shift = edges.ability = edges.jump = edges.reload = false;
  socket.send(JSON.stringify({ type: 'input', ...input }));
  pending.push(input);
  const tick = ++predictionTick;
  const walls = state.walls.filter(wall => wall.until > tick);
  const next = stepControls(player, input, tick, state.fields, state.map, walls, state.players);
  prediction = next.player;
  if (next.orb) predictedOrb = next.orb;
  if (next.fired) {
    predictedShots.add(input.seq);
    localShot(now, player.weapon);
    const origin = fighterEyes(next.player);
    const hit = combatRay(origin, shotDirection(next.player, input.seq), weapons[player.weapon].range, clientId, state.players, false, player.team, state.map, walls);
    renderer?.previewShot(origin, hit.end, input.seq, now);
  }
  if (next.empty) audio.empty();
  if (next.player.grounded && !next.arrived) {
    const surge = next.player.boost > tick;
    if ((Math.floor(next.player.stride) > Math.floor(player.stride) && now - lastFootstep > 100) || next.player.recovery === 8) {
      const ground = { x: next.player.x, y: next.player.y, h: next.player.h + .04 };
      const surface = raySurface(ground, { x: 0, y: 0, h: -1 }, .18, 0, false, state.map, walls).impact?.material;
      audio.footstep(surface, surge, next.player.recovery === 8, next.player.low ? .18 : 1);
      lastFootstep = now;
    }
  }
}

function reloadSound(progress: number, active: boolean) {
  if (!active) {
    reloadCue = 0;
    reloadActive = false;
    return;
  }
  if (!reloadActive) audio.reload(0);
  reloadActive = true;
  while (reloadCue < RELOAD_STAGES.length && progress >= RELOAD_STAGES[reloadCue]) audio.reload(++reloadCue);
}

function visualAbilities(room: RoomState, player: Fighter, tick: number, opponents: Fighter[], remoteTick: number) {
  const tells: Telegraph[] = room.tells.filter(tell => tell.owner !== player.id);
  const walls = room.walls.filter(wall => wall.until > tick);
  const before = frames.filter(sample => sample.tick <= remoteTick).at(-1) ?? room;
  const after = frames.find(sample => sample.tick >= remoteTick) ?? room;
  const blend = after.tick === before.tick ? 1 : clamp((remoteTick - before.tick) / (after.tick - before.tick), 0, 1);
  const decoys = after.decoys.filter(decoy => decoy.until > tick).map(decoy => {
    const start = before.decoys.find(item => item.owner === decoy.owner && item.at === decoy.at);
    return start ? { ...decoy, x: start.x + (decoy.x - start.x) * blend, y: start.y + (decoy.y - start.y) * blend,
      h: start.h + (decoy.h - start.h) * blend } : decoy;
  });
  if (player.phaseCast) {
    const cast = player.phaseCast;
    tells.push({ ...cast.from, kind: 'phase', owner: player.id, at: cast.until - 14, until: cast.until, end: cast.end });
  }
  if (player.hp && player.arcUntil > tick) {
    const source = fighterEyes(player);
    const hit = combatRay(source, heading(yaw, aimPitch()), BEAM_RANGE, player.id, opponents, false, player.team, room.map, walls);
    tells.push({ ...source, kind: 'arc', owner: player.id, at: player.arcUntil - BEAM_TICKS, until: player.arcUntil, end: hit.end, impact: hit.impact });
  }
  const orbs = [...room.orbs];
  if (predictedOrb && !orbs.some(orb => orb.owner === predictedOrb?.owner)) orbs.push(predictedOrb);
  const fields = room.fields.filter(field => field.until > tick);
  const flying: GravityOrb[] = [];
  for (const launch of orbs) {
    let orb: GravityOrb | undefined = launch;
    for (let at = Math.max(room.tick, launch.at) + 1; orb && at <= Math.min(Math.floor(tick), room.tick + 9); at++) {
      const result = advanceOrb(orb, at, room.map, walls);
      orb = result.orb;
      if (result.field) fields.push(result.field);
    }
    if (orb) flying.push(orb);
  }
  return { tells, orbs: flying, fields, decoys, walls };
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
  const team = room.mode === 'teams' ? player.team : undefined;
  const seconds = Math.max(0, Math.ceil((room.ends - tick) / 60));
  const rifle = weapons[player.weapon];
  text(node('weapon-label'), rifle.label);
  text(node('mag-capacity'), ` / ${rifle.mag}`);
  text(node('health'), String(player.hp));
  text(node('ammo'), String(player.ammo).padStart(2, '0'));
  node('health-bar').style.width = `${player.hp / HP * 100}%`;
  node('mag-bar').style.width = `${player.ammo / rifle.mag * 100}%`;
  text(node('mode'), practice ? 'SOLO HUNT' : team ? `4V4 / ${team.toUpperCase()}` : room.mode === 'duel' ? '1V1 DUEL' : 'FREE-FOR-ALL');
  text(node('score'), practice ? `${player.kills} ELIMS` : team ? `${room.scores.blue} – ${room.scores.red}` : `${player.kills} / ${KILL_GOAL}`);
  text(node('clock'), practice ? `${room.players.filter(item => item.dummy && item.hp > 0).length} SENTINELS ACTIVE` : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`);
  text(node('objective'), practice ? 'Track the sentinels' : team ? 'Alpha / Bravo · First to 25' : 'First to 15 eliminations');
  text(node('sector'), maps[room.map].sectorName(player));
  const bearing = ((yaw * 180 / Math.PI + 90) % 360 + 360) % 360;
  const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const index = Math.round(bearing / 45) % 8;
  text(node('compass').children[0] as HTMLElement, directions[(index + 7) % 8]);
  text(node('compass').children[1] as HTMLElement, `${directions[index]} ${Math.floor(bearing)}°`);
  text(node('compass').children[2] as HTMLElement, directions[(index + 1) % 8]);
  for (const [index, slot] of (['shift', 'ability'] as const).entries()) {
    const card = node('abilities').children[index] as HTMLElement;
    const wall = slot === 'ability' && room.walls.find(wall => wall.owner === player.id && wall.until > tick);
    const decoy = slot === 'ability' && room.decoys.find(decoy => decoy.owner === player.id && decoy.until > tick);
    const braced = slot === 'shift' && player.bracing;
    const active = slot === 'shift' ? (player.maneuver?.until ?? player.boost) - tick
      : wall ? wall.until - tick : decoy ? decoy.until - tick : player.arcUntil - tick;
    const activeDuration = slot === 'shift' ? player.maneuver ? SLIDE_TICKS : SURGE_TICKS
      : wall ? WALL_TICKS : decoy ? decoy.until - decoy.at : BEAM_TICKS;
    const remaining = active > 0 ? active : Math.max(0, player[slot] - tick);
    const max = active > 0 ? activeDuration : slot === 'shift' ? heroes[player.hero].shiftTicks : heroes[player.hero].abilityTicks;
    card.classList.toggle('active', Boolean(braced || active > 0));
    card.classList.toggle('ready', !braced && remaining <= 0);
    card.querySelector('i')!.style.height = `${clamp(remaining / max, 0, 1) * 100}%`;
    text(card.querySelector('small')!, braced ? 'Braced' : remaining ? `${Math.ceil(remaining / 6) / 10}s` : 'Ready');
  }
  const crosshair = node('crosshair');
  crosshair.classList.toggle('hit', now < hitAt);
  crosshair.classList.toggle('kill', hitKill && now < hitAt);
  const motion = Math.hypot(player.vx, player.vy) / SPEED;
  crosshair.classList.toggle('lowered', Boolean(player.reload > tick || player.arcUntil > tick || player.ads || player.bracing || player.maneuver));
  crosshair.classList.toggle('scoped', player.ads && player.weapon === 'sniper');
  show('scope', Boolean(player.ads && player.weapon === 'sniper' && player.hp && locked()));
  crosshair.style.setProperty('--gap', `${3.7 + motion * 2.9 + Number(!player.grounded) * 3.6 + Math.exp(-Math.max(0, now - shootAt) / 89) * 8}px`);
  crosshair.style.setProperty('--hit-angle', `${hitAngle}rad`);
  const damage = node('damage');
  damage.style.opacity = String(Math.max(0, (damageAt - now) / 310) * .77);
  damage.style.setProperty('--damage-angle', `${damageAngle}rad`);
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
function updateScoreboard(room: RoomState) {
  const key = JSON.stringify(room.players.map(player => [player.id, player.name, player.team, player.kills, player.deaths]));
  if (scoreboardKey === key) return;
  scoreboardKey = key;
  const groups = room.mode === 'teams' ? ['blue', 'red'] : [undefined];
  node('scoreboard-content').replaceChildren(...groups.map(team => {
    const group = document.createElement('section');
    const title = document.createElement('strong');
    title.textContent = team ? `Team ${team === 'blue' ? 'Alpha' : 'Bravo'} · ${room.scores[team as 'blue' | 'red']}` : 'Players';
    group.append(title);
    for (const player of room.players.filter(item => item.team === team).sort((a, b) => b.kills - a.kills)) {
      const row = document.createElement('p');
      const name = document.createElement('span');
      name.textContent = player.name + (player.id === clientId ? ' (you)' : '');
      const score = document.createElement('strong');
      score.textContent = `${player.kills} K / ${player.deaths} D`;
      row.append(name, score);
      group.append(row);
    }
    return group;
  }));
}

function frame(now: number) {
  const dt = Math.min(.075, (now - priorFrame) / 1000);
  accumulator += dt;
  priorFrame = now;
  recoil += (recoilTarget - recoil) * (1 - Math.exp(-dt * 47));
  recoilTarget *= Math.exp(-dt * 12);
  while (accumulator >= STEP) { inputTick(now); accumulator -= STEP; }
  const room = state;
  const player = prediction;
  if (room && player && (inMatch() || room.phase === 'results')) {
    const serverTick = room.tick + Math.min(4, (now - lastSnapshot) / (STEP * 1000));
    const tick = !locked() || room.phase !== 'live' ? serverTick : Math.max(serverTick, predictionTick + accumulator / STEP);
    const opponents = remotePlayers(room, serverTick - 3);
    const abilities = visualAbilities(room, player, tick, opponents, serverTick - 3);
    const progress = reloadProgress(player, tick);
    const alive = player.hp > 0 && inMatch();
    const surge = alive && player.boost > tick;
    const arc = alive && player.arcUntil > tick;
    const heavy = alive && Boolean(gravityPull(player, room.fields, tick));
    const speed = Math.hypot(player.vx, player.vy);
    const side = -Math.sin(yaw) * player.vx + Math.cos(yaw) * player.vy;
    const remoteArc = opponents.some(other => other.hp && other.id !== player.id && other.arcUntil > tick && distance(player, other) < 14);
    reloadSound(progress, alive && player.reload > tick);
    audio.ambience(arc ? 1 : remoteArc ? .28 : 0, heavy, surge);
    const pov = { ...player, aim: yaw, pitch: aimPitch() };
    let preview;
    if (alive && locked() && cast?.slot === 'shift') {
      const target = phaseTarget(pov, pov.aim, pov.pitch, room.map, abilities.walls);
      if (target) preview = { target, path: [], well: false };
    }
    if (alive && locked() && cast?.slot === 'ability') {
      const { field, path } = previewOrb(pov, Math.floor(tick), room.map, abilities.walls);
      if (field) preview = { target: field, path, well: true };
    }
    radar.draw(now, tick, pov, opponents, room.fields, abilities.decoys, abilities.walls);
    show('vault-tip', Boolean(alive && locked() && player.grounded && !player.low && !heavy && canVaultWall(pov, heading(yaw), abilities.walls)));
    if (!node('scoreboard').hidden) updateScoreboard(room);
    renderer?.draw(now, opponents, clientId, abilities, pov, {
      speed, side, tick, surge, arc, firing, reload: progress, visible: alive,
      ads: Boolean(alive && aiming && !arc && !player.bracing && !player.maneuver && locked()), preview,
    });
    if (inMatch()) updateHud(room, player, tick, now);
    node('ability-fx').classList.toggle('overdrive', surge && locked());
    node('ability-fx').classList.toggle('gravity', heavy && locked());
    node('ability-fx').classList.toggle('braced', Boolean(alive && player.bracing && locked()));
  } else {
    audio.ambience(0, false, false);
    reloadSound(0, false);
    node('ability-fx').className = 'ability-fx';
    renderer?.draw(now, [], '', { tells: [], orbs: [], fields: [] });
  }
  requestAnimationFrame(frame);
}
if (renderer) requestAnimationFrame(frame);
