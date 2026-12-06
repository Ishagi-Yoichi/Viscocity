import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Block } from '../shared/game.js';
import { blocks, DEPTH, MAX_Y, MIN_X, MIN_Y, railMembers, terrain, tunnelLamps, WIDTH } from '../shared/switchyard.js';
import { shadowTexture } from './model-parts.js';

const unit = new T.BoxGeometry(1, 1, 1);
const floorTile = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const transform = new T.Object3D();
const color = (value: string) => new T.Color(value);
const matte = (value: string) => new T.MeshLambertMaterial({ color: value });
const palette = ['#b85e45', '#687b58', '#597788', '#a27648'];
export const sunDirection = new T.Vector3(-.73, .62, .49).normalize();

type Part = { x: number; h: number; y: number; w: number; height: number; d: number; tint?: string; roll?: number; pitch?: number };
type Surface = 'floor' | 'concrete' | 'metal' | 'wood' | 'hazard';

function generator(seed: number) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}

function texture(kind: Surface) {
  const size = 256;
  const tile = document.createElement('canvas');
  tile.width = tile.height = size;
  const ctx = tile.getContext('2d')!;
  const random = generator(173);
  const base = new T.Color({
    floor: '#7e7972', concrete: '#aaa093', metal: '#909094', wood: '#a78965', hazard: '#bc8c38',
  }[kind]).convertLinearToSRGB();
  const image = ctx.createImageData(size, size);
  const layers = [8, 32, 64].map(width => ({
    width, values: Float32Array.from({ length: width * width }, () => random() - .5),
  }));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let weathering = (random() - .5) * 14;
    for (const [level, { width, values }] of layers.entries()) {
      const u = x / size * width;
      const v = y / size * width;
      const i = Math.floor(u);
      const j = Math.floor(v);
      const a = u - i;
      const b = v - j;
      const right = (i + 1) % width;
      const below = ((j + 1) % width) * width;
      const upper = T.MathUtils.lerp(values[j * width + i], values[j * width + right], a);
      const lower = T.MathUtils.lerp(values[below + i], values[below + right], a);
      weathering += T.MathUtils.lerp(upper, lower, b) * (36 - level * 9);
    }
    const offset = (x + y * size) * 4;
    image.data[offset] = base.r * 255 + weathering;
    image.data[offset + 1] = base.g * 255 + weathering;
    image.data[offset + 2] = base.b * 255 + weathering;
    image.data[offset + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  if (kind === 'floor') {
    ctx.fillStyle = '#302a23ac';
    ctx.fillRect(0, 0, size, 2);
    ctx.fillRect(0, 0, 2, size);
    ctx.fillStyle = '#e3cfaa53';
    ctx.fillRect(3, 3, size - 3, 1);
    ctx.fillRect(3, 3, 1, size - 3);
  }
  if (kind === 'wood' || kind === 'metal') {
    const wood = kind === 'wood';
    for (let at = 0; at < size; at += wood ? 64 : 32) {
      ctx.fillStyle = wood ? '#3b291c88' : '#31363b35';
      ctx.fillRect(at, 0, wood ? 3 : 5, size);
      ctx.fillStyle = '#f8e5ba32';
      ctx.fillRect(at + 5, 0, 2, size);
    }
  }
  if (kind === 'hazard') {
    ctx.fillStyle = '#292721';
    ctx.beginPath();
    for (let x = -size; x <= size; x += size) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x + size / 2, 0);
      ctx.lineTo(x + size * 1.5, size);
      ctx.lineTo(x + size, size);
      ctx.closePath();
    }
    ctx.fill();
  }
  for (let i = 0; i < 420; i++) {
    const x = random() * size;
    const y = random() * size;
    ctx.fillStyle = i % 3 ? '#19161330' : '#fff1cf36';
    ctx.fillRect(x, y, kind === 'wood' || kind === 'metal' ? .5 + random() * 1.5 : 1 + random() * 5,
      (kind === 'wood' ? 65 : kind === 'metal' ? 18 : 3) * random() + .7);
  }
  const map = new T.CanvasTexture(tile);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

function instances(scene: T.Object3D, material: T.Material, parts: Part[], casts = false, shape: T.BufferGeometry = unit) {
  if (!parts.length) return;
  const mesh = new T.InstancedMesh(shape, material, parts.length);
  for (const [index, part] of parts.entries()) {
    transform.position.set(part.x, part.h, part.y);
    transform.rotation.set(part.pitch ?? 0, 0, part.roll ?? 0);
    transform.scale.set(part.w, part.height, part.d);
    transform.updateMatrix();
    mesh.setMatrixAt(index, transform.matrix);
    if (part.tint) mesh.setColorAt(index, color(part.tint));
  }
  mesh.castShadow = casts;
  mesh.receiveShadow = material instanceof T.MeshLambertMaterial || material instanceof T.MeshStandardMaterial;
  scene.add(mesh);
}

function part(block: Block, tint?: string): Part {
  return { x: block.x + block.w / 2, y: block.y + block.d / 2, h: block.h + block.height / 2, w: block.w, d: block.d, height: block.height, tint: tint ?? block.tint };
}

function tiledConcrete(scene: T.Object3D, material: T.Material, pieces: Part[]) {
  const geometry = pieces.map(piece => {
    const box = new T.BoxGeometry(piece.w, piece.height, piece.d).translate(piece.x, piece.h, piece.y);
    const uv = box.getAttribute('uv');
    const point = box.getAttribute('position');
    const normal = box.getAttribute('normal');
    for (let i = 0; i < uv.count; i++) {
      const vertical = Math.abs(normal.getY(i)) < .5;
      const u = Math.abs(normal.getX(i)) > .5 ? point.getZ(i) : point.getX(i);
      const v = vertical ? point.getY(i) : -point.getZ(i);
      uv.setXY(i, u / 2.65, v / 2.65);
    }
    return box;
  });
  const mesh = new T.Mesh(mergeGeometries(geometry)!, material);
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
  for (const piece of geometry) piece.dispose();
}

function sign(scene: T.Object3D, title: string, subtitle: string, x: number, y: number, h: number, angle: number, width: number, cargo = false, accent = '#e3bd66') {
  const plate = document.createElement('canvas');
  plate.width = 512;
  plate.height = 128;
  const ctx = plate.getContext('2d')!;
  if (!cargo) {
    ctx.fillStyle = '#20292d'; ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#b6a57f'; ctx.strokeRect(4, 4, 504, 120);
    ctx.fillStyle = accent; ctx.fillRect(8, 8, 9, 112);
  }
  ctx.fillStyle = cargo ? '#f1e4c5dc' : '#e8e4ce';
  ctx.font = '900 60px system-ui'; ctx.fillText(title, 31, 66, 455);
  ctx.fillStyle = '#c9b785'; ctx.font = '700 20px monospace'; ctx.fillText(subtitle, 34, 103, 442);
  const map = new T.CanvasTexture(plate);
  map.colorSpace = T.SRGBColorSpace;
  const mesh = new T.Mesh(new T.PlaneGeometry(width, width / 4), new T.MeshLambertMaterial({ map, alphaTest: .2 }));
  mesh.position.set(x, h, y);
  mesh.rotation.y = angle;
  scene.add(mesh);
}

export function buildMap(scene: T.Object3D) {
  const floor = texture('floor');
  const concrete = texture('concrete');
  const metal = texture('metal');
  const wood = texture('wood');
  const pavement = new T.MeshStandardMaterial({ map: floor, bumpMap: floor, bumpScale: .045, roughness: .94 });
  const slab = new T.MeshStandardMaterial({ map: concrete, bumpMap: concrete, bumpScale: .024, roughness: .96, color: '#aeaaa0' });
  const slabs = terrain.map(b => ({ ...part(b), h: b.h + b.height / 2 - .004, height: b.height - .008 }));
  tiledConcrete(scene, slab, slabs);
  const paving: T.BufferGeometry[] = [];
  for (const b of terrain) {
    const geometry = new T.PlaneGeometry(b.w, b.d).rotateX(-Math.PI / 2).translate(b.x + b.w / 2, 0, b.y + b.d / 2);
    const uv = geometry.getAttribute('uv');
    const position = geometry.getAttribute('position');
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, position.getX(i) / 2.9, -position.getZ(i) / 2.9);
    }
    paving.push(geometry);
  }
  const pavementMesh = new T.Mesh(mergeGeometries(paving)!, pavement);
  pavementMesh.receiveShadow = true;
  scene.add(pavementMesh);
  for (const tile of paving) tile.dispose();

  const frame: Part[] = [];
  const roof: Part[] = [];
  const glass: Part[] = [];
  const cables: T.BufferGeometry[] = [];
  const ribs: Part[] = [];
  const trim: Part[] = [];
  const crateBands: Part[] = [];
  const studs: Part[] = [];
  const amber: Part[] = [];
  const hazard: Part[] = [];
  const strips: Part[] = [];
  const energyLamps: Part[] = [];
  const lamps: Part[] = [];
  const tunnelFixtures: Part[] = [];
  const lanePaint: Part[] = [];
  const shadow: Part[] = [];
  const materials = {
    concrete: new T.MeshStandardMaterial({ map: concrete, bumpMap: concrete, bumpScale: .045, roughness: .95 }),
    metal: new T.MeshStandardMaterial({ map: metal, color: '#676867', roughness: .82 }),
    cargo: new T.MeshStandardMaterial({ map: metal, bumpMap: metal, bumpScale: .045, roughness: .78 }),
    crate: new T.MeshStandardMaterial({ map: wood, bumpMap: wood, bumpScale: .055, roughness: .87 }),
    energy: new T.MeshBasicMaterial({ color: '#43dfe9', transparent: true, opacity: .20, depthWrite: false }),
    walk: matte('#64656a'),
  };
  const tunnelShell = (box: Block) => box.material === 'concrete' && box.h < 0 && box.w > 30;
  tiledConcrete(scene, slab, blocks.filter(box => !box.surface && tunnelShell(box)).map(box => part(box)));
  let container = 0;
  for (const [style, material] of Object.entries(materials)) {
    instances(scene, material, blocks.filter(item => item.material === style && !item.surface && !tunnelShell(item)).map(item =>
      part(item, style === 'cargo' ? palette[container++ % palette.length] : undefined)), style !== 'energy');
  }
  container = 0;
  for (const b of blocks) {
    if (b.surface) continue;
    const p = part(b);
    if (b.material === 'rail') {
      frame.push(...railMembers(b).map(member => part(member)));
      amber.push({ ...p, h: b.h + b.height, height: .025 });
    }
    if (b.material === 'energy') {
      const alongX = b.w > b.d;
      for (const h of [.06, b.height - .05]) energyLamps.push({ ...p, h: b.h + h, height: .075 });
      for (const x of alongX ? [b.x, b.x + b.w] : [p.x]) {
        for (const y of alongX ? [p.y] : [b.y, b.y + b.d]) frame.push({ ...p, x, y, w: .2, d: .2 });
      }
      for (let h = .22; h < b.height; h += .23) strips.push({ ...p, h: b.h + h, height: .012 });
    }
    if (b.material === 'cargo') {
      const tint = palette[container++ % palette.length];
      for (const x of [b.x + .065, b.x + b.w - .065]) for (const y of [b.y + .065, b.y + b.d - .065]) {
        ribs.push({ ...p, x, y, w: .15, d: .15, tint });
        for (const h of [.10, b.height - .1]) trim.push({ ...p, x, y, h: b.h + h, height: .21, w: .24, d: .24 });
      }
      for (const h of [.12, b.height - .12]) ribs.push({ ...p, h: b.h + h, height: .15, w: p.w + .055, d: p.d + .055, tint });
      const alongX = b.w > b.d;
      const length = alongX ? b.w : b.d;
      const start = alongX ? b.x : b.y;
      const across = alongX ? b.y : b.x;
      const span = alongX ? b.d : b.w;
      for (const side of [across - .012, across + span + .012]) for (let at = start + .26; at < start + length - .18; at += .28) {
        ribs.push({ ...p, x: alongX ? at : side, y: alongX ? side : at, w: alongX ? .095 : .09, d: alongX ? .09 : .095,
          height: b.height - .41, tint });
      }
      const end = start + length + .029;
      for (const offset of [.26, .45, .55, .74]) {
        const at = across + span * offset;
        const rod = { ...p, x: alongX ? end : at, y: alongX ? at : end, w: .047, d: .047, height: b.height - .44, tint: '#77776d' };
        trim.push(rod);
        for (const h of [.38, 1.04, b.height - .37]) trim.push({ ...rod, h: b.h + h, w: .087, d: .087, height: .061 });
      }
      const code = `CX ${String(container + 10).padStart(2, '0')}`;
      if (b.h === 0 && alongX) sign(scene, code, 'SWITCHYARD FREIGHT', b.x + 1.1, b.y + b.d + .065, b.height - .57, 0, 1.55, true);
      else if (b.h === 0) sign(scene, code, 'SWITCHYARD FREIGHT', b.x - .065, b.y + 1.1, b.height - .57, -Math.PI / 2, 1.55, true);
    }
    if (b.material === 'crate') {
      for (const h of [.09, b.height - .08]) crateBands.push({ ...p, h: b.h + h, height: .12, w: p.w + .042, d: p.d + .042 });
      for (const x of [b.x + .08, b.x + b.w - .08]) for (const y of [b.y + .08, b.y + b.d - .08]) {
        crateBands.push({ ...p, x, y, w: .17, d: .17 });
      }
      for (const y of [b.y - .016, b.y + b.d + .016]) {
        crateBands.push({ ...p, y, d: .038, w: Math.hypot(b.w - .35, b.height - .22), height: .105,
          roll: Math.atan2(b.height - .22, b.w - .35) * (y < p.y ? -1 : 1) });
        for (const x of [b.x + .09, b.x + b.w - .09]) for (const h of [.14, b.height - .16]) {
          studs.push({ ...p, x, y: y + Math.sign(y - p.y) * .032, h: b.h + h, w: .034, d: .025, height: .034 });
        }
      }
      if (b.h === 0 && p.x > 15 && p.x < 41) sign(scene, 'FRAGILE', 'TRANSFER STOCK', p.x, b.y + b.d + .045, b.height * .65, 0, .68);
    }
    if (b.material === 'concrete' && b.height > 4) {
      trim.push({ ...p, h: b.height - .08, height: .13 });
      if (b.w < 1 && b.d < 1) {
        for (const h of [.14, .34]) trim.push({ ...p, h, height: .10, w: p.w + .03, d: p.d + .03 });
        hazard.push({ ...p, h: .98, height: .25, w: p.w + .022, d: p.d + .022 });
      }
    }
    if (b.h === 0 && ['concrete', 'metal', 'crate', 'cargo'].includes(b.material)) {
      shadow.push({ ...p, h: .009, w: p.w + 1.18, d: p.d + 1.10, height: 1 });
    }
    if (b.material === 'walk' && b.h === 0) amber.push({ ...p, h: b.height + .008, height: .01, w: .049 });
  }
  for (const y of [16.37, 25.97, 28.52, 35.68]) {
    for (let x = 16.3; x < 40; x += .54) amber.push({ x, y, h: .018, w: .34, d: .12, height: .009, roll: .006 });
  }
  for (const x of [16.1, 40.02]) for (const y of [21.5, 25.7]) {
    hazard.push({ x, y, h: .021, w: .38, d: .74, height: .01 });
  }
  for (const y of [14.24, 29.22]) {
    for (const h of [5.56, 6.88, 7.24]) frame.push({ x: 28, y, h, w: 26.3, d: .20, height: .19 });
    for (let x = 15.1; x < 41.3; x += 1.24) frame.push({ x, y, h: 6.29, w: .088, d: .13, height: 1.49 });
    for (let x = 15.72; x < 41.2; x += 1.24) glass.push({ x, y, h: 6.23, w: 1.15, d: .025, height: 1.16 });
  }
  roof.push({ x: 15.29, y: 23.5, h: 4.92, w: .50, d: 6.2, height: 1.19 },
    { x: 40.68, y: 23.4, h: 4.92, w: .50, d: 7.5, height: 1.19 });
  for (const x of [15.2, 21.6, 28, 34.4, 40.8]) {
    frame.push({ x, y: 21.7, h: 6.73, w: .20, d: 15.4, height: .24 });
    for (const side of [-1, 1]) {
      const pitch = side * .11;
      frame.push({ x, y: 21.71 + side * 3.86, h: 7.58, w: .22, d: 7.84, height: .20, pitch });
      frame.push({ x, y: 21.71 + side * 1.92, h: 7.03, w: .087, d: 4.1, height: .095, pitch: side * -.29 });
    }
    for (const y of [18.3, 25.5]) {
      frame.push({ x, y, h: 6.48, w: .24, d: 2.04, height: .15 });
      lamps.push({ x, y, h: 6.38, w: .17, d: 1.88, height: .062 });
    }
    if (x < 40.8) for (const y of [17.4, 26.12]) {
      const knots = [
        new T.Vector3(x, 6.60, y), new T.Vector3(x + 1.6, 6.14, y - .09),
        new T.Vector3(x + 3.2, 5.96, y), new T.Vector3(x + 4.8, 6.1, y), new T.Vector3(x + 6.4, 6.60, y),
      ];
      cables.push(new T.TubeGeometry(new T.CatmullRomCurve3(knots), 13, .022, 5, false));
    }
  }
  for (const side of [-1, 1]) {
    roof.push({ x: 28, y: 21.71 + side * 3.86, h: 7.71, w: 27.6, d: 7.91, height: .15, pitch: side * .11 });
    for (let i = 0; i < 42; i++) {
      roof.push({ x: 14.55 + i * .655, y: 21.71 + side * 3.86, h: 7.58, w: .086, d: 7.9, height: .065, pitch: side * .11 });
    }
  }
  for (let i = 0; i < 25; i++) {
    const x = MIN_X + (i * 13.7) % WIDTH;
    const height = 2 + (i * 3.6) % 5;
    frame.push({ x, y: i % 2 ? MIN_Y - 6 : MAX_Y + 6, h: height / 2, w: 3.8, d: 4, height });
  }
  for (const lamp of tunnelLamps) {
    tunnelFixtures.push({ ...lamp, w: 1.7, d: .14, height: .065 });
    frame.push({ ...lamp, h: lamp.h + .12, w: 1.87, d: .26, height: .18 });
  }
  const pipes: Part[] = [];
  for (const y of [37.48, 37.78, 41.57]) {
    pipes.push({ x: 29, y, h: -.68, w: .15, d: .15, height: 63, roll: Math.PI / 2 });
    for (let x = -1; x < 61; x += 3.3) frame.push({ x, y, h: -.55, w: .13, d: .28, height: .31 });
  }
  for (const x of [3.6, 10.6, 17.6, 24.6, 31.6, 38.6, 45.6, 52.6, 59.6]) {
    for (const y of [37.022, 41.978]) frame.push({ x, y, h: -1.86, w: .19, d: .052, height: 3.02 });
    frame.push({ x, y: 39.5, h: -.43, w: .23, d: 5, height: .095 });
  }
  instances(scene, matte('#797069'), pipes, false, new T.CylinderGeometry(.5, .5, 1, 8));
  for (const [x, tint] of [[-17, '#508eb8'], [75, '#bd5d48']] as const) {
    for (const y of [4, 9, 21, 29]) lanePaint.push({ x, y, tint, h: .018, w: 3.6, d: .085, height: .014 });
  }
  for (let x = -8; x <= 66; x += 3.2) {
    lanePaint.push({ x, y: -1.25, h: .017, w: 1.28, d: .1, height: .013, tint: '#789aaf' });
    if (x > -2.6 && x < 60.6) lanePaint.push({ x, y: 39.5, h: -3.385, w: 1.18, d: .11, height: .012, tint: '#ad813e' });
  }
  for (const x of [-8, 66]) for (const y of [36.79, 42.19]) hazard.push({
    x, y, h: .84, w: 3.6, d: .32, height: .065,
  });
  const tires: Part[] = [];
  for (const x of [-3.87, -1.76, 59.76, 61.87]) for (const y of [33.57, 35.2]) {
    tires.push({ x, y, h: .39, w: .76, height: .36, d: .76, roll: Math.PI / 2 });
  }
  instances(scene, matte('#2e2c29'), tires, false, new T.CylinderGeometry(.5, .5, 1, 12));
  instances(scene, matte('#54504b'), frame, true);
  instances(scene, materials.metal, roof, true);
  instances(scene, new T.MeshBasicMaterial({ color: '#ffe5bf', transparent: true, opacity: .34, depthWrite: false }), glass);
  scene.add(new T.Mesh(mergeGeometries(cables)!, matte('#3a3532')));
  for (const cable of cables) cable.dispose();
  instances(scene, matte('#c6b7a0'), ribs);
  instances(scene, matte('#4e4c47'), trim);
  instances(scene, new T.MeshLambertMaterial({ map: wood, color: '#8b7359' }), crateBands);
  instances(scene, matte('#92918a'), studs);
  instances(scene, matte('#bf9845'), amber);
  instances(scene, new T.MeshLambertMaterial({ map: texture('hazard') }), hazard);
  instances(scene, new T.MeshBasicMaterial({ color: '#60efff', transparent: true, opacity: .7, depthWrite: false }), strips);
  instances(scene, new T.MeshBasicMaterial({ color: '#b7ffff' }), energyLamps);
  instances(scene, new T.MeshBasicMaterial({ color: '#fff0cc' }), lamps);
  instances(scene, new T.MeshBasicMaterial({ color: '#ffba73' }), tunnelFixtures);
  instances(scene, matte('#ffffff'), lanePaint);
  const fade = (value: number) => T.MathUtils.clamp((1 - Math.abs(value)) * 2.4, 0, 1);
  const shadowMap = shadowTexture((x, y) => fade(x) * fade(y));
  instances(scene, new T.MeshBasicMaterial({ map: shadowMap, transparent: true, opacity: .32, depthWrite: false }), shadow, false, floorTile);
  sign(scene, 'SWITCHYARD', '01 / CENTRAL FREIGHT EXCHANGE', 15 - .011, 18.1, 4.3, -Math.PI / 2, 5.5);
  sign(scene, 'LOADING', '02 / CARGO TRANSFER', 18.1, 29.52, 3.45, 0, 4.3);
  sign(scene, 'NORTH YARD', 'OVERLOOKS / CATWALK', 28.5, 6 - .061, 2.58, Math.PI, 4.5, false, '#7ba9cf');
  sign(scene, 'BLUE SPAWN', 'NORTH / MID / SOUTH', -13.011, 6.25, 2.8, -Math.PI / 2, 5.3, false, '#6bbbe9');
  sign(scene, 'RED SPAWN', 'NORTH / MID / SOUTH', 71.011, 6.25, 2.8, Math.PI / 2, 5.3, false, '#e67d6f');
  for (const x of [-7.75, 65.75]) sign(scene, 'TUNNEL ACCESS', 'MAINTENANCE / OPPOSITE FLANK', x, 36.643, .53, Math.PI, 2.1);
  for (const x of [1.5, 28.5, 56.5]) sign(scene, 'MAINTENANCE', 'WEST STAIR / EAST STAIR', x, 41.985, -1.32, Math.PI, 3.9);
  sign(scene, 'STORAGE', 'WAREHOUSE / LEVEL 01', 21.7, 18.829, 1.85, 0, 2.1);
  sign(scene, 'OFFICE', 'WAREHOUSE / LEVEL 01', 36.3, 18.829, 1.85, 0, 2.1);
  sign(scene, 'CATWALK BRIDGE', 'WAREHOUSE 2F / NORTH YARD', 27.54, 14.055, 5.16, Math.PI, 4.8, false, '#7ba9cf');
}

export class WarehouseAtmosphere {
  private beams = new T.Group();
  private dust: T.Points;
  private beamMaterial = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    uniforms: { strength: { value: .1 } },
    vertexShader: `
      varying vec2 st;
      void main() {
        st = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: `
      uniform float strength;
      varying vec2 st;
      void main() {
        float edge = sin(st.x * 3.14159);
        float fade = smoothstep(0., .065, st.y) * (1. - smoothstep(.25, 1., st.y));
        gl_FragColor = vec4(1., .66, .32, edge * edge * fade * strength);
      }
    `,
  });

  constructor(scene: T.Object3D) {
    const direction = sunDirection.clone().negate();
    for (const x of [17.4, 19.9, 22.4, 27.4, 31.1, 34.8, 38.5]) {
      const origin = new T.Vector3(x, 6.65, 28.98);
      const length = (origin.y + .15) / -direction.y;
      const end = origin.clone().addScaledVector(direction, length);
      for (const angle of [0, Math.PI / 3, 2 * Math.PI / 3]) {
        const axis = new T.Vector3(1, 0, 0).applyAxisAngle(direction, angle);
        const a = origin.clone().addScaledVector(axis, -.48);
        const b = origin.clone().addScaledVector(axis, .48);
        const c = end.clone().addScaledVector(axis, -.83);
        const d = end.clone().addScaledVector(axis, .83);
        const geometry = new T.BufferGeometry();
        geometry.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...c, ...d], 3));
        geometry.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2));
        geometry.setIndex([0, 1, 2, 2, 1, 3]);
        this.beams.add(new T.Mesh(geometry, this.beamMaterial));
      }
    }
    const random = generator(53);
    const puffs = new T.BufferGeometry();
    puffs.setAttribute('position', new T.Float32BufferAttribute(
      Array.from({ length: 125 }, () => [17 + random() * 22, .25 + random() * 6.7, 15.2 + random() * 13.3]).flat(), 3,
    ));
    const dustMap = shadowTexture((x, y) => Math.max(0, 1 - Math.hypot(x, y)) ** 1.2, 255);
    this.dust = new T.Points(puffs, new T.PointsMaterial({
      color: '#ffe3b1', map: dustMap, size: .041, transparent: true, opacity: .51, depthWrite: false,
    }));
    scene.add(this.beams, this.dust);
  }

  setQuality(quality: number) {
    this.beams.visible = quality > 0;
    this.beamMaterial.uniforms.strength.value = quality === 2 ? .13 : .085;
    this.dust.visible = quality === 2;
  }

  pose(now: number) {
    if (this.dust.visible) this.dust.position.set(Math.sin(now * .00028) * .46, Math.sin(now * .00056) * .14, Math.cos(now * .00031) * .35);
  }
}

export const skyHorizon = '#bda58a';

export function buildSky(scene: T.Object3D, horizonColor = skyHorizon, zenithColor = '#6b8291') {
  const dome = new T.SphereGeometry(1500, 40, 24);
  const points = dome.getAttribute('position');
  const shades = new Float32Array(points.count * 3);
  const horizon = color(horizonColor);
  const zenith = color(zenithColor);
  const shade = new T.Color();
  for (let i = 0; i < points.count; i++) {
    shade.copy(horizon).lerp(zenith, Math.min(1, Math.max(0, points.getY(i) / 580)));
    shades.set([shade.r, shade.g, shade.b], i * 3);
  }
  dome.setAttribute('color', new T.BufferAttribute(shades, 3));
  const sky = new T.Mesh(dome, new T.MeshBasicMaterial({ side: T.BackSide, vertexColors: true, fog: false, depthWrite: false }));
  sky.position.set(MIN_X + WIDTH / 2, 0, MIN_Y + DEPTH / 2);
  sky.renderOrder = -1;
  scene.add(sky);
  return sky;
}
