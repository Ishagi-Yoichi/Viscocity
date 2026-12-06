import * as T from 'three';
import { blocks, DEPTH, EYE, heading, WIDTH, type Block, type Effect, type Fighter, type Point, type Telegraph } from '../shared/game.js';
import { Carbine } from './carbine.js';
import { Operator } from './operator.js';
import { shadowTexture } from './model-parts.js';

const unit = new T.BoxGeometry(1, 1, 1);
const color = (value: string) => new T.Color(value);
const matte = (value: string) => new T.MeshLambertMaterial({ color: value });
const geometry = new T.Object3D();
const maxEffects = 40;
type Part = { x: number; h: number; y: number; w: number; height: number; d: number; tint?: string };
type EffectSlot = { mesh: T.Line; material: T.LineBasicMaterial; expires: number; duration: number; tracer?: { start: Point; end: Point } };

function texture(kind: 'floor' | 'concrete' | 'metal' | 'wood'): T.CanvasTexture {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 128;
  const ctx = tile.getContext('2d')!;
  ctx.fillStyle = kind === 'floor' ? '#687078' : kind === 'concrete' ? '#b6b7ad' : kind === 'metal' ? '#a4aab0' : '#b6a891';
  ctx.fillRect(0, 0, 128, 128);
  let seed = 173;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = i % 2 ? '#10191e18' : '#f4eadb17';
    ctx.fillRect(random() * 128, random() * 128, random() * (kind === 'wood' ? 26 : 4) + 1, random() * 2 + .5);
  }
  if (kind === 'floor' || kind === 'concrete') {
    ctx.fillStyle = '#2c373f59';
    ctx.fillRect(0, 0, 128, 2);
    ctx.fillRect(0, 0, 2, 128);
    ctx.fillStyle = '#f7f1cf37';
    ctx.fillRect(3, 3, 125, 1);
  }
  if (kind === 'wood') for (const y of [2, 43, 85]) {
    ctx.fillStyle = '#3928188c'; ctx.fillRect(0, y, 128, 2);
  }
  if (kind === 'metal') for (let x = 0; x < 128; x += 16) {
    ctx.fillStyle = '#0d141b34'; ctx.fillRect(x, 0, 3, 128);
    ctx.fillStyle = '#f1f6ea44'; ctx.fillRect(x + 4, 0, 2, 128);
  }
  const map = new T.CanvasTexture(tile);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  return map;
}

function instances(scene: T.Scene, material: T.Material, parts: Part[], tinted = true) {
  if (!parts.length) return;
  const mesh = new T.InstancedMesh(unit, material, parts.length);
  parts.forEach((part, index) => {
    geometry.position.set(part.x, part.h, part.y);
    geometry.scale.set(part.w, part.height, part.d);
    geometry.updateMatrix();
    mesh.setMatrixAt(index, geometry.matrix);
    if (tinted && part.tint) mesh.setColorAt(index, color(part.tint));
  });
  mesh.computeBoundingSphere();
  scene.add(mesh);
}

function part(block: Block, tint?: string): Part {
  return { x: block.x + block.w / 2, y: block.y + block.d / 2, h: block.h + block.height / 2, w: block.w, d: block.d, height: block.height, tint };
}

function sign(scene: T.Scene, text: string, subtitle: string, x: number, y: number, h: number, angle: number, width: number) {
  const plate = document.createElement('canvas');
  plate.width = 512;
  plate.height = 128;
  const ctx = plate.getContext('2d')!;
  ctx.fillStyle = '#18252a'; ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#e3bd66'; ctx.fillRect(0, 0, 12, 128);
  ctx.fillStyle = '#e8e4ce'; ctx.font = '900 52px system-ui'; ctx.fillText(text, 29, 65);
  ctx.fillStyle = '#c9b785'; ctx.font = '700 18px monospace'; ctx.fillText(subtitle, 32, 98);
  const map = new T.CanvasTexture(plate);
  map.colorSpace = T.SRGBColorSpace;
  const mesh = new T.Mesh(new T.PlaneGeometry(width, width / 4), new T.MeshBasicMaterial({ map }));
  mesh.position.set(x, h, y);
  mesh.rotation.y = angle;
  scene.add(mesh);
}

function buildMap(scene: T.Scene) {
  const floor = texture('floor');
  floor.repeat.set(16, 11);
  floor.anisotropy = 4;
  const concrete = texture('concrete');
  const metal = texture('metal');
  const wood = texture('wood');
  const floorMesh = new T.Mesh(new T.PlaneGeometry(WIDTH, DEPTH), new T.MeshLambertMaterial({ map: floor }));
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.set(WIDTH / 2, -.01, DEPTH / 2);
  scene.add(floorMesh);

  const frame: Part[] = [];
  const trim: Part[] = [];
  const amber: Part[] = [];
  const strips: Part[] = [];
  const bright: Part[] = [];
  const shadow: Part[] = [];
  const palette = ['#a24e40', '#4c7a72', '#526b83', '#a18746'];
  const materials = {
    concrete: new T.MeshStandardMaterial({ map: concrete, bumpMap: concrete, bumpScale: .035, roughness: .95 }),
    metal: new T.MeshStandardMaterial({ map: metal, roughness: .78, color: '#647985' }),
    cargo: new T.MeshStandardMaterial({ map: metal, roughness: .76 }),
    crate: new T.MeshStandardMaterial({ map: wood, roughness: .91, color: '#af915f' }),
    energy: new T.MeshBasicMaterial({ color: '#43dfe9', transparent: true, opacity: .19, depthWrite: false }),
    walk: matte('#616b6d'),
    rail: matte('#c8a555'),
  };
  for (const [style, material] of Object.entries(materials)) {
    let index = 0;
    instances(scene, material, blocks.filter(item => item.material === style && style !== 'rail').map(item =>
      part(item, style === 'cargo' ? palette[index++ % palette.length] : undefined)), style !== 'energy');
  }
  for (const b of blocks) {
    const p = part(b);
    if (b.material === 'rail') {
      amber.push({ ...p, h: b.h + b.height, height: .09 });
      for (let x = b.x; x <= b.x + b.w; x += 1.6) frame.push({ ...p, x, w: .09, d: .12 });
    }
    if (b.material === 'energy') {
      const alongX = b.w > b.d;
      for (const h of [.06, b.height - .05]) bright.push({ ...p, h: b.h + h, height: .075 });
      for (const x of alongX ? [b.x, b.x + b.w] : [p.x]) {
        for (const y of alongX ? [p.y] : [b.y, b.y + b.d]) frame.push({ ...p, x, y, w: .2, d: .2 });
      }
      for (let h = .22; h < b.height; h += .23) strips.push({ ...p, h: b.h + h, height: .012 });
    }
    if (b.material === 'cargo') {
      for (const x of [b.x + .07, b.x + b.w - .07]) for (const y of [b.y + .07, b.y + b.d - .07]) {
        trim.push({ ...p, x, y, w: .13, d: .13 });
      }
      for (const h of [.09, b.height - .09]) trim.push({ ...p, h, height: .1, w: p.w + .05, d: p.d + .05 });
      for (const edge of [b.x - .006, b.x + b.w + .006]) for (let y = b.y + .28; y < b.y + b.d; y += .34) {
        frame.push({ ...p, x: edge, y, w: .065, d: .055, height: b.height - .36 });
      }
      for (const edge of [b.y - .006, b.y + b.d + .006]) for (let x = b.x + .28; x < b.x + b.w; x += .34) {
        frame.push({ ...p, x, y: edge, d: .065, w: .055, height: b.height - .36 });
      }
    }
    if (b.material === 'crate') {
      for (const h of [.14, b.height - .12]) trim.push({ ...p, h, height: .12, w: p.w + .035, d: p.d + .035 });
    }
    if (b.material === 'concrete' && b.height > 4) {
      trim.push({ ...p, h: b.height - .08, height: .13 });
      if (b.w > 3) trim.push({ ...p, h: .35, height: .1, d: b.d + .015 });
    }
    if (b.h === 0 && ['concrete', 'crate', 'cargo'].includes(b.material)) {
      const drift = Math.min(.65, b.height * .17);
      shadow.push({ ...p, x: p.x + drift * .45, y: p.y - drift * .3, h: .011, w: p.w + drift + .45, d: p.d + drift + .43 });
    }
    if (b.material === 'walk' && b.h === 0) amber.push({ ...p, h: b.height + .006, height: .012, w: .045 });
  }
  for (const y of [15.15, 28.55]) for (let x = 21; x < 34; x += .55) {
    amber.push({ x, y, h: .017, w: .3, d: .38, height: .013 });
  }
  for (const x of [15.7, 40.3]) for (const y of [21.5, 25.7]) {
    amber.push({ x, y, h: 1.35, w: .055, d: .13, height: 2.7 });
  }
  for (const x of [18, 28, 38]) {
    frame.push({ x, y: 21.7, h: 6.1, w: .19, d: 15, height: .23 });
    bright.push({ x, y: 20.2, h: 5.96, w: .15, d: 2.8, height: .08 });
    if (x !== 28) {
      frame.push({ x, y: 14.25, h: 5.78, w: .29, d: .29, height: .59 });
      frame.push({ x, y: 29.18, h: 5.16, w: .3, d: .31, height: 1.75 });
    }
  }
  for (const y of [14.24, 29.22]) {
    frame.push({ x: 28, y, h: 6.14, w: 25, d: .22, height: .26 });
    for (const x of [15.45, 40.62]) frame.push({ x, y, h: 5.65, w: .38, d: .37, height: 1.24 });
  }
  for (let i = 0; i < 25; i++) {
    const x = (i * 13.7) % 64 - 3;
    const height = 2 + (i * 3.6) % 5;
    frame.push({ x, y: i % 2 ? -7 : 46, h: height / 2, w: 3.8, d: 4, height });
  }
  instances(scene, matte('#3a4b51'), frame);
  instances(scene, matte('#4d5858'), trim);
  instances(scene, matte('#c59d4d'), amber);
  instances(scene, new T.MeshBasicMaterial({ color: '#60efff', transparent: true, opacity: .7 }), strips);
  instances(scene, new T.MeshBasicMaterial({ color: '#bef5e7' }), bright);
  const fade = (value: number) => Math.min(1, Math.max(0, (1 - Math.abs(value)) * 3));
  const shadowMap = shadowTexture((x, y) => fade(x) * fade(y));
  const floorShadows = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ map: shadowMap, transparent: true, opacity: .37, depthWrite: false }), shadow.length);
  shadow.forEach((piece, index) => {
    geometry.position.set(piece.x, piece.h, piece.y);
    geometry.scale.set(piece.w, 1, piece.d);
    geometry.updateMatrix();
    floorShadows.setMatrixAt(index, geometry.matrix);
  });
  scene.add(floorShadows);
  sign(scene, 'SWITCHYARD', '01 / CENTRAL FREIGHT EXCHANGE', 15 - .011, 23.5, 4.3, -Math.PI / 2, 5.7);
  sign(scene, 'LOADING', '02 / CARGO TRANSFER', 24.8, 29.54, 3.8, 0, 5);
  sign(scene, 'SERVICE', '03 / NORTH GALLERY', 28.5, 6 - .061, 2.58, Math.PI, 4.2);
  sign(scene, 'DOCK 04', 'EAST CONTAINERS', 58 - .011, 19.5, 4.2, -Math.PI / 2, 5.2);
}

function buildSky(scene: T.Scene) {
  const dome = new T.SphereGeometry(78, 24, 16);
  const points = dome.getAttribute('position');
  const shades = new Float32Array(points.count * 3);
  const horizon = color('#b4b4a3');
  const zenith = color('#526b75');
  const shade = new T.Color();
  for (let i = 0; i < points.count; i++) {
    shade.copy(horizon).lerp(zenith, Math.min(1, Math.max(0, points.getY(i) / 53)));
    shades.set([shade.r, shade.g, shade.b], i * 3);
  }
  dome.setAttribute('color', new T.BufferAttribute(shades, 3));
  const sky = new T.Mesh(dome, new T.MeshBasicMaterial({ side: T.BackSide, vertexColors: true, fog: false, depthWrite: false }));
  sky.position.set(WIDTH / 2, 0, DEPTH / 2);
  sky.renderOrder = -1;
  scene.add(sky);
}

export class Renderer {
  readonly output: T.WebGLRenderer;
  private scene = new T.Scene();
  private weaponScene = new T.Scene();
  private camera = new T.PerspectiveCamera(67, 1, .055, 122);
  private gunCamera = new T.PerspectiveCamera(62, 1, .03, 8);
  private weapon: Carbine;
  private flashLight = new T.PointLight('#ffbc70', 0, 4, 1.6);
  private actors = new Map<string, Operator>();
  private effects: EffectSlot[] = [];
  private rings: T.Mesh<T.RingGeometry, T.MeshBasicMaterial>[] = [];
  private recoilAt = -1000;
  private last = 0;
  private cameraHeight?: number;
  private quality = 1;
  private muzzlePoint = new T.Vector3();

  constructor(private canvas: HTMLCanvasElement) {
    this.output = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
    this.output.autoClear = false;
    this.output.outputColorSpace = T.SRGBColorSpace;
    this.output.toneMapping = T.ACESFilmicToneMapping;
    this.output.toneMappingExposure = 1.22;
    this.scene.background = color('#8a9c97');
    this.scene.fog = new T.FogExp2('#8a9c97', .022);
    this.scene.add(new T.HemisphereLight('#d1e5ee', '#766b61', 1.82), this.flashLight);
    const sun = new T.DirectionalLight('#ffe0ab', 2.45);
    sun.position.set(-16, 29, 12);
    const rim = new T.DirectionalLight('#c3e6fb', .9);
    rim.position.set(22, 12, -23);
    this.scene.add(sun, rim);
    buildSky(this.scene);
    buildMap(this.scene);
    this.weaponScene.add(new T.HemisphereLight('#e8efe1', '#627485', 2.35));
    const key = new T.DirectionalLight('#fff0c8', 2.2);
    key.position.set(-3, 5, -2);
    const fill = new T.DirectionalLight('#b4d4e7', .73);
    fill.position.set(4, 1, 3);
    this.weaponScene.add(key, fill);
    this.weapon = new Carbine(this.weaponScene);
    for (let i = 0; i < maxEffects; i++) {
      const lineGeometry = new T.BufferGeometry();
      lineGeometry.setAttribute('position', new T.BufferAttribute(new Float32Array(24), 3));
      const material = new T.LineBasicMaterial({ transparent: true, depthWrite: false });
      const mesh = new T.Line(lineGeometry, material);
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.scene.add(mesh);
      this.effects.push({ mesh, material, expires: 0, duration: 1 });
    }
    for (let i = 0; i < 15; i++) {
      const ring = new T.Mesh(new T.RingGeometry(.86, 1, 32, 1, 0, Math.PI * 1.65),
        new T.MeshBasicMaterial({ color: '#c0a1ff', transparent: true, opacity: .75, side: T.DoubleSide, depthWrite: false }));
      ring.visible = false;
      this.scene.add(ring);
      this.rings.push(ring);
    }
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
  }

  setQuality(quality: number) { this.quality = quality; this.resize(); }

  private resize() {
    const cap = this.quality === 0 ? .75 : this.quality === 1 ? 1 : 1.5;
    const limit = Math.sqrt(2_450_000 / Math.max(1, this.canvas.clientWidth * this.canvas.clientHeight));
    this.output.setPixelRatio(Math.min(devicePixelRatio, cap, limit));
    const width = Math.max(1, this.canvas.clientWidth);
    const height = Math.max(1, this.canvas.clientHeight);
    this.output.setSize(width, height, false);
    this.camera.aspect = this.gunCamera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.gunCamera.updateProjectionMatrix();
  }

  fire(now: number) { this.recoilAt = now; }
  reset() {
    this.cameraHeight = undefined;
    for (const item of this.effects) item.expires = 0;
    this.recoilAt = -1000;
  }

  private line(start: Point, end: Point, tint: string, now: number, duration: number, variant?: 'arc' | 'tracer') {
    const slot = this.effects.find(item => item.expires <= now);
    if (!slot) return;
    const attr = slot.mesh.geometry.getAttribute('position');
    const count = variant === 'arc' ? 8 : 2;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const wobble = variant === 'arc' ? Math.sin(t * Math.PI) * .36 * (i % 2 ? -1 : 1) : 0;
      attr.setXYZ(i, T.MathUtils.lerp(start.x, end.x, t) + wobble, T.MathUtils.lerp(start.h, end.h, t) + wobble,
        T.MathUtils.lerp(start.y, end.y, t) - wobble);
    }
    attr.needsUpdate = true;
    slot.mesh.geometry.setDrawRange(0, count);
    slot.material.color.set(tint);
    slot.duration = duration;
    slot.expires = now + duration;
    slot.tracer = variant === 'tracer' ? { start, end } : undefined;
  }

  accept(effect: Effect, players: Fighter[], local: string, now: number) {
    if (effect.kind === 'shot' && effect.end) {
      let origin = effect;
      if (effect.owner === local && this.cameraHeight !== undefined) {
        this.weapon.muzzle.getWorldPosition(this.muzzlePoint);
        const distance = this.muzzlePoint.length();
        this.muzzlePoint.project(this.gunCamera).unproject(this.camera)
          .sub(this.camera.position).normalize().multiplyScalar(distance).add(this.camera.position);
        origin = { ...effect, x: this.muzzlePoint.x, h: this.muzzlePoint.y, y: this.muzzlePoint.z };
      }
      this.line(origin, effect.end, '#ffe8ac', now, 78, 'tracer');
    }
    if ((effect.kind === 'arc' || effect.kind === 'arcTell' || effect.kind === 'dash') && effect.end) {
      const tint = effect.kind === 'dash' && players.find(player => player.id === effect.owner)?.hero === 'rift' ? '#c9a5ff' : '#ffdf66';
      const a = effect.kind === 'dash' ? { ...effect, h: effect.h + .9 } : effect;
      const b = effect.kind === 'dash' ? { ...effect.end, h: effect.end.h + .9 } : effect.end;
      this.line(a, b, tint, now, effect.kind === 'arc' ? 180 : 240, 'arc');
      const target = players.find(player => player.id === effect.target);
      if (effect.chain && target) this.line({ ...target, h: target.h + 1.1 }, effect.chain, tint, now, 180, 'arc');
    }
    if (effect.kind === 'hit' || effect.kind === 'elim') for (let i = 0; i < (effect.kind === 'elim' ? 7 : 3); i++) {
      const angle = i * 2.4 + effect.at;
      this.line(effect, { x: effect.x + Math.cos(angle) * .54, y: effect.y + Math.sin(angle) * .54, h: effect.h + .28 + .15 * i },
        effect.kind === 'elim' ? '#ff8f64' : '#fff1be', now, 125);
    }
    if ((effect.kind === 'hit' || effect.kind === 'elim') && effect.target) {
      this.actors.get(effect.target)?.hit(now, effect.kind === 'elim');
    }
  }

  draw(now: number, players: Fighter[], tells: Telegraph[], localId: string, pov: (Point & { aim: number; pitch: number }) | undefined,
    moving: number, sprint: boolean, reload: number, visibleGun: boolean) {
    const dt = Math.min(50, now - this.last);
    this.last = now;
    if (pov) {
      const height = pov.h + EYE;
      this.cameraHeight = this.cameraHeight === undefined || Math.abs(height - this.cameraHeight) > .95 ? height
        : T.MathUtils.lerp(this.cameraHeight, height, Math.min(1, dt / 57));
      this.camera.position.set(pov.x, this.cameraHeight, pov.y);
      const direction = heading(pov.aim, pov.pitch);
      this.camera.lookAt(pov.x + direction.x, this.cameraHeight + direction.h, pov.y + direction.y);
    } else {
      const orbit = Math.sin(now * .00018);
      this.camera.position.set(8.8 + orbit * 1.3, 4.7 + orbit * .5, 33.2 + orbit * .65);
      this.camera.lookAt(33, 1.85, 20.5);
      this.cameraHeight = undefined;
    }
    const living = new Set<string>();
    for (const player of players) {
      if (player.id === localId) continue;
      let model = this.actors.get(player.id);
      if (!player.hp && !model?.collapseVisible(now)) continue;
      const role = player.dummy ? 'sentinel' : player.hero;
      if (!model || model.role !== role) {
        model?.dispose();
        model = new Operator(this.scene, role);
        this.actors.set(player.id, model);
      }
      living.add(player.id);
      model.pose(player, now, dt);
    }
    for (const [id, model] of this.actors) if (!living.has(id)) {
      model.hide();
      if (this.actors.size > 12) { model.dispose(); this.actors.delete(id); }
    }
    for (const item of this.effects) {
      item.mesh.visible = item.expires > now;
      if (!item.mesh.visible) continue;
      const life = (item.expires - now) / item.duration;
      item.material.opacity = Math.min(1, life * 1.8);
      if (item.tracer) {
        const { start, end } = item.tracer;
        const head = Math.min(1, (1 - life) * 1.85 + .34);
        const attribute = item.mesh.geometry.getAttribute('position');
        for (const [index, t] of [Math.max(0, head - .38), head].entries()) {
          attribute.setXYZ(index, T.MathUtils.lerp(start.x, end.x, t), T.MathUtils.lerp(start.h, end.h, t), T.MathUtils.lerp(start.y, end.y, t));
        }
        attribute.needsUpdate = true;
      }
    }
    let index = 0;
    for (const tell of tells) {
      if (tell.kind === 'arcTell') continue;
      const p = tell.end ?? tell;
      const count = tell.kind === 'well' ? 3 : 1;
      for (let j = 0; j < count && index < this.rings.length; j++) {
        const ring = this.rings[index++];
        ring.visible = true;
        ring.position.set(p.x, p.h + (tell.kind === 'phase' ? .065 : j * .32), p.y);
        ring.rotation.set(-Math.PI / 2 + (j % 2) * .8, 0, now * .006 + j * 1.4);
        ring.scale.setScalar(tell.kind === 'phase' ? .72 : 1.05 + j * 1.53);
      }
    }
    for (; index < this.rings.length; index++) this.rings[index].visible = false;
    const age = now - this.recoilAt;
    this.flashLight.intensity = visibleGun && age < 54 ? 10 * (1 - age / 54) : 0;
    if (pov) this.flashLight.position.set(pov.x + Math.cos(pov.aim) * .5, pov.h + 1.5, pov.y + Math.sin(pov.aim) * .5);
    this.output.clear();
    this.output.render(this.scene, this.camera);
    if (visibleGun) {
      this.weapon.pose(now, dt, age, moving, sprint, reload, this.gunCamera.aspect);
      this.output.clearDepth();
      this.output.render(this.weaponScene, this.gunCamera);
    }
  }
}
