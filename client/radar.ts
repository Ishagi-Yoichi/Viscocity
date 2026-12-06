import { blocks, eyes, visible, WELL_RADIUS, type Fighter, type GravityField } from '../shared/game.js';
import { MIN_X, MIN_Y, WIDTH, DEPTH } from '../shared/switchyard.js';

export class Radar {
  private map = document.createElement('canvas');
  private pen: CanvasRenderingContext2D;
  private scale: number;
  private yPad: number;
  private last = -1000;

  constructor(private canvas: HTMLCanvasElement) {
    this.pen = canvas.getContext('2d')!;
    this.map.width = canvas.width;
    this.map.height = canvas.height;
    this.scale = (canvas.width - 20) / WIDTH;
    this.yPad = (canvas.height - DEPTH * this.scale) / 2;
    const pen = this.map.getContext('2d')!;
    pen.fillStyle = '#141a1ee8';
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.fillStyle = '#253036';
    pen.fillRect(10, this.yPad, WIDTH * this.scale, DEPTH * this.scale);
    pen.fillStyle = '#394249';
    pen.fillRect(this.x(15), this.y(14), 26 * this.scale, 15.5 * this.scale);
    for (const block of blocks) {
      if (block.surface || (block.h < 0 && block.w > 9) || block.h >= 4.3 || block.height < .21) continue;
      pen.fillStyle = block.material === 'walk' && block.h > 2 ? '#b79b66'
        : block.material === 'cargo' ? '#536770' : block.h < 0 ? '#675476' : '#748087';
      pen.fillRect(this.x(block.x), this.y(block.y), Math.max(.9, block.w * this.scale), Math.max(.9, block.d * this.scale));
    }
    pen.setLineDash([4, 3]);
    pen.strokeStyle = '#a477c5';
    pen.beginPath();
    pen.moveTo(this.x(-12), this.y(39.5)); pen.lineTo(this.x(70), this.y(39.5)); pen.stroke();
    pen.setLineDash([]);
    pen.font = '600 12px monospace';
    pen.fillStyle = '#ede2c8';
    pen.textAlign = 'center';
    pen.fillText('N', canvas.width / 2, 17);
    for (const x of [-11, 69]) pen.strokeRect(this.x(x) - 3, this.y(39.5) - 3, 6, 6);
  }

  private x(value: number) { return 10 + (value - MIN_X) * this.scale; }
  private y(value: number) { return this.yPad + (value - MIN_Y) * this.scale; }

  draw(now: number, tick: number, player: Fighter, players: Fighter[], fields: GravityField[]) {
    if (now - this.last < 48) return;
    this.last = now;
    const pen = this.pen;
    pen.clearRect(0, 0, this.canvas.width, this.canvas.height);
    pen.drawImage(this.map, 0, 0);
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
      const spotted = range < 24 && visible(eyes(player), eyes(other));
      const firing = range < 29 && tick - other.lastShot < 54 && Math.abs(other.h - player.h) < 2.9;
      if (!ally && !spotted && !firing) continue;
      pen.beginPath();
      pen.arc(this.x(other.x), this.y(other.y), ally ? 3.7 : 3.2, 0, Math.PI * 2);
      pen.fillStyle = ally ? '#74d8ff' : '#f38b77'; pen.fill();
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
