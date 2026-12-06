export const WIDTH = 58;
export const DEPTH = 40;
export const TICK_RATE = 60;
export const STEP = 1 / TICK_RATE;
export const RADIUS = .29;
export const BODY = 1.78;
export const EYE = 1.59;
export const SPEED = 6.6;
export const BOOST_SPEED = 7.92;
export const BLINK_RANGE = 7;
export const MAG = 18;
export const HP = 100;
export const KILL_GOAL = 15;
export const MATCH_TICKS = 180 * TICK_RATE;
export const RESPAWN_TICKS = 120;
export const SPAWN_GUARD = 45;

export type Point = { x: number; y: number; h: number };
export type GroundPoint = Pick<Point, 'x' | 'y'>;
export type Body = Point & { vertical: number; grounded: boolean };
export type Material = 'concrete' | 'metal' | 'cargo' | 'crate' | 'energy' | 'walk' | 'rail';
export type Block = Point & { w: number; d: number; height: number; material: Material };
const block = (x: number, y: number, w: number, d: number, height: number, material: Material, h = 0): Block =>
  ({ x, y, w, d, height, material, h });

export const blocks: Block[] = [
  block(-.6, 0, .6, 40, 6, 'concrete'), block(58, 0, .6, 40, 6, 'concrete'),
  block(0, -.6, 58, .6, 6, 'metal'), block(0, 40, 58, .6, 6, 'metal'),
  // Loading hall, open at the centre and at the ends.
  block(15, 14, 9, .6, 5.5, 'concrete'), block(31, 14, 10, .6, 5.5, 'concrete'),
  block(15, 14.6, .6, 6.4, 5.5, 'concrete'), block(15, 26, .6, 3, 5.5, 'concrete'),
  block(40.4, 14.6, .6, 6.9, 5.5, 'concrete'), block(40.4, 27, .6, 2, 5.5, 'concrete'),
  block(15, 29, 6, .5, 4.3, 'metal'), block(34, 29, 7, .5, 4.3, 'metal'),
  block(24, 18, 3, 7, 2.6, 'cargo'), block(31, 24, 5, 2.5, 2.65, 'cargo'),
  block(28.2, 18, .23, 2.9, 2.85, 'energy'), block(45, 23, 3.7, .23, 2.85, 'energy'),
  block(19, 23, 1.6, 1.6, 1.07, 'crate'), block(34, 17, 1.7, 1.7, 1.17, 'crate'),
  block(6, 10, 3, 8, 2.8, 'cargo'), block(6, 23, 3, 7, 2.75, 'cargo'),
  block(12, 32, 7, 2.5, 2.7, 'cargo'), block(25, 33, 2.3, 1.7, 1.1, 'crate'),
  block(46, 9, 8, 3, 2.7, 'cargo'), block(47, 30, 2.4, 7, 2.7, 'cargo'),
  block(51, 18, 2, 2, 1.4, 'crate'), block(52, 24, 2, 2, 1.2, 'crate'),
  block(25, 14.5, .7, .7, 5.5, 'concrete'), block(31, 14.5, .7, .7, 5.5, 'concrete'),
  block(22, 27.3, .7, .7, 4.3, 'concrete'), block(34, 27.3, .7, .7, 4.3, 'concrete'),
  block(27.7, 13.96, .6, .48, 6, 'metal'), block(27.7, 28.96, .6, .48, 6, 'metal'),
  // Cross the north gallery above the lower service lanes.
  block(16, 6, 25, 3.5, .3, 'walk', 2.5),
  block(16, 6, 25, .12, .9, 'rail', 2.8), block(16, 9.38, 25, .12, .9, 'rail', 2.8),
  block(19, 6.35, .62, .62, 2.5, 'metal'), block(38, 8.55, .62, .62, 2.5, 'metal'),
  ...Array.from({ length: 14 }, (_, i) => block(9 + i * .5, 6.35, .5, 2.8, (i + 1) * .2, 'walk')),
  ...Array.from({ length: 14 }, (_, i) => block(41 + i * .5, 6.35, .5, 2.8, (14 - i) * .2, 'walk')),
];

export const spawns: (Point & { aim: number })[] = [
  { x: 12, y: 26, h: 0, aim: -.16 }, { x: 3, y: 6, h: 0, aim: .5 },
  { x: 4, y: 36, h: 0, aim: -.31 }, { x: 26, y: 36.5, h: 0, aim: -1.2 },
  { x: 53, y: 34, h: 0, aim: -2.5 }, { x: 54, y: 14, h: 0, aim: 2.8 },
  { x: 29, y: 8, h: 2.8, aim: .04 }, { x: 43, y: 4, h: 0, aim: 2.1 },
];
export const routes: Point[][] = [
  [{ x: 19, y: 25.5, h: 0 }, { x: 22, y: 26, h: 0 }, { x: 23, y: 19, h: 0 }, { x: 18, y: 19, h: 0 }, { x: 17, y: 25.5, h: 0 }],
  [{ x: 47, y: 16, h: 0 }, { x: 44, y: 21, h: 0 }, { x: 43, y: 26, h: 0 }, { x: 43, y: 16, h: 0 }],
  [{ x: 24, y: 35.5, h: 0 }, { x: 34, y: 35.5, h: 0 }, { x: 37, y: 32, h: 0 }, { x: 29, y: 31, h: 0 }],
];

export const heroes = {
  volt: { name: 'Volt', role: 'Electric duelist', color: '#f7d65a', shift: 'Surge', ability: 'Arc Line', shiftTicks: 420, abilityTicks: 720 },
  rift: { name: 'Rift', role: 'Spatial disruptor', color: '#b9a0ff', shift: 'Phase Step', ability: 'Gravity Well', shiftTicks: 540, abilityTicks: 780 },
} as const;
export type Hero = keyof typeof heroes;
export type Mode = 'practice' | 'ffa';
export type Phase = 'lobby' | 'countdown' | 'live' | 'results';
export type Input = GroundPoint & {
  seq: number; aim: number; pitch: number; jump: boolean; sprint: boolean;
  fire: boolean; reload: boolean; shift: boolean; ability: boolean;
};
export type Fighter = Body & {
  id: string; name: string; hero: Hero; aim: number; pitch: number; hp: number; ammo: number; kills: number;
  dummy: boolean; ack: number; respawn: number; guard: number; reload: number; shift: number; ability: number; boost: number;
};
export type Effect = Point & {
  kind: 'shot' | 'hit' | 'elim' | 'dash' | 'phase' | 'arcTell' | 'arc' | 'wellTell' | 'well' | 'spawn' | 'reload';
  at: number; owner: string; target?: string; end?: Point; chain?: Point;
};
export type Telegraph = Effect & { until: number };
export type RoomState = {
  code: string; host: string; mode: Mode; phase: Phase; tick: number; ends: number;
  players: Fighter[]; tells: Telegraph[]; effects: Effect[]; winners: string[];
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
export const eyes = (point: Point): Point => ({ x: point.x, y: point.y, h: point.h + EYE });

function footprint(point: GroundPoint, box: Block, pad = RADIUS) {
  return point.x > box.x - pad && point.x < box.x + box.w + pad
    && point.y > box.y - pad && point.y < box.y + box.d + pad;
}

function occupied(point: Point) {
  return blocks.some(box => box.h + box.height > point.h + .006 && box.h < point.h + BODY - .006 && footprint(point, box));
}

function across(body: Body, dx: number, dy: number): Body {
  const point = { ...body, x: body.x + dx, y: body.y + dy };
  if (!occupied(point)) return point;
  if (!body.grounded || body.vertical > 0) return body;
  for (const box of blocks) {
    const top = box.h + box.height;
    if (top <= body.h || top > body.h + .225 || !footprint(point, box)) continue;
    const step = { ...point, h: top };
    if (!occupied(step)) return step;
  }
  return body;
}

export function walk(body: Body, input: Input, speed = SPEED): Body {
  const step = speed * STEP / Math.max(1, Math.hypot(input.x, input.y));
  const result = across(across(body, input.x * step, 0), 0, input.y * step);
  const vertical = input.jump && result.grounded ? 5.65 : result.vertical - 16.8 * STEP;
  let height = result.h + vertical * STEP;
  let support = 0;
  for (const box of blocks) {
    if (!footprint(result, box)) continue;
    const top = box.h + box.height;
    if (top <= result.h + .008) support = Math.max(top, support);
    if (vertical > 0 && box.h >= result.h + BODY - .006 && box.h < height + BODY) {
      height = Math.min(height, box.h - BODY);
    }
  }
  if (vertical <= 0 && height <= support) return { ...result, h: support, vertical: 0, grounded: true };
  return { ...result, h: height, vertical: height < result.h + vertical * STEP ? 0 : vertical, grounded: false };
}

function bounds(origin: Point, dir: Point, box: Block, padding = 0, flat = false): [number, number] | undefined {
  let lo = -Infinity;
  let hi = Infinity;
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
    lo = Math.max(lo, Math.min(near, far));
    hi = Math.min(hi, Math.max(near, far));
  }
  if (lo <= hi && hi >= 0) return [Math.max(0, lo), hi];
}

export function rayLimit(origin: Point, dir: Point, range: number): number {
  if (dir.h < -.00001 && origin.h >= 0) range = Math.min(range, -origin.h / dir.h);
  for (const box of blocks) {
    const interval = bounds(origin, dir, box);
    if (interval) range = Math.min(range, interval[0]);
  }
  return range;
}

export function rayFighter(origin: Point, dir: Point, fighter: Point, padding = 0): number {
  const r = RADIUS + padding;
  return bounds(origin, dir, { x: fighter.x - r, y: fighter.y - r, h: fighter.h, w: r * 2, d: r * 2, height: BODY, material: 'metal' })?.[0] ?? Infinity;
}

export function landing(origin: Point, dir: Point, range: number, phase = false): Point {
  const hits = blocks.flatMap(box => {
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

export function visible(from: Point, to: Point) {
  const length = distance(from, to);
  if (length < .001) return true;
  const direction = { x: (to.x - from.x) / length, y: (to.y - from.y) / length, h: (to.h - from.h) / length };
  return rayLimit(from, direction, length) >= length - .012;
}
