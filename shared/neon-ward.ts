import type { Block, GroundPoint, Point } from './game.js';
import type { Team } from './switchyard.js';

export const minX = -24;
export const minY = -16;
export const width = 107;
export const depth = 62;
export const groundFloor = 0;
const maxX = minX + width;
const maxY = minY + depth;

const box = (x: number, y: number, w: number, d: number, height: number, material: Block['material'], h = 0): Block =>
  ({ x, y, w, d, h, height, material });

export const avenue = { north: 16, south: 29 };
export const skywalk = { x: 26, y: 12, w: 7, d: 19, top: 3 };
export const buildings = [
  box(-20, -14, 12, 13, 12, 'concrete'), box(-3, -15, 14, 15, 15, 'concrete'),
  box(15, -13, 14, 13.5, 11, 'concrete'), box(35, -15, 15, 16, 16, 'concrete'),
  box(56, -13, 11, 14, 11.5, 'concrete'), box(72, -14, 9, 13, 14, 'concrete'),
  box(-10, 7.8, 20, 7.7, 10.7, 'concrete'), box(14.2, 8.4, 9.8, 7.2, 8.2, 'concrete'),
  box(36, 8, 14.5, 7.6, 10.5, 'concrete'), box(55, 8.2, 18.2, 7.2, 8.4, 'concrete'),
  box(-17, 35, 15, 10, 11, 'concrete'), box(3, 38.2, 17, 6.7, 9, 'concrete'),
  box(36, 37, 13.5, 8, 11.5, 'concrete'), box(55, 33.4, 17, 11.6, 13, 'concrete'),
  box(76, 33.2, 5.3, 11.8, 9.5, 'concrete'),
];

export const boundaries = [
  box(minX - .75, minY, .75, depth, 8, 'metal'), box(maxX, minY, .75, depth, 8, 'metal'),
  box(minX, minY - .75, width, .75, 8, 'metal'), box(minX, maxY, width, .75, 8, 'metal'),
];

export const streetCover = [
  box(-10, 18.4, 4.4, 1.3, 1.5, 'metal'), box(3, 25, 5.4, 1.7, 1.7, 'metal'),
  box(10.5, 18.5, 4.7, 1.7, 1.5, 'metal'), box(19.8, 25.2, 3, 1.6, 1.43, 'metal'),
  box(37.7, 25.2, 5.6, 1.55, 1.75, 'metal'), box(47, 18.3, 4.6, 1.8, 1.5, 'metal'),
  box(57.3, 25, 5.5, 1.55, 1.4, 'metal'), box(68, 18.1, 4.1, 1.7, 1.43, 'metal'),
  box(6.9, 2.3, 3.4, 1.25, 1.5, 'metal'), box(19.2, 5.3, 3.4, 1.25, 1.65, 'metal'),
  box(44, 2.7, 3.6, 1.25, 1.63, 'metal'), box(61, 5.9, 3.7, 1.25, 1.8, 'metal'),
  box(-7.5, 29.5, 4, 1.45, 2.35, 'metal'), box(5.7, 31.4, 5.4, 2.5, 2.45, 'metal'),
  box(14.6, 35.4, 3.25, 1.6, 1.1, 'metal'), box(36.4, 32.4, 4.4, 2.15, 2.3, 'metal'),
  box(46.1, 29.9, 3.3, 1.45, 2.28, 'metal'), box(63.2, 29.5, 4.5, 1.55, 1.33, 'metal'),
  box(-18, 14, 2.1, 2.5, 2.6, 'metal'), box(74.5, 25.2, 2.5, 1.9, 1.95, 'metal'),
  // Shield spawn pads while leaving the central avenue and side exits open.
  ...[-16, 76].flatMap(x => [3.5, 16.5, 23.5].map(y => box(x, y, 1, 3, 2.6, 'metal'))),
];

const stairs = (y: number, reverse: boolean) => Array.from({ length: 15 }, (_, index) =>
  box(27, y + index * .42, 5, .42, .2 * (reverse ? 15 - index : index + 1), 'walk'));
export const overpass = [
  box(skywalk.x, skywalk.y, skywalk.w, skywalk.d, .27, 'walk', 2.73),
  box(26, 12, .13, 19, .95, 'rail', 3), box(32.87, 12, .13, 19, .95, 'rail', 3),
  ...[12.45, 29.8].flatMap(y => [26.25, 32.15].map(x => box(x, y, .6, .65, 2.74, 'metal'))),
  ...stairs(5.7, false), ...stairs(31, true),
];

export const blocks = [
  { ...box(minX, minY, width, depth, .52, 'concrete', -.52), surface: 'ground' as const },
  ...boundaries, ...buildings, ...streetCover, ...overpass,
];

const spawn = (x: number, y: number, aim: number, h = 0) => ({ x, y, aim, h });
export const teamSpawns: Record<Team, ReturnType<typeof spawn>[]> = {
  blue: [spawn(-19, 5, .3), spawn(-19, 18, .12), spawn(-19, 25, -.12), spawn(-18, 31, -.2)],
  red: [spawn(79, 5, Math.PI - .2), spawn(80, 17, Math.PI), spawn(80, 23, Math.PI), spawn(78.5, 30, Math.PI + .12)],
};
export const soloSpawn = spawn(16.4, 23.1, -.05);
export const spawns = [...teamSpawns.blue, ...teamSpawns.red, spawn(3, 5.45, 0), spawn(21.5, 39, -.6),
  spawn(29.5, 20, -.65, 3), spawn(52.5, 5.1, 2.8), spawn(51.5, 35.3, -2.8), spawn(71, 22.3, Math.PI)];

const path = (...nodes: ([number, number] | [number, number, number])[]): Point[] => nodes.map(([x, y, h = 0]) => ({ x, y, h }));
export const routes = [
  path([22, 21.7], [38, 21.7], [55, 21.7], [67, 21.7], [68.5, 23.6], [47, 23.2], [31, 22.9], [17.3, 22.8]),
  path([29.5, 4.2], [29.5, 13.6, 3], [29.5, 29.4, 3], [29.5, 38.4], [24.7, 38.4], [24.7, 22.1], [24.7, 5.1]),
  path([-1.4, 33.1], [3.6, 34.9], [12.45, 34.5], [21.5, 34.35], [24.5, 35.1], [25.1, 38.9], [20.8, 39.5], [20.8, 36.6],
    [19.6, 34.55], [10.2, 36.2], [2, 36.5]),
];

export function teamRoute(point: GroundPoint, team: Team) {
  const from = team === 'blue' ? -20.5 : 81.3;
  const to = team === 'blue' ? 80 : -19;
  const approach = team === 'blue' ? 5 : 55;
  return path([from, point.y], [from, 22.15], [approach, 22.15], [29.5, 22.15], [to, 22.15], [29.5, 22.15], [from, 22.15]);
}

export function sectorName({ x, y, h }: Point) {
  if (h > 1.4 && x >= skywalk.x && x <= skywalk.x + skywalk.w) return 'TRANSIT SKYWALK';
  if (y >= 29) return 'NIGHT MARKET';
  if (y < 16) return 'SERVICE ROW';
  return 'PULSE AVENUE';
}
