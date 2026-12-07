import * as T from 'three';
import { ROOM_CAP } from '../shared/switchyard.js';
import { WELL_RADIUS, type Effect, type Fighter, type GravityField, type GravityOrb, type Impact, type Point, type Telegraph } from '../shared/game.js';
import { shadowTexture } from './model-parts.js';

export type CombatVisuals = { tells: Telegraph[]; orbs: GravityOrb[]; fields: GravityField[] };

const up = new T.Vector3(0, 1, 0);
const cyan = new T.Color('#31b9ff');
const ice = new T.Color('#cefcff');
const violet = new T.Color('#c783ff');
const ash = new T.Color('#ffc697');
const gold = new T.Color('#fff0ad');
const impactColors = { concrete: ash, floor: ash, metal: gold, walk: gold, cargo: gold, crate: ash, rail: gold, energy: cyan, fighter: ice,
  earth: ash, rock: new T.Color('#c5c9b1'), wood: ash, timber: ash, hardlight: new T.Color('#ff9d6e') };
const globe = new T.SphereGeometry(.133, 14, 12);
const phaseShape = new T.RingGeometry(.8, 1, 40);
const haloMap = shadowTexture((x, y) => Math.max(0, 1 - Math.hypot(x, y)) ** 2, 255);
const orbitShape = new T.TorusGeometry(.173, .008, 6, 24);
const fieldShape = new T.PlaneGeometry(WELL_RADIUS * 2, WELL_RADIUS * 2).rotateX(-Math.PI / 2);
const orbMaterial = new T.MeshBasicMaterial({ color: '#200c39' });
const orbitMaterial = new T.MeshBasicMaterial({ color: '#cb93ff', toneMapped: false });
const position = (point: Point) => new T.Vector3(point.x, point.h, point.y);
type Shot = { from: T.Vector3; to: T.Vector3; at: number; span: number; input?: number };
type Particle = { from: T.Vector3; velocity: T.Vector3; tint: T.Color; at: number; life: number; radius: number };
type Warp = { point: Point; at: number; arrival: boolean };

const fieldVertex = `
  varying vec2 st;
  void main() {
    st = uv * 2. - 1.;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`;
const fieldFragment = `
  varying vec2 st;
  uniform float time;
  uniform float strength;
  void main() {
    float d = length(st);
    if (d > 1.) discard;
    float theta = atan(st.y, st.x);
    float rim = 1. - smoothstep(.008, .032, abs(d - .971));
    float waves = pow(.5 + .5 * cos(d * 32. + time * 6.8 + sin(theta * 5. + time) * .72), 12.);
    float swirl = .5 + .5 * sin(theta * 3. - d * 19. - time * 3.3);
    float shadow = .32 + .45 * (1. - d);
    vec3 tint = mix(vec3(.09, .022, .16), vec3(.68, .33, .92), max(rim, waves * (.38 + .4 * swirl)));
    gl_FragColor = vec4(tint, (shadow * .76 + rim * .49 + waves * .18) * strength);
  }
`;

export class CombatEffects {
  private strokes = new T.InstancedMesh(new T.CylinderGeometry(1, 1, 1, 6),
    new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, toneMapped: false,
      blending: T.AdditiveBlending, opacity: .91 }), 680);
  private mark = new T.Object3D();
  private delta = new T.Vector3();
  private color = new T.Color();
  private shots: Shot[] = [];
  private particles: Particle[] = [];
  private warps: Warp[] = [];
  private orbMeshes: T.Group[] = [];
  private fields: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>[] = [];
  private rings: T.Mesh<T.RingGeometry, T.MeshBasicMaterial>[] = [];
  private trails = new Map<string, { point: T.Vector3; at: number }[]>();
  private lastArcSparks = 0;

  constructor(scene: T.Scene) {
    this.strokes.count = 0;
    this.strokes.frustumCulled = false;
    this.strokes.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.strokes.renderOrder = 2;
    scene.add(this.strokes);
    for (let i = 0; i < ROOM_CAP; i++) {
      const group = new T.Group();
      const halo = new T.Sprite(new T.SpriteMaterial({ map: haloMap, color: '#a450ff', transparent: true, depthWrite: false,
        blending: T.AdditiveBlending, toneMapped: false }));
      halo.scale.setScalar(.78);
      group.add(new T.Mesh(globe, orbMaterial), new T.Mesh(orbitShape, orbitMaterial), halo);
      group.visible = false;
      this.orbMeshes.push(group);
      const field = new T.Mesh(fieldShape, new T.ShaderMaterial({ vertexShader: fieldVertex, fragmentShader: fieldFragment,
        uniforms: { time: { value: 0 }, strength: { value: 0 } }, transparent: true, depthWrite: false }));
      field.visible = false;
      this.fields.push(field);
      scene.add(group, field);
    }
    for (let i = 0; i < 28; i++) {
      const mesh = new T.Mesh(phaseShape, new T.MeshBasicMaterial({ color: '#d9c2ff', opacity: .8, transparent: true,
        toneMapped: false, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }));
      mesh.visible = false;
      this.rings.push(mesh);
      scene.add(mesh);
    }
  }

  reset() {
    this.shots = [];
    this.particles = [];
    this.warps = [];
    this.trails.clear();
    this.strokes.count = 0;
  }

  tracer(from: Point, to: Point, now: number, input?: number) {
    const a = position(from);
    const b = position(to);
    if (this.shots.length >= 40) this.shots.shift();
    this.shots.push({ from: a, to: b, at: now, span: 66 + a.distanceTo(b) * .98, input });
  }

  confirmTracer(input: number | undefined, to: Point) {
    const shot = this.shots.find(item => item.input === input);
    shot?.to.copy(position(to));
  }

  sparks(point: Point, now: number, count: number, impact?: Impact, tint?: T.Color) {
    const color = tint ?? impactColors[impact?.material ?? 'floor'];
    const base = position(point);
    const normal = impact?.normal ? position(impact.normal) : up;
    for (let i = 0; i < count && this.particles.length < 150; i++) {
      const motion = new T.Vector3(Math.random() - .5, Math.random() - .4, Math.random() - .5)
        .addScaledVector(normal, .42).normalize().multiplyScalar(.65 + Math.random() * 5);
      this.particles.push({ from: base, velocity: motion, tint: color, at: now,
        life: 115 + Math.random() * 240, radius: .011 + Math.random() * .014 });
    }
  }

  warp(effect: Effect, now: number, quality: number) {
    if (effect.kind !== 'dash' || !effect.end) return;
    this.warps.push({ point: effect, at: now, arrival: false }, { point: effect.end, at: now, arrival: true });
    this.sparks({ ...effect, h: effect.h + .55 }, now, 6 + quality * 4, undefined, violet);
    this.sparks({ ...effect.end, h: effect.end.h + .55 }, now, 6 + quality * 4, undefined, violet);
  }

  private stroke(a: T.Vector3, b: T.Vector3, width: number, tint: T.Color, brightness = 1) {
    const index = this.strokes.count;
    if (index >= this.strokes.instanceMatrix.count) return;
    const length = this.delta.subVectors(b, a).length();
    if (length < .002) return;
    this.mark.position.copy(a).lerp(b, .5);
    this.mark.quaternion.setFromUnitVectors(up, this.delta.divideScalar(length));
    this.mark.scale.set(width, length, width);
    this.mark.updateMatrix();
    this.strokes.setMatrixAt(index, this.mark.matrix);
    this.strokes.setColorAt(index, this.color.copy(tint).multiplyScalar(brightness));
    this.strokes.count++;
  }

  private beam(start: T.Vector3, end: T.Vector3, time: number, quality: number) {
    const steps = 8 + quality * 3;
    const travel = end.clone().sub(start);
    if (travel.lengthSq() < .01) return;
    const side = new T.Vector3(travel.z, 0, -travel.x).normalize();
    let previous = start;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const envelope = Math.sin(Math.PI * t);
      const current = start.clone().lerp(end, t)
        .addScaledVector(side, Math.sin(i * 4.2 + time * 24) * .19 * envelope)
        .addScaledVector(up, Math.cos(i * 2.8 - time * 30) * .13 * envelope);
      this.stroke(previous, current, .092 + .022 * Math.sin(i + time * 28), cyan, .38);
      this.stroke(previous, current, .030, ice, 1.22);
      if (quality && i % 3 === 1) {
        const fork = current.clone().addScaledVector(side, .18 + .17 * Math.cos(time * 24 + i)).addScaledVector(up, .16);
        this.stroke(current, fork, .015, cyan, .8);
      }
      previous = current;
    }
  }

  draw(now: number, visual: CombatVisuals, players: Fighter[], local: string, tick: number, quality: number,
    emitter: (tell: Telegraph) => T.Vector3 | undefined) {
    const time = now * .001;
    this.strokes.count = 0;
    this.shots = this.shots.filter(shot => now - shot.at < shot.span);
    for (const { from, to, at, span } of this.shots) {
      const head = Math.min(1, (now - at) / span * 1.9 + .14);
      const tail = Math.max(0, head - Math.min(.24, 5.4 / Math.max(1, from.distanceTo(to))));
      const a = from.clone().lerp(to, tail);
      const b = from.clone().lerp(to, head);
      const fade = 1 - (now - at) / span;
      this.stroke(a, b, .042, ash, fade * .75);
      this.stroke(a, b, .016, gold, Math.min(1.4, fade * 2));
    }
    this.particles = this.particles.filter(particle => now - particle.at < particle.life);
    for (const { from, velocity, tint, at, life, radius } of this.particles) {
      const seconds = (now - at) * .001;
      const a = from.clone().addScaledVector(velocity, Math.max(0, seconds - .025));
      const b = from.clone().addScaledVector(velocity, seconds + .012);
      a.y -= seconds * seconds * 3.9;
      b.y -= seconds * seconds * 4.3;
      this.stroke(a, b, radius, tint, (1 - (now - at) / life) * 1.5);
    }
    let ringIndex = 0;
    for (const tell of visual.tells) {
      if (tell.kind === 'arc') {
        this.beam(emitter(tell) ?? position(tell), position(tell.end), time, quality);
        if (tell.impact && now - this.lastArcSparks > 60) this.sparks(tell.end, now, 2 + quality, tell.impact, cyan);
        continue;
      }
      const ring = this.rings[ringIndex++];
      ring.visible = true;
      ring.position.set(tell.end.x, tell.end.h + .05, tell.end.y);
      ring.rotation.set(-Math.PI / 2, 0, time * 3);
      ring.scale.setScalar(.72 + .055 * Math.sin(time * 19));
      ring.material.opacity = .75;
    }
    if (now - this.lastArcSparks > 60) this.lastArcSparks = now;
    this.warps = this.warps.filter(warp => now - warp.at < 395);
    for (const { point, at, arrival } of this.warps) for (let i = 0; i < 2 + quality && ringIndex < this.rings.length; i++) {
      const age = (now - at) / 395;
      const ring = this.rings[ringIndex++];
      ring.visible = true;
      ring.position.set(point.x, point.h + .16 + i * .38 + (arrival ? 1 - age : age) * .24, point.y);
      ring.rotation.set(-Math.PI / 2 + Math.sin(time * 4 + i) * .31, age * .9, time * 8);
      ring.scale.setScalar(.28 + (arrival ? 1 - age : age) * (1.15 - i * .11));
      ring.material.opacity = (1 - age) * .78;
    }
    for (; ringIndex < this.rings.length; ringIndex++) this.rings[ringIndex].visible = false;
    for (const [i, mesh] of this.orbMeshes.entries()) {
      const orb = visual.orbs[i];
      mesh.visible = !!orb;
      if (!orb) continue;
      mesh.position.copy(position(orb));
      mesh.rotation.set(time * 4.9, time * 6.1, time * 3.1);
      const from = position(orb);
      const behind = from.clone().addScaledVector(position(orb.velocity), -.037);
      this.stroke(from, behind, .078, violet, .65);
    }
    for (const [i, mesh] of this.fields.entries()) {
      const field = visual.fields[i];
      mesh.visible = !!field;
      if (!field) continue;
      const strength = Math.min(1, (field.until - tick) / 20, .19 + (tick - field.at) / 12);
      mesh.position.set(field.x, field.h + .021 + i * .002, field.y);
      mesh.material.uniforms.time.value = time;
      mesh.material.uniforms.strength.value = strength;
      for (let j = 0; j < 12 + quality * 12; j++) {
        const phase = (time * .58 + j * .618) % 1;
        const angle = j * 2.399 + time * (1.2 + j % 5 * .115);
        const size = (1 - phase) * WELL_RADIUS;
        const a = new T.Vector3(field.x + Math.cos(angle) * size, field.h + .13 + phase * .58, field.y + Math.sin(angle) * size);
        const b = new T.Vector3(field.x + Math.cos(angle + .087) * Math.max(0, size - .19), a.y + .032,
          field.y + Math.sin(angle + .087) * Math.max(0, size - .19));
        this.stroke(a, b, .013 + .01 * phase, violet, strength * (.32 + phase * .4));
      }
    }
    for (const { id, hp, boost, x, y, h } of players) {
      if (id === local || !hp || boost <= tick) continue;
      const list = this.trails.get(id) ?? [];
      const point = new T.Vector3(x, h + .46, y);
      if (!list.length || (now - list.at(-1)!.at > 25 && point.distanceToSquared(list.at(-1)!.point) > .022)) {
        list.push({ point, at: now });
      }
      this.trails.set(id, list);
    }
    for (const [id, list] of this.trails) {
      while (list.length && now - list[0].at > 255) list.shift();
      if (!list.length) this.trails.delete(id);
      for (let i = 1; i < list.length; i++) {
        const a = list[i - 1].point;
        const b = list[i].point.clone();
        b.y += Math.sin(i * 7.3 + time * 40) * .15;
        const fade = 1 - (now - list[i].at) / 255;
        this.stroke(a, b, .042, cyan, fade);
        if (quality > 0) this.stroke(a, b, .014, ice, fade);
      }
    }
    this.strokes.instanceMatrix.needsUpdate = true;
    if (this.strokes.instanceColor) this.strokes.instanceColor.needsUpdate = true;
  }
}
