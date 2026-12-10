import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BEAM_INTERVAL, BEAM_TICKS, BOOST_SPEED, SPEED, SURGE_TICKS, WELL_RADIUS, WELL_TICKS, advanceOrb,
  combatRay, eyes, gravityPull, heading, heroes, landing, neutralInput, rayFighter, rayLimit, standing, stepControls, visible, walk,
  phaseTarget, previewOrb, throwOrb, wallOverlapsPlayer, weapons, TEAM_GOAL,
} from '../dist/shared/game.js';
import { BALCONY, ROOM_CAP, sectorName, teamSpawns, TUNNEL_FLOOR } from '../dist/shared/switchyard.js';
import { teamSpawns as neonSpawns } from '../dist/shared/neon-ward.js';
import { Room } from '../dist/server/room.js';

const east = heading(0);
const advance = (room, count) => { for (let i = 0; i < count; i++) room.step(); };
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < .015, `Expected ${expected}, got ${actual}`);

test('A selected 1v1 mode survives joining and rematches and starts with exactly two humans', () => {
  const room = new Room('DUEL12', 'host', 'greenreach');
  room.add('host', 'Host', 'volt');
  assert.equal(room.selectMode('duel'), true);
  room.start();
  assert.equal(room.phase, 'lobby');
  room.add('guest', 'Guest', 'rift');
  assert.equal(room.mode, 'duel');
  room.start();
  assert.equal(room.phase, 'countdown');
  assert.equal(room.state().players.length, 2);
  assert.equal(room.state().players.some(player => player.dummy), false);
  assert.equal(room.state().map, 'greenreach');
  advance(room, 230);
  room.humans[0].kills = 15;
  room.step();
  assert.equal(room.phase, 'results');
  assert.deepEqual(room.winners, ['Host']);
  room.start();
  assert.equal(room.mode, 'duel');
  assert.equal(room.state().players.length, 2);
  room.lobby();
  assert.equal(room.mode, 'duel');
  assert.equal(room.selectMode('teams'), true);
  room.start('teams', true);
  assert.equal(room.state().players.length, 8);
});

test('Shots respect the height of a cargo container, player and floor', () => {
  near(rayLimit({ x: 23, y: 21, h: 1.59 }, east, 7), 1);
  near(rayLimit({ x: 23, y: 21, h: 3 }, east, 7), 7);
  assert.equal(rayFighter({ x: 18, y: 20, h: 3 }, east, { x: 22, y: 20, h: 0 }), Infinity);
  assert.ok(rayFighter({ x: 18, y: 20, h: 3 }, heading(0, -.41), { x: 22, y: 20, h: 0 }) < 5);
  near(rayLimit({ x: 18, y: 20, h: 2 }, heading(0, -Math.PI / 2), 7), 2);
});

test('Players jump, climb stairs to the gallery, and fall back to the ground', () => {
  const start = { x: 8, y: 7.6, h: 0, grounded: true, vertical: 0 };
  let jumping = walk(start, { ...neutralInput(), jump: true });
  assert.ok(jumping.h > 0 && !jumping.grounded);
  for (let i = 0; i < 58; i++) jumping = walk(jumping, neutralInput());
  assert.ok(jumping.grounded && jumping.h === 0);
  let climbing = start;
  for (let i = 0; i < 96; i++) climbing = walk(climbing, { ...neutralInput(), x: 1 });
  assert.ok(climbing.x > 17 && climbing.grounded);
  near(climbing.h, 2.8);
  let falling = { x: 22, y: 10, h: 2.8, grounded: false, vertical: -1 };
  for (let i = 0; i < 60; i++) falling = walk(falling, neutralInput());
  near(falling.h, 0);
});

test('Phase Step crosses energy panels and clamps to the nearest safe side', () => {
  const origin = { x: 27.5, y: 19, h: 0 };
  near(landing(origin, east, 4, true).x, 31.5);
  near(landing(origin, east, .8, true).x, 27.89);
  near(landing(origin, east, 4).x, 27.89);
  near(landing({ x: 23, y: 20, h: 0 }, east, 7, true).x, 23.69);
});

test('Solo Hunt spawns three patrolling sentinels and resolves both Rift abilities', () => {
  const room = new Room('AB12CD', 'pilot');
  room.add('pilot', 'Pilot', 'rift');
  room.start();
  advance(room, 70);
  const bots = room.state().players.filter(player => player.dummy);
  assert.equal(bots.length, 3);
  advance(room, 30);
  assert.ok(room.state().players.filter(player => player.dummy).every((bot, i) => bot.x !== bots[i].x || bot.y !== bots[i].y));
  const [pilot] = room.humans;
  Object.assign(pilot, { x: 27.5, y: 19, h: 0 });
  room.enqueue('pilot', { ...neutralInput(1), shift: true });
  room.step();
  assert.equal(room.state().tells[0].kind, 'phase');
  advance(room, 14);
  assert.ok(pilot.x > 30);
  room.enqueue('pilot', { ...neutralInput(2), ability: true, aim: 0, pitch: -.6 });
  room.step();
  assert.equal(room.state().orbs.length, 1);
  assert.equal(room.state().fields.length, 0);
  for (let i = 0; i < 84 && !room.state().fields.length; i++) room.step();
  assert.equal(room.state().orbs.length, 0);
  const [field] = room.state().fields;
  assert.equal(field.until - field.at, WELL_TICKS);
  near(field.h, 0);
});

test('A sentinel fires back, can be eliminated, and respawns on its route', () => {
  const room = new Room('AB12CD', 'pilot');
  room.add('pilot', 'Pilot', 'volt');
  room.start();
  advance(room, 110);
  const [pilot] = room.humans;
  const sentinel = room.players.get('bot-0');
  Object.assign(pilot, { x: 18, y: 20, guard: 0 });
  Object.assign(sentinel, { x: 21, y: 20, nextShot: 0 });
  room.step();
  assert.ok(pilot.hp < 100);
  for (let seq = 1; seq <= 4; seq++) {
    const aim = Math.atan2(sentinel.y - pilot.y, sentinel.x - pilot.x);
    room.enqueue('pilot', { ...neutralInput(seq), aim, fire: true });
    advance(room, 8);
  }
  assert.equal(pilot.kills, 1);
  assert.equal(sentinel.hp, 0);
  advance(room, sentinel.respawn - room.tick);
  assert.equal(sentinel.hp, 100);
});

test('Same-tick shots trade, respawn takes 120 ticks, and 15 kills ends FFA', () => {
  const room = new Room('AB12CD', 'left');
  room.add('left', 'Left', 'volt');
  room.add('right', 'Right', 'rift');
  room.start();
  advance(room, 230);
  const [left, right] = room.humans;
  Object.assign(left, { x: 18, y: 20, h: 0, hp: 25 });
  Object.assign(right, { x: 22, y: 20, h: 0, hp: 25 });
  room.enqueue('left', { ...neutralInput(1), fire: true });
  room.enqueue('right', { ...neutralInput(1), fire: true, aim: Math.PI });
  room.step();
  assert.deepEqual([left.hp, right.hp, left.kills, right.kills], [0, 0, 1, 1]);
  advance(room, 119);
  assert.equal(right.hp, 0);
  room.step();
  assert.equal(right.hp, 100);
  advance(room, 45);
  Object.assign(left, { x: 18, y: 20, h: 0, kills: 14 });
  Object.assign(right, { x: 22, y: 20, h: 0, hp: 25 });
  room.enqueue('left', { ...neutralInput(2), fire: true });
  room.step();
  assert.equal(room.phase, 'results');
  assert.deepEqual(room.winners, ['Left']);
});

test('Overdrive accelerates from rest, sustains speed, steers, and shortens gun timers', () => {
  const room = new Room('AB12CD', 'pilot');
  room.add('pilot', 'Pilot', 'volt');
  room.start();
  advance(room, 110);
  const [pilot] = room.humans;
  Object.assign(pilot, standing({ x: 3, y: 3.2, h: 0 }));
  let seq = 1;
  room.enqueue('pilot', { ...neutralInput(seq), x: 1, shift: true, fire: true });
  room.step();
  assert.ok(pilot.x > 3 && pilot.x < 3.05);
  assert.equal(pilot.boost - room.tick, SURGE_TICKS);
  assert.equal(pilot.shift - pilot.boost, heroes.volt.shiftTicks);
  assert.equal(pilot.nextShot - room.tick, 6);
  const end = pilot.boost;
  for (let i = 0; i < 20; i++) {
    room.enqueue('pilot', { ...neutralInput(++seq), x: 1, reload: i === 0 });
    room.step();
  }
  near(pilot.vx, BOOST_SPEED);
  assert.equal(pilot.reload - pilot.reloadStart, 43);
  const x = pilot.x;
  for (let i = 0; i < 13; i++) {
    room.enqueue('pilot', { ...neutralInput(++seq), x: -1, jump: i === 0 });
    room.step();
  }
  assert.ok(pilot.h > 0 && pilot.x > x && pilot.vx < pilot.vy + BOOST_SPEED * .5);
  advance(room, end - room.tick);
  assert.equal(pilot.boost, room.tick);
  assert.equal(pilot.shift - room.tick, heroes.volt.shiftTicks);
});

test('Movement accelerates, brakes with momentum, slides around a corner and allows a coyote jump', () => {
  const run = { ...neutralInput(), x: 1 };
  let player = standing({ x: 4, y: 4, h: 0 });
  player = walk(player, run);
  assert.ok(player.vx > 0 && player.vx < SPEED * .25);
  for (let i = 0; i < 19; i++) player = walk(player, run);
  near(player.vx, SPEED);
  const braking = walk(player, neutralInput());
  assert.ok(braking.x > player.x && braking.vx < player.vx && braking.vx > 0);
  for (let i = 0; i < 22; i++) player = walk(player, neutralInput());
  near(player.vx, 0);
  let corner = standing({ x: 23.62, y: 23.85, h: 0 });
  for (let i = 0; i < 37; i++) corner = walk(corner, { ...neutralInput(), x: .73, y: .83 });
  assert.ok(corner.y > 25.28 && corner.x > 24.1);
  const offLedge = { ...standing({ x: 22, y: 10, h: 2.77 }), grounded: false, vertical: -.8, coyote: 4, vx: 5 };
  const jumped = walk(offLedge, { ...neutralInput(), y: 1, jump: true });
  assert.ok(jumped.h > offLedge.h && jumped.vx > 4.5 && jumped.vy > 0 && jumped.coyote === 0);
});

test('Arc tracks aim each tick, damages on cadence and stops at cover', () => {
  const room = new Room('AB12CD', 'pilot');
  room.add('pilot', 'Pilot', 'volt');
  room.start();
  advance(room, 110);
  const [pilot] = room.humans;
  const [first, second, covered] = ['bot-0', 'bot-1', 'bot-2'].map(id => room.players.get(id));
  Object.assign(pilot, standing({ x: 20, y: 20, h: 0 }));
  Object.assign(first, standing({ x: 22, y: 20, h: 0 }), { route: undefined });
  Object.assign(second, standing({ x: 17.3, y: 20, h: 0 }), { route: undefined });
  Object.assign(covered, standing({ x: 28, y: 20, h: 0 }), { route: undefined });
  room.enqueue('pilot', { ...neutralInput(1), ability: true });
  room.step();
  assert.equal(pilot.arcUntil - room.tick, BEAM_TICKS);
  assert.equal(room.state().tells[0].kind, 'arc');
  near(room.state().tells[0].end.x, 22 - .29);
  assert.equal(first.hp, 93);
  room.enqueue('pilot', { ...neutralInput(2), aim: Math.PI });
  room.step();
  near(room.state().tells[0].end.x, 17.3 + .29);
  assert.equal(second.hp, 100);
  advance(room, BEAM_INTERVAL - 1);
  assert.equal(second.hp, 93);
  Object.assign(first, { x: 22, y: 22 });
  room.enqueue('pilot', { ...neutralInput(3), aim: 0 });
  advance(room, BEAM_INTERVAL);
  near(room.state().tells[0].end.x, 24);
  assert.equal(room.state().tells[0].impact.material, 'cargo');
  assert.equal(covered.hp, 100);
  room.enqueue('pilot', { ...neutralInput(4), ability: true });
  room.step();
  assert.equal(room.state().tells.length, 0);
  assert.ok(pilot.ability > room.tick);
});

test('Orb bounces off a container and the field slows, pulls, and weakens jumps in FFA', () => {
  let orb = { x: 22.8, y: 20, h: 1.5, velocity: { x: 13.5, y: 0, h: 1 }, owner: 'caster', at: 0, until: 84 };
  let field;
  let bounced = false;
  for (let tick = 1; tick <= 84 && orb; tick++) {
    ({ orb, field } = advanceOrb(orb, tick));
    if (orb?.velocity.x < 0) bounced = true;
  }
  assert.ok(bounced && field);
  near(field.h, 0);
  const room = new Room('AB12CD', 'caster');
  room.add('caster', 'Caster', 'rift');
  room.add('runner', 'Runner', 'volt');
  room.start();
  advance(room, 230);
  const [caster, runner] = room.humans;
  Object.assign(caster, standing({ x: 14, y: 35, h: 0 }));
  Object.assign(runner, standing({ x: 22, y: 36, h: 0 }));
  room.enqueue(caster.id, { ...neutralInput(1), ability: true, aim: 0, pitch: -.3 });
  room.step();
  while (room.state().orbs.length) room.step();
  const [zone] = room.state().fields;
  assert.equal(zone.until - zone.at, WELL_TICKS);
  Object.assign(runner, standing({ ...zone, x: zone.x + 1.25 }));
  assert.equal(gravityPull(caster, [zone], room.tick), undefined);
  assert.equal(gravityPull({ ...runner, x: zone.x + WELL_RADIUS + .01 }, [zone], room.tick), undefined);
  const input = { ...neutralInput(1), x: 1, jump: true };
  const predicted = stepControls(runner, input, room.tick + 1, room.state().fields).player;
  room.enqueue(runner.id, input);
  room.step();
  near(runner.x, predicted.x);
  near(runner.vx, predicted.vx);
  near(runner.vertical, predicted.vertical);
  assert.ok(runner.vertical < 3 && runner.vertical > 2.5);
  Object.assign(runner, standing(zone));
  for (let i = 0; i < 20; i++) {
    room.enqueue(runner.id, { ...neutralInput(i + 2), y: 1 });
    room.step();
  }
  assert.ok(Math.hypot(runner.vx, runner.vy) < SPEED * .46);
  advance(room, zone.until - room.tick);
  assert.equal(room.state().fields.length, 0);
});

function travel(player, x, y, ticks) {
  for (let i = 0; i < ticks; i++) player = walk(player, { ...neutralInput(), x, y });
  return player;
}

test('The elevated routes connect the yard, catwalk, internal stairs and warehouse second floor', () => {
  const bridge = travel(standing({ x: 27.55, y: 8, h: BALCONY }), 0, 1, 80);
  assert.ok(bridge.y > 15.8);
  near(bridge.h, BALCONY);
  assert.equal(sectorName(bridge), 'WAREHOUSE 2F');
  const stairs = travel(standing({ x: 17.35, y: 22.03, h: 0 }), 1, 0, 67);
  near(stairs.h, BALCONY);
  assert.equal(sectorName(stairs), 'WAREHOUSE 2F');
  const tower = travel(standing({ x: -17, y: -2, h: 0 }), 1, 0, 106);
  near(tower.h, 3.6);
  assert.equal(sectorName(tower), 'NORTH OVERLOOK');
  near(rayLimit({ x: 27.55, y: 12, h: 1.6 }, heading(0, Math.PI / 2), 7), .92);
});

test('Opposite tunnel stairs work and concrete separates underground shots, Arc Line and Gravity Orb', () => {
  const entry = travel(standing({ x: -13, y: 39.5, h: 0 }), 1, 0, 108);
  near(entry.h, TUNNEL_FLOOR);
  assert.equal(sectorName(entry), 'MAINTENANCE TUNNEL');
  const exit = travel(standing({ x: 58.4, y: 39.5, h: TUNNEL_FLOOR }), 1, 0, 118);
  near(exit.h, 0);
  assert.ok(exit.x > 70);
  const underground = { x: 22, y: 39.5, h: TUNNEL_FLOOR + 1.59 };
  const up = heading(0, Math.PI / 2);
  const { end, impact } = combatRay(underground, up, 26, 'rift', []);
  near(end.h, -.38);
  assert.equal(impact.material, 'floor');
  near(rayLimit(underground, heading(0, -Math.PI / 2), 55), 1.59);
  assert.ok(landing(underground, heading(0), 7, true).x <= 29);
  assert.ok(landing({ ...underground, h: TUNNEL_FLOOR }, heading(Math.PI / 2), 7, true).y < 42 - .28);
  let orb = { ...underground, owner: 'rift', velocity: { x: 3, y: 0, h: 6 }, at: 0, until: 84 };
  let field;
  for (let tick = 1; orb && tick <= 84; tick++) ({ orb, field } = advanceOrb(orb, tick));
  near(field.h, TUNNEL_FLOOR);
  assert.equal(gravityPull({ ...field, h: 0, id: 'surface' }, [field], field.at), undefined);
});

test('Solo patrols reach the storage room, catwalk, and far tunnel exit', () => {
  const room = new Room('ROUTES', 'pilot');
  room.add('pilot', 'Pilot', 'rift');
  room.start();
  const visited = [false, false, false];
  for (let tick = 0; tick < 2600 && !visited.every(Boolean); tick++) {
    room.step();
    const [storage, bridge, tunnel] = ['bot-0', 'bot-1', 'bot-2'].map(id => room.players.get(id));
    visited[0] ||= storage.x < 23.85 && storage.y > 14.6 && storage.y < 18.57;
    visited[1] ||= bridge.h > 2.7 && bridge.y > 15.5 && bridge.y < 17.7;
    visited[2] ||= tunnel.x > 70 && Math.abs(tunnel.h) < .01;
  }
  assert.deepEqual(visited, [true, true, true]);
});

test('Eight players start balanced 4v4 with covered spawns, ally-safe abilities and team scoring', () => {
  for (const blue of teamSpawns.blue) for (const red of teamSpawns.red) assert.equal(visible(eyes(blue), eyes(red)), false);
  const room = new Room('4V4FFA', 'p0');
  for (let i = 0; i < ROOM_CAP; i++) room.add(`p${i}`, `Player ${i}`, 'volt');
  room.start();
  const blue = room.humans.filter(player => player.team === 'blue');
  const red = room.humans.filter(player => player.team === 'red');
  assert.equal(room.mode, 'teams');
  assert.deepEqual([blue.length, red.length], [4, 4]);
  assert.equal(new Set(room.humans.map(player => `${player.x}/${player.y}`)).size, ROOM_CAP);
  assert.ok(blue.every(player => sectorName(player) === 'BLUE SPAWN'));
  assert.ok(red.every(player => sectorName(player) === 'RED SPAWN'));
  advance(room, 230);
  const [shooter, ally] = blue;
  const [opponent] = red;
  Object.assign(shooter, standing({ x: 18, y: 20, h: 0 }));
  Object.assign(ally, standing({ x: 20, y: 20, h: 0 }));
  Object.assign(opponent, standing({ x: 22, y: 20, h: 0 }), { hp: 25 });
  const field = { x: 20, y: 20, h: 0, owner: shooter.id, team: 'blue', at: room.tick, until: room.tick + 20 };
  assert.equal(gravityPull(ally, [field], room.tick), undefined);
  assert.ok(gravityPull(opponent, [field], room.tick));
  room.enqueue(shooter.id, { ...neutralInput(1), fire: true });
  room.step();
  assert.equal(ally.hp, 100);
  assert.equal(opponent.hp, 0);
  assert.deepEqual(room.state().scores, { blue: 1, red: 0 });
  room.remove(red[1].id);
  room.add('late', 'Late join', 'rift');
  assert.equal(room.players.get('late').team, 'red');
  room.scores.blue = TEAM_GOAL;
  room.step();
  assert.equal(room.phase, 'results');
  assert.deepEqual(room.winners, ['Blue']);
});

test('SR-90 ADS slows movement, fires once per press and reloads five rounds', () => {
  const room = new Room('OPTICS', 'pilot');
  room.add('pilot', 'Pilot', 'volt', 'sniper');
  room.add('target', 'Target', 'rift');
  room.start();
  advance(room, 235);
  const [shooter, target] = room.humans;
  Object.assign(shooter, standing({ x: 18, y: 20, h: 0 }));
  Object.assign(target, standing({ x: 22, y: 20, h: 0 }));
  assert.equal(shooter.ammo, 5);
  room.enqueue('pilot', { ...neutralInput(1), pitch: -.123, ads: true, fire: true, firePress: true });
  room.step();
  assert.equal(shooter.ads, true);
  assert.equal(target.hp, 10);
  assert.equal(shooter.ammo, 4);
  advance(room, weapons.sniper.cadence + 1);
  assert.equal(shooter.ammo, 4);
  room.enqueue('pilot', { ...neutralInput(2), ads: true, firePress: true });
  room.step();
  assert.equal(target.hp, 0);
  room.enqueue('pilot', { ...neutralInput(3), reload: true });
  room.step();
  assert.equal(shooter.reload - room.tick, weapons.sniper.reload);
  advance(room, weapons.sniper.reload);
  assert.equal(shooter.ammo, 5);
  let aim = shooter;
  let hip = shooter;
  for (let i = 0; i < 18; i++) {
    aim = stepControls(aim, { ...neutralInput(), y: 1, ads: true }, room.tick + i, []).player;
    hip = stepControls(hip, { ...neutralInput(), y: 1 }, room.tick + i, []).player;
  }
  assert.ok(aim.vy < hip.vy * .7);
});

test('Phase Step previews a valid elevated platform and the orb preview matches the simulated impact', () => {
  const source = standing({ x: 22, y: 20, h: 0 });
  const ledge = phaseTarget(source, 0, .65);
  near(ledge.h, 2.8);
  assert.ok(ledge.x > 24 && ledge.x < 27);
  const room = new Room('TARGET', 'pilot');
  room.add('pilot', 'Pilot', 'rift');
  const [rift] = room.humans;
  Object.assign(rift, source, { aim: 0, pitch: .28 });
  let orb = throwOrb(rift, 50);
  const preview = previewOrb(rift, 50);
  let impact;
  for (let tick = 51; orb && tick <= 134; tick++) {
    const result = advanceOrb(orb, tick);
    orb = result.orb;
    impact = result.field;
  }
  assert.deepEqual(preview.field, impact);
  assert.ok(preview.path.length > 4);
  const cast = stepControls(rift, { ...neutralInput(), shift: true, pitch: .65 }, 51, []);
  assert.deepEqual(cast.phased.end, ledge);
});

test('Team Battleground can start and rematch with one human and seven bots', () => {
  const room = new Room('AIFILL', 'pilot');
  room.add('pilot', 'Pilot', 'rift', 'sniper');
  assert.equal(room.switchTeam('pilot', 'red'), true);
  room.start('teams', true);
  let state = room.state();
  assert.equal(state.players.length, ROOM_CAP);
  assert.equal(state.players.filter(p => p.team === 'blue' && p.dummy).length, 4);
  assert.equal(state.players.filter(p => p.team === 'red' && p.dummy).length, 3);
  assert.equal(state.players.find(p => p.id === 'pilot').weapon, 'sniper');
  room.finish();
  room.start();
  state = room.state();
  assert.equal(state.mode, 'teams');
  assert.equal(state.players.length, ROOM_CAP);
  assert.deepEqual(state.scores, { blue: 0, red: 0 });
});

test('Greenreach uses its own collision, spawns, and elevated patrols alongside Switchyard', () => {
  const yard = new Room('YARD00', 'pilot');
  const forest = new Room('FOREST', 'pilot', 'greenreach');
  for (const room of [yard, forest]) {
    room.add('pilot', 'Pilot', 'rift');
    room.start();
  }
  assert.equal(yard.state().map, 'switchyard');
  assert.equal(forest.state().map, 'greenreach');
  assert.notEqual(forest.humans[0].x, yard.humans[0].x);
  const cargo = { x: 23, y: 21, h: 1.59 };
  near(rayLimit(cargo, east, 7, yard.map), 1);
  near(rayLimit(cargo, east, 7, forest.map), 7);
  near(rayLimit({ x: 8, y: 8, h: 1.59 }, east, 7, forest.map), 3);

  forest.humans[0].x = -19;
  let crossedCreek = false;
  let reachedLookout = false;
  let wadedCreek = false;
  for (let tick = 0; tick < 2100; tick++) {
    forest.step();
    const [crossing, lookout, creek] = ['bot-0', 'bot-1', 'bot-2'].map(id => forest.players.get(id));
    crossedCreek ||= crossing.x > 27 && crossing.x < 31 && Math.abs(crossing.h - .16) < .015;
    reachedLookout ||= lookout.x > 48 && lookout.x < 59 && Math.abs(lookout.h - 2.8) < .015;
    wadedCreek ||= creek.x > 25 && creek.x < 33 && Math.abs(creek.h + .6) < .015;
  }
  assert.ok(crossedCreek && reachedLookout && wadedCreek);
  forest.finish();
  forest.start();
  assert.equal(forest.state().map, 'greenreach');
});

test('Neon Ward connects both sides of the avenue over and under the skywalk', () => {
  const map = 'neon-ward';
  const north = heading(-Math.PI / 2);
  near(rayLimit({ x: 29.5, y: 22, h: 1.59 }, north, 7, map), 7);
  near(rayLimit({ x: 29.5, y: 22, h: 2 }, heading(0, Math.PI / 2), 2, map), .73);
  for (const [y, direction] of [[4, 1], [39, -1]]) {
    let player = standing({ x: 29.5, y, h: 0 });
    for (let tick = 0; tick < 125; tick++) {
      player = walk(player, { ...neutralInput(), y: direction }, SPEED, false, undefined, map);
    }
    near(player.h, 3);
    assert.ok(player.y > 12 && player.y < 31);
  }
  const room = new Room('NEON09', 'pilot', map);
  room.add('pilot', 'Pilot', 'volt');
  room.start();
  assert.equal(room.state().map, map);
  const sentinel = room.players.get('bot-1');
  let crossed = false;
  for (let tick = 0; tick < 1300; tick++) {
    room.step();
    crossed ||= sentinel.h > 2.9 && sentinel.y > 26;
  }
  assert.ok(crossed);
});

test('Neon Ward shields all opposing spawn pads and keeps the team rotation lane open', () => {
  const map = 'neon-ward';
  for (const blue of neonSpawns.blue) for (const red of neonSpawns.red) {
    assert.equal(visible(eyes(blue), eyes(red), map), false, `Exposed spawns: ${JSON.stringify({ blue, red })}`);
  }
  for (const spawn of [...neonSpawns.blue, ...neonSpawns.red]) {
    const player = walk(standing(spawn), neutralInput(), SPEED, false, undefined, map);
    near(player.x, spawn.x);
    near(player.y, spawn.y);
    near(player.h, spawn.h);
  }
  near(rayLimit({ x: -20.5, y: 22.15, h: 1.59 }, east, 101.8, map), 101.8);
});

test('Hardlight Wall reserves pending Phase Step destinations and interrupts newly blocked teleports', () => {
  const map = 'neon-ward';
  const room = new Room('PHASE2', 'rift', map);
  room.add('rift', 'Rift', 'rift');
  room.add('bulwark', 'Bulwark', 'bulwark');
  room.start('duel');
  advance(room, 230);
  const [rift, bulwark] = room.humans;
  Object.assign(rift, standing({ x: 12, y: 22.5, h: 0 }));
  Object.assign(bulwark, standing({ x: 22, y: 22.5, h: 0 }));
  room.enqueue(rift.id, { ...neutralInput(1), pitch: -.15, shift: true });
  room.step();
  const cast = structuredClone(rift);
  const target = rift.phaseCast.end;
  Object.assign(bulwark, standing({ ...target, x: target.x - 2.65 }));
  room.enqueue(bulwark.id, { ...neutralInput(1), ability: true });
  room.step();
  assert.equal(room.state().walls.length, 0);
  assert.equal(bulwark.ability, 0);

  // A wall across the path is allowed, but Rift must not pass through it at arrival.
  Object.assign(bulwark, standing({ x: 14, y: 22.5, h: 0 }));
  room.enqueue(bulwark.id, { ...neutralInput(2), ability: true });
  room.step();
  const [wall] = room.state().walls;
  assert.ok(wall);
  assert.equal(wallOverlapsPlayer(wall, target), false);
  const predicted = stepControls(cast, neutralInput(), cast.phaseCast.until, [], map, [wall], room.humans);
  assert.equal(predicted.arrived, undefined);
  advance(room, cast.phaseCast.until - room.tick);
  assert.equal(rift.phaseCast, undefined);
  near(rift.x, cast.x);
  near(rift.y, cast.y);
  near(rift.x, predicted.player.x);
  assert.equal(wallOverlapsPlayer(wall, rift), false);

  // A stale snapshot may already contain a wall over the old target: fail safely.
  const covering = { ...wall, x: target.x - wall.w / 2 };
  const blocked = stepControls(cast, neutralInput(), cast.phaseCast.until, [], map, [covering], room.humans);
  assert.equal(blocked.arrived, undefined);
  near(blocked.player.x, cast.x);
});

test('Ghostwire slides low in the movement direction and sends a running, audible decoy', () => {
  const room = new Room('GHOST1', 'ghost', 'neon-ward');
  room.add('ghost', 'Ghostwire', 'ghostwire');
  room.add('other', 'Opponent', 'volt');
  room.start('duel');
  advance(room, 230);
  const [ghost, other] = room.humans;
  Object.assign(ghost, standing({ x: -5, y: 22, h: 0 }));
  Object.assign(other, standing({ x: 40, y: 22, h: 0 }));
  room.effects = [];
  room.enqueue(ghost.id, { ...neutralInput(1), y: 1, shift: true });
  room.step();
  assert.ok(ghost.low && ghost.vy > SPEED);
  assert.ok(rayFighter({ x: -8, y: ghost.y, h: 1.59 }, east, ghost) === Infinity);
  assert.ok(rayFighter({ x: -8, y: ghost.y, h: .7 }, east, ghost) < 4);
  advance(room, 26);
  near(ghost.x, -5);
  assert.ok(ghost.y > 26);
  assert.ok(room.effects.some(effect => effect.kind === 'slip'));
  const steps = room.effects.filter(effect => effect.kind === 'footstep' && effect.owner === ghost.id);
  assert.ok(steps.length > 0 && steps.every(effect => effect.muffled));
  advance(room, 16);
  assert.ok(!ghost.low);

  Object.assign(ghost, standing({ x: -5, y: 22, h: 0 }));
  room.enqueue(ghost.id, { ...neutralInput(2), ability: true });
  room.step();
  const [signal] = room.state().decoys;
  assert.equal(signal.owner, ghost.id);
  assert.equal(room.state().players.length, 2);
  advance(room, 42);
  assert.ok(room.state().decoys[0].x > signal.x + 2);
  assert.ok(room.effects.some(effect => effect.kind === 'footstep' && effect.owner === 'decoy-ghost'));
  advance(room, signal.until - room.tick);
  assert.deepEqual(room.state().decoys, []);
});

test('Bulwark guards against frontal damage and drops the brace when raising the weapon', () => {
  const room = new Room('BRACE1', 'bulwark', 'neon-ward');
  room.add('bulwark', 'Bulwark', 'bulwark');
  room.add('shooter', 'Shooter', 'volt');
  room.start('duel');
  advance(room, 230);
  const [bulwark, shooter] = room.humans;
  Object.assign(bulwark, standing({ x: 12, y: 22.5, h: 0 }), { guard: 0 });
  Object.assign(shooter, standing({ x: 22, y: 22.5, h: 0 }), { guard: 0 });
  room.enqueue(bulwark.id, { ...neutralInput(1), shift: true });
  advance(room, 22);
  assert.ok(bulwark.bracing && bulwark.x > 14 && bulwark.x < 15.4);
  room.enqueue(shooter.id, { ...neutralInput(1), aim: Math.PI, fire: true });
  room.step();
  assert.equal(bulwark.hp, 86);
  room.enqueue(shooter.id, neutralInput(2));
  advance(room, 8);
  Object.assign(shooter, standing({ x: 8, y: 22.5, h: 0 }));
  room.enqueue(shooter.id, { ...neutralInput(3), fire: true });
  room.step();
  assert.equal(bulwark.hp, 61);
  room.enqueue(bulwark.id, { ...neutralInput(2), ads: true });
  room.step();
  assert.ok(!bulwark.bracing && bulwark.ads);
});

test('Hardlight Wall blocks shots both ways, can be vaulted, and expires', () => {
  const map = 'neon-ward';
  const room = new Room('WALL09', 'bulwark', map);
  room.add('bulwark', 'Bulwark', 'bulwark');
  room.add('other', 'Opponent', 'volt');
  room.start('duel');
  advance(room, 230);
  const [bulwark, other] = room.humans;
  Object.assign(bulwark, standing({ x: 12, y: 22.5, h: 0 }));
  Object.assign(other, standing({ x: 14.65, y: 22.5, h: 0 }));
  room.enqueue(bulwark.id, { ...neutralInput(1), ability: true });
  room.step();
  assert.equal(room.state().walls.length, 0);
  assert.equal(bulwark.ability, 0);
  Object.assign(other, standing({ x: 22, y: 22.5, h: 0 }));
  room.enqueue(bulwark.id, { ...neutralInput(2), ability: true });
  room.step();
  const [wall] = room.state().walls;
  assert.equal(wall.owner, bulwark.id);
  for (const [shooter, direction] of [[bulwark, east], [other, heading(Math.PI)]]) {
    const hit = combatRay(eyes(shooter), direction, 20, shooter.id, room.humans, false, undefined, map, [wall]);
    assert.equal(hit.impact.material, 'hardlight');
    assert.equal(hit.target, undefined);
  }
  let runner = standing(bulwark);
  const move = { ...neutralInput(), x: 1 };
  for (let tick = 0; tick < 44; tick++) runner = walk(runner, move, SPEED, false, undefined, map, [wall]);
  assert.ok(runner.x < wall.x && runner.h === 0);
  runner = walk(runner, { ...move, jump: true }, SPEED, false, undefined, map, [wall]);
  for (let tick = 0; tick < 64; tick++) runner = walk(runner, move, SPEED, false, undefined, map, [wall]);
  assert.ok(runner.x > wall.x + wall.w + 1);
  advance(room, wall.until - room.tick);
  assert.deepEqual(room.state().walls, []);
});
