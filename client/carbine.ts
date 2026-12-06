import * as T from 'three';
import { Parts, segment } from './model-parts.js';

const material = new T.MeshPhongMaterial({ color: '#ffffff', vertexColors: true, specular: '#4a5552', shininess: 37 });
const textile = new T.MeshLambertMaterial({ color: '#ffffff', vertexColors: true });
const ink = '#202a2c';
const graphite = '#303b3d';
const steel = '#687674';
const green = '#546b57';
const edge = '#879580';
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
  rifle.chamfer(ink, 0, .101, -.21, .081, .045, .155, .011);
  rifle.chamfer(graphite, 0, .128, -.215, .071, .067, .127, .018);
  rifle.cylinder(ink, 0, .132, -.282, .029, .034, .022, true);
  rifle.cylinder('#508381', 0, .132, -.295, .024, .024, .006, true);
  rifle.cylinder(ink, 0, .132, -.146, .033, .028, .022, true);
  rifle.cylinder('#244a47', 0, .132, -.132, .025, .025, .007, true);
  rifle.oval('#84ac93', -.009, .143, -.127, .015, .007, .006);
  rifle.chamfer(pin, -.032, .168, -.208, .011, .005, .063, .002);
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

export class Carbine {
  readonly root = new T.Group();
  readonly muzzle = new T.Object3D();
  private mag = new T.Mesh(magazine(), material);
  private bolt = new T.Mesh(new Parts().chamfer(steel, 0, 0, 0, .013, .022, .103, .004).finish(), material);
  private flash = new T.Mesh(flashGeometry(), new T.MeshBasicMaterial({
    vertexColors: true, transparent: true, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false,
  }));
  private gloves = [new T.Mesh(glove(true), textile), new T.Mesh(glove(false), textile)];
  private sleeves: T.Mesh[];
  private wrists = [new T.Vector3(), new T.Vector3()];
  private elbows = [new T.Vector3(-.235, -.169, .125), new T.Vector3(.181, -.178, .343)];
  private gait = 0;
  private cadence = 0;
  private running = 0;
  private reloadSpan = 0;

  constructor(scene: T.Scene) {
    const cuff = sleeve();
    this.sleeves = [new T.Mesh(cuff, textile), new T.Mesh(cuff, textile)];
    this.muzzle.position.set(0, .008, -.834);
    this.muzzle.add(this.flash);
    this.root.add(new T.Mesh(body(), material), this.mag, this.bolt, this.muzzle, ...this.sleeves, ...this.gloves);
    scene.add(this.root);
    this.flash.visible = false;
  }

  pose(now: number, dt: number, elapsedShot: number, moving: number, sprint: boolean, reloadRemaining: number, aspect: number) {
    const soften = 1 - Math.exp(-dt / 87);
    this.gait = T.MathUtils.lerp(this.gait, moving, soften);
    this.running = T.MathUtils.lerp(this.running, sprint ? moving : 0, soften);
    this.cadence += dt * (.0085 + this.running * .005) * this.gait;
    if (reloadRemaining <= 0) this.reloadSpan = 0;
    else if (!this.reloadSpan || reloadRemaining > this.reloadSpan) this.reloadSpan = reloadRemaining + .035;
    const progress = this.reloadSpan ? 1 - reloadRemaining / this.reloadSpan : 0;
    const ease = T.MathUtils.smoothstep;
    const dip = this.reloadSpan ? ease(progress, 0, .22) * (1 - ease(progress, .69, 1)) : 0;
    const release = ease(progress, .16, .49) * (1 - ease(progress, .50, .79));
    const reach = ease(progress, .03, .25) * (1 - ease(progress, .78, .99));
    const recoil = elapsedShot < 155 ? Math.exp(-elapsedShot / 41) : 0;
    const rebound = elapsedShot > 22 && elapsedShot < 174 ? Math.sin((elapsedShot - 22) / 152 * Math.PI) * .13 : 0;
    const narrow = Math.max(0, 1.45 - aspect);
    this.root.position.set(.205 - narrow * .059 + Math.sin(this.cadence) * this.gait * .015 + this.running * .038,
      -.205 + Math.cos(this.cadence * 2) * this.gait * .011 - dip * .082 - this.running * .082,
      -.245 + recoil * .064 - rebound * .021);
    this.root.rotation.set(recoil * .104 - rebound * .12 - dip * .19 - this.running * .235,
      -.067 - dip * .20 - this.running * .26, -.041 - dip * .39 - this.running * .24);
    this.mag.position.set(-release * .065, -.057 - release * .29, -.137 + release * .084);
    this.mag.rotation.set(.08 + release * .14, -release * .24, -release * .24);
    this.bolt.position.set(-.058, .013, -.087 + recoil * .06);
    this.wrists[0].set(
      T.MathUtils.lerp(-.078, this.mag.position.x - .059, reach), T.MathUtils.lerp(-.049, this.mag.position.y - .093, reach),
      T.MathUtils.lerp(-.367, this.mag.position.z + .033, reach),
    );
    this.wrists[1].set(.023, -.088, .093);
    for (let i = 0; i < this.gloves.length; i++) {
      this.gloves[i].position.copy(this.wrists[i]);
      this.gloves[i].rotation.set(i ? .66 : .24 - reach * .37, i ? -.13 : .32 + reach * .44, i ? .23 : -.26 - reach * .42);
      segment(this.sleeves[i], this.elbows[i], this.wrists[i]);
    }
    this.flash.visible = elapsedShot < 57;
    this.flash.rotation.z = Math.floor(now / 20) * 1.12;
    this.flash.scale.setScalar(.71 + .55 * recoil);
    this.flash.material.opacity = Math.max(0, (1 - elapsedShot / 60) * .92);
  }
}
