import * as T from 'three';
import { avenue, boundaries, buildings, depth, minX, minY, overpass, skywalk, streetCover, width } from '../shared/neon-ward.js';
import { railMembers } from '../shared/switchyard.js';

const cyan = '#51e9ff';
const pink = '#ff62c7';
const amber = '#ffbb70';

function random(seed: number) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}

function pavement() {
  const canvas = document.createElement('canvas');
  canvas.width = 1284;
  canvas.height = 744;
  const ctx = canvas.getContext('2d')!;
  const roll = random(842);
  const x = (world: number) => (world - minX) * 12;
  const y = (world: number) => (world - minY) * 12;
  ctx.fillStyle = '#353443'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (const [north, south] of [[avenue.north, avenue.south], [1.4, 7.5], [28.8, 35]]) {
    ctx.fillStyle = '#232635'; ctx.fillRect(0, y(north), canvas.width, (south - north) * 12);
    ctx.fillStyle = '#5b5969';
    ctx.fillRect(0, y(north), canvas.width, 3);
    ctx.fillRect(0, y(south) - 3, canvas.width, 3);
  }
  for (let n = 0; n < 19500; n++) {
    ctx.fillStyle = n % 3 ? '#8593b027' : '#03051c44';
    ctx.fillRect(roll() * canvas.width, roll() * canvas.height, 1 + roll() * 4, 1 + roll());
  }
  for (const [wx, wy, shade] of [[12.4, 17, pink], [24.3, 16, cyan], [38, 17, pink], [35, 31.2, cyan], [52, 24, pink], [2, 34, amber], [66, 15.8, cyan], [21, 36, pink]] as const) {
    const rad = ctx.createRadialGradient(0, 0, 1, 0, 0, 56);
    rad.addColorStop(0, `${shade}75`);
    rad.addColorStop(.4, `${shade}37`);
    rad.addColorStop(1, `${shade}00`);
    ctx.save();
    ctx.translate(x(wx), y(wy));
    ctx.scale(.94, 1.8);
    ctx.fillStyle = rad;
    ctx.fillRect(-56, -56, 112, 112);
    ctx.restore();
  }
  ctx.fillStyle = '#b9a577';
  for (let wx = -21; wx < 83; wx += 5) ctx.fillRect(x(wx), y(22.55), 31, 2);
  ctx.fillStyle = '#9898af';
  for (const wx of [-16, 15.9, 34.3, 73.9]) {
    for (let wy = 16.7; wy < 28.2; wy += 1.25) ctx.fillRect(x(wx), y(wy), 26, 5);
  }
  ctx.fillStyle = '#16192c';
  for (let wx = -18; wx < 83; wx += 8.5) {
    for (const wy of [16.45, 28.45, 4.3]) {
      ctx.fillRect(x(wx), y(wy), 14, 8);
      ctx.fillStyle = '#555365';
      for (let j = 0; j < 5; j++) ctx.fillRect(x(wx) + j * 3, y(wy), 1, 8);
      ctx.fillStyle = '#16192c';
    }
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function sign(title: string, subtitle: string, shade: string, width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createLinearGradient(0, 0, 768, 256);
  gradient.addColorStop(0, '#080e25'); gradient.addColorStop(1, `${shade}54`);
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 768, 256);
  ctx.lineWidth = 8;
  ctx.strokeStyle = shade;
  ctx.strokeRect(8, 8, 752, 240);
  for (let row = 16; row < 246; row += 8) {
    ctx.fillStyle = '#13102578'; ctx.fillRect(16, row, 736, 2);
  }
  ctx.fillStyle = shade;
  ctx.font = '900 100px Arial';
  ctx.shadowColor = shade; ctx.shadowBlur = 27;
  ctx.fillText(title, 38, 126, 690);
  ctx.shadowBlur = 0;
  ctx.font = 'bold 34px Consolas, monospace';
  ctx.fillStyle = '#e8eeff'; ctx.fillText(subtitle, 42, 195, 680);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return new T.Mesh(new T.PlaneGeometry(width, height), new T.MeshBasicMaterial({ map: texture, color: '#fffafa', toneMapped: false, side: T.DoubleSide }));
}

export function buildDistrict(scene: T.Group) {
  const roll = random(707);
  type Part = { at: T.Matrix4; color: T.Color };
  const solids: Part[] = [];
  const lights: Part[] = [];
  const transform = new T.Object3D();
  function box(x: number, h: number, y: number, w: number, height: number, d: number, shade: string, emissive = false, twist = 0) {
    transform.position.set(x, h + height / 2, y);
    transform.scale.set(w, height, d);
    transform.rotation.set(0, twist, 0);
    transform.updateMatrix();
    (emissive ? lights : solids).push({ at: transform.matrix.clone(), color: new T.Color(shade) });
  }
  const shape = new T.BoxGeometry();
  function addInstances(parts: Part[], material: T.Material, shadow: boolean) {
    const mesh = new T.InstancedMesh(shape, material, parts.length);
    parts.forEach(({ at, color }, i) => { mesh.setMatrixAt(i, at); mesh.setColorAt(i, color); });
    mesh.castShadow = mesh.receiveShadow = shadow;
    scene.add(mesh);
  }

  const floor = new T.Mesh(new T.PlaneGeometry(width, depth).rotateX(-Math.PI / 2),
    new T.MeshStandardMaterial({ map: pavement(), roughness: .59, metalness: .18 }));
  floor.position.set(minX + width / 2, 0, minY + depth / 2);
  floor.receiveShadow = true;
  scene.add(floor);

  const facades = ['#36374e', '#464756', '#303747', '#3b304d'];
  function tower(x: number, y: number, w: number, d: number, height: number, index: number, skyline = false) {
    const mx = x + w / 2;
    const my = y + d / 2;
    const accent = [cyan, pink, '#a48eff', amber][index % 4];
    box(mx, 0, my, w, height, d, facades[index % facades.length]);
    box(mx, height, my, w * .98, .32, d * .98, '#20263b');
    box(mx, height + .28, my, w * .54, 1 + roll() * 1.6, d * .68, '#343445');
    if (index % 2 === 0) {
      box(mx + 1.6, height + 1.2, my, .12, 2.8, .12, '#62657d');
      box(mx + 1.6, height + 4, my, .15, .13, .15, pink, true);
    }
    const panelDepth = d + .055;
    const step = skyline ? 3.1 : 1.9;
    for (let wx = x + .78; wx < x + w - .42; wx += step) {
      const trim = index % 2 === 0 ? '#1b2138' : '#656374';
      box(wx - .38, .4, my, .17, height - .5, d + .11, trim);
      for (let level = skyline ? 4 : 3.48; level < height - .6; level += skyline ? 2.7 : 1.96) {
        for (const wy of [my - panelDepth / 2, my + panelDepth / 2]) {
          const lit = roll() > (skyline ? .58 : .32);
          box(wx + .22, level, wy, step * .57, .7, .065, lit ? (roll() < .37 ? accent : '#99b4da') : '#141827', lit);
        }
      }
    }
    for (let wy = y + 1.2; wy < y + d - .65; wy += step) for (let level = 3.4; level < height - .6; level += 2.05) {
      const lit = roll() > .49;
      for (const wx of [x - .03, x + w + .03]) box(wx, level, wy, .065, .63, 1.04, lit ? accent : '#131925', lit);
    }
    if (skyline) return;
    for (const wy of [y - .075, y + d + .075]) {
      box(mx, 2.46, wy, w - .24, .31, .29, '#171d30');
      box(mx, 2.49, wy + (wy > my ? .17 : -.17), w - .42, .068, .055, accent, true);
      for (let wx = x + 1.5; wx < x + w - .75; wx += 4.4) {
        box(wx, .12, wy, 1.98, 2.12, .12, '#161e30');
        box(wx, 1.96, wy + (wy > my ? .071 : -.071), 1.84, .1, .055, accent, true);
        for (let level = .32; level < 1.9; level += .29) box(wx, level, wy + (wy > my ? .07 : -.07), 1.75, .035, .085, '#4a5064');
      }
    }
  }

  buildings.forEach(({ x, y, w, d, height }, i) => tower(x, y, w, d, height, i));
  for (let i = 0; i < 21; i++) {
    const x = minX - 27 + i * 9.4;
    tower(x, i % 2 ? -33 : 51, 5 + roll() * 4.7, 9 + roll() * 7, 14 + roll() * 34, i, true);
  }
  for (let i = 0; i < 9; i++) {
    tower(i % 2 ? 86 + roll() * 6 : -37 - roll() * 6, -14 + i * 7.2, 7 + roll() * 6, 6.2, 21 + roll() * 27, i, true);
  }
  for (const part of boundaries) {
    const { x, y, w, d, h, height } = part;
    box(x + w / 2, h, y + d / 2, w, height, d, '#282a40');
    box(x + w / 2, 4.12, y + d / 2, w + .05, .08, d + .05, '#7760c2', true);
  }

  streetCover.forEach(({ x, y, w, d, h, height }, i) => {
    const shade = i % 3 === 0 ? pink : i % 3 === 1 ? cyan : amber;
    box(x + w / 2, h, y + d / 2, w, height, d, i % 3 === 2 ? '#554453' : '#333a4d');
    box(x + w / 2, .1, y + d / 2, w + .038, .26, d + .045, '#1a2132');
    box(x + w / 2, height - .12, y + d / 2, w + .035, .12, d + .025, '#626680');
    for (const wy of [y - .023, y + d + .023]) {
      box(x + w / 2, height * .68, wy, w * .8, .06, .06, shade, true);
      for (let wx = x + .47; wx < x + w - .4; wx += .38) box(wx, .34, wy, .06, height * .38, .063, '#1a2132');
    }
  });

  for (const part of overpass.flatMap(part => part.material === 'rail' ? railMembers(part) : [part])) {
    const { x, y, w, d, h, height, material } = part;
    box(x + w / 2, h, y + d / 2, w, height, d, material === 'rail' ? '#7c758b' : '#4f586f');
    if (material === 'walk' && h === 0) box(x + w / 2, height - .029, y + .113, w * .96, .035, .14, '#8395aa');
  }
  for (const wx of [skywalk.x, skywalk.x + skywalk.w]) {
    box(wx, 2.79, skywalk.y + skywalk.d / 2, .105, .085, skywalk.d, cyan, true);
    box(wx, 3.91, skywalk.y + skywalk.d / 2, .145, .055, skywalk.d, '#a0e3fd', true);
  }
  for (const wy of [16, 23.5, 29]) box(29.5, 2.69, wy, 6.8, .059, .14, '#84e2ff', true);

  const boards = [
    ['NIGHT MARKET', 'LOWER WARD  //  OPEN', pink, 20.7, 4.9, 15.74, 7.2, 2.3, 0],
    ['PULSE', 'AVENUE  ·  SECTOR 09', cyan, 36.95, 5.5, 16.13, 6.6, 2.4, Math.PI / 2],
    ['SKYWALK', 'TRANSIT LEVEL  ↑', cyan, 25.92, 4.59, 22.2, 5.95, 1.48, Math.PI / 2],
    ['NOVA / 7', 'NIGHT SERVICE', amber, 42.9, 4.4, 36.92, 7.6, 2.55, Math.PI],
    ['AFTERGLOW', 'MARKET EXCHANGE', pink, 12, 3.95, 38.13, 7.8, 2.4, Math.PI],
    ['RELAY', 'SERVICE ROW  ·  04', '#ad91ff', 42.5, 5.3, 1.08, 8.2, 2.35, 0],
    ['INTERFACE', 'EAST WARD', cyan, 67.8, 5.46, 15.54, 7.52, 2.36, 0],
  ] as const;
  for (const [title, subtitle, shade, x, h, y, w, height, rotation] of boards) {
    const panel = sign(title, subtitle, shade, w, height);
    panel.position.set(x, h, y);
    panel.rotation.y = rotation;
    box(x, h - height / 2 - .07, y, w + .18, height + .14, .13, '#13162b', false, rotation);
    panel.position.x += Math.sin(rotation) * (rotation === Math.PI / 2 ? -.085 : .085);
    panel.position.z += Math.cos(rotation) * .085;
    if (rotation === Math.PI / 2) panel.rotation.y = -Math.PI / 2;
    scene.add(panel);
  }

  const poles = [[12.8, 16.55], [23.9, 16.35], [34.9, 16.6], [37.2, 28.75], [13, 29.33], [52, 28.63], [66, 16.45]];
  poles.forEach(([x, y], i) => {
    const tone = i % 2 ? cyan : pink;
    box(x, .03, y, .17, 5.74, .17, '#31374c');
    box(x, 5.6, y, .95, .16, .31, '#35354d');
    box(x, 5.56, y, .66, .067, .19, tone, true);
    box(x, .28, y, .25, .29, .25, '#596079');
  });
  const lamps: T.PointLight[] = [];
  for (const [x, h, y, shade, intensity, range] of [
    [19.7, 3.85, 17.3, pink, 53, 15], [26.35, 2.3, 22.4, cyan, 69, 14], [34, 2.25, 25.7, cyan, 55, 13],
    [43.2, 3.8, 34.75, amber, 48, 14], [14, 3.6, 36.8, pink, 42, 11], [61, 2.7, 19.7, pink, 46, 15],
    [37.5, 3.2, 5.5, '#ae8aff', 38, 16],
  ] as const) {
    const light = new T.PointLight(shade, intensity, range, 2);
    light.position.set(x, h, y);
    lamps.push(light);
    scene.add(light);
  }

  const insulation = new T.MeshStandardMaterial({ color: '#181527', roughness: .85 });
  function cable(points: readonly (readonly [number, number, number])[], radius = .046, material: T.Material = insulation) {
    const curve = new T.CatmullRomCurve3(points.map(([x, h, y]) => new T.Vector3(x, h, y)));
    const mesh = new T.Mesh(new T.TubeGeometry(curve, 32, radius, 6), material);
    scene.add(mesh);
  }
  cable([[12.8, 5.65, 16.55], [16.8, 4.85, 16.35], [20.2, 4.58, 16.29], [23.9, 5.64, 16.35]]);
  cable([[12.8, 5.54, 16.71], [16.9, 4.47, 16.59], [20.1, 4.17, 16.56], [23.9, 5.51, 16.48]]);
  cable([[12.8, 5.6, 16.82], [15.3, 4.4, 16.71], [17.25, 3.64, 16.81], [17.8, 2.72, 16.72], [17.53, 2.57, 16.9]], .048);
  cable([[17.53, 2.57, 16.9], [17.46, 2.47, 16.99]], .026, new T.MeshBasicMaterial({ color: '#ffd29b' }));
  cable([[34.9, 5.65, 16.6], [35.8, 4.36, 22.5], [36.3, 4.21, 25.6], [37.2, 5.7, 28.75]], .067);
  cable([[34.8, 5.69, 16.64], [35.57, 4.14, 22.5], [36.19, 4.01, 25.68], [37.04, 5.7, 28.59]]);
  cable([[37.2, 5.5, 28.75], [41.8, 4.43, 28.44], [47.2, 4.66, 28.48], [52, 5.6, 28.63]]);
  cable([[8.5, 5.9, 38.1], [11, 4.8, 35.8], [12.9, 4, 32.2], [13, 5.69, 29.33]]);
  cable([[65.9, 5.71, 16.45], [66.4, 4.12, 25.9], [66.1, 4.3, 29.3], [66.7, 6, 33.3]]);

  addInstances(solids, new T.MeshStandardMaterial({ roughness: .72, metalness: .21 }), true);
  addInstances(lights, new T.MeshBasicMaterial({ toneMapped: false }), false);

  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = glowCanvas.height = 64;
  const pen = glowCanvas.getContext('2d')!;
  const glow = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, '#fff'); glow.addColorStop(.22, '#ffffff9c'); glow.addColorStop(1, '#ffffff00');
  pen.fillStyle = glow; pen.fillRect(0, 0, 64, 64);
  const glowMap = new T.CanvasTexture(glowCanvas);
  const origin = new T.Vector3(17.46, 2.47, 16.99);
  const sparkLight = new T.PointLight('#ffbf75', 0, 4.2, 2);
  sparkLight.position.copy(origin);
  const tip = new T.Sprite(new T.SpriteMaterial({ map: glowMap, color: '#ffc66a', blending: T.AdditiveBlending, depthWrite: false }));
  tip.position.copy(origin);
  const dots = new T.BufferGeometry();
  const positions = new T.BufferAttribute(new Float32Array(36), 3);
  dots.setAttribute('position', positions);
  const sparks = new T.Points(dots, new T.PointsMaterial({ map: glowMap, color: '#ffcb81', size: .099,
    transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
  sparks.frustumCulled = false;
  scene.add(sparkLight, tip, sparks);
  const scatter = Array.from({ length: positions.count }, () => [roll() - .5, .35 + roll(), roll() - .5]);
  let quality = 1;
  const setQuality = (next: number) => {
    quality = next;
    lamps.forEach((lamp, index) => { lamp.visible = quality > 1 || (quality === 1 && index % 2 === 1); });
    sparkLight.visible = quality > 1;
    if (!quality) sparks.visible = false;
  };
  setQuality(quality);
  const animate = (now: number, motion: boolean) => {
    const age = ((now + 620) % 2450) / 1000;
    sparks.visible = quality > 0 && motion && age < .27;
    const pulse = sparks.visible ? Math.max(0, 1 - age * 3.8) : .08;
    tip.scale.setScalar(.15 + pulse * .32);
    sparkLight.intensity = pulse * 5;
    if (!sparks.visible) return;
    for (const [i, [x, h, y]] of scatter.entries()) positions.setXYZ(i, origin.x + age * x * 4.8,
      origin.y + age * (h - age * 10), origin.z + age * y * 6.5);
    positions.needsUpdate = true;
  };
  return { animate, setQuality };
}
