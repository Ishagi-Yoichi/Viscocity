import * as T from 'three';
import { SPEED, type Body, type HardlightWall, type Hero } from '../shared/game.js';
import { defaultMap, maps, type MapId } from '../shared/maps.js';
import { joint, Parts, segment, shadowTexture } from './model-parts.js';

type Role = Hero | 'sentinel';
type Pose = Pick<Body, 'x' | 'y' | 'h' | 'grounded' | 'low'> & { hp: number; aim: number; pitch: number; bracing?: boolean };
const palettes = {
  volt: { cloth: '#343c42', rubber: '#20262d', shell: '#b18737', edge: '#ddbb69', signal: '#ffe181', lining: '#504437', width: 1 },
  rift: { cloth: '#292237', rubber: '#222131', shell: '#514078', edge: '#9981cd', signal: '#cba7ff', lining: '#3f3158', width: .91 },
  ghostwire: { cloth: '#233538', rubber: '#122025', shell: '#235652', edge: '#60988c', signal: '#6bffcf', lining: '#314d50', width: .88 },
  bulwark: { cloth: '#3f393a', rubber: '#292a2e', shell: '#a65037', edge: '#f6bd84', signal: '#ff9a60', lining: '#62656b', width: 1.18 },
  sentinel: { cloth: '#343c42', rubber: '#232b30', shell: '#386c77', edge: '#7aadb3', signal: '#ff9f61', lining: '#41515a', width: 1.15 },
};

const fabric = new T.MeshPhongMaterial({ vertexColors: true, color: '#ffffff', specular: '#495157', shininess: 30 });
const glow = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const shapes = new Map<Role, ReturnType<typeof makeGeometry>>();
const shadowQuad = new T.PlaneGeometry(1, 1);
const flare = new T.PlaneGeometry(.25, .25);
const chevron = new T.OctahedronGeometry(.075);
const allyMaterial = new T.MeshBasicMaterial({ color: '#74e6ff', toneMapped: false });
const flashMap = shadowTexture((x, y) => Math.max(0, 1 - Math.hypot(x, y)) ** 2.1, 255);
const kneePole = new T.Vector3(0, 0, -1);
const leftElbow = new T.Vector3(-1, -.7, .18).normalize();
const rightElbow = new T.Vector3(1, -.75, .14).normalize();
const scratch = new T.Vector3();
const knee = new T.Vector3();
const footTarget = new T.Vector3();
const contact = shadowTexture((x, y) => Math.max(0, 1 - Math.hypot(x, y)) ** 1.45);

function makeGeometry(role: Role) {
  const c = palettes[role];
  const heavy = role === 'sentinel' || role === 'bulwark';
  const light = role === 'rift' || role === 'ghostwire';
  const torso = new Parts()
    .oval(c.cloth, 0, .155, .018, .38, .53, .29)
    .oval(c.cloth, 0, .236, .046, .42, .332, .328)
    .oval(c.rubber, 0, .255, .101, .34, .37, .23)
    .chamfer(c.lining, 0, .278, .164, heavy ? .36 : .28, heavy ? .31 : .26, heavy ? .157 : .10, .034)
    .plate(c.shell, [[-.18,.275],[-.13,.374],[.13,.374],[.18,.275],[.15,.139],[.09,.07],[-.09,.07],[-.15,.139]],
      0, 0, -.135, .065, .023)
    .plate(c.edge, [[-.145,.307],[-.092,.352],[.092,.352],[.145,.307],[.107,.288],[-.107,.288]],
      0, 0, -.179, .025, .009)
    .oval(c.cloth, 0, .422, .017, .163, .15, .182);
  for (const side of [-1, 1]) {
    torso.plate(c.lining, [[side * .167,.31],[side * .137,.407],[side * .084,.401],[side * .111,.315]],
      0, 0, -.105, .055, .014);
    torso.chamfer(c.rubber, side * .105, .26, heavy ? .233 : .20, heavy ? .097 : .063, .19, .069, .021);
  }
  for (const x of [-.107, -.035, .037, .109]) {
    torso.chamfer(c.lining, x, .131, -.177, .052, .11, .062, .012);
    torso.chamfer(c.edge, x, .169, -.209, .046, .012, .01, .003);
  }
  const pelvis = new Parts()
    .oval(c.cloth, 0, .025, .009, .36, .26, .27)
    .chamfer(c.rubber, 0, .092, .004, .36, .064, .28, .022)
    .chamfer(c.lining, .164, .05, -.05, .09, .13, .12, .015)
    .chamfer(c.lining, -.153, .055, .015, .094, .116, .158, .022)
    .chamfer(c.edge, 0, .095, -.145, .066, .037, .031, .007);
  const head = new Parts()
    .oval(c.rubber, 0, .125, .006, .224, .277, .244)
    .oval(c.shell, 0, .179, .03, heavy ? .242 : .228, light ? .231 : .191, .247)
    .oval(c.lining, 0, .085, -.077, .182, .121, .122)
    .chamfer(c.edge, 0, .181, -.094, .171, .023, .052, .007);
  for (const side of [-1, 1]) {
    head.oval(c.shell, side * .101, .13, .013, .074, .16, .127);
    head.oval(c.edge, side * .119, .155, .024, .034, .056, .068);
  }
  if (light) head.plate(c.edge, [[-.075,.203],[-.042,.267],[0,.282],[.042,.267],[.075,.203],[0,.244]],
    0, 0, -.067, .031, .008);
  if (role === 'volt') head.chamfer(c.edge, .037, .267, .031, .045, .018, .152, .006);
  if (heavy) {
    head.chamfer(c.lining, 0, .084, -.117, .151, .093, .091, .023);
    for (const x of [-.046, 0, .046]) head.chamfer(c.rubber, x, .075, -.166, .013, .032, .012, .004);
  }
  head.oval('#111820', 0, .148, -.102, .205, light ? .123 : .096, .073);
  head.plate(light ? '#302449' : '#202d36', [[-.087,.164],[-.05,.181],[.05,.181],[.087,.164],[.064,.122],[0,.106],[-.064,.122]],
    0, 0, -.13, .014, .009);
  const visor = new Parts()
    .plate(c.signal, [[-.087,.16],[-.045,.169],[0,light ? .146 : .161],[.045,.169],[.087,.16],
      [.053,.151],[0,light ? .129 : .146],[-.053,.151]], 0, 0, -.147, .006, .003);
  if (role === 'ghostwire') {
    head.oval('#1b3032', 0, .17, .07, .255, .276, .233)
      .plate(c.lining, [[-.115,.195],[-.085,.252],[0,.283],[.085,.252],[.115,.195],[.091,.104],[.06,.09],[.083,.173],[0,.225],[-.083,.173],[-.06,.09],[-.091,.104]],
        0, 0, -.096, .044, .012);
    head.chamfer('#1a3131', 0, .073, -.126, .166, .073, .047, .012);
    torso.plate(c.lining, [[-.176,.25],[-.136,.35],[-.06,.325],[.039,.133],[-.027,.105]], 0, 0, -.195, .025, .008);
    torso.chamfer(c.shell, 0, .287, .24, .2, .21, .105, .022);
    torso.chamfer(c.signal, 0, .343, .3, .103, .018, .011, .004);
    for (const side of [-1, 1]) visor.chamfer(c.signal, side * .055, .129, -.154, .021, .009, .01, .003);
  }
  if (role === 'bulwark') {
    head.chamfer(c.shell, 0, .215, .005, .259, .137, .228, .038);
    head.chamfer('#d8c3aa', 0, .206, -.112, .216, .047, .071, .011);
    torso.plate(c.shell, [[-.207,.249],[-.156,.358],[.156,.358],[.207,.249],[.145,.176],[-.145,.176]], 0, 0, -.200, .07, .018);
    torso.chamfer('#d9c4a7', 0, .303, -.245, .258, .044, .033, .006);
    for (const side of [-1, 1]) torso.chamfer(c.edge, side * .117, .207, .271, .105, .265, .095, .02);
  }
  const chestSignal = new Parts().plate(c.signal, [[-.039,.255],[0,.231],[.039,.255],[0,.212]],
    0, 0, -.198, .006, .002);
  const upper = new Parts()
    .sleeve(c.cloth, 0, -.138, 0, .077, .061, .325)
    .oval(c.lining, 0, -.072, .007, heavy ? .235 : .184, .189, .184)
    .oval(c.shell, 0, -.046, .008, heavy ? .256 : light ? .159 : .195, heavy ? .192 : .145, .197)
    .oval(c.edge, 0, -.018, -.029, heavy ? .212 : .147, .071, .156);
  if (role === 'bulwark') upper.chamfer('#e6cbaa', 0, -.036, -.048, .263, .116, .153, .024)
    .chamfer(c.shell, 0, -.034, -.125, .135, .077, .034, .01);
  const fore = new Parts()
    .sleeve(c.cloth, 0, -.131, 0, heavy ? .079 : .067, .047, .275)
    .plate(c.shell, [[-.053,-.062],[.051,-.074],[.046,-.167],[-.032,-.188]], 0, 0, -.04, .028, .014)
    .oval(c.rubber, 0, -.266, -.009, .09, .095, .084)
    .oval(c.edge, 0, -.263, -.037, .072, .046, .034);
  const armSignal = new Parts().chamfer(c.signal, 0, -.108, -.077, heavy ? .047 : .016, .07, .009, .004);
  const thigh = new Parts()
    .sleeve(c.cloth, 0, -.169, .006, .092, .066, .429, 1.05)
    .plate(c.lining, [[-.07,-.059],[.07,-.053],[.061,-.22],[.022,-.302],[-.048,-.28],[-.07,-.152]],
      0, 0, -.073, .037, .017)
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
    chestSignal: chestSignal.finish(), armSignal: armSignal.finish(),
  };
}

function wrap(angle: number) { return Math.atan2(Math.sin(angle), Math.cos(angle)); }

function surfaceBelow(player: Pose, map: MapId, walls: readonly HardlightWall[]) {
  let surface = maps[map].groundFloor;
  const blocks = maps[map].blocks;
  for (const box of walls.length ? blocks.concat(walls) : blocks) {
    const top = box.h + box.height;
    if (top > surface && top <= player.h + .03 && player.x >= box.x && player.x <= box.x + box.w
      && player.y >= box.y && player.y <= box.y + box.d) surface = top;
  }
  return surface;
}

export class Operator {
  readonly root = new T.Group();
  private marker = new T.Mesh(chevron, allyMaterial);
  private hips = new T.Group();
  private torso = new T.Group();
  private head = new T.Group();
  private gear = new T.Group();
  private legs: { thigh: T.Mesh; shin: T.Mesh; boot: T.Mesh; origin: T.Vector3 }[];
  private arms: { upper: T.Mesh; fore: T.Mesh; shoulder: T.Vector3; grip: T.Vector3; pole: T.Vector3 }[];
  private shadow: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>;
  private flash = new T.Mesh(flare, new T.MeshBasicMaterial({
    map: flashMap, color: '#ffe0a5', transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide,
  }));
  private shadowCasters: T.Mesh[] = [];
  private initialized = false;
  private stride = 0;
  private velocity = new T.Vector3();
  private aimPitch = 0;
  private hipsYaw = 0;
  private hitAt = -1000;
  private eliminatedAt = -1000;
  private firedAt = -1000;
  private stance = 0;
  private hologramMaterial?: T.MeshBasicMaterial;

  constructor(private scene: T.Scene, readonly role: Role, private hologram = false) {
    this.marker.position.y = 1.96;
    this.marker.visible = false;
    this.root.add(this.marker);
    let geometry = shapes.get(role);
    if (!geometry) { geometry = makeGeometry(role); shapes.set(role, geometry); }
    const model = geometry;
    if (hologram) this.hologramMaterial = new T.MeshBasicMaterial({ vertexColors: true, color: '#76ffdc',
      transparent: true, opacity: .65, toneMapped: false, depthWrite: false });
    const mesh = (parent: T.Group, part: keyof typeof model, material: T.Material = fabric) => {
      const body = new T.Mesh(model[part], this.hologramMaterial ?? material);
      body.receiveShadow = !hologram && material === fabric;
      if (!hologram && material === fabric) this.shadowCasters.push(body);
      parent.add(body);
      return body;
    };
    this.root.add(this.hips);
    this.root.scale.x = palettes[role].width;
    this.root.visible = false;
    this.hips.add(this.torso);
    this.torso.position.set(0, .145, 0);
    this.torso.add(this.head, this.gear);
    this.head.position.y = .43;
    mesh(this.hips, 'pelvis');
    mesh(this.torso, 'torso');
    mesh(this.torso, 'chestSignal', glow);
    mesh(this.head, 'head');
    mesh(this.head, 'visor', glow);
    mesh(this.gear, 'equipment');
    this.flash.position.set(0, .007, -.48);
    this.flash.rotation.y = Math.PI * .21;
    this.flash.visible = false;
    this.gear.add(this.flash);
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
    for (const arm of this.arms) {
      const signal = new T.Mesh(model.armSignal, this.hologramMaterial ?? glow);
      arm.fore.add(signal);
    }
    this.shadow = new T.Mesh(shadowQuad, new T.MeshBasicMaterial({ map: contact, transparent: true, depthWrite: false, opacity: .8 }));
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.visible = false;
    scene.add(this.root, this.shadow);
  }

  hit(now: number, eliminated: boolean) {
    this.hitAt = now;
    if (eliminated) this.eliminatedAt = now;
  }

  collapseVisible(now: number) { return now - this.eliminatedAt < 510; }

  fire(now: number) { this.firedAt = now; }
  markAlly(visible: boolean) { this.marker.visible = visible; }

  castShadow(enabled: boolean) {
    for (const mesh of this.shadowCasters) mesh.castShadow = enabled;
  }

  muzzlePosition(out: T.Vector3) {
    if (this.root.visible) return this.flash.getWorldPosition(out);
  }

  hide() {
    this.root.visible = this.shadow.visible = false;
    this.initialized = false;
  }

  dispose() {
    this.scene.remove(this.root, this.shadow);
    this.shadow.material.dispose();
    this.flash.material.dispose();
    this.hologramMaterial?.dispose();
  }

  pose(player: Pose, now: number, dt: number, map = defaultMap, walls: readonly HardlightWall[] = [], strength = 1) {
    const rotation = -player.aim - Math.PI / 2;
    if (!this.initialized || Math.hypot(player.x - this.root.position.x, player.y - this.root.position.z) > 2.2) {
      this.hipsYaw = rotation;
      this.aimPitch = player.pitch;
      this.velocity.set(0, 0, 0);
      this.initialized = true;
    } else {
      const time = Math.max(.004, dt * .001);
      scratch.set((player.x - this.root.position.x) / time, 0, (player.y - this.root.position.z) / time);
      this.velocity.lerp(scratch.clampLength(0, 12), 1 - Math.exp(-dt / 76));
    }
    const elapsed = now - this.hitAt;
    const recoil = elapsed < 240 ? Math.sin(elapsed / 240 * Math.PI) * Math.exp(-elapsed / 190) : 0;
    const shot = now - this.firedAt;
    const kick = shot < 150 ? Math.exp(-shot / 42) : 0;
    this.flash.visible = player.hp > 0 && shot < 65;
    this.flash.material.opacity = this.flash.visible ? 1 - shot / 65 : 0;
    this.flash.scale.setScalar(.65 + kick);
    const falling = player.hp ? 0 : T.MathUtils.smoothstep(now - this.eliminatedAt, 0, 390);
    const speed = this.velocity.length();
    const gait = player.grounded ? Math.min(1, speed / (SPEED * .72)) * (1 - falling) * (player.low ? .17 : 1) : 0;
    const run = T.MathUtils.smoothstep(speed, SPEED * .91, SPEED * 1.24);
    const smoothing = 1 - Math.exp(-dt / 82);
    const travelYaw = speed > .25 ? Math.atan2(-this.velocity.x, -this.velocity.z) : rotation;
    let relative = wrap(travelYaw - rotation);
    if (Math.abs(relative) > Math.PI / 2) relative = wrap(relative + Math.PI);
    this.hipsYaw += wrap(rotation + T.MathUtils.clamp(relative, -.62, .62) * gait - this.hipsYaw) * smoothing;
    this.aimPitch = T.MathUtils.lerp(this.aimPitch, player.pitch, smoothing);
    this.stride += dt * .001 * (3.5 + speed * 1.35);
    const inhale = Math.sin(now * .0036 + player.x * .4) * (1 - gait) * .009;
    this.stance = T.MathUtils.lerp(this.stance, player.low ? 1 : player.bracing ? .18 : 0, 1 - Math.exp(-dt / 52));
    const hipRise = .868 + Math.cos(this.stride * 2) * gait * .022 + inhale - .53 * this.stance;
    this.root.visible = true;
    this.shadow.visible = !this.hologram;
    if (this.hologramMaterial) this.hologramMaterial.opacity = strength * (.61 + Math.sin(now * .077) * .065);
    this.root.position.set(player.x, player.h, player.y);
    if (player.hp) this.eliminatedAt = -1000;
    this.hips.position.y = hipRise - falling * .61;
    this.hips.rotation.set(.04 * run - falling * .12, this.hipsYaw, falling * 1.48, 'YXZ');
    const localSide = this.velocity.x * Math.cos(this.hipsYaw) - this.velocity.z * Math.sin(this.hipsYaw);
    const localForward = -this.velocity.x * Math.sin(this.hipsYaw) - this.velocity.z * Math.cos(this.hipsYaw);
    this.torso.position.z = recoil * .022;
    this.torso.rotation.set(.10 * run + this.aimPitch * .3 - recoil * .30 - falling * .28 - .26 * this.stance,
      wrap(rotation - this.hipsYaw) + Math.sin(this.stride) * gait * .085, -.026 * localSide + recoil * .23, 'YXZ');
    this.head.rotation.set(this.aimPitch * .44 - .04 * run, .05 * recoil, -.09 * recoil);
    this.gear.rotation.set(this.aimPitch * .57 - run * .17 - falling * .35 + kick * .12 - (player.bracing ? .5 : .2 * this.stance), .04 * run, -.12 * run);
    this.gear.position.set(.084, .228 + inhale - (player.bracing ? .067 : 0), -.24 + recoil * .055 + kick * .045);
    this.gear.updateMatrix();
    for (const arm of this.arms) {
      scratch.copy(arm.grip).applyMatrix4(this.gear.matrix);
      joint(arm.shoulder, scratch, arm.pole, .295, .282, knee);
      segment(arm.upper, arm.shoulder, knee);
      segment(arm.fore, knee, scratch);
      arm.fore.scale.y = knee.distanceTo(scratch) / .282;
    }
    for (const [index, leg] of this.legs.entries()) {
      const phase = this.stride + index * Math.PI;
      const span = Math.cos(phase) * (.23 + .076 * run) * gait;
      const lifted = Math.max(0, Math.sin(phase)) * (.10 + .09 * run) * gait;
      const travel = Math.max(.1, speed);
      footTarget.set(leg.origin.x + span * localSide / travel * .49 + (index ? 1 : -1) * falling * .09,
        .084 - hipRise + lifted + (!player.grounded ? .13 : 0) + falling * .46,
        -span * localForward / travel + this.stance * (index ? -.35 : -.13) + (falling ? .22 * index : 0)
          + (player.grounded ? 0 : .10 * (index ? 1 : -1)));
      joint(leg.origin, footTarget, kneePole, .424, .413, knee);
      segment(leg.thigh, leg.origin, knee);
      segment(leg.shin, knee, footTarget);
      leg.shin.scale.y = knee.distanceTo(footTarget) / .413;
      leg.boot.position.copy(footTarget);
      leg.boot.rotation.set(-.16 * gait * Math.sin(phase) + falling * .4, (index ? -.11 : .11), 0);
    }
    const ground = surfaceBelow(player, map, walls);
    const altitude = Math.max(0, player.h - ground);
    this.shadow.position.set(player.x, ground + .017, player.y);
    this.shadow.rotation.z = this.hipsYaw;
    this.shadow.scale.set(.89 + altitude * .26 + falling * .47, .72 + altitude * .26, 1);
    this.shadow.material.opacity = .8 * Math.exp(-1.6 * altitude);
  }
}
