import { railMembers, type Team } from './switchyard.js';
import { defaultMap, mapIds, maps, type MapId } from './maps.js';
export { blocks, DEPTH, routes, spawns, WIDTH } from './switchyard.js';

export const TICK_RATE = 60;
export const STEP = 1 / TICK_RATE;
export const RADIUS = .29;
export const BODY = 1.78;
export const EYE = 1.59;
export const SPEED = 6.6;
export const BOOST_SPEED = SPEED * 1.72;
export const SURGE_TICKS = 228;
export const BEAM_TICKS = 132;
export const BEAM_INTERVAL = 6;
export const BEAM_RANGE = 26;
export const WELL_TICKS = 300;
export const WELL_RADIUS = 4.5;
export const RELOAD_STAGES = [.19, .40, .67, .86] as const;
export const BLINK_RANGE = 7;
export const MAG = 18;
export const HP = 100;
export const KILL_GOAL = 15;
export const TEAM_GOAL = 25;
export const weapons = {
  carbine: { name: 'VX-18 Carbine', label: 'VX-18 / CARBINE', mag: 18, cadence: 8, reload: 66, range: 55, damage: 25, head: 25, fov: 49 },
  sniper: { name: 'SR-90 Sniper Rifle', label: 'SR-90 / SNIPER', mag: 5, cadence: 64, reload: 116, range: 130, damage: 90, head: 125, fov: 26 },
} as const;
export type Weapon = keyof typeof weapons;
export const MATCH_TICKS = 180 * TICK_RATE;
export const RESPAWN_TICKS = 120;
export const SPAWN_GUARD = 45;
export const SLIDE_TICKS = 28;
export const BRACE_TICKS = 18;
export const DECOY_TICKS = 204;
export const DECOY_RADAR_TICKS = 120;
export const WALL_TICKS = 360;
const LOW_BODY = 1.06;
const WALL_HEIGHT = 1.68;

export type Point = { x: number; y: number; h: number };
export type GroundPoint = Pick<Point, 'x' | 'y'>;
export type Body = Point & {
  vertical: number; grounded: boolean; vx: number; vy: number; sprintBlend: number;
  coyote: number; jumpBuffer: number; recovery: number; stride: number;
  low?: boolean;
};
export type Material = 'concrete' | 'metal' | 'cargo' | 'crate' | 'energy' | 'walk' | 'rail' | 'earth' | 'rock' | 'wood' | 'timber' | 'hardlight';
export type Block = Point & { w: number; d: number; height: number; material: Material; surface?: 'ground'; tint?: string };
export type HardlightWall = Block & { owner: string; at: number; until: number };
export type Decoy = Body & { owner: string; team?: Team; aim: number; at: number; until: number };
type Maneuver = GroundPoint & { kind: 'slide' | 'brace'; until: number };

const cellSize = 8;
function buildCollision(blocks: Block[]) {
  const cells = new Map<string, Block[]>();
  for (const box of blocks) {
    for (let x = Math.floor((box.x - RADIUS) / cellSize); x <= Math.floor((box.x + box.w + RADIUS) / cellSize); x++) {
      for (let y = Math.floor((box.y - RADIUS) / cellSize); y <= Math.floor((box.y + box.d + RADIUS) / cellSize); y++) {
        const key = `${x}/${y}`;
        const cell = cells.get(key);
        if (cell) cell.push(box);
        else cells.set(key, [box]);
      }
    }
  }
  return { cells, rayBlocks: blocks.flatMap(box => box.material === 'rail' ? railMembers(box) : [box]) };
}

const collision = new Map(mapIds.map(map => [map, buildCollision(maps[map].blocks)]));

function localBlocks(point: GroundPoint, map: MapId, walls: readonly HardlightWall[] = []) {
  const fixed = collision.get(map)!.cells.get(`${Math.floor(point.x / cellSize)}/${Math.floor(point.y / cellSize)}`) ?? [];
  return walls.length ? fixed.concat(walls) : fixed;
}

export const heroes = {
  volt: { name: 'Volt', role: 'Electric duelist', color: '#f7d65a', shift: 'Surge', ability: 'Arc Line', shiftTicks: 420, abilityTicks: 720 },
  rift: { name: 'Rift', role: 'Spatial disruptor', color: '#b9a0ff', shift: 'Phase Step', ability: 'Gravity Well', shiftTicks: 540, abilityTicks: 780 },
  ghostwire: { name: 'Ghostwire', role: 'Infiltrator', color: '#56dfbc', shift: 'Slipstream', ability: 'False Signal', shiftTicks: 420, abilityTicks: 720 },
  bulwark: { name: 'Bulwark', role: 'Cover specialist', color: '#ff9d6e', shift: 'Brace Step', ability: 'Hardlight Wall', shiftTicks: 480, abilityTicks: 900 },
} as const;
export type Hero = keyof typeof heroes;
export const heroIds = Object.keys(heroes) as Hero[];
export function isHero(value: unknown): value is Hero {
  return typeof value === 'string' && Object.hasOwn(heroes, value);
}
export type Mode = 'practice' | 'ffa' | 'teams' | 'duel';
export type Phase = 'lobby' | 'countdown' | 'live' | 'results';
export type Input = GroundPoint & {
  seq: number; aim: number; pitch: number; jump: boolean; sprint: boolean;
  fire: boolean; reload: boolean; shift: boolean; ability: boolean;
  ads?: boolean; firePress?: boolean;
};
export type Fighter = Body & {
  id: string; name: string; hero: Hero; aim: number; pitch: number; hp: number; ammo: number; kills: number;
  dummy: boolean; ack: number; respawn: number; guard: number; reload: number; reloadStart: number; nextShot: number;
  shift: number; ability: number; boost: number; arcUntil: number; phaseCast?: PhaseCast; team?: Team;
  maneuver?: Maneuver; bracing?: boolean;
  weapon: Weapon; ads: boolean; deaths: number; lastShot: number;
};
export type Impact = { material: Material | 'floor' | 'fighter'; normal?: Point };
export type Effect = Point & {
  kind: 'shot' | 'hit' | 'elim' | 'dash' | 'phase' | 'surge' | 'orb' | 'well' | 'spawn' | 'slip' | 'brace' | 'decoy' | 'footstep' | 'hardlight';
  at: number; owner: string; target?: string; end?: Point; impact?: Impact; input?: number; weapon?: Weapon;
  muffled?: boolean;
};
export type PhaseCast = { from: Point; end: Point; aim: number; until: number };
export type Telegraph = Point & {
  kind: 'phase' | 'arc'; owner: string; at: number; until: number; end: Point; impact?: Impact;
};
export type GravityOrb = Point & { owner: string; team?: Team; velocity: Point; at: number; until: number };
export type GravityField = Point & { owner: string; team?: Team; at: number; until: number };
export type RoomState = {
  code: string; host: string; map: MapId; mode: Mode; phase: Phase; tick: number; ends: number;
  players: Fighter[]; tells: Telegraph[]; orbs: GravityOrb[]; fields: GravityField[]; effects: Effect[]; winners: string[]; scores: Record<Team, number>;
  decoys: Decoy[]; walls: HardlightWall[];
};
export const neutralInput = (seq = 0): Input => ({
  x: 0, y: 0, seq, aim: 0, pitch: 0, jump: false, sprint: false, fire: false, reload: false, shift: false, ability: false,
});
export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y, a.h - b.h);
export const heading = (angle: number, pitch = 0): Point => ({
  x: Math.cos(angle) * Math.cos(pitch), y: Math.sin(angle) * Math.cos(pitch), h: Math.sin(pitch),
});
export const offset = (point: Point, direction: Point, amount: number): Point => ({
  x: point.x + direction.x * amount, y: point.y + direction.y * amount, h: point.h + direction.h * amount,
});
export const headHeight = (point: { low?: boolean }) => point.low ? LOW_BODY - .25 : 1.48;
export const eyes = (point: Point & { low?: boolean }): Point => ({ x: point.x, y: point.y, h: point.h + (point.low ? LOW_BODY - .12 : EYE) });
export function fighterEyes(player: Body): Point {
  const pace = player.grounded ? Math.min(1, Math.hypot(player.vx, player.vy) / SPEED) : 0;
  const bob = Math.sin(player.stride * Math.PI * 2) * pace * .014 - player.recovery * .003;
  const eye = eyes(player);
  eye.h += bob;
  return eye;
}

const COYOTE = 6;
const JUMP_BUFFER = 7;
const SKIN = .0001;

export function standing(point: Point): Body {
  return { x: point.x, y: point.y, h: point.h, grounded: true, vertical: 0, vx: 0, vy: 0,
    sprintBlend: 0, coyote: COYOTE, jumpBuffer: 0, recovery: 0, stride: 0 };
}

function capsuleOverlaps(point: GroundPoint, box: Block) {
  const dx = point.x - clamp(point.x, box.x, box.x + box.w);
  const dy = point.y - clamp(point.y, box.y, box.y + box.d);
  return dx * dx + dy * dy < RADIUS * RADIUS;
}

function blocksBody(box: Block, height: number, bodyHeight = BODY) {
  return box.h + box.height > height + .006 && box.h < height + bodyHeight - .006;
}

function slide(body: Body, map: MapId, walls: readonly HardlightWall[]) {
  const bodyHeight = body.low ? LOW_BODY : BODY;
  const substeps = Math.max(1, Math.ceil(Math.hypot(body.vx, body.vy) * STEP / .1));
  for (let step = 0; step < substeps; step++) {
    body.x += body.vx * STEP / substeps;
    body.y += body.vy * STEP / substeps;
    for (let pass = 0; pass < 3; pass++) {
      const nearby = localBlocks(body, map, walls);
      const box = nearby.find(candidate => blocksBody(candidate, body.h, bodyHeight) && capsuleOverlaps(body, candidate));
      if (!box) break;
      const top = box.h + box.height;
      if (body.grounded && top - body.h <= .225
        && !nearby.some(other => blocksBody(other, top, bodyHeight) && capsuleOverlaps(body, other))) {
        body.h = top;
        continue;
      }
      const dx = body.x - clamp(body.x, box.x, box.x + box.w);
      const dy = body.y - clamp(body.y, box.y, box.y + box.d);
      const gap = Math.hypot(dx, dy);
      let nx = gap ? dx / gap : 0;
      let ny = gap ? dy / gap : 0;
      let correction = RADIUS - gap;
      if (!gap) {
        // Recover if a spawn or authoritative correction overlaps the interior.
        const faces = [body.x - box.x, box.x + box.w - body.x, body.y - box.y, box.y + box.d - body.y];
        const nearest = Math.min(...faces);
        [nx, ny] = [[-1, 0], [1, 0], [0, -1], [0, 1]][faces.indexOf(nearest)];
        correction += nearest;
      }
      body.x += nx * (correction + SKIN);
      body.y += ny * (correction + SKIN);
      const inward = Math.min(0, body.vx * nx + body.vy * ny);
      body.vx -= inward * nx;
      body.vy -= inward * ny;
    }
  }
}

export function walk(body: Body, input: Input, speed = SPEED, overdrive = false, pull?: GroundPoint, map = defaultMap,
  walls: readonly HardlightWall[] = [], maneuver?: Maneuver): Body {
  const bodyHeight = body.low ? LOW_BODY : BODY;
  const sprint = input.sprint && !input.fire ? 1 : 0;
  const previousBlend = body.sprintBlend ?? 0;
  const sprintBlend = previousBlend + (sprint - previousBlend) * (sprint ? .11 : .18);
  const recovery = Math.max(0, (body.recovery ?? 0) - 1);
  const coyote = body.grounded ? COYOTE : Math.max(0, (body.coyote ?? 0) - 1);
  const jumpBuffer = input.jump ? JUMP_BUFFER : Math.max(0, (body.jumpBuffer ?? 0) - 1);
  const result = { ...body, sprintBlend, recovery, coyote, jumpBuffer, stride: body.stride ?? 0 };
  const magnitude = Math.hypot(input.x, input.y);
  const limit = (overdrive ? BOOST_SPEED * speed / SPEED : speed * (1 + .23 * sprintBlend))
    * (pull ? .44 : 1) * (1 - recovery * .02);
  const desiredX = input.x / Math.max(1, magnitude) * limit + (pull?.x ?? 0);
  const desiredY = input.y / Math.max(1, magnitude) * limit + (pull?.y ?? 0);
  const resistance = pull ? Math.max(1, Math.hypot(desiredX, desiredY) / limit) : 1;
  const goalX = desiredX / resistance;
  const goalY = desiredY / resistance;
  const dx = goalX - (body.vx ?? 0);
  const dy = goalY - (body.vy ?? 0);
  const change = Math.hypot(dx, dy);
  const acceleration = pull && Math.hypot(body.vx ?? 0, body.vy ?? 0) > limit + 1
    ? 64 : body.grounded ? (magnitude < .01 ? 47 : overdrive ? 80 : 43) : overdrive ? 32 : 15;
  const control = change ? Math.min(1, STEP * acceleration / change) : 0;
  result.vx = (body.vx ?? 0) + dx * control;
  result.vy = (body.vy ?? 0) + dy * control;
  if (maneuver) {
    result.vx = desiredX;
    result.vy = desiredY;
  }
  const jumping = jumpBuffer > 0 && coyote > 0;
  if (jumping) {
    result.grounded = false;
    result.coyote = result.jumpBuffer = 0;
  }
  const vault = jumping && !body.low && !pull && canVaultWall(body, input, walls);
  slide(result, map, walls);
  if (result.grounded) result.stride += Math.hypot(result.x - body.x, result.y - body.y) / (overdrive ? 1.62 : 1.87);
  const vertical = jumping ? (vault ? 8.5 : 5.8) * (pull ? .48 : 1) : result.vertical - 17.5 * STEP;
  let height = result.h + vertical * STEP;
  let support = -Infinity;
  for (const box of localBlocks(result, map, walls)) {
    if (!capsuleOverlaps(result, box)) continue;
    const top = box.h + box.height;
    if (top <= result.h + .008) support = Math.max(top, support);
    if (vertical > 0 && box.h >= result.h + bodyHeight - .006 && box.h < height + bodyHeight) {
      height = Math.min(height, box.h - bodyHeight);
    }
  }
  if (vertical <= 0 && height <= support) return {
    ...result, h: support, vertical: 0, grounded: true, coyote: COYOTE,
    recovery: !body.grounded && vertical < -2.8 ? 8 : recovery,
  };
  return { ...result, h: height, vertical: height < result.h + vertical * STEP ? 0 : vertical, grounded: false };
}

function bounds(origin: Point, dir: Point, box: Block, padding = 0, flat = false): [number, number, Point] | undefined {
  let lo = -Infinity;
  let hi = Infinity;
  const normal = { x: 0, y: 0, h: 0 };
  for (const axis of ['x', 'y', 'h'] as const) {
    if (flat && axis === 'h') continue;
    const min = box[axis] - padding;
    const max = box[axis] + padding + (axis === 'x' ? box.w : axis === 'y' ? box.d : box.height);
    if (Math.abs(dir[axis]) < .00001) {
      if (origin[axis] < min || origin[axis] > max) return;
      continue;
    }
    const near = (min - origin[axis]) / dir[axis];
    const far = (max - origin[axis]) / dir[axis];
    const entry = Math.min(near, far);
    if (entry > lo) {
      lo = entry;
      normal.x = normal.y = normal.h = 0;
      normal[axis] = -Math.sign(dir[axis]);
    }
    hi = Math.min(hi, Math.max(near, far));
  }
  if (lo <= hi && hi >= 0) return [Math.max(0, lo), hi, normal];
}

export function canVaultWall(origin: Point, direction: GroundPoint, walls: readonly HardlightWall[]) {
  const speed = Math.hypot(direction.x, direction.y);
  if (speed < .12) return false;
  const forward = { x: direction.x / speed, y: direction.y / speed, h: 0 };
  const probe = { ...origin, h: origin.h + .6 };
  return walls.some(box => {
    const hit = bounds(probe, forward, box, RADIUS);
    return hit && hit[0] <= .73;
  });
}

export function raySurface(origin: Point, dir: Point, range: number, padding = 0, phase = false, map = defaultMap,
  walls: readonly HardlightWall[] = []): { range: number; impact?: Impact } {
  let impact: Impact | undefined;
  const fixed = collision.get(map)!.rayBlocks;
  for (const box of walls.length ? fixed.concat(walls) : fixed) {
    if (phase && box.material === 'energy') continue;
    const interval = bounds(origin, dir, box, padding);
    if (interval && interval[0] <= range) {
      range = interval[0];
      impact = { material: box.surface === 'ground' ? 'floor' : box.material, normal: interval[2] };
    }
  }
  return { range, impact };
}

export function rayLimit(origin: Point, dir: Point, range: number, map = defaultMap, walls: readonly HardlightWall[] = []): number {
  return raySurface(origin, dir, range, 0, false, map, walls).range;
}

export function rayFighter(origin: Point, dir: Point, fighter: Point & { low?: boolean }, padding = 0): number {
  const r = RADIUS + padding;
  return bounds(origin, dir, { x: fighter.x - r, y: fighter.y - r, h: fighter.h, w: r * 2, d: r * 2,
    height: fighter.low ? LOW_BODY : BODY, material: 'metal' })?.[0] ?? Infinity;
}

export function landing(origin: Point, dir: Point, range: number, phase = false, map = defaultMap, walls: readonly HardlightWall[] = []): Point {
  const fixed = maps[map].blocks;
  const hits = (walls.length ? fixed.concat(walls) : fixed).flatMap(box => {
    if (box.h + box.height <= origin.h + .006 || box.h >= origin.h + BODY - .006) return [];
    const interval = bounds(origin, dir, box, RADIUS, true);
    return interval && interval[0] <= range ? [{ box, begin: interval[0], end: interval[1] }] : [];
  }).sort((a, b) => a.begin - b.begin);
  let end = range;
  let panel: (typeof hits)[number] | undefined;
  for (const hit of hits) {
    if (!phase || hit.box.material !== 'energy' || panel) {
      end = Math.max(0, hit.begin - .02);
      break;
    }
    panel = hit;
  }
  if (panel && end >= panel.begin && end <= panel.end + .02) end = Math.max(0, panel.begin - .02);
  return offset(origin, dir, end);
}

export function visible(from: Point, to: Point, map = defaultMap, walls: readonly HardlightWall[] = []) {
  const length = distance(from, to);
  if (length < .001) return true;
  const direction = { x: (to.x - from.x) / length, y: (to.y - from.y) / length, h: (to.h - from.h) / length };
  return rayLimit(from, direction, length, map, walls) >= length - .012;
}

export function phaseTarget(player: Body, aim: number, pitch: number, map = defaultMap, walls: readonly HardlightWall[] = []): Point | undefined {
  const origin = { x: player.x, y: player.y, h: player.h };
  const forward = heading(aim);
  const ray = heading(aim, pitch);
  const eye = fighterEyes(player);
  const view = raySurface(eye, ray, BLINK_RANGE, 0, true, map, walls);
  const wanted = offset(eye, ray, view.range);
  const distanceOnFloor = Math.hypot(wanted.x - eye.x, wanted.y - eye.y);
  for (let metres = distanceOnFloor; metres > .12; metres -= .16) {
    const probe = offset(origin, forward, metres);
    probe.h = eye.h + Math.tan(pitch) * metres + .08;
    const down = raySurface(probe, { x: 0, y: 0, h: -1 }, Math.max(0, probe.h - maps[map].groundFloor), 0, false, map, walls);
    if (!down.impact) continue;
    const target = { ...probe, h: probe.h - down.range };
    if (distance(origin, target) > BLINK_RANGE + .015) continue;
    const pathHeight = Math.max(origin.h, target.h);
    const sender = { ...origin, h: pathHeight };
    const flat = landing(sender, forward, metres, true, map, walls);
    if (distance(sender, flat) + .021 < metres) continue;
    const verticalClear = (point: Point) => {
      const top = pathHeight + BODY;
      return !localBlocks(point, map, walls).some(box => box.material !== 'energy' && capsuleOverlaps(point, box)
        && box.h < top - .006 && box.h + box.height > point.h + .006);
    };
    if (verticalClear(origin) && verticalClear(target)) return target;
  }
}

export function shotDirection(player: Fighter, seq: number) {
  const speed = Math.min(1.4, Math.hypot(player.vx, player.vy) / SPEED);
  const spread = player.weapon === 'sniper' ? player.ads ? .002 + speed * .016 : .034 + speed * .026
    : player.ads ? .001 + speed * .007 : .004 + speed * .014;
  const seed = Math.imul(seq + player.ammo * 129, 1664525);
  const horizontal = (seed >>> 8 & 65535) / 32767.5 - 1;
  const vertical = (Math.imul(seed, 1103515245) >>> 10 & 65535) / 32767.5 - 1;
  const cone = spread + (player.grounded ? 0 : .024);
  return heading(player.aim + horizontal * cone, player.pitch + vertical * cone);
}

export function combatRay<T extends Fighter>(origin: Point, dir: Point, range: number, owner: string,
  players: Iterable<T>, dummy = false, team?: Team, map = defaultMap, walls: readonly HardlightWall[] = []): { end: Point; impact?: Impact; target?: T } {
  const surface = raySurface(origin, dir, range, 0, false, map, walls);
  let hitRange = surface.range;
  let target: T | undefined;
  for (const player of players) {
    if (player.id === owner || player.hp <= 0 || (dummy && player.dummy) || (team && team === player.team)) continue;
    const hit = rayFighter(origin, dir, player);
    if (hit < hitRange) {
      hitRange = hit;
      target = player;
    }
  }
  return { end: offset(origin, dir, hitRange), impact: target ? { material: 'fighter' } : surface.impact, target };
}

export function gravityPull(player: Pick<Fighter, 'x' | 'y' | 'h' | 'id' | 'team'>, fields: GravityField[], tick: number) {
  let closest = WELL_RADIUS * WELL_RADIUS;
  let pull: GroundPoint | undefined;
  for (const field of fields) {
    if (field.until <= tick || field.at > tick || field.owner === player.id || (player.team && player.team === field.team) || player.h < field.h - .34 || player.h > field.h + 2.25) continue;
    const dx = field.x - player.x;
    const dy = field.y - player.y;
    const squared = dx * dx + dy * dy;
    if (squared > closest) continue;
    closest = squared;
    const strength = 1.42 / Math.max(1.25, Math.sqrt(squared));
    pull = { x: dx * strength, y: dy * strength };
  }
  return pull;
}

const ORB_RADIUS = .12;
const ORB_FUSE = 84;

export function throwOrb(player: Fighter, tick: number, map = defaultMap, walls: readonly HardlightWall[] = []): GravityOrb {
  const aim = heading(player.aim, player.pitch);
  const source = { x: player.x, y: player.y, h: player.h + 1.39 };
  const launch = raySurface(source, aim, .26, ORB_RADIUS, false, map, walls).range;
  return {
    ...offset(source, aim, Math.max(0, launch - .012)), owner: player.id, team: player.team, at: tick, until: tick + ORB_FUSE,
    velocity: { x: aim.x * 13.5 + player.vx * .23, y: aim.y * 13.5 + player.vy * .23, h: aim.h * 13.5 + 3.25 },
  };
}

export function advanceOrb(orb: GravityOrb, tick: number, map = defaultMap, walls: readonly HardlightWall[] = []): { orb?: GravityOrb; field?: GravityField } {
  const velocity = { ...orb.velocity, h: orb.velocity.h - 15.8 * STEP };
  const speed = Math.max(.001, Math.hypot(velocity.x, velocity.y, velocity.h));
  const dir = offset({ x: 0, y: 0, h: 0 }, velocity, 1 / speed);
  const hit = raySurface(orb, dir, speed * STEP, ORB_RADIUS, false, map, walls);
  const end = offset(orb, dir, hit.range);
  const normal = hit.impact?.normal;
  if ((normal?.h === 1 && velocity.h < 0) || tick >= orb.until) {
    const ground = raySurface(end, { x: 0, y: 0, h: -1 }, Math.max(0, end.h - maps[map].groundFloor), 0, false, map, walls);
    return { field: { ...end, h: end.h - ground.range, owner: orb.owner, team: orb.team, at: tick, until: tick + WELL_TICKS } };
  }
  if (normal) {
    const into = Math.min(0, velocity.x * normal.x + velocity.y * normal.y + velocity.h * normal.h);
    const bounced = offset(velocity, normal, -1.64 * into);
    return { orb: { ...orb, ...offset(end, normal, .003), velocity: bounced } };
  }
  return { orb: { ...orb, ...end, velocity } };
}

export function previewOrb(player: Fighter, tick: number, map = defaultMap, walls: readonly HardlightWall[] = []) {
  let orb: GravityOrb | undefined = throwOrb(player, tick, map, walls);
  const path: Point[] = [orb];
  let field: GravityField | undefined;
  for (let at = tick + 1; orb && at <= tick + ORB_FUSE; at++) {
    ({ orb, field } = advanceOrb(orb, at, map, walls));
    if (orb) path.push(orb);
  }
  if (field) path.push(field);
  return { path, field };
}

export function reloadProgress(player: Fighter, tick: number) {
  return player.reload > tick ? clamp((tick - player.reloadStart) / (player.reload - player.reloadStart), 0, 1) : 0;
}

export function wallOverlapsPlayer(wall: HardlightWall, player: Point & { low?: boolean }) {
  return blocksBody(wall, player.h, player.low ? LOW_BODY : BODY) && capsuleOverlaps(player, wall);
}

function deployWall(player: Fighter, tick: number, map: MapId, walls: readonly HardlightWall[], occupants: Iterable<Fighter>): HardlightWall | undefined {
  if (!player.grounded) return;
  const forward = heading(player.aim);
  const distance = 2.65;
  const path = raySurface({ ...player, h: player.h + .48 }, forward, distance, .07, false, map, walls);
  if (path.impact) return;
  const center = offset(player, forward, distance);
  const acrossX = Math.abs(forward.y) >= Math.abs(forward.x);
  const w = acrossX ? 3.6 : .16;
  const d = acrossX ? .16 : 3.6;
  const ends = [-1.75, -.875, 0, .875, 1.75];
  const floor = ends.map(span => raySurface({ x: center.x + (acrossX ? span : 0), y: center.y + (acrossX ? 0 : span), h: player.h + .27 },
    { x: 0, y: 0, h: -1 }, .65, 0, false, map));
  const level = floor[2].range;
  if (floor.some(hit => !hit.impact || Math.abs(hit.range - level) > .06)) return;
  const wall: HardlightWall = { x: center.x - w / 2, y: center.y - d / 2, h: player.h + .27 - level, w, d,
    height: WALL_HEIGHT, material: 'hardlight', owner: player.id, at: tick, until: tick + WALL_TICKS };
  const overlaps = (box: Block) => wall.x < box.x + box.w && wall.x + wall.w > box.x
    && wall.y < box.y + box.d && wall.y + wall.d > box.y && wall.h + .03 < box.h + box.height && wall.h + wall.height > box.h;
  if (maps[map].blocks.some(overlaps) || walls.some(overlaps)) return;
  for (const other of occupants) {
    if (!other.hp || other.id === player.id) continue;
    if (wallOverlapsPlayer(wall, other) || (other.phaseCast && wallOverlapsPlayer(wall, other.phaseCast.end))) return;
  }
  return wall;
}

export function advanceDecoy(decoy: Decoy, map: MapId, walls: readonly HardlightWall[]): Decoy {
  return { ...decoy, ...walk(decoy, { ...neutralInput(), ...heading(decoy.aim) }, SPEED * .92, false, undefined, map, walls) };
}

export function bracedDamage(target: Fighter, source: Point, damage: number) {
  if (!target.bracing) return damage;
  const direction = heading(target.aim);
  const x = source.x - target.x;
  const y = source.y - target.y;
  return x * direction.x + y * direction.y > .5 * Math.hypot(x, y) ? Math.round(damage * .55) : damage;
}

export function stepControls(state: Fighter, input: Input, tick: number, fields: GravityField[], map = defaultMap,
  walls: readonly HardlightWall[] = [], occupants: Iterable<Fighter> = []) {
  const player = { ...state, aim: input.aim, pitch: input.pitch, ads: Boolean(input.ads && !state.phaseCast && state.arcUntil <= tick) };
  const rifle = weapons[player.weapon];
  const phase = player.phaseCast;
  let surged = false;
  let phased: PhaseCast | undefined;
  let arrived: PhaseCast | undefined;
  let orb: GravityOrb | undefined;
  let decoy: Decoy | undefined;
  let wall: HardlightWall | undefined;
  let maneuverStarted: Maneuver['kind'] | undefined;
  if (player.reload && player.reload <= tick) {
    player.ammo = rifle.mag;
    player.reload = player.reloadStart = 0;
  }
  if (input.shift && player.hero === 'volt' && player.shift <= tick) {
    player.boost = tick + SURGE_TICKS;
    player.shift = player.boost + heroes.volt.shiftTicks;
    player.guard = 0;
    surged = true;
    if (player.reload > tick) {
      const progress = reloadProgress(player, tick);
      const duration = Math.round(rifle.reload * .65);
      player.reloadStart = tick - progress * duration;
      player.reload = tick + (1 - progress) * duration;
    }
  }
  if (player.maneuver && player.maneuver.until <= tick) player.maneuver = undefined;
  if (input.shift && state.grounded && player.shift <= tick && (player.hero === 'ghostwire' || player.hero === 'bulwark')) {
    const slip = player.hero === 'ghostwire';
    const movement = Math.hypot(input.x, input.y) > .12 ? input : { x: state.vx, y: state.vy };
    const moving = Math.hypot(movement.x, movement.y);
    const direction = slip && moving > .12 ? { x: movement.x / moving, y: movement.y / moving } : heading(player.aim);
    maneuverStarted = slip ? 'slide' : 'brace';
    player.maneuver = { kind: maneuverStarted, until: tick + (slip ? SLIDE_TICKS : BRACE_TICKS), x: direction.x, y: direction.y };
    player.shift = tick + heroes[player.hero].shiftTicks;
    player.guard = 0;
    if (!slip) {
      player.bracing = true;
      player.reload = player.reloadStart = 0;
    }
  }
  const maneuver = player.maneuver;
  if (player.bracing && !maneuver && (input.ads || input.fire || input.firePress || input.reload)) player.bracing = false;
  if (maneuver || player.bracing) player.ads = false;
  if (maneuver?.kind === 'slide') player.low = true;
  else if (player.low && !localBlocks(player, map, walls).some(box => blocksBody(box, player.h) && capsuleOverlaps(player, box))) player.low = undefined;
  const overdrive = player.boost > tick;
  const pull = gravityPull(player, fields, tick);
  const motion = maneuver ? { ...neutralInput(), x: maneuver.x, y: maneuver.y }
    : phase ? neutralInput() : player.ads || player.bracing || player.low ? { ...input, sprint: false } : input;
  const speed = maneuver?.kind === 'slide' ? 7.5 + 6 * (maneuver.until - tick) / SLIDE_TICKS
    : maneuver?.kind === 'brace' ? 7.7 : SPEED * (player.ads ? .63 : player.bracing || player.low ? .6 : 1);
  Object.assign(player, walk(player, motion, speed, overdrive, pull, map, walls, maneuver));
  if (phase && phase.until <= tick) {
    const end = phase.end;
    const from = { x: player.x, y: player.y, h: player.h };
    const path = { ...from, h: Math.max(from.h, end.h) };
    const length = Math.hypot(end.x - from.x, end.y - from.y);
    const direction = heading(Math.atan2(end.y - from.y, end.x - from.x));
    const clear = !walls.some(wall => wallOverlapsPlayer(wall, end))
      && distance(path, landing(path, direction, length, true, map, walls)) >= length - .021;
    if (clear) {
      arrived = { ...phase, from, end };
      Object.assign(player, standing(end));
    }
    player.phaseCast = undefined;
  }
  if (!phase && input.shift && player.hero === 'rift' && player.shift <= tick) {
    const from = { x: player.x, y: player.y, h: player.h };
    const end = phaseTarget(state, input.aim, input.pitch, map, walls);
    if (end && distance(from, end) >= .04) {
      phased = { from, end, aim: input.aim, until: tick + 14 };
      player.phaseCast = phased;
      player.shift = tick + heroes.rift.shiftTicks;
      player.guard = 0;
      player.vx = player.vy = 0;
    }
  }
  if (!phase && !player.phaseCast && input.ability) {
    if (player.arcUntil > tick) player.arcUntil = 0;
    else if (player.ability <= tick) {
      if (player.hero === 'bulwark') wall = deployWall(player, tick, map, walls, occupants);
      if (player.hero !== 'bulwark' || wall) {
        player.ability = tick + heroes[player.hero].abilityTicks;
        player.guard = 0;
        if (player.hero === 'volt') {
          player.reload = player.reloadStart = 0;
          player.arcUntil = tick + BEAM_TICKS;
        } else if (player.hero === 'rift') orb = throwOrb({ ...state, aim: player.aim, pitch: player.pitch }, tick, map, walls);
        else if (player.hero === 'ghostwire') decoy = { ...standing(player), grounded: player.grounded, vertical: player.vertical,
          owner: player.id, team: player.team, aim: player.aim, at: tick, until: tick + DECOY_TICKS };
      }
    }
  }
  const ready = !phase && !player.phaseCast && player.arcUntil <= tick && !maneuver && !player.bracing;
  const trigger = player.weapon === 'sniper' ? input.firePress : input.fire;
  const empty = ready && trigger && !player.reload && !player.ammo;
  if (ready && !player.reload && player.ammo < rifle.mag && (input.reload || empty)) {
    player.reloadStart = tick;
    player.reload = tick + (overdrive ? Math.round(rifle.reload * .65) : rifle.reload);
  }
  const fired = Boolean(ready && trigger && player.ammo > 0 && !player.reload && player.nextShot <= tick);
  if (fired) {
    player.ammo--;
    player.guard = 0;
    player.nextShot = tick + (overdrive ? Math.ceil(rifle.cadence * .75) : rifle.cadence);
  }
  return { player, fired, empty, surged, phased, arrived, orb, decoy, wall, maneuverStarted };
}
