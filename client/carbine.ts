import * as T from 'three';
import { RELOAD_STAGES, type Hero, type Weapon } from '../shared/game.js';
import { Parts, segment, shadowTexture } from './model-parts.js';

const material = new T.MeshPhongMaterial({ color: '#ffffff', vertexColors: true, specular: '#575959', shininess: 43 });
const textile = new T.MeshLambertMaterial({ color: '#ffffff', vertexColors: true });
const ink = '#202a2c';
const graphite = '#303b3d';
const steel = '#687674';
const green = '#72684d';
const edge = '#aaa085';
const pin = '#a3aa92';
const seal = '#253431';

function body() {
  const rifle = new Parts();
  rifle.plate(graphite, [[-.31,.017],[-.274,.062],[-.025,.064],[.142,.044],[.16,.009],[.112,-.047],[-.248,-.052],[-.307,-.031]],
    0, 0, 0, .095, .012, true);
  rifle.plate(green, [[-.292,-.028],[-.234,-.063],[-.087,-.062],[.027,-.039],[.139,-.035],[.139,-.005],[-.24,.017]],
    0, 0, 0, .104, .007, true);
  rifle.plate(steel, [[-.282,.056],[-.266,.075],[.117,.067],[.134,.055],[.102,.039],[-.262,.04]],
    0, 0, 0, .101, .005, true);
  rifle.plate(graphite, [[-.608,-.041],[-.619,.012],[-.584,.049],[-.317,.049],[-.29,.024],[-.308,-.044]],
    0, 0, 0, .098, .012, true);
  for (const side of [-1, 1]) {
    rifle.plate(green, [[-.596,-.026],[-.589,.027],[-.306,.027],[-.307,-.027]],
      side * .055, 0, 0, .013, .005, true);
    for (let i = 0; i < 5; i++) {
      const z = -.564 + i * .043;
      rifle.chamfer(ink, side * .063, .007, z, .009, .012, .025, .005);
      rifle.chamfer(edge, side * .063, -.005, z, .008, .003, .022, .001);
    }
    rifle.chamfer(steel, side * .055, -.035, -.251, .012, .028, .043, .006);
    rifle.oval(ink, side * .056, -.01, .077, .012, .03, .03);
    for (const z of [-.29, -.193, .104]) rifle.oval(pin, side * .056, -.022, z, .008, .012, .012);
  }
  rifle.chamfer(ink, -.055, .017, -.073, .012, .037, .128, .006);
  rifle.chamfer(pin, -.061, .027, .101, .008, .012, .055, .003);
  for (let i = 0; i < 14; i++) rifle.chamfer(ink, 0, .077, -.581 + i * .043, .104, .012, .023, .003);
  rifle.cylinder(ink, 0, .008, -.67, .018, .024, .179, true);
  rifle.cylinder(steel, 0, .008, -.752, .023, .023, .056, true);
  rifle.cylinder(graphite, 0, .008, -.792, .025, .032, .066, true);
  rifle.cylinder('#0f1617', 0, .008, -.826, .016, .016, .005, true);
  rifle.chamfer(ink, 0, .049, -.578, .049, .045, .026, .005);
  rifle.chamfer(pin, 0, .075, -.578, .009, .024, .011, .003);
  rifle.plate(ink, [[.105,-.028],[.159,-.04],[.218,-.16],[.154,-.169],[.104,-.142],[.068,-.065]],
    0, 0, 0, .062, .012, true);
  for (let i = 0; i < 4; i++) rifle.chamfer(graphite, 0, -.084 - i * .016, .151 + i * .008, .078, .007, .042, .002);
  // Leave the trigger guard and stock as open silhouettes.
  rifle.plate(steel, [[-.035,-.05],[-.025,-.096],[.063,-.115],[.137,-.069],[.131,-.061],[.061,-.102],[-.014,-.089],[-.025,-.05]],
    0, 0, 0, .031, .004, true);
  rifle.cylinder(graphite, 0, .024, .228, .033, .036, .20, true);
  rifle.plate(green, [[.216,.049],[.394,.054],[.431,.034],[.432,-.018],[.411,-.045],[.297,-.045],[.22,-.006],
    [.237,.017],[.29,-.018],[.397,-.018],[.405,.011],[.381,.031],[.22,.032]], 0, 0, 0, .073, .007, true);
  rifle.chamfer(ink, 0, -.007, .431, .091, .103, .032, .01);
  rifle.chamfer(ink, 0, .106, -.198, .093, .045, .139, .011);
  rifle.chamfer(graphite, 0, .128, -.201, .096, .039, .119, .008);
  // The hood and posts form an open sight window.
  rifle.plate(graphite, [[-.042,.129],[-.048,.193],[-.042,.211],[-.028,.221],[.028,.221],[.042,.211],[.048,.193],
    [.042,.129],[.031,.129],[.034,.191],[.025,.207],[-.025,.207],[-.034,.191],[-.031,.129]], 0, 0, -.198, .091, .004);
  rifle.chamfer(steel, 0, .22, -.198, .054, .007, .073, .003);
  for (const x of [-.021, 0, .021]) rifle.oval(steel, x, .128, -.134, .012, .012, .007);
  rifle.chamfer(edge, -.047, .149, -.195, .007, .014, .039, .003);
  return rifle.finish();
}

function magazine() {
  const mag = new Parts().plate(ink, [[-.058,.031],[.057,.03],[.041,-.073],[.012,-.186],[-.089,-.178],[-.072,-.09]],
    0, 0, 0, .075, .009, true);
  mag.plate(green, [[-.051,.011],[.045,.009],[.03,-.075],[.007,-.16],[-.075,-.151],[-.06,-.081]],
    -.039, 0, 0, .009, .004, true);
  mag.chamfer(graphite, 0, -.179, -.04, .091, .02, .109, .006);
  for (let z = -.054; z < .03; z += .021) mag.chamfer(ink, -.046, -.078, z, .009, .108, .007, .003);
  return mag.finish();
}

function glove(left: boolean) {
  const hand = new Parts().oval(seal, 0, 0, .03, .079, .072, .119)
    .oval(graphite, 0, .022, .004, .077, .045, .082)
    .plate(ink, [[-.035,.02],[-.025,.033],[.024,.03],[.036,.016],[.023,-.007],[-.022,-.012]], 0, 0, -.022, .056, .006);
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * .017;
    hand.oval(graphite, x, -.002 - i * .002, -.031, .022, .039, .069 - i * .005);
    hand.oval(seal, x, -.022 - i * .002, -.047 + i * .003, .022, .041, .031);
  }
  hand.oval(ink, left ? .037 : -.037, -.015, -.005, .029, .038, .070);
  hand.chamfer(edge, 0, .038, .041, .035, .004, .015, .001);
  return hand.finish();
}

function sleeve() {
  return new Parts().sleeve('#3d4c47', 0, -.157, 0, .062, .044, .325, .89)
    .sleeve(seal, 0, -.304, 0, .049, .047, .076, .92)
    .chamfer(graphite, 0, -.278, -.037, .07, .049, .022, .011)
    .chamfer('#6a7e6a', 0, -.289, -.048, .034, .014, .006, .002).finish();
}

function flashGeometry() {
  const positions: number[] = [];
  const colors: number[] = [];
  const warm = new T.Color('#ff8e46');
  const pale = new T.Color('#fff6c7');
  for (let blade = 0; blade < 5; blade++) {
    const angle = blade * Math.PI * 2 / 5;
    const x = Math.cos(angle);
    const y = Math.sin(angle);
    positions.push(-y * .023, x * .023, .022, y * .023, -x * .023, .022, x * .092, y * .092, -.164 - blade * .011);
    for (const tint of [pale, pale, warm]) colors.push(tint.r, tint.g, tint.b);
  }
  const result = new T.BufferGeometry();
  result.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  result.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  return result;
}

function sniperBody() {
  const rifle = new Parts()
    .chamfer(graphite, 0, .01, -.12, .10, .108, .55)
    .chamfer(green, 0, -.045, -.38, .108, .076, .61)
    .chamfer(ink, 0, -.014, .235, .10, .092, .27)
    .chamfer(green, 0, .036, .25, .093, .04, .22)
    .chamfer(ink, 0, -.019, .37, .115, .121, .03)
    .chamfer(graphite, 0, -.105, .101, .06, .143, .092)
    .cylinder(steel, 0, .025, -.85, .018, .025, .68, true)
    .cylinder(ink, 0, .025, -1.19, .033, .032, .09, true)
    .cylinder(graphite, 0, .16, -.29, .036, .036, .33, true)
    .cylinder(steel, 0, .16, -.505, .053, .04, .115, true)
    .cylinder('#415e72', 0, .16, -.565, .044, .044, .01, true)
    .cylinder(ink, 0, .16, -.109, .045, .045, .093, true)
    .cylinder('#2a4b5c', 0, .16, -.061, .038, .038, .012, true)
    .cylinder(graphite, 0, .204, -.28, .027, .027, .056);
  for (const z of [-.39, -.205]) rifle.chamfer(steel, 0, .103, z, .069, .066, .048);
  for (let z = -.65; z < -.32; z += .053) rifle.chamfer(ink, 0, -.075, z, .102, .015, .018);
  return rifle.finish();
}

export class Carbine {
  readonly root = new T.Group();
  readonly muzzle = new T.Object3D();
  readonly emitter = new T.Object3D();
  private mag = new T.Mesh(magazine(), material);
  private bolt = new T.Mesh(new Parts().chamfer(steel, 0, 0, 0, .013, .022, .103, .004).finish(), material);
  private flash = new T.Mesh(flashGeometry(), new T.MeshBasicMaterial({
    vertexColors: true, transparent: true, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false,
  }));
  private flashHalo = new T.Sprite(new T.SpriteMaterial({
    map: shadowTexture((x, y) => Math.max(0, 1 - Math.hypot(x, y)) ** 2.6, 255),
    color: '#ffc182', blending: T.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false,
  }));
  private uniform = textile.clone();
  private gloves = [new T.Mesh(glove(true), this.uniform), new T.Mesh(glove(false), this.uniform)];
  private sleeves: T.Mesh[];
  private wrists = [new T.Vector3(), new T.Vector3()];
  private elbows = [new T.Vector3(-.235, -.169, .125), new T.Vector3(.181, -.178, .343)];
  private gait = 0;
  private running = 0;
  private channel = 0;
  private lowered = 0;
  private sway = new T.Vector2();
  private bodyMesh: T.Mesh;
  private sniperMesh = new T.Mesh(sniperBody(), material);
  private rifleMag: T.Mesh<T.BufferGeometry, T.MeshPhongMaterial>;
  private sniperMag = new T.Mesh(new Parts().chamfer(ink, 0, -.039, 0, .082, .115, .128).finish(), material);
  private lens: T.Mesh;
  private equipped: Weapon = 'carbine';
  private hero: Hero = 'volt';

  constructor(scene: T.Scene) {
    const cuff = sleeve();
    this.sleeves = [new T.Mesh(cuff, this.uniform), new T.Mesh(cuff, this.uniform)];
    this.muzzle.position.set(0, .008, -.834);
    this.flashHalo.position.z = -.02;
    this.muzzle.add(this.flash, this.flashHalo);
    this.root.add(this.emitter);
    const glass = new T.Mesh(new T.PlaneGeometry(.06, .066), new T.MeshBasicMaterial({
      color: '#8dd8d3', transparent: true, opacity: .19, side: T.DoubleSide, depthWrite: false,
    }));
    glass.position.set(0, .172, -.19);
    this.bodyMesh = new T.Mesh(body(), material);
    this.rifleMag = this.mag;
    this.lens = glass;
    this.sniperMesh.visible = this.sniperMag.visible = false;
    this.root.add(this.bodyMesh, this.sniperMesh, this.rifleMag, this.sniperMag, this.bolt, this.muzzle, ...this.sleeves, ...this.gloves, glass);
    scene.add(this.root);
    this.flash.visible = this.flashHalo.visible = false;
  }
  equip(weapon: Weapon, hero: Hero) {
    if (hero !== this.hero) {
      this.hero = hero;
      this.uniform.color.set(hero === 'ghostwire' ? '#79cbbc' : hero === 'bulwark' ? '#ecaa86' : '#ffffff');
    }
    if (weapon === this.equipped) return;
    this.equipped = weapon;
    const sniper = weapon === 'sniper';
    this.sniperMesh.visible = this.sniperMag.visible = sniper;
    this.lens.visible = this.bodyMesh.visible = this.rifleMag.visible = !sniper;
    this.mag = sniper ? this.sniperMag : this.rifleMag;
    this.muzzle.position.set(0, .023, sniper ? -1.24 : -.834);
  }

  reset() {
    this.gait = this.running = this.channel = this.lowered = 0;
    this.sway.set(0, 0);
  }

  pose(now: number, dt: number, elapsedShot: number, moving: number, sprint: number, progress: number, aspect: number,
    turn: T.Vector2, quality: number, stride: number, arc: boolean, ads: number, lower = 0) {
    const soften = 1 - Math.exp(-dt / 87);
    this.gait = T.MathUtils.lerp(this.gait, moving, soften);
    this.running = T.MathUtils.lerp(this.running, Math.min(1, moving) * sprint * (arc ? .28 : 1), soften);
    this.channel = T.MathUtils.lerp(this.channel, Number(arc), 1 - Math.exp(-dt / 56));
    this.lowered = T.MathUtils.lerp(this.lowered, lower, 1 - Math.exp(-dt / 50));
    const gait = stride * Math.PI;
    const ease = T.MathUtils.smoothstep;
    const [unlatch, magOut, seat, chamber] = RELOAD_STAGES;
    const dip = ease(progress, 0, unlatch) * (1 - ease(progress, chamber, 1));
    const release = ease(progress, unlatch, magOut) * (1 - ease(progress, .48, seat));
    const reach = ease(progress, .04, unlatch) * (1 - ease(progress, seat, .74));
    const charging = ease(progress, .70, chamber) * (1 - ease(progress, chamber, .96));
    const boltPull = ease(progress, .79, chamber) * (1 - ease(progress, chamber, .94));
    const recoil = elapsedShot < 170 ? (1 - Math.exp(-(elapsedShot + 8) / 8)) * Math.exp(-elapsedShot / 38) : 0;
    const rebound = elapsedShot > 22 && elapsedShot < 174 ? Math.sin((elapsedShot - 22) / 152 * Math.PI) * .13 : 0;
    const narrow = Math.max(0, 1.45 - aspect);
    this.sway.lerp(turn, 1 - Math.exp(-dt / 49));
    const breath = Math.sin(now * .003) * .003 * (1 - this.gait);
    this.root.position.set(.247 - narrow * .083 + Math.sin(gait) * this.gait * .016 + this.running * .038 + this.channel * .015,
      -.254 + Math.cos(gait * 2) * this.gait * .012 - dip * .078 - this.running * .082 + breath - this.channel * .058 - this.lowered * .16,
      -.31 + recoil * .104 - rebound * .021);
    this.root.rotation.set(this.sway.y + recoil * .165 - rebound * .12 - dip * .19 - this.running * .235 - this.channel * .11 - this.lowered * .28,
      -.068 + this.sway.x - dip * .20 - this.running * .26 - this.channel * .13,
      -.047 - this.sway.x * .42 - dip * .39 - this.running * .24);
    this.mag.position.set(-release * .065, -.057 - release * .29, -.137 + release * .084);
    this.mag.rotation.set(.08 + release * .14, -release * .24, -release * .24);
    this.mag.visible = progress < .39 || progress > .47;
    this.bolt.position.set(-.058, .013, -.087 + Math.max(recoil * .07, boltPull * .075));
    if (this.equipped === 'sniper') {
      const cycle = ease(elapsedShot, 145, 255) * (1 - ease(elapsedShot, 365, 530));
      this.bolt.position.x = -.055 - cycle * .022;
      this.bolt.position.z += cycle * .095;
      this.bolt.rotation.z = cycle * -.6;
    } else this.bolt.rotation.z = 0;
    this.wrists[0].set(
      T.MathUtils.lerp(-.078, this.mag.position.x - .059, reach), T.MathUtils.lerp(-.049, this.mag.position.y - .093, reach),
      T.MathUtils.lerp(-.367, this.mag.position.z + .033, reach),
    );
    this.wrists[0].lerp(this.bolt.position, charging * .95);
    this.wrists[0].x -= this.channel * .103;
    this.wrists[0].y += this.channel * .15;
    this.wrists[0].z -= this.channel * .11;
    this.emitter.position.copy(this.wrists[0]).add(new T.Vector3(0, .035, -.075));
    this.wrists[1].set(.023, -.088, .093);
    for (let i = 0; i < this.gloves.length; i++) {
      this.gloves[i].position.copy(this.wrists[i]);
      this.gloves[i].rotation.set(i ? .66 : .24 - reach * .37, i ? -.13 : .32 + reach * .44, i ? .23 : -.26 - reach * .42);
      segment(this.sleeves[i], this.elbows[i], this.wrists[i]);
    }
    this.flash.visible = elapsedShot < 57;
    this.flashHalo.visible = quality > 0 && this.flash.visible;
    this.flashHalo.scale.setScalar(.18 + recoil * .68);
    this.flashHalo.material.opacity = Math.max(0, 1 - elapsedShot / 57) * .78;
    this.flash.rotation.z = Math.floor(now / 20) * 1.12;
    this.flash.scale.setScalar(.71 + .55 * recoil);
    this.flash.material.opacity = Math.max(0, (1 - elapsedShot / 60) * .92);
    const alignment = ads * (1 - dip * .68);
    this.root.position.x = T.MathUtils.lerp(this.root.position.x, 0, alignment);
    this.root.position.y = T.MathUtils.lerp(this.root.position.y, -.174 + recoil * .012, alignment);
    this.root.rotation.y *= 1 - alignment;
    this.root.rotation.z *= 1 - alignment;
    this.root.rotation.x *= 1 - alignment * .8;
  }
}
