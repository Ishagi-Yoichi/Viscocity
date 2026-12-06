import type { Effect } from '../shared/game.js';

export class AudioRack {
  muted = false;
  private context?: AudioContext;
  private master?: GainNode;
  private noise?: AudioBuffer;
  private voices = 0;

  enable() {
    if (!this.context) {
      const ctx = new AudioContext();
      this.context = ctx;
      const master = ctx.createGain();
      master.gain.value = .27;
      master.connect(ctx.destination);
      this.master = master;
      this.noise = ctx.createBuffer(1, Math.round(ctx.sampleRate * .1), ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.context.state === 'suspended') void this.context.resume().catch(() => {});
  }

  private play(from: number, to: number, duration: number, volume: number, kind: OscillatorType | 'noise') {
    const ctx = this.context;
    if (!ctx || !this.master || this.muted || this.voices >= 14) return;
    this.voices++;
    const t = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(.001, t + duration);
    gain.connect(this.master);
    let source: AudioScheduledSourceNode;
    let filter: BiquadFilterNode | undefined;
    if (kind === 'noise') {
      const buffer = ctx.createBufferSource();
      buffer.buffer = this.noise!;
      filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(from, t);
      filter.frequency.exponentialRampToValueAtTime(to, t + duration);
      buffer.connect(filter).connect(gain);
      source = buffer;
    } else {
      const oscillator = ctx.createOscillator();
      oscillator.type = kind;
      oscillator.frequency.setValueAtTime(from, t);
      oscillator.frequency.exponentialRampToValueAtTime(to, t + duration);
      oscillator.connect(gain);
      source = oscillator;
    }
    source.onended = () => {
      this.voices--;
      source.disconnect();
      filter?.disconnect();
      gain.disconnect();
    };
    source.start(t);
    source.stop(t + duration);
  }

  effect(kind: Effect['kind'], local: boolean) {
    const volume = local ? 1 : .42;
    if (kind === 'shot') {
      this.play(3200, 450, .08, .49 * volume, 'noise');
      this.play(144, 58, .08, .22 * volume, 'triangle');
    }
    if (kind === 'dash') this.play(1600, 480, .08, .23 * volume, 'noise');
    if (kind === 'phase') this.play(210, 625, .21, .22 * volume, 'sine');
    if (kind === 'arcTell') this.play(420, 930, .20, .095 * volume, 'triangle');
    if (kind === 'arc') this.play(890, 130, .18, .23 * volume, 'sawtooth');
    if (kind === 'wellTell') this.play(300, 100, .29, .24 * volume, 'sine');
    if (kind === 'well') this.play(98, 48, .5, .34 * volume, 'triangle');
    if (kind === 'hit' && local) this.play(760, 520, .08, .27, 'triangle');
    if (kind === 'elim' && local) this.play(430, 880, .19, .24, 'sine');
    if (kind === 'reload' && local) this.play(4250, 1050, .055, .34, 'noise');
  }

  footstep() {
    this.play(610, 140, .035, .10, 'noise');
  }
}
