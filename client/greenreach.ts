import * as T from 'three';
import { blocks, boundary, bridges, creek, depth, maxX, maxY, minX, minY, terrain, trees, width } from '../shared/greenreach.js';
import type { Block } from '../shared/game.js';
import { railMembers } from '../shared/switchyard.js';

export const forestHorizon = '#91a99a';
export const forestSun = new T.Vector3(-.48, .77, -.46).normalize();

function random(seed: number) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}

function soilTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 640;
  const pen = canvas.getContext('2d')!;
  const pixels = pen.createImageData(canvas.width, canvas.height);
  const roll = random(309);
  const tracks = [-8, 9, 22, 43, 57, 72];
  for (let row = 0; row < canvas.height; row++) {
    const y = minY + row / canvas.height * depth;
    for (let column = 0; column < canvas.width; column++) {
      const x = minX + column / canvas.width * width;
      const noise = Math.sin(x * .36 + Math.sin(y * .82)) * 5 + Math.cos(y * .71 - x * .18) * 5 + (roll() - .5) * 30;
      let trail = 0;
      for (const bridge of bridges) {
        const center = bridge.y + bridge.depth / 2 + Math.sin((x - 29) * .13) * Math.min(2, Math.abs(x - 29) * .11);
        trail = Math.max(trail, 1 - Math.abs(y - center) / (2.8 + Math.sin(x * .38) * .72));
      }
      for (const turn of tracks) trail = Math.max(trail, .78 - Math.abs(x - turn - Math.sin(y * .17 + turn) * 2.2) / 3.2);
      const bank = Math.min(1, Math.max(0, 1 - Math.min(Math.abs(x - creek.west), Math.abs(x - creek.east)) / 4));
      const wet = x >= creek.west && x <= creek.east;
      const offset = (row * canvas.width + column) * 4;
      pixels.data[offset] = (wet ? 38 : 62) + noise + trail * 55 + bank * 12;
      pixels.data[offset + 1] = (wet ? 51 : 73) + noise * .85 + trail * 22;
      pixels.data[offset + 2] = (wet ? 37 : 35) + noise * .62 + trail * 20 + bank * 9;
      pixels.data[offset + 3] = 255;
    }
  }
  pen.putImageData(pixels, 0, 0);
  for (let i = 0; i < 15500; i++) {
    pen.fillStyle = ['#8d873950', '#c79a5356', '#242b1e58', '#b4a26858'][i % 4];
    pen.fillRect(roll() * canvas.width, roll() * canvas.height, 1 + roll() * 3, 1 + roll() * 1.5);
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function foliageShape(bend: number, leafWidth: number) {
  const positions: number[] = [];
  const triangles: number[] = [];
  for (let i = 0; i <= 7; i++) {
    const t = i / 7;
    const span = Math.sin(Math.PI * t) ** .68 * leafWidth;
    const rise = Math.sin(t * Math.PI * .91) * bend - t * t * bend * .48;
    positions.push(t, rise - span * .32, -span, t, rise, 0, t, rise - span * .32, span);
    if (i > 0) {
      const s = (i - 1) * 3;
      triangles.push(s, s + 1, s + 3, s + 1, s + 4, s + 3, s + 1, s + 2, s + 4, s + 2, s + 5, s + 4);
    }
  }
  const shape = new T.BufferGeometry();
  shape.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  shape.setIndex(triangles);
  shape.computeVertexNormals();
  return shape;
}

function rockShape() {
  const ring = [[-.5, -.29], [-.27, -.5], [.31, -.5], [.5, -.27], [.5, .29], [.26, .5], [-.32, .5], [-.5, .24]];
  const positions: number[] = [];
  const indices: number[] = [];
  for (const [height, scale, drift] of [[0, .95, 0], [.38, 1, 0], [.76, 1, 0], [1, .77, .04]]) {
    for (const [i, [x, z]] of ring.entries()) positions.push(x * scale + drift, height + (i % 3) * (.014 * Math.sin(height * 3)), z * scale);
  }
  for (let level = 0; level < 3; level++) for (let i = 0; i < 8; i++) {
    const a = level * 8 + i;
    const b = level * 8 + (i + 1) % 8;
    indices.push(a, a + 8, b, b, a + 8, b + 8);
  }
  for (let i = 1; i < 7; i++) indices.push(24, 25 + i, 24 + i);
  const shape = new T.BufferGeometry();
  shape.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  shape.setIndex(indices);
  shape.computeVertexNormals();
  return shape;
}

export function buildForest(scene: T.Group) {
  const roll = random(1647);
  const angle = () => roll() * Math.PI * 2;
  const pick = <TValue>(shades: TValue[]) => shades[Math.floor(roll() * shades.length)];
  const dummy = new T.Object3D();
  const color = new T.Color();
  const up = new T.Vector3(0, 1, 0);
  const axis = new T.Vector3();
  const batches: (() => void)[] = [];
  function batch(shape: T.BufferGeometry, material: T.MeshStandardMaterial, shadow: boolean) {
    const matrices: T.Matrix4[] = [];
    const colors: T.Color[] = [];
    batches.push(() => {
      const mesh = new T.InstancedMesh(shape, material, matrices.length);
      matrices.forEach((matrix, i) => { mesh.setMatrixAt(i, matrix); mesh.setColorAt(i, colors[i]); });
      mesh.castShadow = shadow;
      mesh.receiveShadow = true;
      scene.add(mesh);
    });
    return (tint: string) => {
      dummy.updateMatrix();
      matrices.push(dummy.matrix.clone());
      colors.push(color.set(tint).clone());
    };
  }
  function place(x: number, h: number, y: number, w: number, height: number, d: number, turn = 0, tilt = 0) {
    dummy.position.set(x, h, y);
    dummy.rotation.set(0, turn, tilt);
    dummy.scale.set(w, height, d);
  }
  const brick = batch(new T.BoxGeometry(), new T.MeshStandardMaterial({ roughness: .94 }), true);
  const stones = batch(rockShape(), new T.MeshStandardMaterial({ roughness: 1, flatShading: true }), true);
  const bark = batch(new T.CylinderGeometry(.75, 1, 1, 9), new T.MeshStandardMaterial({ roughness: 1, flatShading: true }), true);
  const cut = batch(new T.CircleGeometry(1, 12).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ roughness: .95, side: T.DoubleSide }), false);
  const crowns = batch(new T.IcosahedronGeometry(1, 1), new T.MeshStandardMaterial({ roughness: 1, flatShading: true }), true);
  const fronds = batch(foliageShape(.5, .087), new T.MeshStandardMaterial({ roughness: .94, side: T.DoubleSide }), true);
  const fern = batch(foliageShape(.51, .19), new T.MeshStandardMaterial({ roughness: .94, side: T.DoubleSide }), false);
  const woodTones = ['#88613b', '#785134', '#966c44', '#a6784b', '#6d4a33'];
  const rockTones = ['#626b59', '#6c7562', '#535e51', '#747462', '#7c7d66'];
  const canopy = ['#385c33', '#4e753c', '#5d803e', '#436b39', '#658c47', '#3a6243', '#526e34'];
  const understory = ['#658e3f', '#426f41', '#577f44', '#7b9849', '#516c37'];
  const box = (part: Block, tint: string) => {
    place(part.x + part.w / 2, part.h + part.height / 2, part.y + part.d / 2, part.w, part.height, part.d);
    brick(tint);
  };
  function limb(from: T.Vector3, to: T.Vector3, girth: number, tint: string) {
    dummy.position.copy(from).lerp(to, .5);
    dummy.scale.set(girth, axis.subVectors(to, from).length(), girth);
    dummy.quaternion.setFromUnitVectors(up, axis.normalize());
    bark(tint);
  }

  const ground = soilTexture();
  const dirt = new T.MeshStandardMaterial({ map: ground, bumpMap: ground, bumpScale: .17, roughness: 1 });
  const clay = new T.MeshStandardMaterial({ color: '#625339', roughness: 1 });
  for (const part of terrain) {
    const slab = new T.Mesh(new T.BoxGeometry(part.w, part.height, part.d), clay);
    slab.position.set(part.x + part.w / 2, part.h + part.height / 2, part.y + part.d / 2);
    scene.add(slab);
    const shape = new T.PlaneGeometry(part.w, part.d).rotateX(-Math.PI / 2);
    const uv = shape.getAttribute('uv');
    const vertices = shape.getAttribute('position');
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (vertices.getX(i) + part.x + part.w / 2 - minX) / width,
        1 - (vertices.getZ(i) + part.y + part.d / 2 - minY) / depth);
    }
    const face = new T.Mesh(shape, dirt);
    face.position.set(slab.position.x, part.h + part.height + .003, slab.position.z);
    face.receiveShadow = true;
    scene.add(face);
  }

  for (const part of boundary) {
    box({ ...part, height: 3.1, h: -.9 }, '#464d3f');
    const longX = part.w > part.d;
    const length = longX ? part.w : part.d;
    for (let pos = 0; pos < length; pos += 2.8 + roll() * 2.4) {
      const x = longX ? part.x + pos : part.x + part.w / 2;
      const y = longX ? part.y + part.d / 2 : part.y + pos;
      place(x, -.5, y, 4 + roll() * 2, 3.9 + roll() * 2.1, 4 + roll() * 2, angle());
      stones(pick(rockTones));
    }
  }
  const treeBlocks = new Set(trees.map(tree => `${tree.x - tree.size / 2}/${tree.y - tree.size / 2}`));
  for (const part of blocks) {
    if (part.surface || boundary.includes(part) || treeBlocks.has(`${part.x}/${part.y}`)) continue;
    const { x, y, h, w, d, height } = part;
    if (part.material === 'rock') {
      place(x + w / 2, h, y + d / 2, w, height, d, roll() > .5 ? Math.PI : 0);
      stones(pick(rockTones));
      for (let i = 0; i < 5; i++) {
        place(x + w * (.22 + roll() * .56), h + height * (.79 + roll() * .08), y + d * (.22 + roll() * .56),
          .38 + roll() * .6, .09 + roll() * .13, .5 + roll() * .65, angle());
        crowns(pick(understory));
      }
    } else if (part.material === 'wood') {
      const alongX = w > d;
      const radius = Math.min(w, d) / 2;
      const from = new T.Vector3(x + (alongX ? 0 : radius), h + radius, y + (alongX ? radius : 0));
      const to = new T.Vector3(x + (alongX ? w : radius), h + radius, y + (alongX ? radius : d));
      limb(from, to, radius, '#624630');
      for (const [center, size] of [[from, radius], [to, radius * .75]] as const) {
        const outward = center === from ? -.008 : .008;
        for (let i = 0; i < 4; i++) {
          dummy.position.copy(center);
          if (alongX) dummy.position.x += outward * (i + 1); else dummy.position.z += outward * (i + 1);
          dummy.quaternion.setFromUnitVectors(up, alongX ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 0, 1));
          dummy.scale.setScalar(size * (.91 - i * .2));
          cut(i % 2 === 0 ? '#bb8f56' : '#a77a4c');
        }
      }
    } else if (part.material === 'rail') {
      for (const member of railMembers(part)) box(member, '#684a31');
    } else if (w > 5 && height < .25) {
      const boards = Math.ceil(w / .44);
      for (let i = 0; i < boards; i++) box({ ...part, x: x + i * w / boards, w: w / boards - .023 }, pick(woodTones));
      for (const edge of [.25, d - .25]) box({ ...part, y: y + edge, h: h - .16, height: .19, d: .18 }, '#503921');
    } else {
      box(part, pick(woodTones));
    }
  }

  function treeAt(x: number, y: number, size: number, height: number, palm: boolean, base = 0) {
    const foot = new T.Vector3(x, base, y);
    const top = new T.Vector3(x + (roll() - .5) * 1.3, base + height, y + (roll() - .5) * 1.3);
    const middle = foot.clone().lerp(top, .68);
    if (!palm) middle.set(x, middle.y, y);
    limb(foot, middle, size * .55, palm ? '#766446' : '#584532');
    limb(middle, top, size * .43, palm ? '#7c6849' : '#664f38');
    if (palm) {
      for (let i = 0; i < 12; i++) {
        const span = 2.3 + roll() * 2.25;
        place(top.x, top.y, top.z, span, span, span, i * .524 + roll() * .3, (roll() - .61) * .98);
        fronds(pick(understory));
      }
      for (let i = 1; i < 13; i++) {
        const stem = foot.clone().lerp(middle, i / 13);
        place(stem.x, stem.y, stem.z, size * (.9 - i * .009), .045, size * (.9 - i * .009));
        brick('#8a7957');
      }
    } else {
      for (let i = 0; i < 5; i++) {
        const turn = i * 1.256 + roll() * .7;
        const radius = 1.6 + roll() * 2.45;
        const end = new T.Vector3(top.x + Math.cos(turn) * radius, top.y - roll() * 2.4, top.z + Math.sin(turn) * radius);
        limb(middle, end, size * .2, '#685037');
        limb(new T.Vector3(x, base + .8, y), new T.Vector3(x + Math.cos(turn) * 1.35 * size, base + .035, y + Math.sin(turn) * 1.35 * size), size * .22, '#594532');
        for (let crown = 0; crown < 4; crown++) {
          place(end.x + (roll() - .5) * 2.4, end.y + roll() * 1.8, end.z + (roll() - .5) * 2.4,
            1.45 + roll() * 1.35, .6 + roll() * 1.2, 1.5 + roll() * 1.2, angle());
          crowns(pick(canopy));
        }
      }
      place(top.x, top.y + .9, top.z, 2.65, 1.4, 2.5, angle());
      crowns(pick(canopy));
    }
  }
  for (const tree of trees) treeAt(tree.x, tree.y, tree.size, tree.height, tree.palm);
  for (let i = 0; i < 43; i++) {
    const alongX = i % 3 > 0;
    const near = i % 2 === 0;
    const x = alongX ? minX + roll() * width : (near ? minX - 4 - roll() * 9 : maxX + 4 + roll() * 9);
    const y = alongX ? (near ? minY - 4 - roll() * 9 : maxY + 4 + roll() * 9) : minY + roll() * depth;
    treeAt(x, y, 1 + roll() * .42, 7 + roll() * 9, i % 5 === 0, 1);
  }

  for (let i = 0; i < 470; i++) {
    const bank = i < 155;
    const x = bank ? (i % 2 === 0 ? 20.65 - roll() * 2.6 : 37.35 + roll() * 2.6) : minX + roll() * width;
    const y = minY + roll() * depth;
    if ((x > 21 && x < 37) || bridges.some(bridge => Math.abs(y - bridge.y - bridge.depth / 2) < 2.05)) continue;
    const size = (.3 + roll() * .68) * (bank ? 1.2 : 1);
    const twist = angle();
    for (let j = 0; j < 6; j++) {
      place(x, .035, y, size, size * 1.4, size, twist + j * 1.047, roll() * .42);
      fern(pick(understory));
    }
    if (i % 6 === 0) {
      place(x, 0, y, .44 + roll(), .21 + roll() * .23, .35 + roll(), angle());
      stones(pick(rockTones));
    }
  }

  const river = document.createElement('canvas');
  river.width = 128;
  river.height = 512;
  const pen = river.getContext('2d')!;
  const bed = pen.createLinearGradient(0, 0, 128, 0);
  bed.addColorStop(0, '#729077'); bed.addColorStop(.22, '#396d62'); bed.addColorStop(.53, '#295d55');
  bed.addColorStop(.83, '#44776a'); bed.addColorStop(1, '#81967b');
  pen.fillStyle = bed;
  pen.fillRect(0, 0, 128, 512);
  for (let i = 0; i < 1600; i++) {
    const x = roll() * 128;
    const y = roll() * 512;
    pen.fillStyle = i % 3 ? '#c8ddd127' : '#213f3a39';
    pen.fillRect(x, y, 1 + roll() * 8, 1 + roll() * 4);
  }
  const ripple = new T.CanvasTexture(river);
  ripple.colorSpace = T.SRGBColorSpace;
  const waterWidth = creek.east - creek.west + .04;
  const water = new T.Mesh(new T.PlaneGeometry(waterWidth, depth).rotateX(-Math.PI / 2),
    new T.MeshStandardMaterial({ map: ripple, bumpMap: ripple, bumpScale: .065, roughness: .32, metalness: .06 }));
  water.position.set((creek.west + creek.east) / 2, creek.surface, (minY + maxY) / 2);
  water.receiveShadow = true;
  scene.add(water);
  batches.forEach(flush => flush());
}
