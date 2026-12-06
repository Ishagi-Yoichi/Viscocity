import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BEAM_INTERVAL, BEAM_TICKS, BOOST_SPEED, SPEED, SURGE_TICKS, WELL_RADIUS, WELL_TICKS, advanceOrb,
  gravityPull, heading, heroes, landing, neutralInput, rayFighter, rayLimit, standing, stepControls, walk,
} from '../dist/shared/game.js';
import { Room } from '../dist/server/room.js';

const east = heading(0);
const advance = (room, count) => { for (let i = 0; i < count; i++) room.step(); };
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < .015, `Expected ${expected}, got ${actual}`);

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
  near(landing({ x: 23, y: 21, h: 0 }, east, 7, true).x, 23.69);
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
  Object.assign(second, standing({ x: 20, y: 17, h: 0 }), { route: undefined });
  Object.assign(covered, standing({ x: 28, y: 20, h: 0 }), { route: undefined });
  room.enqueue('pilot', { ...neutralInput(1), ability: true });
  room.step();
  assert.equal(pilot.arcUntil - room.tick, BEAM_TICKS);
  assert.equal(room.state().tells[0].kind, 'arc');
  near(room.state().tells[0].end.x, 22 - .29);
  assert.equal(first.hp, 93);
  room.enqueue('pilot', { ...neutralInput(2), aim: -Math.PI / 2 });
  room.step();
  near(room.state().tells[0].end.y, 17 + .29);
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
