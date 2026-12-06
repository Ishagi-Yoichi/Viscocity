import * as T from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

type Piece = { geometry: T.BufferGeometry; tint: string };
const down = new T.Vector3(0, -1, 0);
const direction = new T.Vector3();

export class Parts {
  private pieces: Piece[] = [];

  add(geometry: T.BufferGeometry, tint: string, x: number, y: number, z: number) {
    geometry.translate(x, y, z);
    this.pieces.push({ geometry, tint });
    return this;
  }

  chamfer(tint: string, x: number, y: number, z: number, width: number, height: number, depth: number, radius = .012) {
    return this.add(new RoundedBoxGeometry(width, height, depth, 1, Math.min(radius, width / 3, height / 3, depth / 3)), tint, x, y, z);
  }

  oval(tint: string, x: number, y: number, z: number, width: number, height: number, depth: number) {
    const geometry = new T.SphereGeometry(1, 12, 8);
    geometry.scale(width / 2, height / 2, depth / 2);
    return this.add(geometry, tint, x, y, z);
  }

  sleeve(tint: string, x: number, y: number, z: number, top: number, bottom: number, length: number, flatten = 1) {
    // A lathed profile keeps the forearm and calf ends rounded as they taper.
    const profile = [
      [0, length / 2], [top * .69, length / 2], [top, length * .36], [top * .97, length * .17],
      [T.MathUtils.lerp(top, bottom, .66), -length * .26], [bottom, -length * .39],
      [bottom * .65, -length / 2], [0, -length / 2],
    ].map(([radius, height]) => new T.Vector2(radius, height));
    const geometry = new T.LatheGeometry(profile, 12);
    geometry.scale(1, 1, flatten);
    return this.add(geometry, tint, x, y, z);
  }

  cylinder(tint: string, x: number, y: number, z: number, top: number, bottom: number, length: number, alongBarrel = false) {
    const geometry = new T.CylinderGeometry(top, bottom, length, 12);
    if (alongBarrel) geometry.rotateX(Math.PI / 2);
    return this.add(geometry, tint, x, y, z);
  }

  plate(tint: string, outline: [number, number][], x: number, y: number, z: number,
    thickness: number, bevel: number, side = false) {
    const shape = new T.Shape();
    outline.forEach(([px, py], i) => i ? shape.lineTo(px, py) : shape.moveTo(px, py));
    shape.closePath();
    const geometry = new T.ExtrudeGeometry(shape, {
      depth: thickness, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, steps: 1,
    });
    geometry.translate(0, 0, -thickness / 2);
    if (side) geometry.rotateY(-Math.PI / 2);
    return this.add(geometry, tint, x, y, z);
  }

  finish() {
    const combined: T.BufferGeometry[] = [];
    const shade = new T.Color();
    for (const { geometry, tint } of this.pieces) {
      const part = geometry.index ? geometry.toNonIndexed() : geometry;
      part.deleteAttribute('uv');
      const count = part.getAttribute('position').count;
      const rgb = new Float32Array(count * 3);
      shade.set(tint);
      for (let i = 0; i < count; i++) {
        rgb[i * 3] = shade.r;
        rgb[i * 3 + 1] = shade.g;
        rgb[i * 3 + 2] = shade.b;
      }
      part.setAttribute('color', new T.BufferAttribute(rgb, 3));
      combined.push(part);
      if (part !== geometry) geometry.dispose();
    }
    const merged = mergeGeometries(combined)!;
    const result = mergeVertices(merged);
    merged.dispose();
    for (const geometry of combined) geometry.dispose();
    this.pieces.length = 0;
    return result;
  }
}

export function segment(mesh: T.Object3D, from: T.Vector3, to: T.Vector3) {
  mesh.position.copy(from);
  mesh.quaternion.setFromUnitVectors(down, direction.copy(to).sub(from).normalize());
}

export function joint(from: T.Vector3, to: T.Vector3, pole: T.Vector3, a: number, b: number, result: T.Vector3) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  const reach = Math.max(.001, Math.hypot(dx, dy, dz));
  const length = T.MathUtils.clamp(reach, Math.abs(a - b) + .001, a + b - .001);
  const along = (length * length + a * a - b * b) / (2 * length);
  const bend = Math.sqrt(Math.max(0, a * a - along * along));
  result.set(dx / reach, dy / reach, dz / reach);
  const projection = result.dot(pole);
  const bx = pole.x - result.x * projection;
  const by = pole.y - result.y * projection;
  const bz = pole.z - result.z * projection;
  const radius = Math.max(.001, Math.hypot(bx, by, bz));
  return result.set(
    from.x + dx / reach * along + bx * bend / radius,
    from.y + dy / reach * along + by * bend / radius,
    from.z + dz / reach * along + bz * bend / radius,
  );
}

export function shadowTexture(opacity: (x: number, y: number) => number, brightness?: number) {
  const size = 48;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const fade = opacity((x + .5) / size * 2 - 1, (y + .5) / size * 2 - 1);
    pixels.set([brightness ?? 6, brightness ?? 11, brightness ?? 15, Math.round(255 * fade)], (x + y * size) * 4);
  }
  const map = new T.DataTexture(pixels, size, size);
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}
