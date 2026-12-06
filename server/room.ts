import {
  BLINK_RANGE, BOOST_SPEED, HP, KILL_GOAL, MAG, MATCH_TICKS, RESPAWN_TICKS, SPAWN_GUARD, SPEED, TICK_RATE,
  distance, eyes, heading, heroes, landing, neutralInput, offset, rayFighter, rayLimit, routes, spawns, visible, walk,
  type Effect, type Fighter, type Hero, type Input, type Mode, type Phase, type Point, type RoomState, type Telegraph,
} from '../shared/game.js';

type Player = Fighter & { input: Input; queue: Input[]; received: number; inputAt: number; nextShot: number; route?: number; waypoint: number };
type Cast = { kind: 'phase' | 'arc' | 'well'; owner: string; until: number; from: Point; end: Point; angle: number; pitch: number };
type Well = { owner: string; point: Point; until: number };

function makePlayer(id: string, name: string, hero: Hero, route?: number): Player {
  return {
    id, name, hero, dummy: route !== undefined, route, waypoint: 0,
    x: 0, y: 0, h: 0, grounded: true, vertical: 0, aim: 0, pitch: 0,
    hp: HP, ammo: MAG, kills: 0, ack: 0, respawn: 0, guard: 0, reload: 0, shift: 0, ability: 0, boost: 0,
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
  private casts: Cast[] = [];
  private wells: Well[] = [];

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
    this.casts = this.casts.filter(cast => cast.owner !== id);
    this.wells = this.wells.filter(well => well.owner !== id);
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
    this.casts = [];
    this.wells = [];
  }

  lobby() {
    this.clearMatch();
    this.phase = 'lobby';
    this.ends = 0;
    this.mode = this.humans.length === 1 ? 'practice' : 'ffa';
  }

  private clearMatch() {
    for (const player of this.players.values()) if (player.dummy) this.players.delete(player.id);
    this.casts = [];
    this.wells = [];
    this.effects = [];
    this.winners = [];
  }

  private spawn(player: Player) {
    const opponents = [...this.players.values()].filter(other => other !== player && other.hp > 0);
    const rank = (point: Point) => opponents.reduce((closest, other) =>
      Math.min(closest, distance(point, other) - (visible(eyes(point), eyes(other)) ? 12 : 0)), 100);
    const point = player.route !== undefined ? { ...routes[player.route][0], aim: Math.PI }
      : this.mode === 'practice' ? spawns[0] : [...spawns].sort((a, b) => rank(b) - rank(a))[0];
    Object.assign(player, point, {
      hp: HP, ammo: MAG, respawn: 0, reload: 0, shift: 0, ability: 0, boost: 0, pitch: 0, vertical: 0, grounded: true,
      nextShot: this.tick + (player.dummy ? 38 : 0), guard: player.dummy ? 0 : this.tick + SPAWN_GUARD,
      waypoint: 1,
    });
    player.ack = player.received;
    player.input = { ...neutralInput(player.ack), aim: player.aim };
    player.queue = [];
    this.fx('spawn', player.id, player);
  }

  private fx(kind: Effect['kind'], owner: string, point: Point, end?: Point, target?: string, chain?: Point) {
    this.effects.push({ kind, owner, x: point.x, y: point.y, h: point.h, at: this.tick, end, target, chain });
  }

  private damage(owner: Player, target: Player, amount: number) {
    if (target.guard > this.tick || target.hp <= 0) return;
    target.hp = Math.max(0, target.hp - amount);
    this.fx('hit', owner.id, { x: target.x, y: target.y, h: target.h + 1.05 }, undefined, target.id);
    if (target.hp > 0) return;
    owner.kills++;
    target.respawn = this.tick + RESPAWN_TICKS;
    this.fx('elim', owner.id, { x: target.x, y: target.y, h: target.h + 1 }, undefined, target.id);
  }

  private shot(player: Player) {
    const origin = eyes(player);
    const direction = heading(player.aim, player.pitch);
    let range = rayLimit(origin, direction, 55);
    let target: Player | undefined;
    for (const other of this.players.values()) {
      if (other === player || other.hp <= 0 || (player.dummy && other.dummy)) continue;
      const hit = rayFighter(origin, direction, other);
      if (hit < range) {
        range = hit;
        target = other;
      }
    }
    player.guard = 0;
    if (!player.dummy) player.ammo--;
    player.nextShot = this.tick + (player.dummy ? 88 : 8);
    this.fx('shot', player.id, origin, offset(origin, direction, range));
    return target;
  }

  private startShift(player: Player, input: Input) {
    if (player.shift > this.tick) return;
    const from = { x: player.x, y: player.y, h: player.h };
    const direction = heading(player.hero === 'volt' && (input.x || input.y) ? Math.atan2(input.y, input.x) : input.aim);
    const end = landing(player, direction, player.hero === 'volt' ? 6 : BLINK_RANGE, player.hero === 'rift');
    if (distance(from, end) < .04) return;
    player.shift = this.tick + heroes[player.hero].shiftTicks;
    player.guard = 0;
    if (player.hero === 'volt') {
      Object.assign(player, end);
      player.boost = this.tick + TICK_RATE;
      if (player.reload > this.tick) player.reload = this.tick + Math.ceil((player.reload - this.tick) * .7);
      this.fx('dash', player.id, from, end);
      return;
    }
    this.casts.push({ kind: 'phase', owner: player.id, until: this.tick + 14, from, end, angle: input.aim, pitch: 0 });
    this.fx('phase', player.id, from, end);
  }

  private startAbility(player: Player) {
    if (player.ability > this.tick) return;
    player.ability = this.tick + heroes[player.hero].abilityTicks;
    player.guard = 0;
    const from = eyes(player);
    const direction = heading(player.aim, player.pitch);
    const arc = player.hero === 'volt';
    const range = rayLimit(from, direction, arc ? 25 : 14);
    const end = offset(from, direction, Math.max(0, range - (arc ? 0 : .13)));
    const until = this.tick + (arc ? 14 : 18);
    this.casts.push({ kind: arc ? 'arc' : 'well', owner: player.id, until, from, end, angle: player.aim, pitch: player.pitch });
    this.fx(arc ? 'arcTell' : 'wellTell', player.id, from, end);
  }

  private resolve(cast: Cast) {
    const player = this.players.get(cast.owner);
    if (!player || player.hp <= 0) return;
    if (cast.kind === 'phase') {
      const end = landing(player, heading(cast.angle), distance(cast.from, cast.end), true);
      this.fx('dash', player.id, player, end);
      Object.assign(player, end);
      return;
    }
    if (cast.kind === 'well') {
      this.wells.push({ owner: player.id, point: cast.end, until: this.tick + 39 });
      this.fx('well', player.id, cast.end);
      return;
    }
    const dir = heading(cast.angle, cast.pitch);
    const targets = [...this.players.values()].filter(target => target !== player && target.hp > 0);
    const pierced = targets.filter(target => rayFighter(cast.from, dir, target, .16) < distance(cast.from, cast.end)
      && visible(cast.from, eyes(target))).sort((a, b) => distance(cast.from, a) - distance(cast.from, b));
    for (const target of pierced) this.damage(player, target, 30);
    const first = pierced[0];
    const extra = first && targets.find(target => !pierced.includes(target) && distance(first, target) <= 5.5 && visible(eyes(first), eyes(target)));
    if (extra) this.damage(player, extra, 15);
    this.fx('arc', player.id, cast.from, cast.end, first?.id, extra ? eyes(extra) : undefined);
  }

  private bot(player: Player, route: Point[]) {
    const human = this.humans[0];
    const spotsPlayer = human && human.hp > 0 && distance(player, human) < 17 && visible(eyes(player), eyes(human));
    const waypoint = route[player.waypoint];
    const bearing = Math.atan2(waypoint.y - player.y, waypoint.x - player.x);
    if (distance(player, waypoint) < .48) player.waypoint = (player.waypoint + 1) % route.length;
    const speed = spotsPlayer ? 1.65 : 3.2;
    Object.assign(player, walk(player, { ...neutralInput(), x: Math.cos(bearing), y: Math.sin(bearing) }, speed));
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
    const casting = this.casts.find(cast => cast.owner === player.id);
    player.aim = input.aim;
    player.pitch = input.pitch;
    if (player.reload && player.reload <= this.tick) {
      player.ammo = MAG;
      player.reload = 0;
    }
    const movement = casting?.kind === 'phase' || casting?.kind === 'arc' ? neutralInput() : input;
    const speed = player.boost > this.tick ? BOOST_SPEED : input.sprint && !input.fire ? SPEED * 1.23 : SPEED;
    Object.assign(player, walk(player, movement, speed));
    if (!casting && input.shift) this.startShift(player, input);
    if (input.ability && !this.casts.some(cast => cast.owner === player.id)) this.startAbility(player);
    if (!player.reload && player.ammo < MAG && (input.reload || (input.fire && !player.ammo))) {
      player.reload = this.tick + (player.boost > this.tick ? 47 : 66);
      this.fx('reload', player.id, player);
    }
    return input.fire && player.ammo > 0 && !player.reload && player.nextShot <= this.tick
      && !this.casts.some(cast => cast.owner === player.id);
  }

  step() {
    this.tick++;
    if (this.phase === 'countdown' && this.tick >= this.ends) {
      this.phase = 'live';
      this.ends = this.mode === 'ffa' ? this.tick + MATCH_TICKS : 0;
      for (const player of this.humans) player.guard = this.tick + SPAWN_GUARD;
    }
    if (this.phase !== 'live') return;
    const firing = [...this.players.values()].filter(player => this.updatePlayer(player));
    const due = this.casts.filter(cast => cast.until <= this.tick);
    this.casts = this.casts.filter(cast => cast.until > this.tick && (this.players.get(cast.owner)?.hp ?? 0) > 0);
    for (const cast of due) if (cast.kind === 'phase') this.resolve(cast);
    for (const cast of due) if (cast.kind !== 'phase') this.resolve(cast);
    const shots = firing.filter(player => player.hp > 0).map(player => ({ player, target: this.shot(player) }));
    for (const { player, target } of shots) if (target) this.damage(player, target, player.dummy ? 12 : 25);
    this.wells = this.wells.filter(well => well.until > this.tick);
    for (const well of this.wells) for (const player of this.players.values()) {
      const chest = { ...eyes(player), h: player.h + .9 };
      const range = distance(chest, well.point);
      if (player.id === well.owner || player.hp <= 0 || player.guard > this.tick || range > 4.7 || range < .2 || !visible(chest, well.point)) continue;
      const dir = heading(Math.atan2(well.point.y - player.y, well.point.x - player.x));
      Object.assign(player, landing(player, dir, Math.min(.14, Math.hypot(player.x - well.point.x, player.y - well.point.y))));
    }
    if (this.mode === 'ffa' && (this.tick >= this.ends || this.humans.some(player => player.kills >= KILL_GOAL))) this.finish();
  }

  state(): RoomState {
    const tells: Telegraph[] = this.casts.map(cast => ({
      kind: cast.kind === 'phase' ? 'phase' : cast.kind === 'arc' ? 'arcTell' : 'wellTell',
      at: cast.until - (cast.kind === 'well' ? 18 : 14),
      owner: cast.owner, ...cast.from, end: cast.end, until: cast.until,
    }));
    for (const well of this.wells) tells.push({ kind: 'well', at: well.until - 39, owner: well.owner, ...well.point, until: well.until });
    return {
      code: this.code, host: this.host, mode: this.mode, phase: this.phase, tick: this.tick, ends: this.ends,
      players: [...this.players.values()].map(({ input, queue, received, inputAt, nextShot, route, waypoint, ...fighter }) => fighter),
      tells, effects: this.effects, winners: this.winners,
    };
  }
}
