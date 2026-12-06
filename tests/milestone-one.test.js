import assert from 'node:assert/strict';
import { test } from 'node:test';
import { heading, landing, neutralInput, rayFighter, rayLimit, walk } from '../dist/shared/game.js';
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
  room.enqueue('pilot', { ...neutralInput(2), ability: true });
  room.step();
  assert.equal(room.state().tells[0].kind, 'wellTell');
  advance(room, 18);
  assert.equal(room.state().tells[0].kind, 'well');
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

test('Volt chains Surge into Arc Line with a single input tick', () => {
  const room = new Room('AB12CD', 'pilot');
  room.add('pilot', 'Pilot', 'volt');
  room.start();
  advance(room, 88);
  room.enqueue('pilot', { ...neutralInput(1), aim: Math.PI, shift: true, ability: true });
  room.step();
  assert.ok(room.humans[0].boost > room.tick);
  assert.equal(room.state().tells[0].kind, 'arcTell');
});
