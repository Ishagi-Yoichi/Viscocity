import { DECOY_RADAR_TICKS, eyes, visible, WELL_RADIUS, type Decoy, type Fighter, type GravityField, type HardlightWall } from '../shared/game.js';
import { creek } from '../shared/greenreach.js';
import { defaultMap, maps, type MapId } from '../shared/maps.js';
import { avenue } from '../shared/neon-ward.js';

export class Radar {
  private map = document.createElement('canvas');
  private mapId?: MapId;
  private pen: CanvasRenderingContext2D;
  private scale = 1;
  private yPad = 0;
  private last = -1000;

  constructor(private canvas: HTMLCanvasElement) {
    this.pen = canvas.getContext('2d')!;
    this.map.width = canvas.width;
    this.map.height = canvas.height;
    this.setMap(defaultMap);
  }

  setMap(mapId: MapId) {
    if (mapId === this.mapId) return;
    this.mapId = mapId;
    this.last = -1000;
    const { canvas } = this;
    const { width, depth, blocks } = maps[mapId];
    this.scale = Math.min((canvas.width - 20) / width, (canvas.height - 32) / depth);
    this.yPad = (canvas.height - depth * this.scale) / 2;
    const pen = this.map.getContext('2d')!;
    pen.clearRect(0, 0, canvas.width, canvas.height);
    const forest = mapId === 'greenreach';
    const district = mapId === 'neon-ward';
    pen.fillStyle = forest ? '#18241ee8' : district ? '#1d1b2ae8' : '#141a1ee8';
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.fillStyle = forest ? '#344b36' : district ? '#303047' : '#253036';
    pen.fillRect(10, this.yPad, width * this.scale, depth * this.scale);
    if (forest) {
      pen.fillStyle = '#406f70';
      pen.fillRect(this.x(creek.west), this.yPad, (creek.east - creek.west) * this.scale, depth * this.scale);
    } else if (district) {
      pen.fillStyle = '#474659';
      pen.fillRect(10, this.y(avenue.north), width * this.scale, (avenue.south - avenue.north) * this.scale);
    } else {
      pen.fillStyle = '#394249';
      pen.fillRect(this.x(15), this.y(14), 26 * this.scale, 15.5 * this.scale);
    }
    for (const block of blocks) {
      if (block.surface || (!forest && block.h < 0 && block.w > 9) || block.h >= 4.3 || block.height < .21) continue;
      pen.fillStyle = forest ? block.material === 'timber' ? '#c0a26d' : block.material === 'rock' ? '#87907c' : '#6d7953'
        : district ? block.material === 'walk' && block.h > 2 ? '#7acfe5' : block.material === 'concrete' ? '#777089' : '#a488ac'
        : block.material === 'walk' && block.h > 2 ? '#b79b66'
        : block.material === 'cargo' ? '#536770' : block.h < 0 ? '#675476' : '#748087';
      pen.fillRect(this.x(block.x), this.y(block.y), Math.max(.9, block.w * this.scale), Math.max(.9, block.d * this.scale));
    }
    if (mapId === 'switchyard') {
      pen.setLineDash([4, 3]);
      pen.strokeStyle = '#a477c5';
      pen.beginPath();
      pen.moveTo(this.x(-12), this.y(39.5)); pen.lineTo(this.x(70), this.y(39.5)); pen.stroke();
      pen.setLineDash([]);
      for (const x of [-11, 69]) pen.strokeRect(this.x(x) - 3, this.y(39.5) - 3, 6, 6);
    }
    pen.font = '600 12px monospace';
    pen.fillStyle = '#ede2c8';
    pen.textAlign = 'center';
    pen.fillText('N', canvas.width / 2, 17);
  }

  private x(value: number) { return 10 + (value - maps[this.mapId ?? defaultMap].minX) * this.scale; }
  private y(value: number) { return this.yPad + (value - maps[this.mapId ?? defaultMap].minY) * this.scale; }

  draw(now: number, tick: number, player: Fighter, players: Fighter[], fields: GravityField[], decoys: Decoy[], walls: HardlightWall[]) {
    if (now - this.last < 48) return;
    this.last = now;
    const pen = this.pen;
    pen.clearRect(0, 0, this.canvas.width, this.canvas.height);
    pen.drawImage(this.map, 0, 0);
    pen.fillStyle = '#ffa578';
    for (const wall of walls) pen.fillRect(this.x(wall.x), this.y(wall.y), Math.max(1.4, wall.w * this.scale), Math.max(1.4, wall.d * this.scale));
    for (const field of fields) {
      if (field.until <= tick) continue;
      pen.beginPath();
      pen.arc(this.x(field.x), this.y(field.y), WELL_RADIUS * this.scale, 0, Math.PI * 2);
      pen.fillStyle = '#a47ffb55'; pen.fill();
      pen.strokeStyle = '#c59af5'; pen.stroke();
    }
    for (const other of players) {
      if (!other.hp || other.id === player.id) continue;
      const ally = player.team && player.team === other.team;
      const range = Math.hypot(other.x - player.x, other.y - player.y, other.h - player.h);
      const spotted = range < 24 && visible(eyes(player), eyes(other), this.mapId, walls);
      const firing = range < 29 && tick - other.lastShot < 54 && Math.abs(other.h - player.h) < 2.9;
      if (!ally && !spotted && !firing) continue;
      pen.beginPath();
      pen.arc(this.x(other.x), this.y(other.y), ally ? 3.7 : 3.2, 0, Math.PI * 2);
      pen.fillStyle = ally ? '#74d8ff' : '#f38b77'; pen.fill();
    }
    for (const decoy of decoys) {
      if (decoy.owner === player.id || (player.team && player.team === decoy.team) || tick >= decoy.at + DECOY_RADAR_TICKS
        || Math.hypot(decoy.x - player.x, decoy.y - player.y, decoy.h - player.h) >= 29) continue;
      pen.beginPath();
      pen.arc(this.x(decoy.x), this.y(decoy.y), 3.2, 0, Math.PI * 2);
      pen.fillStyle = '#f38b77'; pen.fill();
    }
    pen.save();
    pen.translate(this.x(player.x), this.y(player.y));
    pen.rotate(player.aim);
    pen.fillStyle = '#fff0b8';
    pen.strokeStyle = '#192024';
    pen.beginPath();
    pen.moveTo(8, 0); pen.lineTo(-5, -5); pen.lineTo(-2, 0); pen.lineTo(-5, 5);
    pen.closePath(); pen.fill(); pen.stroke(); pen.restore();
  }
}
