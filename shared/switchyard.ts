import type { Block, Material, Point } from './game.js';

export const MIN_X = -24;
export const MIN_Y = -16;
export const WIDTH = 107;
export const DEPTH = 62;
export const MAX_X = MIN_X + WIDTH;
export const MAX_Y = MIN_Y + DEPTH;
export const TUNNEL_FLOOR = -3.4;
export const TUNNEL_Y = 37;
export const TUNNEL_WIDTH = 5;
export const BALCONY = 2.8;
export const ROOM_CAP = 8;
export type Team = 'blue' | 'red';
type Spawn = Point & { aim: number };

const block = (x: number, y: number, w: number, d: number, height: number, material: Material, h = 0): Block =>
  ({ x, y, w, d, height, material, h });
const mirror = (box: Block): Block => ({ ...box, x: 58 - box.x - box.w });
const paired = (...pieces: Block[]) => [...pieces, ...pieces.map(mirror)];
function stairs(x: number, y: number, width: number, count: number, tread: number, top: number, descending = false) {
  return Array.from({ length: count }, (_, index) => {
    const level = top + .2 * (descending ? -index : index);
    const base = descending ? TUNNEL_FLOOR - .34 : 0;
    return block(x + index * tread, y, tread, width, level - base, descending ? 'concrete' : 'walk', base);
  });
}

const shafts = { west: -12, east: 70, run: 17 * .54 };
const trench = [
  block(MIN_X, MIN_Y, WIDTH, TUNNEL_Y - MIN_Y, .38, 'concrete', -.38),
  block(MIN_X, TUNNEL_Y + TUNNEL_WIDTH, WIDTH, MAX_Y - TUNNEL_Y - TUNNEL_WIDTH, .38, 'concrete', -.38),
  block(MIN_X, TUNNEL_Y, shafts.west - MIN_X, TUNNEL_WIDTH, .38, 'concrete', -.38),
  block(shafts.east, TUNNEL_Y, MAX_X - shafts.east, TUNNEL_WIDTH, .38, 'concrete', -.38),
  block(shafts.west + shafts.run, TUNNEL_Y, shafts.east - shafts.west - shafts.run * 2, TUNNEL_WIDTH, .38, 'concrete', -.38),
].map(box => ({ ...box, surface: 'ground' as const }));

export const terrain = trench;
export const tunnelLamps = [-5, 1, 8, 15, 22, 29, 36, 43, 50, 57, 63].map(x => ({ x, y: 39.5, h: -.65 }));

export function railMembers(rail: Block): Block[] {
  const alongX = rail.w > rail.d;
  const length = alongX ? rail.w : rail.d;
  const segments = Math.ceil(length / 1.4);
  const beams = [.42, 1].map(level => ({
    ...rail, h: rail.h + rail.height * level - .064, height: .064,
  }));
  for (let index = 0; index <= segments; index++) {
    const at = Math.min(length - .07, length * index / segments);
    beams.push({ ...rail, x: rail.x + (alongX ? at : 0), y: rail.y + (alongX ? 0 : at),
      w: alongX ? .07 : rail.w, d: alongX ? rail.d : .07 });
  }
  return beams;
}

const warehouse = [
  block(15, 14, 9, .6, 5.5, 'concrete'), block(31, 14, 10, .6, 5.5, 'concrete'),
  block(15, 14.6, .6, 6.4, 5.5, 'concrete'), block(15, 26, .6, 3, 5.5, 'concrete'),
  block(40.4, 14.6, .6, 6.9, 5.5, 'concrete'), block(40.4, 27, .6, 2, 5.5, 'concrete'),
  block(15, 29, 6, .5, 4.3, 'metal'), block(34, 29, 7, .5, 4.3, 'metal'),
  block(24, 18, 3, 7, 2.6, 'cargo'), block(31, 24, 5, 2.5, 2.65, 'cargo'),
  block(28.2, 18, .23, 2.9, 2.85, 'energy'), block(45, 23, 3.7, .23, 2.85, 'energy'),
  block(19, 23, 1.6, 1.6, 1.07, 'crate'), block(34, 17, 1.7, 1.7, 1.17, 'crate'),
  block(25, 14.5, .7, .7, 5.5, 'concrete'), block(31, 14.5, .7, .7, 5.5, 'concrete'),
  block(22, 27.3, .7, .7, 4.3, 'concrete'), block(34, 27.3, .7, .7, 4.3, 'concrete'),
  block(27.7, 28.96, .6, .48, 6, 'metal'),
  // Low headers over freight doors and a hidden collision slab under the pitched roof.
  block(24, 14.24, 2.3, .35, 1.23, 'metal', 4.28),
  block(28.86, 14.24, 2.14, .35, 1.23, 'metal', 4.28),
  block(26.3, 14.24, 2.56, .35, .27, 'metal', 5.47),
  block(21, 29.22, 13, .35, 1.24, 'metal', 4.24),
  block(14.4, 13.9, 27.2, 15.5, .35, 'metal', 7.42),
  ...paired(
    block(15.6, 14.65, 8.8, 4.17, .28, 'walk', 2.52),
    block(15.6, 18.57, 1.02, .25, 2.52, 'concrete'),
    block(17.96, 18.57, 6.14, .25, 2.52, 'concrete'),
    block(23.85, 14.67, .25, 3.9, 2.52, 'concrete'),
    block(16.05, 15, 1.6, 1.2, .96, 'crate'),
    block(22.6, 15, 1, 1.35, 1.38, 'crate'),
    block(23.88, 18.82, .82, 4.19, .28, 'walk', 2.52),
    block(15.6, 18.72, 2.39, .1, .9, 'rail', BALCONY),
    block(18, 18.72, 5.88, .1, .9, 'rail', BALCONY),
    ...stairs(18, 21.1, 1.9, 14, .42, .2),
  ),
  block(24.4, 15.4, 9.2, 2.4, .28, 'walk', 2.52),
  block(24.4, 17.70, 9.2, .1, .9, 'rail', BALCONY),
  block(24.4, 15.4, 1.9, .1, .9, 'rail', BALCONY),
  block(28.86, 15.4, 4.74, .1, .9, 'rail', BALCONY),
  // North gallery and the exposed span into the warehouse.
  block(16, 6, 25, 3.5, .3, 'walk', 2.5),
  block(16, 6, 25, .12, .9, 'rail', BALCONY),
  block(16, 9.38, 10.3, .12, .9, 'rail', BALCONY),
  block(28.86, 9.38, 12.14, .12, .9, 'rail', BALCONY),
  block(26.3, 9.5, 2.56, 5.9, .28, 'walk', 2.52),
  block(26.3, 9.5, .1, 5.9, .9, 'rail', BALCONY),
  block(28.76, 9.5, .1, 5.9, .9, 'rail', BALCONY),
  block(19, 6.35, .62, .62, 2.5, 'metal'), block(38, 8.55, .62, .62, 2.5, 'metal'),
  ...stairs(9, 6.35, 2.8, 14, .5, .2),
  ...stairs(9, 6.35, 2.8, 14, .5, .2).map(box => ({ ...mirror(box), x: mirror(box).x - 1 })),
];

const yards = [
  block(6, 10, 3, 8, 2.8, 'cargo'), block(6, 23, 3, 7, 2.75, 'cargo'),
  block(12, 32, 7, 2.5, 2.7, 'cargo'), block(25, 33, 2.3, 1.7, 1.1, 'crate'),
  block(46, 9, 8, 3, 2.7, 'cargo'), block(47, 30, 2.4, 7, 2.7, 'cargo'),
  block(51, 18, 2, 2, 1.4, 'crate'), block(52, 24, 2, 2, 1.2, 'crate'),
  ...paired(
    block(-13, 0, .55, 12.5, 4.25, 'concrete'),
    block(-13, 17, .55, 16, 4.25, 'concrete'),
    block(-9, 11, .6, 7.5, 3.9, 'metal'),
    block(-19, 12.1, 4.4, 1, 1.05, 'concrete'),
    block(-19, 25.4, 4.4, 1, 1.05, 'concrete'),
    block(-8, -10.2, 8, 2.7, 2.65, 'cargo'),
    block(-8, -10.2, 8, 2.7, 2.65, 'cargo', 2.65),
    block(8, -6, 3, 7.4, 2.7, 'cargo'),
    block(18, -11.5, 8.5, 2.7, 2.65, 'cargo'),
    block(18, -11.5, 8.5, 2.7, 2.65, 'cargo', 2.65),
    block(11, -12.4, 3, 1.7, 1.05, 'concrete'),
    block(19.5, -5.2, 1.9, 1.7, 1.4, 'crate'),
    block(-8, -4, 4, 4, .32, 'walk', 3.28),
    block(-7.8, -3.8, .52, .52, 3.28, 'metal'),
    block(-4.7, -.72, .52, .52, 3.28, 'metal'),
    block(-8, -4, 4, .12, 1.02, 'rail', 3.6),
    block(-8, -.12, 4, .12, 1.02, 'rail', 3.6),
    block(-4.12, -3.88, .12, 3.76, 1.02, 'rail', 3.6),
    ...stairs(-16.1, -3.1, 2.2, 18, .45, .2),
    block(4.8, 32.8, 7.1, 2.8, 2.7, 'cargo'),
    block(4.8, 32.8, 7.1, 2.8, 2.7, 'cargo', 2.7),
    // Lift truck chassis, counterweight, operator cage and raised mast.
    { ...block(-4, 33.15, 2.35, 2.45, .82, 'metal', .12), tint: '#c78b3b' },
    { ...block(-4, 34.78, 2.35, .82, .50, 'metal', .94), tint: '#bf8640' },
    block(-3.72, 34.08, .10, .11, 1.35, 'metal', .94),
    block(-2.04, 34.08, .10, .11, 1.35, 'metal', .94),
    block(-3.72, 35.14, .10, .11, 1.35, 'metal', .94),
    block(-2.04, 35.14, .10, .11, 1.35, 'metal', .94),
    block(-3.82, 33.98, 1.99, 1.38, .13, 'metal', 2.29),
    block(-3.44, 33.05, 1.22, .22, 2.22, 'metal'),
    block(-3.44, 32.26, .15, .79, .14, 'metal'),
    block(-2.36, 32.26, .15, .79, .14, 'metal'),
    block(13.8, 40.0, 2.7, 5.3, 2.65, 'cargo'),
    block(22.4, 42.75, 5.6, 2.65, 2.7, 'cargo'),
    block(18, 36, 3.6, .7, .98, 'concrete'),
    block(7.7, 39, 1.7, 1.5, 1.17, 'crate'),
    block(-10, 36.66, 6.65, .34, .82, 'concrete'),
    block(-10, 42, 6.65, .34, .82, 'concrete'),
  ),
  block(27.85, -3.5, 2.3, 4.2, 1.05, 'concrete'),
  block(28, 33.4, 2, 3, 1.15, 'crate'),
];

export const blocks: Block[] = [
  ...terrain,
  block(MIN_X - .5, MIN_Y, .5, DEPTH, 8, 'concrete'),
  block(MAX_X, MIN_Y, .5, DEPTH, 8, 'concrete'),
  block(MIN_X, MIN_Y - .5, WIDTH, .5, 8, 'metal'),
  block(MIN_X, MAX_Y, WIDTH, .5, 8, 'metal'),
  ...warehouse, ...yards,
  block(-12.2, TUNNEL_Y - .35, 82.4, .35, 3.4, 'concrete', TUNNEL_FLOOR),
  block(-12.2, TUNNEL_Y + TUNNEL_WIDTH, 82.4, .35, 3.4, 'concrete', TUNNEL_FLOOR),
  block(-12, TUNNEL_Y, 82, TUNNEL_WIDTH, .55, 'concrete', TUNNEL_FLOOR - .55),
  ...paired(...stairs(shafts.west, TUNNEL_Y, TUNNEL_WIDTH, 17, .54, -.2, true)),
  block(12, 37, .7, 2.9, 3.02, 'concrete', TUNNEL_FLOOR),
  block(30, 39.1, .7, 2.9, 3.02, 'concrete', TUNNEL_FLOOR),
  block(49, 37, .7, 2.9, 3.02, 'concrete', TUNNEL_FLOOR),
  block(14, 37, 1.5, 1.05, 1.13, 'crate', TUNNEL_FLOOR),
  block(36, 40.7, 1.8, 1.3, 1.13, 'crate', TUNNEL_FLOOR),
];

const spawn = (x: number, y: number, aim: number, h = 0): Spawn => ({ x, y, h, aim });
export const teamSpawns: Record<Team, Spawn[]> = {
  blue: [spawn(-19, 4, .12), spawn(-16, 9, -.2), spawn(-18, 21, -.20), spawn(-16, 29, .19)],
  red: [spawn(77, 4, Math.PI - .12), spawn(74, 9, Math.PI + .2), spawn(76, 21, Math.PI + .20), spawn(74, 29, Math.PI - .19)],
};
export const soloSpawn = spawn(12, 26, -.16);
export const spawns = [
  ...teamSpawns.blue, ...teamSpawns.red, spawn(2, -9, .28), spawn(56, -9, Math.PI - .28),
  spawn(28, 35, -1.5), spawn(7, 44, -.3), spawn(51, 44, Math.PI + .3),
  spawn(29, 8, .04, BALCONY), spawn(31, 39.45, Math.PI, TUNNEL_FLOOR),
];

const point = (x: number, y: number, h = 0): Point => ({ x, y, h });
const patrol = (...path: Point[]) => [...path, ...path.slice(1, -1).reverse()];
export const routes: Point[][] = [
  patrol(point(19, 25.5), point(22, 26), point(17.28, 25.65), point(17.28, 17.1), point(20.7, 16.25)),
  patrol(point(7.6, 7.65), point(16.6, 7.65, BALCONY), point(27.55, 8.1, BALCONY),
    point(27.55, 16.65, BALCONY), point(18.3, 16.7, BALCONY)),
  patrol(point(-14, 39.5), point(-1.8, 39.5, TUNNEL_FLOOR), point(9, 40.9, TUNNEL_FLOOR),
    point(14, 40.9, TUNNEL_FLOOR), point(27, 38.1, TUNNEL_FLOOR), point(32, 38.1, TUNNEL_FLOOR),
    point(46, 40.9, TUNNEL_FLOOR), point(51, 40.9, TUNNEL_FLOOR), point(59.8, 39.5, TUNNEL_FLOOR), point(72, 39.5)),
];

export function sectorName({ x, y, h }: Point) {
  if (h < -.25) return 'MAINTENANCE TUNNEL';
  if (x < -12 && y > 0 && y < 33) return 'BLUE SPAWN';
  if (x > 70 && y > 0 && y < 33) return 'RED SPAWN';
  if (h > 2.25 && y >= 6 && y < 15.4 && x >= 16 && x <= 41) return 'CATWALK BRIDGE';
  if (x >= 15 && x <= 41 && y >= 14 && y < 29.6) return h > 2.3 ? 'WAREHOUSE 2F' : 'WAREHOUSE 1F';
  if (y < 14) return h > 2.5 ? 'NORTH OVERLOOK' : 'NORTH YARD';
  if (y >= 30) return 'SOUTH CONTAINERS';
  return x < 15 ? 'WEST FREIGHT YARD' : 'EAST FREIGHT YARD';
}
