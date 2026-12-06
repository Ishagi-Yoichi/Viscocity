import type { Block, GroundPoint, Material, Point } from './game.js';
import type { Team } from './switchyard.js';

export const minX = -24;
export const minY = -16;
export const width = 107;
export const depth = 62;
export const maxX = minX + width;
export const maxY = minY + depth;
export const groundFloor = -.6;

export const creek = { west: 24, east: 34, surface: -.35 };
export const bridges = [1, 18, 35].map(y => ({ y, depth: 3.4 }));
export const lookout = { x: 48, y: 24, w: 11, d: 5.6, top: 2.8 };

const block = (x: number, y: number, w: number, d: number, height: number, material: Material, h = 0): Block =>
  ({ x, y, w, d, h, height, material });
const earth = (x: number, w: number, h: number): Block => ({
  ...block(x, minY, w, depth, h - groundFloor + .4, 'earth', groundFloor - .4), surface: 'ground',
});
const rock = (x: number, y: number, w: number, d: number, height: number) => block(x, y, w, d, height, 'rock');
const log = (x: number, y: number, w: number, d: number, height: number) => block(x, y, w, d, height, 'wood');

export const terrain = [
  earth(minX, 45, 0), earth(21, 1, -.2), earth(22, 2, -.4), earth(creek.west, 10, groundFloor),
  earth(34, 2, -.4), earth(36, 1, -.2), earth(37, maxX - 37, 0),
];
export const boundary = [
  rock(minX - 3.5, minY - 2, 3.5, depth + 4, 6), rock(maxX, minY - 2, 3.5, depth + 4, 6),
  rock(minX, minY - 3.5, width, 3.5, 6), rock(minX, maxY, width, 3.5, 6),
].map(part => ({ ...part, h: groundFloor, height: part.height - groundFloor }));

const cover = [
  rock(-12, 6, 4.3, 3.5, 2.8), rock(-7, -7, 4, 3.3, 2.25), rock(7, -10, 5.2, 3.9, 3.3),
  rock(11, 6, 4.5, 4.8, 2.55), rock(16, 23, 3.35, 4, 2.4), rock(4, 37, 6, 4.3, 2.3),
  rock(-10, 27, 4.3, 3.8, 2.05), rock(-16, 38, 4, 5, 3.1), rock(42, 8, 5, 4.2, 2.9),
  rock(46, -11, 5.8, 5, 3.15), rock(64, 4, 4.7, 4, 2.5), rock(72, 27, 4.4, 4.4, 2.8),
  rock(65, 36, 4.5, 4.1, 2.05), rock(44, 38, 4.9, 4.3, 2.65), rock(56, 20.3, 3.45, 2.5, 1.35),
  rock(13.6, 15.5, 2.5, 2.2, 1.2), rock(39, 24, 2.6, 3, 1.45), rock(55, -1.6, 2.8, 2.5, 1.4),
  log(-13, 33, 7, 1.24, 1.25), log(-3.5, 10, 1.3, 7.5, 1.3), log(13, -3.4, 5.7, 1.3, 1.3),
  log(12, 30.8, 6.5, 1.1, 1.13), log(42, 14, 6.8, 1.35, 1.35), log(60, -7, 7.8, 1.38, 1.4),
  log(63, 20.6, 1.5, 5.4, 1.5), log(58, 32, 5, 1.2, 1.2), log(77, 9, 1.2, 5, 1.2),
];

// Trunks sit off the trails. Their canopies and roots are scenery.
const locations = [
  [-19, -10], [-16, -3], [-9, -12], [-1, -5], [3, -12], [13, -12], [17.7, -7.5],
  [-18, 7], [-17, 16], [-12, 21], [-7, 11], [-5, 1], [2, 6], [6, 11], [13, 12], [18.5, 8],
  [-20, 27], [-15, 34], [-8, 39], [-1, 41], [3, 26], [9, 28], [9, 34], [15, 40], [19, 30],
  [39, -10], [39.4, 6.5], [40.5, 13], [50, 7], [56, 11], [57, 3], [62, -3], [68, -11], [76, -8],
  [77.5, 2], [71.3, 10], [76, 17], [70.5, 23], [63, 15.2], [56, 16], [45.5, 22], [40.5, 32],
  [51, 33], [54, 40], [61, 37], [73, 38], [78.8, 33], [78, 42], [69, 42],
];
export const trees = locations.map(([x, y], index) => ({
  x, y, size: .88 + (index * 19 % 13) * .051, height: 7.6 + (index * 17 % 11) * .62,
  palm: index % 5 === 1 || index % 7 === 3,
}));

const deck = (x: number, y: number, w: number, d: number, top: number) => block(x, y, w, d, .22, 'timber', top - .22);
const rail = (x: number, y: number, w: number, d: number, h: number) => block(x, y, w, d, .9, 'rail', h);
const crossings = bridges.flatMap(({ y, depth: d }) => [
  deck(20, y, 18, d, .16), rail(20.5, y, 17, .12, .16), rail(20.5, y + d - .12, 17, .12, .16),
]);
const stairs = (x: number, descending: boolean) => Array.from({ length: 14 }, (_, index) => {
  const height = (descending ? 14 - index : index + 1) * .2;
  return block(x + index * .45, 25.36, .45, 2.6, height, 'timber');
});
const platform = [
  deck(lookout.x, lookout.y, lookout.w, lookout.d, lookout.top),
  rail(48, 24, 11, .12, 2.8), rail(48, 29.48, 11, .12, 2.8),
  ...[48.3, 58.25].flatMap(x => [24.25, 28.75].map(y => block(x, y, .48, .48, 2.58, 'timber'))),
  ...stairs(41.7, false), ...stairs(59, true),
];

export const blocks = [...terrain, ...boundary, ...cover, ...crossings, ...platform, ...trees.map(tree =>
  block(tree.x - tree.size / 2, tree.y - tree.size / 2, tree.size, tree.size, tree.height * .8, 'wood'))];

const spawn = (x: number, y: number, aim: number, h = 0) => ({ x, y, h, aim });
export const teamSpawns: Record<Team, ReturnType<typeof spawn>[]> = {
  blue: [spawn(-19, 1, .12), spawn(-19, 11, 0), spawn(-19, 20, -.12), spawn(-18, 31, -.24)],
  red: [spawn(80, 4, Math.PI), spawn(80, 13, Math.PI), spawn(80, 22, Math.PI), spawn(80, 29, Math.PI + .18)],
};
export const soloSpawn = spawn(10, 17, .11);
export const spawns = [
  ...teamSpawns.blue, ...teamSpawns.red, spawn(4, -6, .5), spawn(7, 43, -.7), spawn(19, 12.9, .55),
  spawn(45, -4, 1.6), spawn(52, 27, Math.PI, lookout.top), spawn(56, 43, -1.9), spawn(70, -4, 2.75),
];

const trail = (...positions: ([number, number] | [number, number, number])[]): Point[] =>
  positions.map(([x, y, h = 0]) => ({ x, y, h }));
export const routes = [
  trail([16, 18.8], [28, 19.7, .16], [38, 19.7], [40, 16.5], [38, 12], [38, 2.7], [24, 2.7, .16], [16.4, 2.7], [16.4, 13.6]),
  trail([44, 27, 1.2], [49, 27, 2.8], [57, 27, 2.8], [66.6, 27], [68, 31], [55, 31], [43, 30.6], [39.3, 27.45], [41, 27.45]),
  trail([15, 35.3], [23, 36.7, .16], [38, 36.7], [43, 34.2], [43, 31.4], [38, 29.2], [36, 29.2, -.4],
    [28, 29.2, -.6], [20, 29.2], [15, 29.2], [10.4, 31.3], [11.6, 35.3]),
];

export function teamRoute(point: GroundPoint, team: Team) {
  const west = trail([-15.7, point.y], [-15.7, 18.7], [-4.5, 18.7], [8, 19.7], [20, 19.7]);
  const east = trail([38, 19.7], [46, 19.7], [51, 23.3], [60.7, 23.3], [61.1, 18.7], [66, 18.7], [73, 19.6], [78, 24]);
  const path = team === 'red'
    ? [...trail([81.5, point.y], [81.5, 24]), ...east.reverse(), ...trail([28, 19.7, .16]), ...west.slice(1).reverse()]
    : [...west, ...trail([28, 19.7, .16]), ...east];
  return [...path, ...path.slice(1, -1).reverse()];
}

export function sectorName({ x, y, h }: Point) {
  if (h > 1 && x > 41 && x < 66 && y > 24 && y < 30) return 'CANOPY LOOKOUT';
  if (x >= 21 && x <= 37) return h > .1 ? 'CREEK CROSSING' : 'FERN CREEK';
  if (y < 9) return 'NORTH RIDGE';
  if (y > 31) return 'FALLEN TIMBER';
  return x < 21 ? 'WEST GROVE' : 'EAST CLEARING';
}
