/**
 * Procedural audio with the Web Audio API. No sound files are necessary.
 * The past hums with machines, the present has wind and silence, the future sounds strange.
 */
import type { WorldContext } from '../state/Causality';
import { dayOf } from '../mission/Mission';
import { Music, pickPiece, pickTint, type MusicEnding } from './Music';

/** The ground under the player's feet, for footsteps. */
export type Surface = 'tile' | 'metal' | 'wood' | 'ramp' | 'dirt' | 'grass' | 'snow' | 'ash' | 'crystal' | 'water';

/** Who speaks a dialogue line: each voice has its own soft pitch (no words, only a murmur). */
export type Voice = 'bella' | 'dosh' | 'rourke' | 'rec';

export interface AudioMix {
  ctxA: WorldContext;
  ctxB: WorldContext;
  k: number; // 0 = A, 1 = B
  inside: boolean;
  beaconDist: number;
  generatorDist: number;
  time: number;
  /** A quiet moment (a discovery): the music steps back. */
  quiet?: boolean;
  /** The stage of the story (-1 = still in the lander, 0 = prologue), for the music. */
  act?: number;
  ending?: boolean;
  /** Which of the 5 endings plays: each one has its own music. */
  endingKind?: MusicEnding | null;
  /** A conversation is on screen: the music steps back, so that the words come first. */
  talking?: boolean;
}

type Layer = { gain: GainNode; target: number };

export class AudioSystem {
  private ac: AudioContext | null = null;
  private master!: GainNode;
  private reverb!: ConvolverNode;
  private reverbSend!: GainNode;
  private noise!: AudioBuffer;
  private layers: Record<string, Layer> = {};
  private windFilter!: BiquadFilterNode;
  private music: Music | null = null;
  private nextGrind = 0;
  private nextDrip = 0;
  private nextCrackle = 0;
  private lastSignal = -1;
  private signalGain!: GainNode;
  private signalFilter!: BiquadFilterNode;
  private muted = false;
  /** The last node before the speakers: the mute. */
  private out!: GainNode;
  /** The music volume (the Settings screen). The sounds volume is the master gain. */
  private musicVol!: GainNode;
  private volumes = { music: 0.8, sounds: 0.8 };

  get ready(): boolean {
    return this.ac !== null;
  }

  init(): void {
    if (this.ac) {
      void this.ac.resume();
      return;
    }
    const ac = new AudioContext();
    this.ac = ac;
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 3;
    // A limiter after the compressor: the big moments (the crash, the hatch, a surge) never distort.
    const limit = ac.createDynamicsCompressor();
    limit.threshold.value = -3;
    limit.knee.value = 0;
    limit.ratio.value = 20;
    limit.attack.value = 0.002;
    limit.release.value = 0.12;
    comp.connect(limit).connect(ac.destination);
    this.out = ac.createGain();
    this.out.gain.value = this.muted ? 0 : 1;
    this.out.connect(comp);
    this.master = ac.createGain();
    this.master.gain.value = this.volumes.sounds;
    this.master.connect(this.out);
    this.musicVol = ac.createGain();
    this.musicVol.gain.value = this.volumes.music;
    this.musicVol.connect(this.out);

    // Noise buffer.
    this.noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    // A generated reverb.
    this.reverb = ac.createConvolver();
    const len = ac.sampleRate * 3.2;
    const ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    this.reverb.buffer = ir;
    this.reverbSend = ac.createGain();
    this.reverbSend.gain.value = 0.5;
    this.reverbSend.connect(this.reverb);
    this.reverb.connect(this.master);
    this.music = new Music(ac, this.musicVol, this.reverbSend);

    const layer = (name: string) => {
      const g = ac.createGain();
      g.gain.value = 0;
      g.connect(this.master);
      this.layers[name] = { gain: g, target: 0 };
      return g;
    };

    // Machine hum (the past, and the powered present).
    {
      const g = layer('hum');
      const f = ac.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 260;
      f.connect(g);
      for (const [freq, type, amp] of [
        [55, 'sawtooth', 0.5],
        [110.5, 'square', 0.15],
        [165, 'sine', 0.3],
      ] as [number, OscillatorType, number][]) {
        const o = ac.createOscillator();
        o.type = type;
        o.frequency.value = freq;
        const og = ac.createGain();
        og.gain.value = amp;
        o.connect(og).connect(f);
        o.start();
      }
      const lfo = ac.createOscillator();
      lfo.frequency.value = 0.4;
      const lg = ac.createGain();
      lg.gain.value = 60;
      lfo.connect(lg).connect(f.frequency);
      lfo.start();
    }
    // Wind.
    {
      const g = layer('wind');
      const src = ac.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      this.windFilter = ac.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 500;
      this.windFilter.Q.value = 0.7;
      src.connect(this.windFilter).connect(g);
      src.start();
    }
    // The future pad.
    {
      const g = layer('pad');
      const f = ac.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 900;
      f.connect(g);
      f.connect(this.reverbSend);
      for (const freq of [110, 164.8, 246.9, 220.6]) {
        const o = ac.createOscillator();
        o.type = 'triangle';
        o.frequency.value = freq;
        const og = ac.createGain();
        og.gain.value = 0.18;
        const trem = ac.createOscillator();
        trem.frequency.value = 0.07 + Math.random() * 0.1;
        const tg = ac.createGain();
        tg.gain.value = 0.12;
        trem.connect(tg).connect(og.gain);
        trem.start();
        o.connect(og).connect(f);
        o.start();
      }
    }
    // The Seam shimmer.
    {
      const g = layer('seam');
      for (const freq of [1318.5, 1760, 1975.5]) {
        const o = ac.createOscillator();
        o.type = 'sine';
        o.frequency.value = freq;
        const og = ac.createGain();
        og.gain.value = 0.05;
        const trem = ac.createOscillator();
        trem.frequency.value = 3 + Math.random() * 4;
        const tg = ac.createGain();
        tg.gain.value = 0.05;
        trem.connect(tg).connect(og.gain);
        trem.start();
        o.connect(og).connect(g);
        o.start();
      }
      const sub = ac.createOscillator();
      sub.frequency.value = 41;
      const sg = ac.createGain();
      sg.gain.value = 0.6;
      sub.connect(sg).connect(g);
      sub.start();
    }
    // Water ambience (flood): low filtered noise.
    {
      const g = layer('water');
      const src = ac.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      src.playbackRate.value = 0.5;
      const f = ac.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 350;
      src.connect(f).connect(g);
      src.start();
    }
    // The signal from the control room.
    this.signalFilter = ac.createBiquadFilter();
    this.signalFilter.type = 'lowpass';
    this.signalFilter.frequency.value = 1200;
    this.signalGain = ac.createGain();
    this.signalGain.gain.value = 0;
    this.signalFilter.connect(this.signalGain);
    this.signalGain.connect(this.master);
    this.signalGain.connect(this.reverbSend);
  }

  toggleMute(): void {
    this.setMuted(!this.muted);
  }

  get isMuted(): boolean {
    return this.muted;
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.out && this.ac) this.out.gain.setTargetAtTime(m ? 0 : 1, this.ac.currentTime, 0.1);
  }

  /** The two volumes from the Settings screen, 0 to 1. */
  setVolumes(v: { music: number; sounds: number }): void {
    this.volumes = { ...v };
    if (!this.ac) return;
    this.musicVol.gain.setTargetAtTime(v.music, this.ac.currentTime, 0.05);
    this.master.gain.setTargetAtTime(v.sounds, this.ac.currentTime, 0.05);
  }

  private paused = false;

  /**
   * Pause: stop all sound in place (the music and the sounds continue from the same point after the pause).
   * This is not the player's mute (M): a pause does not change it.
   */
  setPaused(p: boolean): void {
    this.paused = p;
    if (!this.ac) return;
    if (p) void this.ac.suspend();
    else void this.ac.resume();
  }

  /** The browser can stop the sound (another tab, a phone call). Start it again when the page is back. */
  wake(): void {
    if (this.ac && !this.paused && this.ac.state !== 'running') void this.ac.resume();
  }

  /** Called each frame with the mix of the two timelines (during a transition). */
  update(dt: number, mix: AudioMix): void {
    const ac = this.ac;
    if (!ac || this.muted) return;
    const w = (fn: (c: WorldContext) => number) => fn(mix.ctxA) * (1 - mix.k) + fn(mix.ctxB) * mix.k;
    const inside = mix.inside ? 1 : 0;
    this.layers.hum.target = w((c) => (c.timeline === 'past' ? (c.facts.generatorRepaired ? 0.07 : 0.045) : c.timeline === 'present' && c.d.presentPowered ? 0.03 : 0)) * (0.5 + inside * 0.5) * (mix.generatorDist < 10 ? 1.6 : 1);
    this.layers.wind.target = w((c) => (c.timeline === 'present' ? 0.065 : c.timeline === 'past' ? 0.02 : c.d.futureLook === 'frozen' ? 0.12 : 0.05)) * (inside ? 0.45 : 1);
    this.layers.pad.target = w((c) => (c.timeline === 'future' ? 0.05 : 0));
    this.layers.seam.target = w((c) => (c.timeline === 'future' && c.d.seamOpen ? 0.04 : c.timeline === 'present' && c.d.seamOpen ? 0.012 : 0));
    this.layers.water.target = w((c) => (c.timeline === 'present' && c.d.flooded ? 0.05 : 0)) * inside;
    for (const l of Object.values(this.layers)) l.gain.gain.setTargetAtTime(l.target, ac.currentTime, 0.3);
    this.windFilter.frequency.setTargetAtTime(400 + Math.sin(mix.time * 0.21) * 220 + Math.sin(mix.time * 0.53) * 90, ac.currentTime, 0.5);

    const main = mix.k < 0.5 ? mix.ctxA : mix.ctxB;
    // The signal: three short tones and a pause (sync with the beacon light).
    if (main.timeline === 'present') {
      const ph = mix.time % 4.2;
      const idx = Math.floor(ph / 0.63);
      if (ph < 1.9 && idx !== this.lastSignal) {
        this.lastSignal = idx;
        const vol = Math.min(0.2, 2.2 / Math.max(1, mix.beaconDist)) * (main.d.seamOpen ? 0.6 : 1);
        this.signalTone([587.3, 659.3, 493.9][idx % 3], vol);
      }
      if (ph >= 1.9) this.lastSignal = -1;
      this.signalFilter.frequency.value = mix.beaconDist < 8 ? 3000 : 700;
    }
    // Music: the theme for this time. It steps back during a time jump and in quiet moments.
    const jumping = mix.k > 0.02 && mix.k < 0.98;
    // The piece follows the year, the stage and the state of the world. The choices give it a colour. 2614 gets heavier each day.
    const end = mix.ending ? (mix.endingKind ?? 'you') : null;
    const weight = main.timeline === 'past' && !end ? (dayOf(main.facts, main.d) - 1) / 7 : 0;
    this.music?.update({ piece: pickPiece(main, mix.act ?? 1, end), tint: pickTint(main, end), weight }, jumping ? 1 : mix.quiet ? 0.85 : mix.talking ? 0.55 : 0);
    // The worn generator (2614, coupler upside down): a rough, uneven grinding and knocks, near the machine.
    if (main.timeline === 'past' && !main.facts.generatorRepaired && mix.generatorDist < 12 && ac.currentTime > this.nextGrind) {
      const v = Math.min(1, 3 / Math.max(1, mix.generatorDist));
      this.noiseSweep(260 + Math.random() * 120, 140, 0.05 * v, 0.35 + Math.random() * 0.3, 0, 'bandpass', 3);
      if (Math.random() < 0.55) this.metal(150 + Math.random() * 90, 0.05 * v, 0.25);
      this.nextGrind = ac.currentTime + 0.45 + Math.random() * 1.1;
    }
    if (main.timeline === 'present' && main.d.flooded && mix.inside && ac.currentTime > this.nextDrip) {
      this.drip();
      this.nextDrip = ac.currentTime + 0.3 + Math.random() * 1.4;
    }
    if ((main.d.burned || main.d.futureLook === 'ash') && main.timeline !== 'past' && mix.inside && ac.currentTime > this.nextCrackle) {
      this.burst(1800, 0.02, 0.03, 'highpass');
      this.nextCrackle = ac.currentTime + 0.05 + Math.random() * 0.4;
    }
    void dt;
  }

  private env(g: GainNode, peak: number, attack: number, decay: number, at?: number): void {
    const t = at ?? this.ac!.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  private note(freq: number, type: OscillatorType, vol: number, dur: number, delay = 0): void {
    const ac = this.ac!;
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    const g = ac.createGain();
    o.connect(g);
    g.connect(this.master);
    g.connect(this.reverbSend);
    const t = ac.currentTime + delay;
    this.env(g, vol, 0.08, dur, t);
    o.start(t);
    o.stop(t + dur + 0.2);
  }

  private signalTone(freq: number, vol: number): void {
    const ac = this.ac!;
    const o = ac.createOscillator();
    o.type = 'sine';
    o.frequency.value = freq;
    const o2 = ac.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = freq * 1.004;
    const g = ac.createGain();
    o.connect(g);
    o2.connect(g);
    g.connect(this.signalFilter);
    this.signalGain.gain.value = 1;
    this.env(g, vol, 0.02, 0.35);
    o.start();
    o2.start();
    o.stop(ac.currentTime + 0.5);
    o2.stop(ac.currentTime + 0.5);
  }

  private burst(freq: number, vol: number, dur: number, type: BiquadFilterType = 'bandpass', rate = 1): void {
    const ac = this.ac!;
    const s = ac.createBufferSource();
    s.buffer = this.noise;
    s.playbackRate.value = rate;
    const f = ac.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ac.createGain();
    s.connect(f).connect(g).connect(this.master);
    this.env(g, vol, 0.005, dur);
    s.start(ac.currentTime, Math.random() * 1.5);
    s.stop(ac.currentTime + dur + 0.1);
  }

  private drip(): void {
    const ac = this.ac!;
    const o = ac.createOscillator();
    o.type = 'sine';
    const f0 = 900 + Math.random() * 900;
    o.frequency.setValueAtTime(f0, ac.currentTime);
    o.frequency.exponentialRampToValueAtTime(f0 * 0.45, ac.currentTime + 0.12);
    const g = ac.createGain();
    o.connect(g);
    g.connect(this.master);
    g.connect(this.reverbSend);
    this.env(g, 0.03, 0.003, 0.14);
    o.start();
    o.stop(ac.currentTime + 0.2);
  }

  // ---------- One-shot effects ----------

  /** One footstep on a surface. Each step varies a little in pitch and volume. */
  footstep(surface: Surface, run: boolean): void {
    if (!this.ac || this.muted) return;
    const v = (run ? 1.25 : 1) * (0.85 + Math.random() * 0.3);
    const j = 0.9 + Math.random() * 0.2;
    const thump = (vol: number) => this.toneSweep('sine', 95 * j, 55, vol * v, 0.09, 0, 300);
    const grains = (n: number, f: number, vol: number, spread: number) => {
      for (let i = 0; i < n; i++) this.noiseSweep(f * (0.8 + Math.random() * 0.5), f * 0.7, vol * v, 0.02 + Math.random() * 0.03, Math.random() * spread, 'bandpass', 2);
    };
    switch (surface) {
      case 'tile':
        this.noiseSweep(2200 * j, 1400, 0.05 * v, 0.045, 0, 'bandpass', 3);
        thump(0.07);
        break;
      case 'metal':
        this.metal(260 * j, 0.035 * v, 0.22);
        this.noiseSweep(3000 * j, 1800, 0.04 * v, 0.04, 0, 'bandpass', 2);
        thump(0.06);
        break;
      case 'wood':
        this.noiseSweep(900 * j, 500, 0.05 * v, 0.06, 0, 'bandpass', 2);
        this.toneSweep('triangle', 180 * j, 120, 0.035 * v, 0.07, 0, 900);
        thump(0.08);
        break;
      case 'ramp':
        this.metal(150 * j, 0.06 * v, 0.45);
        this.metal(410 * j, 0.025 * v, 0.2);
        thump(0.1);
        break;
      case 'dirt':
        this.noiseSweep(1600 * j, 700, 0.06 * v, 0.07, 0, 'bandpass', 1.2);
        grains(3, 3200, 0.03, 0.05);
        thump(0.05);
        break;
      case 'grass':
        this.noiseSweep(3800 * j, 1500, 0.035 * v, 0.12, 0, 'bandpass', 0.9);
        this.noiseSweep(1400 * j, 700, 0.04 * v, 0.06, 0.01, 'bandpass', 1.2);
        thump(0.045);
        break;
      case 'snow':
        this.noiseSweep(900 * j, 500, 0.08 * v, 0.13, 0, 'lowpass', 0.8);
        grains(6, 2200, 0.025, 0.1);
        thump(0.04);
        break;
      case 'ash':
        this.noiseSweep(700 * j, 300, 0.05 * v, 0.12, 0, 'lowpass', 0.7);
        thump(0.035);
        break;
      case 'crystal':
        this.noiseSweep(1500 * j, 800, 0.04 * v, 0.06, 0, 'bandpass', 1.2);
        this.metal(2600 * j + Math.random() * 900, 0.012 * v, 0.35, 0.02);
        thump(0.04);
        break;
      case 'water':
        this.noiseSweep(900 * j, 300, 0.09 * v, 0.22, 0, 'lowpass', 0.8);
        this.noiseSweep(2600 * j, 1200, 0.035 * v, 0.14, 0.04, 'bandpass', 1.5);
        break;
    }
  }

  /**
   * The first jump, part 1 (the build-up, `dur` seconds): the beacon's 3 tones repeat faster and higher,
   * a whine and a wind rise, and deep pulses beat faster and faster.
   */
  surge(dur: number): void {
    const ac = this.ac;
    if (!ac || this.muted) return;
    const t0 = ac.currentTime;
    // The beacon's motif (D, E, B), faster and higher each time.
    const motif = [587.3, 659.3, 493.9];
    let t = 0;
    let step = 0.32;
    let k = 0;
    while (t < dur - 0.1) {
      const lift = Math.pow(2, (t / dur) * 1.0); // Up to one octave higher.
      const vol = 0.03 + (t / dur) * 0.07;
      this.note(motif[k % 3] * lift, 'sine', vol, step * 1.6, t);
      this.note(motif[k % 3] * lift * 2, 'triangle', vol * 0.3, step, t);
      t += step;
      step = Math.max(0.07, step * 0.93);
      k++;
    }
    // The whine: a sine that rises the whole time.
    const o = ac.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(180, t0);
    o.frequency.exponentialRampToValueAtTime(2200, t0 + dur);
    const og = ac.createGain();
    og.gain.setValueAtTime(0.0001, t0);
    og.gain.exponentialRampToValueAtTime(0.09, t0 + dur);
    o.connect(og);
    og.connect(this.master);
    og.connect(this.reverbSend);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
    // The wind: noise through a filter that opens.
    this.noiseSweep(300, 7000, 0.22, dur, 0, 'bandpass', 1.4);
    // The pulses: a deep thump, faster and faster (like a heartbeat that races).
    let p = 0;
    let gap = 0.6;
    while (p < dur) {
      this.toneSweep('sine', 90, 40, 0.18 + (p / dur) * 0.3, 0.22, p, 300);
      p += gap;
      gap = Math.max(0.11, gap * 0.85);
    }
  }

  /** The first jump, part 2 (the break): a huge boom, a rush of air, and a bright bell chord that rings out. */
  surgeBoom(): void {
    if (!this.ac || this.muted) return;
    this.toneSweep('sine', 70, 20, 0.9, 1.8, 0, 220);
    this.thud(1.3, 0);
    this.noiseSweep(8000, 300, 0.45, 1.6, 0, 'lowpass', 0.6);
    this.noiseSweep(2500, 600, 0.2, 2.2, 0.05, 'bandpass', 0.7);
    // The bell chord: D major with an added E (the motif), very long.
    for (const [f, v, d] of [
      [293.7, 0.08, 5],
      [440, 0.06, 4.5],
      [587.3, 0.06, 4.5],
      [659.3, 0.05, 4],
      [740, 0.04, 4],
      [1174.7, 0.03, 3.5],
    ] as const)
      this.note(f, 'sine', v, d, 0.15);
    // The motif once more, high and slow, as the new year appears.
    [1174.7, 1318.5, 987.8].forEach((f, i) => this.note(f, 'triangle', 0.035, 1.6, 1.4 + i * 0.45));
  }

  timeShift(kind: 'start' | 'reverse' | 'complete' | 'deny', to?: 'past' | 'present' | 'future'): void {
    const ac = this.ac;
    if (!ac || this.muted) return;
    if (kind === 'deny') {
      const o = ac.createOscillator();
      o.type = 'square';
      o.frequency.value = 110;
      const g = ac.createGain();
      const f = ac.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 600;
      o.connect(f).connect(g).connect(this.master);
      this.env(g, 0.06, 0.01, 0.3);
      o.start();
      o.stop(ac.currentTime + 0.4);
      return;
    }
    if (kind === 'complete') {
      // Each time has its own arrival: 2614 warm (D major), 2914 cold and alone (B minor), 3207 bent (B flat).
      const chord = to === 'past' ? [293.7, 370, 440, 587.3] : to === 'future' ? [293.7, 466.2, 587.3, 698.5] : [246.9, 293.7, 370];
      const voice: OscillatorType = to === 'past' ? 'triangle' : 'sine';
      chord.forEach((f, i) => this.note(f, voice, 0.03, 1.4 + i * 0.15, i * 0.06));
      if (to === 'future') this.metal(1760, 0.015, 1.2, 0.1);
      return;
    }
    // A rising (or falling) sweep of noise and tone.
    const up = kind === 'start';
    const s = ac.createBufferSource();
    s.buffer = this.noise;
    const f = ac.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 4;
    f.frequency.setValueAtTime(up ? 200 : 3000, ac.currentTime);
    f.frequency.exponentialRampToValueAtTime(up ? 3000 : 200, ac.currentTime + 1.4);
    const g = ac.createGain();
    s.connect(f).connect(g);
    g.connect(this.master);
    g.connect(this.reverbSend);
    this.env(g, 0.12, 0.5, 1.0);
    s.start();
    s.stop(ac.currentTime + 1.7);
    const o = ac.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(up ? 220 : 660, ac.currentTime);
    o.frequency.exponentialRampToValueAtTime(up ? 660 : 220, ac.currentTime + 1.4);
    const og = ac.createGain();
    o.connect(og);
    og.connect(this.master);
    og.connect(this.reverbSend);
    this.env(og, 0.05, 0.4, 1.1);
    o.start();
    o.stop(ac.currentTime + 1.7);
  }

  click(): void {
    if (!this.ac || this.muted) return;
    this.burst(3000, 0.05, 0.03, 'highpass');
  }

  clunk(): void {
    if (!this.ac || this.muted) return;
    this.burst(220, 0.18, 0.18, 'lowpass');
    this.burst(1200, 0.05, 0.05, 'bandpass');
  }

  creak(): void {
    if (!this.ac || this.muted) return;
    const ac = this.ac;
    const o = ac.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(140, ac.currentTime);
    o.frequency.linearRampToValueAtTime(90, ac.currentTime + 0.6);
    const f = ac.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 600;
    f.Q.value = 6;
    const g = ac.createGain();
    o.connect(f).connect(g).connect(this.master);
    this.env(g, 0.05, 0.05, 0.6);
    o.start();
    o.stop(ac.currentTime + 0.8);
  }

  chime(): void {
    if (!this.ac || this.muted) return;
    [659.3, 880, 1174.7].forEach((f, i) => this.note(f, 'sine', 0.04, 1.8, i * 0.09));
  }

  /** A puzzle or a paradox solved: a bright rising D major line with a shimmer. Bigger than a chime. */
  solved(): void {
    if (!this.ac || this.muted) return;
    [293.7, 370, 440, 587.3, 740].forEach((f, i) => this.note(f, 'triangle', 0.045, 2.2 - i * 0.2, i * 0.1));
    this.note(146.8, 'sine', 0.06, 2.6, 0.05);
    this.noiseSweep(6000, 9000, 0.012, 1.2, 0.35, 'highpass', 0.5);
  }

  /**
   * A soft murmur while a character's line types: one short blip, near the speaker's own pitch.
   * Bella is light, Rourke is lower and level, Dosh is deep; the recording is thin, like a radio.
   */
  voice(who: Voice): void {
    if (!this.ac || this.muted) return;
    const ac = this.ac;
    const base = { bella: 330, rourke: 247, dosh: 156, rec: 330 }[who];
    const o = ac.createOscillator();
    o.type = who === 'dosh' ? 'triangle' : 'sine';
    o.frequency.value = base * [1, 1.12, 0.94, 1.06, 0.89][Math.floor(Math.random() * 5)];
    const f = ac.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = who === 'rec' ? 1400 : base * 2.5;
    f.Q.value = who === 'rec' ? 3 : 0.8;
    const g = ac.createGain();
    o.connect(f).connect(g).connect(this.master);
    this.env(g, who === 'rec' ? 0.03 : 0.022, 0.012, 0.06);
    o.start();
    o.stop(ac.currentTime + 0.12);
  }

  powerUp(): void {
    if (!this.ac || this.muted) return;
    const ac = this.ac;
    const o = ac.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(40, ac.currentTime);
    o.frequency.exponentialRampToValueAtTime(220, ac.currentTime + 2);
    const f = ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 500;
    const g = ac.createGain();
    o.connect(f).connect(g).connect(this.master);
    this.env(g, 0.12, 1.2, 1.2);
    o.start();
    o.stop(ac.currentTime + 2.6);
  }

  type(): void {
    if (!this.ac || this.muted) return;
    this.burst(4200, 0.006, 0.015, 'highpass');
  }

  // ---------- Detailed sound effects (layers of short procedural sounds) ----------

  /** A metal hit: inharmonic partials that ring and fade. Audible on small speakers too. */
  private metal(freq: number, vol: number, dur: number, delay = 0): void {
    const ac = this.ac!;
    const t = ac.currentTime + delay;
    [1, 2.76, 5.4, 8.93].forEach((m, i) => {
      if (freq * m > 16000) return; // Above hearing for most people, and above what the oscillator allows.
      const o = ac.createOscillator();
      o.type = 'sine';
      o.frequency.value = freq * m;
      const g = ac.createGain();
      o.connect(g);
      g.connect(this.master);
      g.connect(this.reverbSend);
      this.env(g, vol / (1 + i * 0.8), 0.002, dur / (1 + i * 0.6), t);
      o.start(t);
      o.stop(t + dur + 0.1);
    });
  }

  /** Filtered noise whose filter moves from f0 to f1: hiss, swish, slide. */
  private noiseSweep(f0: number, f1: number, vol: number, dur: number, delay = 0, type: BiquadFilterType = 'bandpass', q = 1.2): void {
    const ac = this.ac!;
    const t = ac.currentTime + delay;
    const src = ac.createBufferSource();
    src.buffer = this.noise;
    const f = ac.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ac.createGain();
    src.connect(f).connect(g).connect(this.master);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.05, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.start(t, Math.random() * 1.5);
    src.stop(t + dur + 0.05);
  }

  /** An oscillator that slides from f0 to f1 through a low-pass filter. */
  private toneSweep(type: OscillatorType, f0: number, f1: number, vol: number, dur: number, delay = 0, lp = 2000): void {
    const ac = this.ac!;
    const t = ac.currentTime + delay;
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const f = ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = lp;
    const g = ac.createGain();
    o.connect(f).connect(g).connect(this.master);
    this.env(g, vol, 0.01, dur, t);
    o.start(t);
    o.stop(t + dur + 0.1);
  }

  /** A low body thump (felt more than heard) with a mid "knock" so small speakers play it too. */
  private thud(vol: number, delay = 0): void {
    this.toneSweep('sine', 110, 40, vol, 0.35, delay, 400);
    this.noiseSweep(900, 200, vol * 0.5, 0.25, delay, 'lowpass', 0.7);
    this.metal(240, vol * 0.25, 0.4, delay);
  }

  /** The lander hatch: latch, hiss of air, a creak as it swings, and a heavy thud when the ramp hits the ground. */
  /**
   * The emergency hatch: three explosive bolts, a big rush of air as the pressure goes,
   * the heavy hatch swings out and slams into the ground, then debris rattles down.
   */
  /** Played loud on purpose: the hatch is the first big moment of the game. */
  hatch(): void {
    if (!this.ac || this.muted) return;
    // The bolts: three sharp cracks.
    for (let i = 0; i < 3; i++) {
      const at = i * 0.11;
      this.burst(2600, 0.7, 0.05, 'bandpass', 1);
      setTimeout(() => this.burst(1800 + i * 500, 0.64, 0.06, 'bandpass'), at * 1000);
      this.metal(900 + i * 260, 0.32, 0.35, at);
      this.toneSweep('sine', 140, 45, 0.6, 0.25, at, 400);
    }
    // The pressure goes: a long, loud rush of air, high to low.
    this.noiseSweep(6000, 500, 0.8, 1.6, 0.3, 'lowpass', 0.7);
    this.noiseSweep(3500, 900, 0.44, 1.2, 0.32, 'bandpass', 0.8);
    // The hinge groans as the heavy hatch swings out.
    this.creak();
    this.toneSweep('sawtooth', 190, 70, 0.2, 0.9, 0.45, 700);
    // It hits the ground: a deep slam and a low rumble.
    this.thud(1.8, 1.3);
    this.toneSweep('sine', 90, 30, 0.9, 0.9, 1.3, 300);
    this.noiseSweep(400, 80, 0.6, 1.1, 1.32, 'lowpass', 0.7);
    this.metal(420, 0.4, 1.2, 1.3);
    // Dust and small parts rattle down.
    for (let i = 0; i < 9; i++) this.metal(1600 + Math.random() * 2200, 0.04, 0.12, 1.45 + i * 0.09 + Math.random() * 0.08);
  }

  /** A small object picked up: a rattle and a soft cloth sound. */
  pickup(): void {
    if (!this.ac || this.muted) return;
    for (let i = 0; i < 3; i++) this.metal(2200 + i * 450, 0.045, 0.1, i * 0.05);
    this.noiseSweep(900, 2600, 0.06, 0.25, 0.08);
  }

  /** The cell comes out of the beacon: latch, slide, then the beacon powers down. */
  cellOut(): void {
    if (!this.ac || this.muted) return;
    this.metal(1500, 0.08, 0.2);
    this.noiseSweep(600, 2400, 0.08, 0.35, 0.08);
    this.metal(900, 0.08, 0.3, 0.4);
    this.toneSweep('sawtooth', 620, 50, 0.07, 1.8, 0.45, 1200);
    for (let i = 0; i < 6; i++) this.burst(3000 + Math.random() * 3000, 0.04, 0.02, 'highpass');
  }

  /** The tracker wakes up: three rising chirps. */
  trackerOn(): void {
    if (!this.ac || this.muted) return;
    [520, 780, 1170].forEach((f, i) => this.toneSweep('square', f, f * 1.2, 0.035, 0.12, 0.6 + i * 0.14, 2400));
  }

  /** The tracker goes up to the eyes (a swish and a click) or down (a lower swish). */
  trackerMove(up: boolean): void {
    if (!this.ac || this.muted) return;
    this.noiseSweep(up ? 700 : 2200, up ? 2200 : 700, 0.05, 0.22);
    if (up) this.metal(2600, 0.03, 0.08, 0.17);
  }

  /** A big breaker: a hard clack and an electric zap. */
  breaker(): void {
    if (!this.ac || this.muted) return;
    this.metal(700, 0.14, 0.3);
    this.burst(2500, 0.12, 0.04, 'bandpass');
    this.toneSweep('sawtooth', 60, 120, 0.06, 0.5, 0.05, 700);
    this.noiseSweep(3000, 6000, 0.05, 0.3, 0.05, 'highpass');
  }

  /** A heavy metal part that turns: a ratchet, then a clank. */
  heavyTurn(): void {
    if (!this.ac || this.muted) return;
    for (let i = 0; i < 4; i++) this.metal(1100 + i * 60, 0.05, 0.06, i * 0.09);
    this.thud(0.3, 0.42);
    this.metal(520, 0.12, 0.6, 0.42);
  }

  /** A valve wheel: a rusty squeal and a clank at the end. */
  valve(): void {
    if (!this.ac || this.muted) return;
    this.toneSweep('sawtooth', 900, 640, 0.035, 0.7, 0, 1800);
    this.creak();
    this.metal(800, 0.1, 0.4, 0.7);
  }

  /** Metal shutters: a rattle of slats and a bang. */
  shutters(): void {
    if (!this.ac || this.muted) return;
    for (let i = 0; i < 8; i++) this.metal(600 + Math.random() * 500, 0.04, 0.15, i * 0.06);
    this.thud(0.35, 0.55);
  }

  /** One key on a keypad: a short beep, a little higher for each digit. */
  keyBeep(digit: number): void {
    if (!this.ac || this.muted) return;
    this.note(700 + digit * 120, 'square', 0.02, 0.07);
  }

  /** A keypad accepts the code: a short rising chirp, then the lock opens with a clack. */
  keypadOpen(): void {
    if (!this.ac || this.muted) return;
    [0, 1].forEach((i) => this.note(1100 + i * 300, 'square', 0.02, 0.06, i * 0.08));
    this.metal(1300, 0.08, 0.2, 0.2);
  }

  /** A keypad: four beeps, then an unlock clack. */
  keypad(): void {
    if (!this.ac || this.muted) return;
    [4, 1, 1, 2].forEach((n, i) => this.note(700 + n * 120, 'square', 0.02, 0.07, i * 0.16));
    this.metal(1300, 0.08, 0.2, 0.75);
  }

  /** The generator winds down: a falling hum and a last clank. */
  spinDown(): void {
    if (!this.ac || this.muted) return;
    this.toneSweep('sawtooth', 140, 22, 0.08, 3.2, 0, 500);
    this.toneSweep('sine', 70, 18, 0.1, 3.4, 0, 300);
    this.metal(300, 0.05, 0.6, 3.0);
  }

  /** A short urgent beep for the countdown. */
  /** The lander hits the ground: a roar, a huge impact, metal tearing, then debris. */
  crash(): void {
    if (!this.ac || this.muted) return;
    this.noiseSweep(1800, 200, 0.5, 1.2, 0, 'lowpass', 0.7);
    this.thud(1.2, 0.05);
    this.toneSweep('sine', 70, 22, 0.6, 1.4, 0.05, 250);
    this.toneSweep('sawtooth', 320, 60, 0.12, 0.9, 0.1, 900);
    for (let i = 0; i < 4; i++) this.metal(500 + i * 380, 0.18, 0.6, 0.08 + i * 0.05);
    this.noiseSweep(5000, 900, 0.25, 0.8, 0.12, 'bandpass', 0.8);
    for (let i = 0; i < 12; i++) this.metal(1500 + Math.random() * 2500, 0.05, 0.12, 0.5 + i * 0.1 + Math.random() * 0.1);
  }

  countdownBeep(urgent: boolean): void {
    if (!this.ac || this.muted) return;
    this.note(urgent ? 1320 : 990, 'square', urgent ? 0.03 : 0.018, 0.08);
  }

  /** A brass ring that clicks into the next notch. */
  ring(): void {
    if (!this.ac || this.muted) return;
    this.metal(1900, 0.06, 0.18);
    this.metal(2800, 0.03, 0.1, 0.04);
  }

  /** The Anchor wakes: a deep swell, then a bright rising chord. */
  anchorWake(): void {
    if (!this.ac || this.muted) return;
    this.toneSweep('sine', 40, 62, 0.12, 3, 0, 300);
    [392, 523.3, 659.3, 784, 1046.5].forEach((f, i) => this.note(f, 'sine', 0.035, 2.4, 0.6 + i * 0.12));
    this.noiseSweep(9000, 3000, 0.04, 1.6, 0.5, 'highpass', 0.5);
  }

  /** A short music cue under a dialogue line. */
  cue(kind: 'sad' | 'dread' | 'hope'): void {
    if (!this.ac || this.muted) return;
    if (kind === 'sad') {
      // A slow falling minor line over a low drone.
      this.note(73.4, 'sine', 0.05, 4.5);
      [220, 174.6, 146.8].forEach((f, i) => this.note(f, 'triangle', 0.035, 2.2, i * 0.75));
      this.note(110, 'sine', 0.025, 3.5, 0.4);
    } else if (kind === 'dread') {
      // A low, close cluster and a slow rumble.
      [65.4, 69.3, 98].forEach((f, i) => this.note(f, 'sawtooth', 0.012, 3.5, i * 0.15));
      this.toneSweep('sine', 55, 40, 0.07, 3, 0, 200);
    } else {
      // A gentle rising major line.
      [261.6, 329.6, 392, 523.3].forEach((f, i) => this.note(f, 'triangle', 0.03, 1.8, i * 0.22));
    }
  }

  /** A slow, low chord for a sad discovery. No drama, just weight. */
  grief(): void {
    if (!this.ac || this.muted) return;
    [110, 164.8, 220, 261.6].forEach((f, i) => this.note(f, i === 0 ? 'sine' : 'triangle', i === 0 ? 0.07 : 0.03, 5, i * 0.45));
  }

  /** A heartbeat: two low thumps. */
  heartbeat(vol = 0.5): void {
    if (!this.ac || this.muted) return;
    const ac = this.ac;
    for (const [delay, v] of [
      [0, vol],
      [0.22, vol * 0.7],
    ] as const) {
      const o = ac.createOscillator();
      o.type = 'sine';
      const t = ac.currentTime + delay;
      o.frequency.setValueAtTime(70, t);
      o.frequency.exponentialRampToValueAtTime(38, t + 0.18);
      const g = ac.createGain();
      o.connect(g).connect(this.master);
      this.env(g, v, 0.015, 0.2, t);
      o.start(t);
      o.stop(t + 0.3);
    }
  }

  /** The lander alarm: a short two-tone beep. */
  /**
   * The lander klaxon: one rising and falling "whoop" (about 1 s).
   * vol: 0..1 (distance). muffle: 0..1 (1 = heard through ringing ears, only the low part).
   */
  klaxon(vol: number, muffle: number): void {
    if (!this.ac || this.muted || vol <= 0.01) return;
    const ac = this.ac;
    const t = ac.currentTime;
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 350 + (1 - muffle) * 5500;
    lp.Q.value = 0.7;
    const out = ac.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(0.16 * vol, t + 0.05);
    out.gain.setValueAtTime(0.16 * vol, t + 0.8);
    out.gain.exponentialRampToValueAtTime(0.0001, t + 1.0);
    lp.connect(out);
    out.connect(this.master);
    out.connect(this.reverbSend);
    // Two detuned saws and a square an octave down: a harsh, wide siren.
    for (const [type, mul, g] of [
      ['sawtooth', 1, 0.5],
      ['sawtooth', 1.012, 0.4],
      ['square', 0.5, 0.35],
    ] as const) {
      const o = ac.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(480 * mul, t);
      o.frequency.exponentialRampToValueAtTime(820 * mul, t + 0.45);
      o.frequency.exponentialRampToValueAtTime(500 * mul, t + 0.95);
      const og = ac.createGain();
      og.gain.value = g;
      o.connect(og).connect(lp);
      o.start(t);
      o.stop(t + 1.05);
    }
  }

  /** Damage in the lander: a crackle of sparks. */
  sparks(vol: number): void {
    if (!this.ac || this.muted || vol <= 0.01) return;
    const n = 3 + Math.floor(Math.random() * 5);
    for (let i = 0; i < n; i++) {
      const d = Math.random() * 0.35;
      this.noiseSweep(5000 + Math.random() * 3000, 2500, 0.09 * vol, 0.03 + Math.random() * 0.04, d, 'highpass', 0.8);
    }
    this.toneSweep('square', 120, 60, 0.03 * vol, 0.15, 0, 900);
  }

  /** Damage in the lander: a deep groan of bent metal. */
  groan(vol: number): void {
    if (!this.ac || this.muted || vol <= 0.01) return;
    const f0 = 70 + Math.random() * 40;
    this.toneSweep('sawtooth', f0, f0 * (0.7 + Math.random() * 0.2), 0.08 * vol, 1.6, 0, 420);
    this.noiseSweep(300, 120, 0.05 * vol, 1.4, 0.1, 'bandpass', 3);
    this.metal(180 + Math.random() * 80, 0.04 * vol, 1.2, 0.3);
  }

  /** Damage in the lander: a short hiss of air from a leak. */
  hiss(vol: number): void {
    if (!this.ac || this.muted || vol <= 0.01) return;
    this.noiseSweep(6000, 3500, 0.05 * vol, 1.2 + Math.random(), 0, 'highpass', 0.5);
  }

  /** Radio static, for the broken radio. */
  radioStatic(dur = 0.5): void {
    if (!this.ac || this.muted) return;
    this.burst(1800, 0.06, dur, 'bandpass', 0.8);
  }

  /** A tuning beep. Higher and louder when the signal is stronger (0..1). */
  /**
   * The tracker's signal tone, like a radio: a steady two-note whine with a soft pulse.
   * level 0..1 (0 = silent). Call it every frame; the volume follows smoothly.
   */
  private scopeGain: GainNode | null = null;
  scope(level: number): void {
    const ac = this.ac;
    if (!ac) return;
    if (!this.scopeGain) {
      const g = ac.createGain();
      g.gain.value = 0;
      const pulse = ac.createGain();
      pulse.gain.value = 0.7;
      const lfo = ac.createOscillator();
      lfo.frequency.value = 4.2;
      const lfoDepth = ac.createGain();
      lfoDepth.gain.value = 0.3;
      lfo.connect(lfoDepth).connect(pulse.gain);
      for (const [f, v] of [
        [587.3, 1],
        [880, 0.45],
        [1174.7, 0.18],
      ] as const) {
        const o = ac.createOscillator();
        o.type = 'sine';
        o.frequency.value = f;
        o.detune.value = (Math.random() - 0.5) * 8;
        const ov = ac.createGain();
        ov.gain.value = v;
        o.connect(ov).connect(pulse);
        o.start();
      }
      lfo.start();
      pulse.connect(g);
      g.connect(this.master);
      g.connect(this.reverbSend);
      this.scopeGain = g;
    }
    const target = this.muted ? 0 : Math.pow(level, 1.5) * 0.11;
    this.scopeGain.gain.setTargetAtTime(target, ac.currentTime, 0.06);
  }

  /** The Rift's noise in the tracker: crackling static that flutters. level 0..1; call every frame. */
  private noiseGain: GainNode | null = null;
  riftNoise(level: number): void {
    const ac = this.ac;
    if (!ac) return;
    if (!this.noiseGain) {
      const src = ac.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const f = ac.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 1500;
      f.Q.value = 0.6;
      const g = ac.createGain();
      g.gain.value = 0;
      src.connect(f).connect(g);
      g.connect(this.master);
      src.start();
      this.noiseGain = g;
    }
    // Crackle: the volume jumps a little every frame.
    const target = this.muted ? 0 : level * 0.1 * (0.45 + Math.random() * 0.55);
    this.noiseGain.gain.setTargetAtTime(target, ac.currentTime, 0.02);
  }

  tick(strength: number): void {
    if (!this.ac || this.muted) return;
    this.note(300 + strength * 700, 'sine', 0.02 + strength * 0.05, 0.08);
  }

  /** A soft chord at the start of an ending, in the key of the music of that ending. */
  ending(kind: MusicEnding): void {
    if (!this.ac || this.muted) return;
    const chords: Record<MusicEnding, number[]> = {
      // The First History: B minor, low and bare.
      restore: [123.5, 185, 246.9, 293.7],
      // The Open Sky: D major. A low B flat comes in after it (the wrong note under the home chord).
      seam: [293.7, 370, 440, 587.3],
      // The Mechanic: G major with its sixth, plain and kind.
      dosh: [196, 246.9, 293.7, 329.6],
      // Her Choice: B minor.
      bella: [246.9, 293.7, 370, 493.9],
      // The Stranger: D major with a ninth, wide open.
      you: [146.8, 293.7, 370, 440, 659.3],
    };
    chords[kind].forEach((f, i) => this.note(f, 'triangle', kind === 'you' ? 0.042 : 0.05, 6, i * 0.6));
    if (kind === 'seam') this.note(116.5, 'sine', 0.05, 5, 2.8);
  }
}
