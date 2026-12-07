import type { GroundPoint, Point } from './game.js';
import * as switchyard from './switchyard.js';
import * as greenreach from './greenreach.js';
import * as neonWard from './neon-ward.js';

const teamPath: Point[] = [{ x: -14.08, y: 15, h: 0 }, { x: -11, y: 15, h: 0 }, { x: -11, y: 19.5, h: 0 },
  { x: 2, y: 20, h: 0 }, { x: 12, y: 22.9, h: 0 }, { x: 20.5, y: 26.94, h: 0 }, { x: 28.8, y: 26.94, h: 0 },
  { x: 37, y: 23.3, h: 0 }, { x: 45, y: 22, h: 0 }, { x: 56, y: 20, h: 0 }];

export const maps = {
  switchyard: {
    name: 'Switchyard', title: ['Switch', 'yard'], location: 'Central Freight Terminal',
    copy: 'Sweep the depot solo or open a private room for Free-for-All and 4v4.',
    minX: switchyard.MIN_X, minY: switchyard.MIN_Y, width: switchyard.WIDTH, depth: switchyard.DEPTH, groundFloor: switchyard.TUNNEL_FLOOR,
    blocks: switchyard.blocks, routes: switchyard.routes, spawns: switchyard.spawns, soloSpawn: switchyard.soloSpawn,
    teamSpawns: switchyard.teamSpawns, sectorName: switchyard.sectorName,
    teamRoute(point: GroundPoint, team: switchyard.Team) {
      const path = [{ x: -14.08, y: point.y, h: 0 }, ...teamPath, ...teamPath.slice(1, -1).reverse(), teamPath[0]];
      return team === 'red' ? path.map(node => ({ ...node, x: 58 - node.x })) : path;
    },
  },
  greenreach: {
    name: 'Greenreach', title: ['Green', 'reach'], location: 'Fern Creek Reserve',
    copy: 'Follow forest trails, cross Fern Creek and take the high ground at Canopy Lookout.',
    ...greenreach,
  },
  'neon-ward': {
    name: 'Neon Ward', title: ['Neon', ' Ward'], location: 'Lower Transit District',
    copy: 'Follow the night market alleys, cross Pulse Avenue and take the transit skywalk.',
    ...neonWard,
  },
};

export type MapId = keyof typeof maps;
export const mapIds = Object.keys(maps) as MapId[];
export const defaultMap: MapId = 'switchyard';

export function isMapId(value: unknown): value is MapId {
  return typeof value === 'string' && Object.hasOwn(maps, value);
}
