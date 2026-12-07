import * as T from 'three';
import { SPEED, WELL_RADIUS, weapons, fighterEyes, heading, type Decoy, type Effect, type Fighter, type HardlightWall, type Hero, type Point } from '../shared/game.js';
import { defaultMap, type MapId } from '../shared/maps.js';
import { tunnelLamps } from '../shared/switchyard.js';
import { Carbine } from './carbine.js';
import { CombatEffects, type CombatVisuals } from './combat-effects.js';
import { buildForest, forestHorizon, forestSun } from './greenreach.js';
import { Operator } from './operator.js';
import { buildMap, buildSky, skyHorizon, sunDirection, WarehouseAtmosphere } from './switchyard.js';

const profiles = [
  { ratio: .72, shadow: 512, warm: 2.5, ambient: 1.45, fill: .62, flash: 1.8, sparks: 4 },
  { ratio: 1, shadow: 1024, warm: 3.3, ambient: 1.55, fill: .74, flash: 7.5, sparks: 8 },
  { ratio: 1.5, shadow: 2048, warm: 3.5, ambient: 1.56, fill: .79, flash: 12, sparks: 13 },
];
const showcases = {
  switchyard: { pose: { x: 20.96, y: 25.76, h: .024, aim: Math.PI - .78 }, camera: [17.62, .96, 25.92], target: [25, .08, 22.64], light: [19.2, 2.65, 26.8] },
<<<<<<< Updated upstream
  greenreach: { pose: { x: 16.5, y: 18.7, h: .024, aim: Math.PI - .31 }, camera: [12.4, 1.15, 17.55], target: [34, 1.75, 15.2], light: [14.1, 3, 17.2] },
} as const;
=======
  greenreach: { pose: { x: 16.5, y: 18.7, h: .024, aim: Math.PI - .31 }, camera: [12.4, 1.04, 17.55], target: [34, 1.75, 15.2], light: [14.1, 3, 17.2] },
  'neon-ward': { pose: { x: 19.65, y: 23.95, h: .024, aim: Math.PI - .41 }, camera: [15.45, 1.03, 22.65], target: [33, 1.5, 20.8], light: [17.45, 3.1, 23.4] },
} as const satisfies Record<MapId, object>;
const environments = {
  switchyard: { horizon: skyHorizon, zenith: '#6b8291', fog: .020, direction: sunDirection, sun: '#ffce8e', sky: '#dadce1', ground: '#b5a084', fill: '#bad8f4', brightness: 1, ambient: 1, bounce: 1 },
  greenreach: { horizon: forestHorizon, zenith: '#81a8b1', fog: .024, direction: forestSun, sun: '#ffe5b2', sky: '#d7ede0', ground: '#718568', fill: '#b8dfc9', brightness: 1, ambient: 1.18, bounce: 1 },
  'neon-ward': { horizon: '#2c2349', zenith: '#121932', fog: .016, direction: new T.Vector3(-.43, .75, -.5).normalize(),
    sun: '#b4bfff', sky: '#b6bdf8', ground: '#a369a5', fill: '#b1a3ff', brightness: .49, ambient: .83, bounce: .63 },
} satisfies Record<MapId, object>;
type World = { group: T.Group; sky: ReturnType<typeof buildSky>; animate?: (now: number, motion: boolean) => void };
const barrierShape = new T.BoxGeometry();
const barrierOutline = new T.EdgesGeometry(barrierShape);
type WallModel = T.Mesh<T.BoxGeometry, T.MeshBasicMaterial>;
type AbilityVisuals = CombatVisuals & { decoys?: Decoy[]; walls?: HardlightWall[] };
>>>>>>> Stashed changes
type ViewMotion = { speed: number; side: number; tick: number; surge: boolean; arc: boolean; firing: boolean; reload: number; visible: boolean; ads: boolean; preview?: { path: Point[]; target: Point; well: boolean } };

export class Renderer {
  readonly output: T.WebGLRenderer;
  private scene = new T.Scene();
  private weaponScene = new T.Scene();
  private camera = new T.PerspectiveCamera(67, 1, .055, 2500);
  private map: MapId = defaultMap;
  private yard = new T.Group();
  private forest?: T.Group;
  private sky: ReturnType<typeof buildSky>;
  private forestSky?: ReturnType<typeof buildSky>;
  private adsBlend = 0;
  private targetRing = new T.Mesh(new T.RingGeometry(.94, 1, 64).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: '#cf9eff', transparent: true, opacity: .85, side: T.DoubleSide, depthWrite: false }));
  private aimPath = new T.Line(new T.BufferGeometry(),
    new T.LineDashedMaterial({ color: '#e5b7ff', dashSize: .2, gapSize: .13, transparent: true, opacity: .9 }));
  private gunCamera = new T.PerspectiveCamera(62, 1, .03, 8);
  private weapon: Carbine;
  private flashLight = new T.PointLight('#ffbc70', 0, 4, 1.6);
  private tunnelLights = [new T.PointLight('#ffb870', 0, 10, 2), new T.PointLight('#ffcc8d', 0, 10, 2)];
  private ambient = new T.HemisphereLight('#dadce1', '#b5a084');
  private sun = new T.DirectionalLight('#ffce8e');
  private fill = new T.DirectionalLight('#bad8f4');
  private atmosphere: WarehouseAtmosphere;
  private showcase?: Operator;
  private showcaseRole: Hero = 'volt';
  private showcaseVisible = false;
  private stage = new T.Group();
  private stageLight = new T.PointLight('#ffe0af', 0, 6, 2);
  private reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  private actors = new Map<string, Operator>();
  private holograms = new Map<string, Operator>();
  private walls = new Map<string, WallModel>();
  private wallTexture?: T.CanvasTexture;
  private effects: CombatEffects;
  private viewRoll = 0;
  private recoilAt = -1000;
  private last = 0;
  private hasPOV = false;
  private quality = 1;
  private muzzlePoint = new T.Vector3();
  private aimTurn = new T.Vector2();
  private previousAim?: { aim: number; pitch: number };
  private nextShadow = 0;

  constructor(private canvas: HTMLCanvasElement) {
    this.output = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
    this.output.autoClear = false;
    this.output.outputColorSpace = T.SRGBColorSpace;
    this.output.toneMapping = T.ACESFilmicToneMapping;
    this.output.toneMappingExposure = 1.12;
    this.output.shadowMap.enabled = true;
    this.output.shadowMap.type = T.PCFShadowMap;
    this.output.shadowMap.autoUpdate = false;
    this.scene.background = new T.Color(skyHorizon);
    this.scene.fog = new T.FogExp2(skyHorizon, .020);
    this.sun.target.position.set(29, 0, 15);
    this.sun.position.copy(this.sun.target.position).addScaledVector(sunDirection, 100);
    this.sun.castShadow = true;
    const shadow = this.sun.shadow;
    Object.assign(shadow.camera, { left: -66, right: 66, top: 42, bottom: -42, near: 36, far: 169 });
    shadow.camera.updateProjectionMatrix();
    shadow.normalBias = .055;
    shadow.bias = -.0002;
    this.fill.position.set(25, 14, -19);
    this.scene.add(this.ambient, this.flashLight, this.sun, this.sun.target, this.fill, ...this.tunnelLights);
    this.sky = buildSky(this.yard);
    this.aimPath.geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(96 * 3), 3));
    this.aimPath.geometry.setAttribute('lineDistance', new T.BufferAttribute(new Float32Array(96), 1));
    this.targetRing.visible = this.aimPath.visible = false;
    this.aimPath.frustumCulled = false;
    this.scene.add(this.targetRing, this.aimPath);
    buildMap(this.yard);
    this.atmosphere = new WarehouseAtmosphere(this.yard);
    this.scene.add(this.yard);
    const outline = new T.Mesh(new T.RingGeometry(.75, .758, 64).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({ color: '#edd9a4', transparent: true, opacity: .7, depthWrite: false }));
    const marks = new T.Mesh(new T.RingGeometry(.81, .827, 32, 1, .36, Math.PI * .56).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({ color: '#edd9a4', transparent: true, opacity: .47, depthWrite: false }));
    this.stage.position.set(showcases.switchyard.pose.x, .028, showcases.switchyard.pose.y);
    this.stage.add(outline, marks);
    this.stage.visible = false;
    this.stageLight.position.set(19.2, 2.65, 26.8);
    this.scene.add(this.stage, this.stageLight);
    this.weaponScene.add(new T.HemisphereLight('#dfedf2', '#645a4e', 1.83));
    const key = new T.DirectionalLight('#ffdbac', 2.6);
    key.position.set(-3, 5, -2);
    const fill = new T.DirectionalLight('#b4d4e7', .73);
    fill.position.set(4, 1, 3);
    this.weaponScene.add(key, fill);
    this.weapon = new Carbine(this.weaponScene);
    this.effects = new CombatEffects(this.scene);
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.setQuality(1);
  }

  setQuality(quality: number) {
    const profile = profiles[quality] ?? profiles[1];
    this.quality = profiles.indexOf(profile);
    this.sun.intensity = profile.warm;
    this.ambient.intensity = profile.ambient;
    this.fill.intensity = profile.fill;
    const shadow = this.sun.shadow;
    if (shadow.map && shadow.mapSize.x !== profile.shadow) {
      shadow.map.dispose();
      shadow.map = null;
    }
    shadow.mapSize.setScalar(profile.shadow);
    this.atmosphere.setQuality(this.quality);
    this.output.shadowMap.needsUpdate = true;
    this.resize();
  }

  selectOperator(hero: Hero) { this.showcaseRole = hero; }

  setMap(map: MapId) {
    if (map === this.map) return;
    const forest = map === 'greenreach';
    if (forest && !this.forest) {
      this.forest = new T.Group();
      buildForest(this.forest);
      this.forestSky = buildSky(this.forest, forestHorizon, '#81a8b1');
      this.scene.add(this.forest);
    }
    this.map = map;
    this.yard.visible = !forest;
    if (this.forest) this.forest.visible = forest;
    this.scene.background = new T.Color(forest ? forestHorizon : skyHorizon);
    this.sun.position.copy(this.sun.target.position).addScaledVector(forest ? forestSun : sunDirection, 100);
    this.sun.color.set(forest ? '#ffe5b2' : '#ffce8e');
    this.ambient.color.set(forest ? '#d7ede0' : '#dadce1');
    this.ambient.groundColor.set(forest ? '#718568' : '#b5a084');
    this.fill.color.set(forest ? '#b8dfc9' : '#bad8f4');
    const { pose, light } = showcases[map];
    this.stage.position.set(pose.x, pose.h + .004, pose.y);
    this.stageLight.position.set(light[0], light[1], light[2]);
    this.output.shadowMap.needsUpdate = true;
  }

  private poseShowcase(show: boolean, now: number, dt: number) {
    if (show !== this.showcaseVisible) {
      this.output.shadowMap.needsUpdate = true;
      this.showcaseVisible = this.stage.visible = show;
      this.stageLight.intensity = show ? 11 : 0;
    }
    if (!show) {
      this.showcase?.hide();
      return;
    }
    if (this.showcase?.role !== this.showcaseRole) {
      this.showcase?.dispose();
      this.showcase = new Operator(this.scene, this.showcaseRole);
      this.output.shadowMap.needsUpdate = true;
    }
    const motionTime = this.reducedMotion.matches ? 0 : now;
    const pose = showcases[this.map].pose;
    this.showcase.pose({ ...pose, grounded: true, hp: 100, pitch: -.14, aim: pose.aim + Math.sin(motionTime * .00064) * .07 }, motionTime, dt, this.map);
    this.showcase.castShadow(this.quality > 0);
  }

  private resize() {
    const cap = profiles[this.quality].ratio;
    const limit = Math.sqrt(2_450_000 / Math.max(1, this.canvas.clientWidth * this.canvas.clientHeight));
    this.output.setPixelRatio(Math.min(window.devicePixelRatio, cap, limit));
    const width = Math.max(1, this.canvas.clientWidth);
    const height = Math.max(1, this.canvas.clientHeight);
    this.output.setSize(width, height, false);
    this.camera.aspect = this.gunCamera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.gunCamera.updateProjectionMatrix();
  }

  fire(now: number) { this.recoilAt = now; }
  reset() {
    this.hasPOV = false;
    this.previousAim = undefined;
    this.viewRoll = 0;
    this.effects.reset();
    this.recoilAt = -1000;
    this.weapon.reset();
    for (const model of this.actors.values()) model.hide();
    this.drawDeployables([], [], 0, 0, 0);
    this.output.shadowMap.needsUpdate = true;
  }

  private wallPanel() {
    if (!this.wallTexture) {
      const canvas = document.createElement('canvas');
      canvas.width = 384;
      canvas.height = 160;
      const pen = canvas.getContext('2d')!;
      pen.fillStyle = '#f68142';
      pen.fillRect(0, 0, 384, 160);
      pen.strokeStyle = '#ffd2a7';
      pen.lineWidth = 3;
      pen.strokeRect(2, 2, 380, 156);
      for (let y = 9; y < 160; y += 9) {
        pen.fillStyle = y % 27 === 0 ? '#ffc184' : '#d9552d';
        pen.fillRect(0, y, 384, 2);
      }
      pen.strokeStyle = '#ffc58d';
      pen.lineWidth = 1;
      for (let x = 24; x < 384; x += 48) {
        pen.beginPath();
        pen.moveTo(x - 15, 0);
        pen.lineTo(x + 15, 160);
        pen.stroke();
      }
      this.wallTexture = new T.CanvasTexture(canvas);
      this.wallTexture.colorSpace = T.SRGBColorSpace;
    }
    const mesh = new T.Mesh(barrierShape, new T.MeshBasicMaterial({ map: this.wallTexture, toneMapped: false, transparent: true, depthWrite: false }));
    const outline = new T.LineSegments(barrierOutline, new T.LineBasicMaterial({ color: '#ffd5ae', toneMapped: false }));
    mesh.add(outline);
    this.scene.add(mesh);
    return mesh;
  }

  private drawDeployables(decoys: Decoy[], walls: HardlightWall[], now: number, dt: number, tick: number) {
    const activeDecoys = new Set<string>();
    for (const decoy of decoys) {
      const id = `${decoy.owner}/${decoy.at}`;
      activeDecoys.add(id);
      let model = this.holograms.get(id);
      if (!model) {
        model = new Operator(this.scene, 'ghostwire', true);
        this.holograms.set(id, model);
      }
      const remaining = T.MathUtils.clamp((decoy.until - tick) / 20, 0, 1);
      model.pose({ ...decoy, pitch: 0, hp: 100 }, this.reducedMotion.matches ? 0 : now, dt, this.map, walls, remaining);
    }
    for (const [id, model] of this.holograms) if (!activeDecoys.has(id)) {
      model.dispose();
      this.holograms.delete(id);
    }
    const activeWalls = new Set<string>();
    for (const wall of walls) {
      const id = `${wall.owner}/${wall.at}`;
      activeWalls.add(id);
      let model = this.walls.get(id);
      if (!model) { model = this.wallPanel(); this.walls.set(id, model); }
      model.position.set(wall.x + wall.w / 2, wall.h + wall.height / 2, wall.y + wall.d / 2);
      model.scale.set(wall.w, wall.height, wall.d);
      model.material.opacity = .48 + .14 * Math.min(1, (wall.until - tick) / 42);
    }
    for (const [id, model] of this.walls) if (!activeWalls.has(id)) {
      (model.children[0] as T.LineSegments<T.EdgesGeometry, T.LineBasicMaterial>).material.dispose();
      model.material.dispose();
      this.scene.remove(model);
      this.walls.delete(id);
    }
  }

  private actor(player: Fighter) {
    const role = player.dummy ? 'sentinel' : player.hero;
    let model = this.actors.get(player.id);
    if (!model || model.role !== role) {
      model?.dispose();
      model = new Operator(this.scene, role);
      this.actors.set(player.id, model);
    }
    return model;
  }

  private projectGun(point: T.Object3D) {
    point.getWorldPosition(this.muzzlePoint);
    const standoff = this.muzzlePoint.length();
    return this.muzzlePoint.project(this.gunCamera).unproject(this.camera)
      .sub(this.camera.position).normalize().multiplyScalar(standoff).add(this.camera.position);
  }

  previewShot(origin: Point, end: Point, input: number, now: number) {
    const muzzle = this.hasPOV ? this.projectGun(this.weapon.muzzle) : undefined;
    const from = muzzle ? { x: muzzle.x, y: muzzle.z, h: muzzle.y } : origin;
    this.effects.tracer(from, end, now, input);
  }

  accept(effect: Effect, players: Fighter[], local: string, now: number, predicted = false) {
    const quality = this.quality;
    if (effect.kind === 'shot' && effect.end) {
      const actor = this.actors.get(effect.owner);
      const muzzle = effect.owner === local && this.hasPOV
        ? this.projectGun(this.weapon.muzzle) : actor?.muzzlePosition(this.muzzlePoint);
      const from = muzzle ? { x: muzzle.x, y: muzzle.z, h: muzzle.y } : effect;
      actor?.fire(now);
      if (predicted) this.effects.confirmTracer(effect.input, effect.end);
      else this.effects.tracer(from, effect.end, now);
      if (effect.impact && effect.impact.material !== 'fighter') {
        this.effects.sparks(effect.end, now, profiles[quality].sparks, effect.impact);
      }
    }
    if (effect.kind === 'dash') this.effects.warp(effect, now, quality);
    if (effect.kind === 'well') this.effects.sparks(effect, now, 9 + quality * 4, undefined, new T.Color('#c178ff'));
    if (effect.kind === 'hardlight' || effect.kind === 'decoy') {
      this.effects.sparks(effect, now, 5 + quality * 2, undefined, new T.Color(effect.kind === 'hardlight' ? '#ffa477' : '#67efcf'));
    }
    if (effect.kind === 'hit' || effect.kind === 'elim') {
      this.effects.sparks(effect, now, (effect.kind === 'elim' ? 5 : 2) + quality, { material: 'fighter' });
      const target = effect.target !== local && players.find(player => player.id === effect.target);
      if (target) this.actor(target).hit(now, effect.kind === 'elim');
    }
  }

  draw(now: number, players: Fighter[], localId: string, abilities: AbilityVisuals, pov?: Fighter, motion?: ViewMotion) {
    const dt = Math.min(50, now - this.last);
    this.last = now;
    const profile = profiles[this.quality];
<<<<<<< Updated upstream
    this.poseShowcase(!pov && this.canvas.clientWidth >= 850 && this.canvas.clientHeight >= 660, now, dt);
    const forest = this.map === 'greenreach';
    if (!forest) this.atmosphere.pose(now);
=======
    this.poseShowcase(!pov && this.canvas.clientWidth >= 680 && this.canvas.clientHeight >= 580, now, dt);
    const environment = environments[this.map];
    const walls = abilities.walls ?? [];
    if (this.map === 'switchyard') this.atmosphere.pose(now);
>>>>>>> Stashed changes
    this.hasPOV = Boolean(pov);
    const ease = 1 - Math.exp(-dt / 72);
    const reduced = this.reducedMotion.matches;
    this.adsBlend = T.MathUtils.lerp(this.adsBlend, motion?.ads ? 1 : 0, ease);
    const baseFov = 67 + (motion?.surge ? (reduced ? 2 : 8.2) : 0);
    const fov = T.MathUtils.lerp(baseFov, weapons[pov?.weapon ?? 'carbine'].fov, this.adsBlend);
    if (Math.abs(this.camera.fov - fov) > .01) {
      this.camera.fov += (fov - this.camera.fov) * ease;
      this.camera.updateProjectionMatrix();
    }
    if (pov) {
      if (this.previousAim) {
        const delta = pov.aim - this.previousAim.aim;
        this.aimTurn.set(T.MathUtils.clamp(Math.atan2(Math.sin(delta), Math.cos(delta)) * 1.3, -.14, .14),
          T.MathUtils.clamp((pov.pitch - this.previousAim.pitch) * -.9, -.094, .094));
      }
      this.previousAim = pov;
      const eye = fighterEyes(pov);
      this.camera.position.set(eye.x, eye.h, eye.y);
      const direction = heading(pov.aim, pov.pitch);
      this.camera.lookAt(eye.x + direction.x, eye.h + direction.h, eye.y + direction.y);
      const step = Math.cos(pov.stride * Math.PI) * Math.min(1, (motion?.speed ?? 0) / SPEED);
      const tilt = reduced ? 0 : (motion?.side ?? 0) * -.0027 + step * .007 + (pov.low ? .039 : 0);
      this.viewRoll += (tilt - this.viewRoll) * ease;
      this.camera.rotateZ(this.viewRoll * (1 - this.adsBlend));
    } else {
      const orbit = reduced ? 0 : Math.sin(now * .00021);
      const { camera, target } = showcases[this.map];
      this.camera.position.set(camera[0] + orbit * .14, camera[1] + orbit * .038, camera[2] + orbit * .16);
      this.camera.lookAt(target[0], target[1], target[2]);
      this.previousAim = undefined;
      this.viewRoll = 0;
      this.aimTurn.set(0, 0);
    }
    this.camera.updateMatrixWorld();
    (forest ? this.forestSky! : this.sky).position.copy(this.camera.position);
    const preview = motion?.preview;
    this.targetRing.visible = Boolean(preview);
    this.aimPath.visible = Boolean(preview?.path.length);
    if (preview) {
      this.targetRing.position.set(preview.target.x, preview.target.h + .027, preview.target.y);
      this.targetRing.scale.setScalar(preview.well ? WELL_RADIUS : .72);
      if (preview.path.length) {
        const shape = this.aimPath.geometry;
        const positions = shape.getAttribute('position');
        const distances = shape.getAttribute('lineDistance');
        let length = 0;
        for (const [index, point] of preview.path.entries()) {
          const previous = preview.path[index - 1];
          if (previous) length += Math.hypot(point.x - previous.x, point.y - previous.y, point.h - previous.h);
          positions.setXYZ(index, point.x, point.h + .03, point.y);
          distances.setX(index, length);
        }
        positions.needsUpdate = distances.needsUpdate = true;
        shape.setDrawRange(0, preview.path.length);
      }
    }
    const tunnel = !forest && pov && pov.h < -.25;
    const nearby = tunnel ? [...tunnelLamps].sort((a, b) => Math.abs(a.x - pov.x) - Math.abs(b.x - pov.x)) : [];
    const fog = this.scene.fog as T.FogExp2;
    fog.color.set(tunnel ? '#302e2b' : forest ? forestHorizon : skyHorizon);
    fog.density = tunnel ? .047 : forest ? .024 : .020;
    this.ambient.intensity = profile.ambient * (tunnel ? .46 : forest ? 1.18 : 1);
    this.fill.intensity = profile.fill * (tunnel ? .27 : 1);
    for (const [index, light] of this.tunnelLights.entries()) {
      const lamp = nearby[index];
      light.intensity = lamp ? (this.quality > 0 || index === 0 ? 12 : 0) : 0;
      if (lamp) light.position.set(lamp.x, lamp.h - .15, lamp.y);
    }
    const living = new Set<string>();
    for (const player of players) {
      if (player.id === localId) continue;
      if (!player.hp && !this.actors.get(player.id)?.collapseVisible(now)) continue;
      const model = this.actor(player);
      living.add(player.id);
      model.pose(player, now, dt, this.map, walls);
      model.markAlly(Boolean(pov?.team && pov.team === player.team && player.hp));
      model.castShadow(this.quality === 2);
    }
    for (const [id, model] of this.actors) if (!living.has(id)) {
      model.hide();
      if (!players.some(player => player.id === id)) { model.dispose(); this.actors.delete(id); }
    }
    this.drawDeployables(abilities.decoys ?? [], walls, now, dt, motion?.tick ?? 0);
    const age = now - this.recoilAt;
    if (pov && motion?.visible) {
      this.weapon.equip(pov.weapon, pov.hero);
      this.weapon.pose(now, dt, age, Math.min(1.5, motion.speed / SPEED) * (pov.grounded ? 1 : .3),
        motion.firing ? 0 : Math.max(pov.sprintBlend, Number(motion.surge)), motion.reload,
        this.gunCamera.aspect, this.aimTurn, this.quality, pov.stride, motion.arc, this.adsBlend, pov.bracing ? 1 : pov.maneuver ? .7 : 0);
      this.flashLight.color.set(motion.arc ? '#60ccff' : '#ffbc70');
      this.flashLight.intensity = motion.arc ? profile.flash * .62 : age < 48 ? profile.flash * (1 - age / 48) : 0;
      this.flashLight.position.copy(this.projectGun(motion.arc ? this.weapon.emitter : this.weapon.muzzle));
    } else this.flashLight.intensity = 0;
    this.effects.draw(now, abilities, players, localId, motion?.tick ?? 0, this.quality, tell => {
      if (tell.owner === localId && motion?.visible) return this.projectGun(this.weapon.emitter).clone();
      return this.actors.get(tell.owner)?.muzzlePosition(new T.Vector3());
    });
    this.output.clear();
    if (now > this.nextShadow && (this.quality === 2 || (this.quality > 0 && this.showcaseVisible))) {
      this.output.shadowMap.needsUpdate = true;
      this.nextShadow = now + (this.showcaseVisible ? 85 : 45);
    }
    this.output.render(this.scene, this.camera);
    if (motion?.visible && !(pov?.weapon === 'sniper' && this.adsBlend > .76)) {
      this.output.clearDepth();
      this.output.render(this.weaponScene, this.gunCamera);
    }
  }
}
