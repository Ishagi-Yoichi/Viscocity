import * as T from 'three';
import { blocks, SPEED, type Fighter, type Hero } from '../shared/game.js';
import { joint, Parts, segment, shadowTexture } from './model-parts.js';

type Role = Hero | 'sentinel';
const palettes = {
  volt: { cloth: '#303b32', rubber: '#222b27', shell: '#82763f', edge: '#c5a95c', signal: '#ffe781', lining: '#55482e' },
  rift: { cloth: '#344052', rubber: '#262b3d', shell: '#645580', edge: '#ac99d5', signal: '#c6abff', lining: '#453a5c' },
  sentinel: { cloth: '#4a3634', rubber: '#292b31', shell: '#89584b', edge: '#be795e', signal: '#ff8c56', lining: '#523a39' },
};

const fabric = new T.MeshPhongMaterial({ vertexColors: true, color: '#ffffff', specular: '#252c30', shininess: 22 });
const lens = new T.MeshPhongMaterial({
  vertexColors: true, color: '#ffffff', emissive: '#ffffff', emissiveIntensity: .065, specular: '#626d71', shininess: 57,
});
const shapes = new Map<Role, ReturnType<typeof makeGeometry>>();
const shadowQuad = new T.PlaneGeometry(1, 1);
const kneePole = new T.Vector3(0, 0, -1);
const leftElbow = new T.Vector3(-1, -.7, .18).normalize();
const rightElbow = new T.Vector3(1, -.75, .14).normalize();
const scratch = new T.Vector3();
const knee = new T.Vector3();
const footTarget = new T.Vector3();
const contact = shadowTexture((x, y) => Math.max(0, 1 - Math.hypot(x, y)) ** 1.45);

function makeGeometry(role: Role) {
  const c = palettes[role];
  const torso = new Parts()
    .oval(c.cloth, 0, .155, .018, .38, .57, .29)
    .oval(c.rubber, 0, .255, .101, .34, .37, .23)
    .chamfer(c.rubber, 0, .268, .164, .28, .26, .086, .034)
    .plate(c.shell, [[-.18,.275],[-.13,.374],[.13,.374],[.18,.275],[.15,.139],[.09,.07],[-.09,.07],[-.15,.139]],
      0, 0, -.135, .065, .023)
    .plate(c.edge, [[-.145,.307],[-.092,.352],[.092,.352],[.145,.307],[.107,.288],[-.107,.288]],
      0, 0, -.179, .025, .009)
    .oval(c.cloth, 0, .422, .017, .163, .164, .182);
  for (const x of [-.107, -.035, .037, .109]) {
    torso.chamfer(c.lining, x, .131, -.177, .052, .11, .062, .012);
    torso.chamfer(c.edge, x, .169, -.209, .046, .012, .01, .003);
  }
  const pelvis = new Parts()
    .oval(c.cloth, 0, .025, .009, .36, .26, .27)
    .chamfer(c.rubber, 0, .092, .004, .36, .064, .28, .022)
    .chamfer(c.lining, .164, .05, -.05, .09, .13, .12, .015)
    .chamfer(c.edge, 0, .095, -.145, .066, .037, .031, .007);
  const head = new Parts()
    .oval(c.rubber, 0, .125, .006, .224, .277, .244)
    .oval(c.shell, 0, .179, .03, role === 'sentinel' ? .242 : .228, role === 'rift' ? .231 : .191, .247)
    .oval(c.lining, 0, .085, -.077, .182, .121, .122)
    .chamfer(c.edge, 0, .181, -.094, .171, .023, .052, .007);
  for (const side of [-1, 1]) {
    head.oval(c.shell, side * .101, .13, .013, .074, .16, .127);
    head.oval(c.edge, side * .119, .155, .024, .034, .056, .068);
  }
  if (role === 'rift') head.plate(c.shell, [[-.095, .185], [-.113, .24], [-.072, .29], [-.035, .261], [-.046, .22]],
    -.008, 0, .026, .11, .013);
  if (role === 'volt') head.chamfer(c.edge, .04, .261, .034, .035, .018, .148, .006);
  if (role === 'sentinel') for (const x of [-.048, .048]) head.chamfer(c.lining, x, .073, -.14, .021, .041, .026, .005);
  const visor = new Parts()
    .oval('#10191e', 0, .144, -.101, .194, .091, .071)
    .plate(c.signal, [[-.082,.156],[-.042,.166],[.042,.166],[.082,.156],[.05,.137],[-.05,.137]],
      0, 0, -.137, .012, .004)
    .chamfer('#f2ead6', -.032, .162, -.147, .061, .005, .008, .002);
  const upper = new Parts()
    .sleeve(c.cloth, 0, -.138, 0, .077, .061, .325)
    .oval(c.shell, 0, -.057, .008, .192, .168, .186)
    .oval(c.edge, 0, -.032, -.019, .152, .088, .147);
  const fore = new Parts()
    .sleeve(c.cloth, 0, -.131, 0, .066, .044, .275)
    .plate(c.shell, [[-.053,-.062],[.051,-.074],[.046,-.167],[-.032,-.188]], 0, 0, -.04, .028, .014)
    .oval(c.rubber, 0, -.266, -.009, .09, .095, .084);
  const thigh = new Parts()
    .sleeve(c.cloth, 0, -.169, .006, .092, .066, .429, 1.05)
    .chamfer(c.lining, 0, -.207, -.064, .102, .131, .053, .022)
    .chamfer(c.shell, 0, -.374, -.046, .114, .112, .083, .029);
  const shin = new Parts()
    .sleeve(c.cloth, 0, -.172, .003, .069, .047, .407, 1.13)
    .plate(c.shell, [[-.05,-.071],[.05,-.071],[.043,-.201],[.021,-.279],[-.028,-.29],[-.052,-.178]],
      0, 0, -.047, .027, .012)
    .sleeve(c.rubber, 0, -.329, .005, .052, .058, .176, 1.19);
  const boot = new Parts()
    .chamfer(c.rubber, 0, -.044, -.063, .118, .08, .252, .023)
    .oval(c.rubber, 0, -.012, -.093, .112, .105, .19)
    .chamfer(c.lining, 0, -.022, -.08, .097, .033, .081, .01);
  const equipment = new Parts()
    .chamfer(c.rubber, 0, 0, -.112, .075, .081, .315, .017)
    .chamfer(c.shell, 0, .006, -.282, .081, .068, .147, .011)
    .cylinder(c.rubber, 0, .006, -.407, .018, .021, .123, true)
    .chamfer(c.rubber, 0, -.056, -.122, .048, .115, .068, .01)
    .chamfer(c.edge, 0, .057, -.147, .038, .031, .05, .008)
    .chamfer(c.rubber, 0, -.013, .101, .075, .069, .104, .013);
  return {
    torso: torso.finish(), pelvis: pelvis.finish(), head: head.finish(), visor: visor.finish(), upper: upper.finish(),
    fore: fore.finish(), thigh: thigh.finish(), shin: shin.finish(), boot: boot.finish(), equipment: equipment.finish(),
  };
}

function wrap(angle: number) { return Math.atan2(Math.sin(angle), Math.cos(angle)); }

function surfaceBelow(player: Fighter) {
  let surface = 0;
  for (const box of blocks) {
    const top = box.h + box.height;
    if (top > surface && top <= player.h + .03 && player.x >= box.x && player.x <= box.x + box.w
      && player.y >= box.y && player.y <= box.y + box.d) surface = top;
  }
  return surface;
}

export class Operator {
  readonly root = new T.Group();
  private hips = new T.Group();
  private torso = new T.Group();
  private head = new T.Group();
  private gear = new T.Group();
  private legs: { thigh: T.Mesh; shin: T.Mesh; boot: T.Mesh; origin: T.Vector3 }[];
  private arms: { upper: T.Mesh; fore: T.Mesh; shoulder: T.Vector3; grip: T.Vector3; pole: T.Vector3 }[];
  private shadow: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>;
  private initialized = false;
  private stride = 0;
  private velocity = new T.Vector3();
  private aimPitch = 0;
  private hipsYaw = 0;
  private hitAt = -1000;
  private eliminatedAt = -1000;

  constructor(private scene: T.Scene, readonly role: Role) {
    let geometry = shapes.get(role);
    if (!geometry) { geometry = makeGeometry(role); shapes.set(role, geometry); }
    const model = geometry;
    const mesh = (parent: T.Group, part: keyof typeof model, material = fabric) => {
      const body = new T.Mesh(model[part], material);
      parent.add(body);
      return body;
    };
    this.root.add(this.hips);
    this.hips.add(this.torso);
    this.torso.position.set(0, .145, 0);
    this.torso.add(this.head, this.gear);
    this.head.position.y = .43;
    mesh(this.hips, 'pelvis');
    mesh(this.torso, 'torso');
    mesh(this.head, 'head');
    mesh(this.head, 'visor', lens);
    mesh(this.gear, 'equipment');
    this.legs = [-1, 1].map(side => ({
      thigh: mesh(this.hips, 'thigh'), shin: mesh(this.hips, 'shin'), boot: mesh(this.hips, 'boot'),
      origin: new T.Vector3(side * .109, 0, 0),
    }));
    this.arms = [
      { upper: mesh(this.torso, 'upper'), fore: mesh(this.torso, 'fore'), shoulder: new T.Vector3(-.245, .284, 0),
        grip: new T.Vector3(-.025, -.043, -.249), pole: leftElbow },
      { upper: mesh(this.torso, 'upper'), fore: mesh(this.torso, 'fore'), shoulder: new T.Vector3(.245, .285, .015),
        grip: new T.Vector3(.016, -.038, .04), pole: rightElbow },
    ];
    this.shadow = new T.Mesh(shadowQuad, new T.MeshBasicMaterial({ map: contact, transparent: true, depthWrite: false, opacity: .8 }));
    this.shadow.rotation.x = -Math.PI / 2;
    scene.add(this.root, this.shadow);
  }

  hit(now: number, eliminated: boolean) {
    this.hitAt = now;
    if (eliminated) this.eliminatedAt = now;
  }

  collapseVisible(now: number) { return now - this.eliminatedAt < 510; }

  hide() {
    this.root.visible = this.shadow.visible = false;
    this.initialized = false;
  }

  dispose() {
    this.scene.remove(this.root, this.shadow);
    this.shadow.material.dispose();
  }

  pose(player: Fighter, now: number, dt: number) {
    const rotation = -player.aim - Math.PI / 2;
    if (!this.initialized || Math.hypot(player.x - this.root.position.x, player.y - this.root.position.z) > 2.2) {
      this.hipsYaw = rotation;
      this.velocity.set(0, 0, 0);
      this.initialized = true;
    } else {
      const time = Math.max(.004, dt * .001);
      scratch.set((player.x - this.root.position.x) / time, 0, (player.y - this.root.position.z) / time);
      this.velocity.lerp(scratch.clampLength(0, 12), 1 - Math.exp(-dt / 76));
    }
    const elapsed = now - this.hitAt;
    const recoil = elapsed < 210 ? Math.sin(elapsed / 210 * Math.PI) : 0;
    const falling = player.hp ? 0 : T.MathUtils.smoothstep(now - this.eliminatedAt, 0, 390);
    const speed = this.velocity.length();
    const gait = player.grounded ? Math.min(1, speed / (SPEED * .72)) * (1 - falling) : 0;
    const run = T.MathUtils.smoothstep(speed, SPEED * .91, SPEED * 1.24);
    const smoothing = 1 - Math.exp(-dt / 82);
    const travelYaw = speed > .25 ? Math.atan2(-this.velocity.x, -this.velocity.z) : rotation;
    let relative = wrap(travelYaw - rotation);
    if (Math.abs(relative) > Math.PI / 2) relative = wrap(relative + Math.PI);
    this.hipsYaw += wrap(rotation + T.MathUtils.clamp(relative, -.62, .62) * gait - this.hipsYaw) * smoothing;
    this.aimPitch = T.MathUtils.lerp(this.aimPitch, player.pitch, smoothing);
    this.stride += dt * .001 * (3.5 + speed * 1.35);
    const inhale = Math.sin(now * .0036 + player.name.length) * (1 - gait) * .008;
    const hipRise = .868 + Math.cos(this.stride * 2) * gait * .022 + inhale;
    this.root.visible = this.shadow.visible = true;
    this.root.position.set(player.x, player.h, player.y);
    if (player.hp) this.eliminatedAt = -1000;
    this.hips.position.y = hipRise - falling * .49;
    this.hips.rotation.set(.06 * run - falling * .20, this.hipsYaw, falling * 1.14, 'YXZ');
    const localSide = this.velocity.x * Math.cos(this.hipsYaw) - this.velocity.z * Math.sin(this.hipsYaw);
    const localForward = -this.velocity.x * Math.sin(this.hipsYaw) - this.velocity.z * Math.cos(this.hipsYaw);
    this.torso.rotation.set(.07 * run + this.aimPitch * .3 - recoil * .14 - falling * .36,
      wrap(rotation - this.hipsYaw) + Math.sin(this.stride) * gait * .085, -.021 * localSide + recoil * .10, 'YXZ');
    this.head.rotation.set(this.aimPitch * .44 - .04 * run, .05 * recoil, -.09 * recoil);
    this.gear.rotation.set(this.aimPitch * .57 - run * .17 - falling * .35, .04 * run, -.12 * run);
    this.gear.position.set(.084, .228 + inhale, -.24 + recoil * .055);
    this.gear.updateMatrix();
    for (const arm of this.arms) {
      scratch.copy(arm.grip).applyMatrix4(this.gear.matrix);
      joint(arm.shoulder, scratch, arm.pole, .295, .282, knee);
      segment(arm.upper, arm.shoulder, knee);
      segment(arm.fore, knee, scratch);
    }
    for (const [index, leg] of this.legs.entries()) {
      const phase = this.stride + index * Math.PI;
      const span = Math.cos(phase) * (.23 + .076 * run) * gait;
      const lifted = Math.max(0, Math.sin(phase)) * (.10 + .09 * run) * gait;
      const travel = Math.max(.1, speed);
      footTarget.set(leg.origin.x + span * localSide / travel * .49 + (index ? 1 : -1) * falling * .09,
        .084 - hipRise + lifted + (!player.grounded ? .13 : 0) + falling * .46,
        -span * localForward / travel + (falling ? .22 * index : 0) + (player.grounded ? 0 : .10 * (index ? 1 : -1)));
      joint(leg.origin, footTarget, kneePole, .424, .413, knee);
      segment(leg.thigh, leg.origin, knee);
      segment(leg.shin, knee, footTarget);
      leg.boot.position.copy(footTarget);
      leg.boot.rotation.set(-.16 * gait * Math.sin(phase) + falling * .4, (index ? -.11 : .11), 0);
    }
    const ground = surfaceBelow(player);
    const altitude = Math.max(0, player.h - ground);
    this.shadow.position.set(player.x, ground + .017, player.y);
    this.shadow.rotation.z = this.hipsYaw;
    this.shadow.scale.set(.89 + altitude * .26 + falling * .47, .72 + altitude * .26, 1);
    this.shadow.material.opacity = .8 * Math.exp(-1.6 * altitude);
  }
}
