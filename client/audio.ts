import type { Effect, Impact, Weapon } from '../shared/game.js';

type Loop = { gain: GainNode; sources: AudioScheduledSourceNode[]; volume: number };
type Wave = OscillatorType | 'noise' | 'snap';

export class AudioRack {
  muted = false;
  private context?: AudioContext;
  private master?: GainNode;
  private noise?: AudioBuffer;
  private voices = 0;
  private loops: Partial<Record<'arc' | 'gravity' | 'surge', Loop>> = {};

  enable() {
    if (!this.context) {
      const ctx = new AudioContext();
      this.context = ctx;
      const master = ctx.createGain();
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -17;
      master.gain.value = .34;
      master.connect(compressor).connect(ctx.destination);
      this.master = master;
      this.noise = ctx.createBuffer(1, Math.round(ctx.sampleRate * .8), ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.context.state === 'suspended') void this.context.resume().catch(() => {});
  }

  private play(from: number, to: number, duration: number, volume: number, kind: Wave, delay = 0) {
    const ctx = this.context;
    if (!ctx || !this.master || this.muted || this.voices >= 22) return;
    this.voices++;
    const t = ctx.currentTime + delay;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(.001, t + duration);
    gain.connect(this.master);
    let source: AudioScheduledSourceNode;
    let filter: BiquadFilterNode | undefined;
    if (kind === 'noise' || kind === 'snap') {
      const buffer = ctx.createBufferSource();
      buffer.buffer = this.noise!;
      filter = ctx.createBiquadFilter();
      filter.type = kind === 'snap' ? 'bandpass' : 'lowpass';
      filter.Q.value = kind === 'snap' ? 1.1 : .4;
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

  private loop(kind: 'arc' | 'gravity' | 'surge', level: number) {
    const ctx = this.context;
    if (!ctx || !this.master) return;
    let loop = this.loops[kind];
    if (!loop && level > 0 && !this.muted) {
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.connect(this.master);
      const tone = ctx.createOscillator();
      tone.type = kind === 'arc' ? 'sawtooth' : 'sine';
      tone.frequency.value = kind === 'arc' ? 109 : kind === 'gravity' ? 42 : 64;
      const toneFilter = ctx.createBiquadFilter();
      toneFilter.frequency.value = kind === 'arc' ? 576 : 165;
      tone.connect(toneFilter).connect(gain);
      const lfo = ctx.createOscillator();
      const vibrato = ctx.createGain();
      lfo.frequency.value = kind === 'arc' ? 31 : kind === 'gravity' ? 5.4 : 12;
      vibrato.gain.value = kind === 'arc' ? 29 : 9;
      lfo.connect(vibrato).connect(tone.frequency);
      const drain = ctx.createBufferSource();
      drain.buffer = this.noise!;
      drain.loop = true;
      const rumble = ctx.createBiquadFilter();
      rumble.type = kind === 'gravity' ? 'lowpass' : 'bandpass';
      rumble.frequency.value = kind === 'gravity' ? 210 : kind === 'surge' ? 635 : 1780;
      drain.connect(rumble).connect(gain);
      const sources = [tone, lfo, drain];
      for (const node of sources) node.start();
      this.loops[kind] = loop = { gain, sources, volume: 0 };
    }
    if (!loop) return;
    const volume = this.muted ? 0 : level;
    if (!volume) {
      const stopAt = ctx.currentTime + .09;
      loop.gain.gain.setTargetAtTime(0, ctx.currentTime, .022);
      for (const node of loop.sources) node.stop(stopAt);
      loop.sources[0].onended = () => loop.gain.disconnect();
      delete this.loops[kind];
    } else if (volume !== loop.volume) {
      loop.volume = volume;
      loop.gain.gain.setTargetAtTime(volume, ctx.currentTime, .045);
    }
  }

  ambience(arc: number, gravity: boolean, surge: boolean) {
    this.loop('arc', arc * .063);
    this.loop('gravity', gravity ? .14 : 0);
    this.loop('surge', surge ? .042 : 0);
  }

  effect(kind: Effect['kind'], local: boolean, surface?: Impact['material'], weapon?: Weapon) {
    const volume = local ? 1 : .36;
    switch (kind) {
      case 'shot':
        if (weapon === 'sniper') {
          this.play(6900, 480, .21, .88 * volume, 'noise');
          this.play(112, 32, .19, .65 * volume, 'triangle');
          this.play(5050, 1900, .085, .36 * volume, 'snap');
          if (local) {
            this.play(2850, 750, .075, .26, 'snap', .21);
            this.play(4350, 1340, .09, .37, 'snap', .39);
          }
          break;
        }
        this.play(4750, 630, .12, .58 * volume, 'noise');
        this.play(5800, 2600, .028, .25 * volume, 'snap');
        this.play(150, 44, .092, .37 * volume, 'triangle');
        if (surface === 'cargo' || surface === 'metal' || surface === 'energy') {
          this.play(2200, 1030, .10, .065 * volume, 'sine', .026);
        }
        break;
      case 'surge':
        this.play(110, 420, .28, .14 * volume, 'triangle');
        this.play(740, 2800, .19, .21 * volume, 'snap');
        break;
      case 'phase':
        this.play(4300, 390, .24, .20 * volume, 'snap');
        this.play(146, 520, .22, .20 * volume, 'sine');
        break;
      case 'dash':
        this.play(420, 1480, .14, .17 * volume, 'snap');
        this.play(165, 44, .23, .26 * volume, 'triangle');
        break;
      case 'orb':
        this.play(165, 490, .18, .23 * volume, 'sine');
        this.play(450, 248, .11, .10 * volume, 'snap');
        break;
      case 'well':
        this.play(112, 34, .61, .32 * volume, 'triangle');
        this.play(420, 133, .39, .20 * volume, 'noise');
        break;
      case 'slip':
        this.play(570, 195, .22, .11 * volume, 'noise');
        break;
      case 'brace':
        this.play(180, 72, .19, .23 * volume, 'triangle');
        this.play(1840, 680, .08, .11 * volume, 'snap');
        break;
      case 'decoy':
        this.play(950, 2140, .12, .12 * volume, 'sine');
        break;
      case 'hardlight':
        this.play(290, 1060, .28, .22 * volume, 'triangle');
        this.play(1820, 1140, .15, .13 * volume, 'snap');
        break;
      case 'hit':
        if (local) this.play(1190, 690, .055, .21, 'triangle');
        break;
      case 'elim':
        if (local) {
          this.play(630, 940, .105, .24, 'triangle');
          this.play(1220, 880, .19, .18, 'sine', .043);
        }
        break;
    }
  }

  empty() {
    this.play(2650, 1240, .035, .21, 'snap');
    this.play(820, 385, .021, .13, 'triangle');
  }

  impact(surface: Impact['material']) {
    if (surface === 'metal' || surface === 'cargo' || surface === 'energy' || surface === 'hardlight') this.play(2050, 1020, .095, .095, 'sine');
    else if (surface !== 'fighter') this.play(1250, 370, .046, .085, 'snap');
  }

  hurt(eliminated: boolean) {
    this.play(eliminated ? 160 : 105, 44, eliminated ? .24 : .095, .18, 'triangle');
  }

  reload(stage: number) {
    const cues = [[1540, 830, .055, .18], [3180, 1230, .084, .25], [1430, 840, .052, .19],
      [2540, 652, .068, .31], [6100, 1680, .095, .32]];
    const [start, end, duration, volume] = cues[stage];
    this.play(start, end, duration, volume, 'snap');
    if (stage >= 3) this.play(stage === 3 ? 258 : 990, 130, .052, .18, 'triangle', .017);
  }

  footstep(surface: Impact['material'] | undefined, surge: boolean, landing: boolean, volume = 1) {
    const metal = surface === 'cargo' || surface === 'metal' || surface === 'walk' || surface === 'rail' || surface === 'hardlight';
    this.play(metal ? 1220 : 725, metal ? 480 : 168, landing ? .105 : .06, (landing ? .29 : .17) * volume, 'noise');
    this.play(landing ? 110 : 88, 53, landing ? .1 : .052, .105 * volume, 'sine');
    if (metal) this.play(1260, 740, .05, .065 * volume, 'triangle');
    if (surge) this.play(2900, 630, .105, .22 * volume, 'snap');
  }
}
