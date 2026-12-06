import {
  BEAM_INTERVAL, BEAM_RANGE, BEAM_TICKS, HP, KILL_GOAL, MAG, MATCH_TICKS, RESPAWN_TICKS, SPAWN_GUARD, TICK_RATE,
  advanceOrb, combatRay, distance, eyes, fighterEyes, gravityPull, heading, neutralInput, routes, spawns, standing, stepControls, visible, walk,
  type Effect, type Fighter, type GravityField, type GravityOrb, type Hero, type Input, type Mode, type Phase, type Point,
  type RoomState, type Telegraph,
} from '../shared/game.js';

type Player = Fighter & { input: Input; queue: Input[]; received: number; inputAt: number; route?: number; waypoint: number };

function makePlayer(id: string, name: string, hero: Hero, route?: number): Player {
  return {
    id, name, hero, dummy: route !== undefined, route, waypoint: 0,
    ...standing({ x: 0, y: 0, h: 0 }), aim: 0, pitch: 0,
    hp: HP, ammo: MAG, kills: 0, ack: 0, respawn: 0, guard: 0, reload: 0, reloadStart: 0, shift: 0, ability: 0, boost: 0, arcUntil: 0,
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
  private orbs: GravityOrb[] = [];
  private fields: GravityField[] = [];
  private beams: Telegraph[] = [];

  constructor(public readonly code: string, public host: string) {}

  get humans() { return [...this.players.values()].filter(player => !player.dummy); }

  add(id: string, name: string, hero: Hero) {
    const player = makePlayer(id, name, hero);
    this.players.set(id, player);
    if (this.phase === 'live' || this.phase === 'countdown') this.spawn(player);
    if (this.phase === 'lobby' && this.humans.length > 1) this.mode = 'ffa';
  }

  remove(id: string) {
    this.players.delete(id);
    this.orbs = this.orbs.filter(orb => orb.owner !== id);
    this.fields = this.fields.filter(field => field.owner !== id);
    this.beams = this.beams.filter(beam => beam.owner !== id);
    if (this.host === id) this.host = this.humans[0]?.id ?? '';
    if (this.phase === 'lobby' && this.humans.length === 1) this.mode = 'practice';
    if ((this.phase === 'live' || this.phase === 'countdown') && this.mode === 'ffa' && this.humans.length === 1) this.finish();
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
    }
    player.received = input.seq;
    player.inputAt = this.tick;
    player.queue.push(input);
  }

  start() {
    if (this.phase !== 'lobby' && this.phase !== 'results') return;
    this.clearMatch();
    if (this.mode === 'practice') routes.forEach((_, index) => {
      const bot = makePlayer(`bot-${index}`, `Sentinel ${index + 1}`, 'volt', index);
      this.players.set(bot.id, bot);
    });
    for (const player of this.players.values()) {
      player.kills = 0;
      player.hp = 0;
    }
    for (const player of this.players.values()) this.spawn(player);
    this.phase = 'countdown';
    this.ends = this.tick + TICK_RATE * (this.mode === 'practice' ? 1 : 3);
  }

  finish() {
    const best = Math.max(0, ...this.humans.map(player => player.kills));
    this.winners = this.mode === 'ffa' ? this.humans.filter(player => player.kills === best).map(player => player.name) : [];
    this.phase = 'results';
    this.ends = 0;
    for (const player of this.players.values()) {
      player.boost = player.arcUntil = 0;
      player.phaseCast = undefined;
    }
    this.orbs = [];
    this.fields = [];
    this.beams = [];
  }

  lobby() {
    this.clearMatch();
    this.phase = 'lobby';
    this.ends = 0;
    this.mode = this.humans.length === 1 ? 'practice' : 'ffa';
  }

  private clearMatch() {
    for (const player of this.players.values()) if (player.dummy) this.players.delete(player.id);
    this.orbs = [];
    this.fields = [];
    this.beams = [];
    this.effects = [];
    this.winners = [];
  }

  private spawn(player: Player) {
    const opponents = [...this.players.values()].filter(other => other !== player && other.hp > 0);
    const rank = (point: Point) => opponents.reduce((closest, other) =>
      Math.min(closest, distance(point, other) - (visible(eyes(point), eyes(other)) ? 12 : 0)), 100);
    const point = player.route !== undefined ? { ...routes[player.route][0], aim: Math.PI }
      : this.mode === 'practice' ? spawns[0] : [...spawns].sort((a, b) => rank(b) - rank(a))[0];
    Object.assign(player, standing(point), {
      aim: point.aim, hp: HP, ammo: MAG, respawn: 0, reload: 0, reloadStart: 0, shift: 0, ability: 0,
      boost: 0, arcUntil: 0, pitch: 0, phaseCast: undefined,
      nextShot: this.tick + (player.dummy ? 38 : 0), guard: player.dummy ? 0 : this.tick + SPAWN_GUARD,
      waypoint: 1,
    });
    player.ack = player.received;
    player.input = { ...neutralInput(player.ack), aim: player.aim };
    player.queue = [];
    this.fx('spawn', player.id, player);
  }

  private fx(kind: Effect['kind'], owner: string, point: Point, detail: Partial<Pick<Effect, 'end' | 'target' | 'impact' | 'input'>> = {}) {
    this.effects.push({ kind, owner, x: point.x, y: point.y, h: point.h, at: this.tick, ...detail });
  }

  private damage(owner: Player, target: Player, amount: number, impact: Point) {
    if (target.guard > this.tick || target.hp <= 0) return;
    target.hp = Math.max(0, target.hp - amount);
    const detail = { target: target.id, end: eyes(owner) };
    if (target.hp > 0) {
      this.fx('hit', owner.id, impact, detail);
      return;
    }
    owner.kills++;
    target.respawn = this.tick + RESPAWN_TICKS;
    target.boost = target.arcUntil = 0;
    target.phaseCast = undefined;
    target.reload = target.reloadStart = 0;
    this.fx('elim', owner.id, impact, detail);
  }

  private shot(player: Player) {
    const origin = fighterEyes(player);
    const hit = combatRay(origin, heading(player.aim, player.pitch), 55, player.id, this.players.values(), player.dummy);
    if (player.dummy) player.nextShot = this.tick + 88;
    this.fx('shot', player.id, origin, { end: hit.end, impact: hit.impact, input: player.ack });
    return hit;
  }

  private bot(player: Player, route: Point[]) {
    const human = this.humans[0];
    const spotsPlayer = human && human.hp > 0 && distance(player, human) < 17 && visible(eyes(player), eyes(human));
    const waypoint = route[player.waypoint];
    const bearing = Math.atan2(waypoint.y - player.y, waypoint.x - player.x);
    if (distance(player, waypoint) < .48) player.waypoint = (player.waypoint + 1) % route.length;
    const speed = spotsPlayer ? 1.65 : 3.2;
    Object.assign(player, walk(player, { ...neutralInput(), x: Math.cos(bearing), y: Math.sin(bearing) }, speed,
      false, gravityPull(player, this.fields, this.tick)));
    if (!spotsPlayer) {
      player.aim = bearing;
      player.pitch = 0;
      return false;
    }
    const range = Math.hypot(human.x - player.x, human.y - player.y);
    player.aim = Math.atan2(human.y - player.y, human.x - player.x) + Math.sin(this.tick * .34) * .028;
    player.pitch = Math.atan2(human.h - player.h - .2, range);
    return player.nextShot <= this.tick;
  }

  private updatePlayer(player: Player) {
    if (player.hp <= 0) {
      if (player.respawn <= this.tick) this.spawn(player);
      return false;
    }
    if (player.route !== undefined) return this.bot(player, routes[player.route]);
    const next = player.queue.shift();
    const input = next ?? (this.tick - player.inputAt < 15
      ? { ...player.input, jump: false, reload: false, shift: false, ability: false }
      : { ...neutralInput(player.ack), aim: player.aim, pitch: player.pitch });
    if (next) {
      player.ack = next.seq;
      player.input = next;
    }
    const controls = stepControls(player, input, this.tick, this.fields);
    Object.assign(player, controls.player);
    if (controls.surged) this.fx('surge', player.id, player);
    if (controls.phased) this.fx('phase', player.id, controls.phased.from, { end: controls.phased.end });
    if (controls.arrived) this.fx('dash', player.id, controls.arrived.from, { end: controls.arrived.end });
    if (controls.orb) {
      this.orbs.push(controls.orb);
      this.fx('orb', player.id, controls.orb);
    }
    return controls.fired;
  }

  step() {
    this.tick++;
    if (this.phase === 'countdown' && this.tick >= this.ends) {
      this.phase = 'live';
      this.ends = this.mode === 'ffa' ? this.tick + MATCH_TICKS : 0;
      for (const player of this.humans) player.guard = this.tick + SPAWN_GUARD;
    }
    if (this.phase !== 'live') return;
    this.fields = this.fields.filter(field => field.until > this.tick);
    const firing = [...this.players.values()].filter(player => this.updatePlayer(player));
    const shots = firing.map(player => ({ player, hit: this.shot(player) }));
    const arcs = [];
    this.beams = [];
    for (const player of this.players.values()) {
      if (!player.hp || player.arcUntil <= this.tick) continue;
      const source = fighterEyes(player);
      const hit = combatRay(source, heading(player.aim, player.pitch), BEAM_RANGE, player.id, this.players.values());
      const start = player.arcUntil - BEAM_TICKS;
      this.beams.push({ ...source, kind: 'arc', owner: player.id, at: start, until: player.arcUntil, end: hit.end, impact: hit.impact });
      if ((this.tick - start) % BEAM_INTERVAL === 0) arcs.push({ player, hit });
    }
    for (const { player, hit } of shots) if (hit.target) this.damage(player, hit.target, player.dummy ? 12 : 25, hit.end);
    for (const { player, hit } of arcs) if (hit.target) this.damage(player, hit.target, 7, hit.end);
    for (let index = this.orbs.length - 1; index >= 0; index--) {
      const orb = this.orbs[index];
      if (orb.at === this.tick) continue;
      const result = advanceOrb(orb, this.tick);
      if (result.orb) this.orbs[index] = result.orb;
      if (result.field) {
        this.orbs.splice(index, 1);
        this.fields.push(result.field);
        this.fx('well', orb.owner, result.field);
      }
    }
    if (this.mode === 'ffa' && (this.tick >= this.ends || this.humans.some(player => player.kills >= KILL_GOAL))) this.finish();
  }

  state(): RoomState {
    const tells = this.beams.filter(beam => this.players.get(beam.owner)?.arcUntil === beam.until);
    for (const player of this.players.values()) if (player.phaseCast) {
      const cast = player.phaseCast;
      tells.push({ ...cast.from, kind: 'phase', at: cast.until - 14, owner: player.id, end: cast.end, until: cast.until });
    }
    return {
      code: this.code, host: this.host, mode: this.mode, phase: this.phase, tick: this.tick, ends: this.ends,
      players: [...this.players.values()].map(({ input, queue, received, inputAt, route, waypoint, ...fighter }) => fighter),
      tells, orbs: this.orbs, fields: this.fields, effects: this.effects, winners: this.winners,
    };
  }
}
