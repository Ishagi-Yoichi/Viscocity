import {
  BEAM_INTERVAL, BEAM_RANGE, BEAM_TICKS, HP, KILL_GOAL, TEAM_GOAL, MATCH_TICKS, RESPAWN_TICKS, SPAWN_GUARD, TICK_RATE,
  advanceDecoy, advanceOrb, bracedDamage, canVaultWall, combatRay, distance, eyes, fighterEyes, gravityPull, headHeight, heading, neutralInput,
  raySurface, shotDirection, standing, stepControls, visible, walk, wallOverlapsPlayer, weapons,
  type Decoy, type Effect, type Fighter, type GravityField, type GravityOrb, type HardlightWall, type Hero, type Weapon, type Input, type Mode, type Phase, type Point,
  type RoomState, type Telegraph,
} from '../shared/game.js';
import { defaultMap, maps, type MapId } from '../shared/maps.js';
import { ROOM_CAP, type Team } from '../shared/switchyard.js';

const teams = ['blue', 'red'] as const;
const teamName = { blue: 'Blue', red: 'Red' };

type Player = Fighter & { input: Input; queue: Input[]; received: number; inputAt: number; route?: number; waypoint: number; teamRoute?: Point[] };

function makePlayer(id: string, name: string, hero: Hero, route?: number, weapon: Weapon = 'carbine'): Player {
  return {
    id, name, hero, dummy: route !== undefined, route, waypoint: 0,
    ...standing({ x: 0, y: 0, h: 0 }), aim: 0, pitch: 0,
    hp: HP, ammo: weapons[weapon].mag, weapon, ads: false, kills: 0, deaths: 0, lastShot: -1000,
    ack: 0, respawn: 0, guard: 0, reload: 0, reloadStart: 0, shift: 0, ability: 0, boost: 0, arcUntil: 0,
    nextShot: 0, input: neutralInput(), queue: [], received: 0, inputAt: 0,
  };
}

export class Room {
  players = new Map<string, Player>();
  mode: Mode = 'practice';
  phase: Phase = 'lobby';
  tick = 0;
  ends = 0;
  effects: Effect[] = [];
  winners: string[] = [];
  scores = { blue: 0, red: 0 };
  private fillBots = true;
  private selectedMode?: Mode;
  private orbs: GravityOrb[] = [];
  private fields: GravityField[] = [];
  private beams: Telegraph[] = [];
  private decoys: Decoy[] = [];
  private walls: HardlightWall[] = [];

  constructor(public readonly code: string, public host: string, public map: MapId = defaultMap) {}

  get humans() { return [...this.players.values()].filter(player => !player.dummy); }

  private lobbyMode(): Mode {
    return this.selectedMode ?? (this.humans.length === ROOM_CAP ? 'teams' : this.humans.length > 1 ? 'ffa' : 'practice');
  }

  selectMode(mode: Mode) {
    if (this.phase !== 'lobby' || (mode === 'duel' && this.humans.length > 2)) return false;
    this.selectedMode = this.mode = mode;
    return true;
  }

  private assignTeam() {
    const blue = this.humans.filter(player => player.team === 'blue').length;
    const red = this.humans.filter(player => player.team === 'red').length;
    return blue <= red ? 'blue' : 'red';
  }

  add(id: string, name: string, hero: Hero, weapon: Weapon = 'carbine') {
    const player = makePlayer(id, name, hero, undefined, weapon);
    if (this.phase === 'lobby' || this.mode === 'teams') player.team = this.assignTeam();
    if (this.mode === 'teams' && (this.phase === 'live' || this.phase === 'countdown')) {
      const substitute = [...this.players.values()].find(bot => bot.dummy && bot.team === player.team);
      if (substitute) this.remove(substitute.id);
    }
    this.players.set(id, player);
    if (this.phase === 'live' || this.phase === 'countdown') this.spawn(player);
    if (this.phase === 'lobby') this.mode = this.lobbyMode();
  }
  switchTeam(id: string, team: Team) {
    const player = this.players.get(id);
    if (this.phase !== 'lobby' || !player) return false;
    if (player.team === team) return true;
    if (this.humans.filter(p => p.team === team).length >= ROOM_CAP / 2) return false;
    player.team = team;
    return true;
  }

  remove(id: string) {
    this.players.delete(id);
    this.orbs = this.orbs.filter(orb => orb.owner !== id);
    this.fields = this.fields.filter(field => field.owner !== id);
    this.beams = this.beams.filter(beam => beam.owner !== id);
    this.decoys = this.decoys.filter(decoy => decoy.owner !== id);
    this.walls = this.walls.filter(wall => wall.owner !== id);
    if (this.host === id) this.host = this.humans[0]?.id ?? '';
    if (this.phase === 'lobby') this.mode = this.lobbyMode();
    if (this.phase === 'live' || this.phase === 'countdown') {
      if ((this.mode === 'ffa' || this.mode === 'duel') && this.humans.length === 1) this.finish();
      if (this.mode === 'teams' && !this.fillBots) {
        const remaining = this.humans[0]?.team;
        if (remaining && this.humans.every(player => player.team === remaining)) this.finish(remaining);
      }
    }
  }

  enqueue(id: string, input: Input) {
    const player = this.players.get(id);
    if (!player || input.seq <= player.received || this.phase !== 'live') return;
    if (player.queue.length >= 12) {
      const queued = player.queue.pop()!;
      input.shift ||= queued.shift;
      input.ability ||= queued.ability;
      input.reload ||= queued.reload;
      input.jump ||= queued.jump;
      input.firePress ||= queued.firePress;
    }
    player.received = input.seq;
    player.inputAt = this.tick;
    player.queue.push(input);
  }

  start(mode: Mode = this.phase === 'results' ? this.mode : this.lobbyMode(), fill = this.fillBots) {
    if (this.phase !== 'lobby' && this.phase !== 'results') return;
    if (mode === 'duel' && this.humans.length !== 2) return;
    if (mode === 'teams' && !fill && teams.some(team => !this.humans.some(player => player.team === team))) return;
    this.clearMatch();
    this.mode = mode;
    this.fillBots = fill;
    if (this.mode === 'teams') {
      for (const player of this.humans) player.team ??= this.assignTeam();
      if (fill) for (const team of teams) {
        const count = this.humans.filter(player => player.team === team).length;
        for (let index = count; index < ROOM_CAP / 2; index++) {
          const id = `bot-${team}-${index}`;
          const bot = makePlayer(id, `${teamName[team]} AI ${index + 1}`, 'volt', index);
          bot.team = team;
          this.players.set(id, bot);
        }
      }
    }
    if (this.mode === 'practice') maps[this.map].routes.forEach((_, index) => {
      const bot = makePlayer(`bot-${index}`, `Sentinel ${index + 1}`, 'volt', index);
      this.players.set(bot.id, bot);
    });
    for (const player of this.players.values()) {
      player.kills = 0;
      player.deaths = 0;
      player.hp = 0;
    }
    for (const player of this.players.values()) this.spawn(player);
    this.phase = 'countdown';
    this.ends = this.tick + TICK_RATE * (this.mode === 'practice' ? 1 : 3);
  }

  finish(forfeitWinner?: Team) {
    const best = Math.max(0, ...this.humans.map(player => player.kills));
    this.winners = (this.mode === 'ffa' || this.mode === 'duel') ? this.humans.filter(player => player.kills === best).map(player => player.name) : [];
    if (this.mode === 'teams') {
      const high = Math.max(this.scores.blue, this.scores.red);
      this.winners = (forfeitWinner ? [forfeitWinner] : teams.filter(team => this.scores[team] === high)).map(team => teamName[team]);
    }
    this.phase = 'results';
    this.ends = 0;
    for (const player of this.players.values()) {
      player.boost = player.arcUntil = 0;
      player.phaseCast = undefined;
      player.maneuver = player.bracing = player.low = undefined;
    }
    this.orbs = [];
    this.fields = [];
    this.beams = [];
    this.decoys = [];
    this.walls = [];
  }

  lobby() {
    this.clearMatch();
    this.phase = 'lobby';
    this.ends = 0;
    this.mode = this.lobbyMode();
    for (const player of this.humans) player.team ??= this.assignTeam();
  }

  private clearMatch() {
    for (const player of this.players.values()) if (player.dummy) this.players.delete(player.id);
    this.scores = { blue: 0, red: 0 };
    this.orbs = [];
    this.fields = [];
    this.beams = [];
    this.decoys = [];
    this.walls = [];
    this.effects = [];
    this.winners = [];
  }

  private spawn(player: Player) {
    const { routes, soloSpawn, teamSpawns, spawns, teamRoute } = maps[this.map];
    const opponents = [...this.players.values()].filter(other => other !== player && other.hp > 0);
    const rank = (point: Point) => opponents.reduce((closest, other) =>
      Math.min(closest, distance(point, other) - (player.team && other.team === player.team ? 1.2
        : visible(eyes(point), eyes(other), this.map, this.walls) ? 12 : 0)), 120)
      - (this.walls.some(wall => wallOverlapsPlayer(wall, point)) ? 200 : 0);
    const point = player.route !== undefined && this.mode === 'practice' ? { ...routes[player.route][0], aim: Math.PI }
      : this.mode === 'practice' ? soloSpawn : [...(this.mode === 'teams' && player.team ? teamSpawns[player.team] : spawns)].sort((a, b) => rank(b) - rank(a))[0];
    this.walls = this.walls.filter(wall => !wallOverlapsPlayer(wall, point));
    Object.assign(player, standing(point), {
      aim: point.aim, hp: HP, ammo: weapons[player.weapon].mag, ads: false, lastShot: -1000, respawn: 0, reload: 0, reloadStart: 0, shift: 0, ability: 0,
      boost: 0, arcUntil: 0, pitch: 0, phaseCast: undefined, low: undefined, bracing: undefined, maneuver: undefined,
      nextShot: this.tick + (player.dummy ? 38 : 0), guard: player.dummy ? 0 : this.tick + SPAWN_GUARD,
      waypoint: this.mode === 'teams' ? 0 : 1,
    });
    player.ack = player.received;
    player.input = { ...neutralInput(player.ack), aim: player.aim };
    player.queue = [];
    if (this.mode === 'teams' && player.dummy) player.teamRoute = teamRoute(point, player.team ?? 'blue');
    this.fx('spawn', player.id, player);
  }

  private fx(kind: Effect['kind'], owner: string, point: Point, detail: Partial<Pick<Effect, 'end' | 'target' | 'impact' | 'input' | 'weapon' | 'muffled'>> = {}) {
    this.effects.push({ kind, owner, x: point.x, y: point.y, h: point.h, at: this.tick, ...detail });
  }

  private damage(owner: Player, target: Player, amount: number, impact: Point) {
    if (target.guard > this.tick || target.hp <= 0 || (this.mode === 'teams' && owner.team && owner.team === target.team)) return;
    target.hp = Math.max(0, target.hp - bracedDamage(target, owner, amount));
    const detail = { target: target.id, end: eyes(owner) };
    if (target.hp > 0) {
      this.fx('hit', owner.id, impact, detail);
      return;
    }
    owner.kills++;
    target.deaths++;
    if (this.mode === 'teams' && owner.team) this.scores[owner.team]++;
    target.respawn = this.tick + RESPAWN_TICKS;
    target.boost = target.arcUntil = 0;
    target.phaseCast = undefined;
    target.maneuver = target.bracing = target.low = undefined;
    target.reload = target.reloadStart = 0;
    this.fx('elim', owner.id, impact, detail);
  }

  private shot(player: Player) {
    const origin = fighterEyes(player);
    const hit = combatRay(origin, shotDirection(player, player.ack), weapons[player.weapon].range, player.id, this.players.values(),
      player.dummy && this.mode !== 'teams', this.mode === 'teams' ? player.team : undefined, this.map, this.walls);
    if (player.dummy) player.nextShot = this.tick + 88;
    player.lastShot = this.tick;
    this.fx('shot', player.id, origin, { end: hit.end, impact: hit.impact, input: player.ack, weapon: player.weapon });
    return hit;
  }

  private bot(player: Player, route: Point[]) {
    const enemies = this.mode === 'teams' ? [...this.players.values()].filter(other => other.team !== player.team) : this.humans;
    const candidates = [...enemies.filter(other => other.hp > 0), ...this.decoys.filter(decoy => !player.team || decoy.team !== player.team)];
    const target = candidates.filter(other => distance(player, other) < (this.mode === 'teams' ? 28 : 17)
      && visible(eyes(player), eyes(other), this.map, this.walls)).sort((a, b) => distance(player, a) - distance(player, b))[0];
    const waypoint = route[player.waypoint];
    const bearing = Math.atan2(waypoint.y - player.y, waypoint.x - player.x);
    if (distance(player, waypoint) < .48) player.waypoint = (player.waypoint + 1) % route.length;
    const direction = heading(bearing);
    const speed = target ? 1.65 : 3.2;
    Object.assign(player, walk(player, { ...neutralInput(), ...direction, jump: canVaultWall(player, direction, this.walls) }, speed,
      false, gravityPull(player, this.fields, this.tick), this.map, this.walls));
    if (!target) {
      player.aim = bearing;
      player.pitch = 0;
      return false;
    }
    const range = Math.hypot(target.x - player.x, target.y - player.y);
    player.aim = Math.atan2(target.y - player.y, target.x - player.x) + Math.sin(this.tick * .34) * .028;
    player.pitch = Math.atan2(eyes(target).h - eyes(player).h - .2, range);
    return player.nextShot <= this.tick;
  }

  private footsteps(before: { stride: number }, after: Decoy | Fighter, owner: string) {
    if (!after.grounded || Math.floor(after.stride) <= Math.floor(before.stride)) return;
    const surface = raySurface({ ...after, h: after.h + .04 }, { x: 0, y: 0, h: -1 }, .18, 0, false, this.map, this.walls);
    this.fx('footstep', owner, after, { impact: surface.impact, muffled: after.low });
  }

  private updatePlayer(player: Player) {
    if (player.hp <= 0) {
      if (player.respawn <= this.tick) this.spawn(player);
      return false;
    }
    if (player.route !== undefined) {
      return this.bot(player, player.teamRoute ?? maps[this.map].routes[player.route]);
    }
    const next = player.queue.shift();
    const input = next ?? (this.tick - player.inputAt < 15
      ? { ...player.input, jump: false, reload: false, shift: false, ability: false, firePress: false }
      : { ...neutralInput(player.ack), aim: player.aim, pitch: player.pitch });
    if (next) {
      player.ack = next.seq;
      player.input = next;
    }
    const controls = stepControls({ ...player, team: this.mode === 'teams' ? player.team : undefined }, input, this.tick, this.fields, this.map,
      this.walls, this.players.values());
    controls.player.team = player.team;
    if (player.hero === 'ghostwire') this.footsteps(player, controls.player, player.id);
    Object.assign(player, controls.player);
    if (controls.surged) this.fx('surge', player.id, player);
    if (controls.phased) this.fx('phase', player.id, controls.phased.from, { end: controls.phased.end });
    if (controls.arrived) this.fx('dash', player.id, controls.arrived.from, { end: controls.arrived.end });
    if (controls.orb) {
      this.orbs.push(controls.orb);
      this.fx('orb', player.id, controls.orb);
    }
    if (controls.maneuverStarted) this.fx(controls.maneuverStarted === 'slide' ? 'slip' : 'brace', player.id, player);
    if (controls.decoy) {
      this.decoys.push(controls.decoy);
      this.fx('decoy', player.id, controls.decoy);
    }
    if (controls.wall) {
      this.walls.push(controls.wall);
      this.fx('hardlight', player.id, controls.wall);
    }
    return controls.fired;
  }

  step() {
    this.tick++;
    if (this.phase === 'countdown' && this.tick >= this.ends) {
      this.phase = 'live';
      this.ends = this.mode === 'practice' ? 0 : this.tick + MATCH_TICKS;
      for (const player of this.humans) player.guard = this.tick + SPAWN_GUARD;
    }
    if (this.phase !== 'live') return;
    this.fields = this.fields.filter(field => field.until > this.tick);
    this.walls = this.walls.filter(wall => wall.until > this.tick);
    this.decoys = this.decoys.filter(decoy => decoy.until > this.tick).map(decoy => {
      const next = advanceDecoy(decoy, this.map, this.walls);
      this.footsteps(decoy, next, `decoy-${decoy.owner}`);
      return next;
    });
    const firing = [...this.players.values()].filter(player => this.updatePlayer(player));
    const shots = firing.map(player => ({ player, hit: this.shot(player) }));
    const arcs = [];
    this.beams = [];
    for (const player of this.players.values()) {
      if (!player.hp || player.arcUntil <= this.tick) continue;
      const source = fighterEyes(player);
      const hit = combatRay(source, heading(player.aim, player.pitch), BEAM_RANGE, player.id, this.players.values(), false,
        this.mode === 'teams' ? player.team : undefined, this.map, this.walls);
      const start = player.arcUntil - BEAM_TICKS;
      this.beams.push({ ...source, kind: 'arc', owner: player.id, at: start, until: player.arcUntil, end: hit.end, impact: hit.impact });
      if ((this.tick - start) % BEAM_INTERVAL === 0) arcs.push({ player, hit });
    }
    for (const { player, hit } of shots) if (hit.target) {
      const rifle = weapons[player.weapon];
      this.damage(player, hit.target, player.dummy ? 12 : hit.end.h - hit.target.h > headHeight(hit.target) ? rifle.head : rifle.damage, hit.end);
    }
    for (const { player, hit } of arcs) if (hit.target) this.damage(player, hit.target, 7, hit.end);
    for (let index = this.orbs.length - 1; index >= 0; index--) {
      const orb = this.orbs[index];
      if (orb.at === this.tick) continue;
      const result = advanceOrb(orb, this.tick, this.map, this.walls);
      if (result.orb) this.orbs[index] = result.orb;
      if (result.field) {
        this.orbs.splice(index, 1);
        this.fields.push(result.field);
        this.fx('well', orb.owner, result.field);
      }
    }
    if (this.mode !== 'practice' && (this.tick >= this.ends || (this.mode === 'teams'
      ? teams.some(team => this.scores[team] >= TEAM_GOAL) : this.humans.some(player => player.kills >= KILL_GOAL)))) this.finish();
  }

  state(): RoomState {
    const tells = this.beams.filter(beam => this.players.get(beam.owner)?.arcUntil === beam.until);
    for (const player of this.players.values()) if (player.phaseCast) {
      const cast = player.phaseCast;
      tells.push({ ...cast.from, kind: 'phase', at: cast.until - 14, owner: player.id, end: cast.end, until: cast.until });
    }
    return {
      code: this.code, host: this.host, map: this.map, mode: this.mode, phase: this.phase, tick: this.tick, ends: this.ends,
      players: [...this.players.values()].map(({ input, queue, received, inputAt, route, waypoint, teamRoute, ...fighter }) =>
        this.mode === 'teams' || this.phase === 'lobby' ? fighter : { ...fighter, team: undefined }),
      tells, orbs: this.orbs, fields: this.fields, decoys: this.decoys, walls: this.walls,
      effects: this.effects, winners: this.winners, scores: { ...this.scores },
    };
  }
}
