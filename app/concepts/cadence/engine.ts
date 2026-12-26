import { clamp, seeded } from "./logic";
import {
  STEPS_PER_BAR,
  barDuration,
  layersAt,
  trackDuration,
  type Track,
} from "./tracks";

// ---------------------------------------------------------------------------
// Plays a track's score with the Web Audio API: a pad, a bass, an arpeggio
// and a little percussion, scheduled a moment ahead of the clock. There is no
// file to load, so a seek is instant and nothing ever buffers.
//
// Where audio is missing (a test, an old browser, a blocked context) the
// engine keeps time on its own clock and stays silent, so the player still
// runs, seeks and moves to the next track.
// ---------------------------------------------------------------------------

type AudioContextCtor = typeof AudioContext;

function contextCtor(): AudioContextCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

const midiToHz = (note: number) => 440 * Math.pow(2, (note - 69) / 12);

/** The scale degree `degree` (it may run past the octave) as a MIDI note. */
function degreeNote(track: Track, degree: number): number {
  const size = track.scale.length;
  const octave = Math.floor(degree / size);
  return track.root + track.scale[((degree % size) + size) % size] + octave * 12;
}

// How far ahead of the clock notes are scheduled. A hidden tab only wakes
// its timers about once a second, so it books further ahead to keep playing.
const LOOKAHEAD = 0.25;
const LOOKAHEAD_HIDDEN = 2.5;
const TICK_MS = 60;

export class Engine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private echo: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private bus: GainNode | null = null;
  private levels: Uint8Array<ArrayBuffer> | null = null;

  private track: Track | null = null;
  private pattern: number[] = [];
  private offset = 0;
  private startedAt = 0;
  private playing = false;
  private nextStep = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private volume = 0.8;

  /** Called when a track plays out. */
  onEnded: (() => void) | null = null;

  private now(): number {
    return this.ctx ? this.ctx.currentTime : performance.now() / 1000;
  }

  get duration(): number {
    return this.track ? trackDuration(this.track) : 0;
  }

  get isPlaying(): boolean {
    return this.playing;
  }

  /** Whether sound is actually coming out, as opposed to the silent clock. */
  get audible(): boolean {
    return this.ctx !== null && this.ctx.state === "running";
  }

  getTime(): number {
    if (!this.playing) return this.offset;
    return clamp(this.offset + this.now() - this.startedAt, 0, this.duration);
  }

  load(track: Track, at = 0) {
    this.track = track;
    // The arpeggio's order of chord tones, drawn once per track.
    const random = seeded(track.seed * 31 + 7);
    this.pattern = Array.from({ length: 8 }, () => Math.floor(random() * 6));
    this.offset = clamp(at, 0, trackDuration(track));
    if (this.playing) this.restart();
  }

  /** Starts or resumes. Call it from a click or a key press: a browser only
   *  lets audio start from one. */
  play() {
    if (this.playing || !this.track) return;
    this.ensureContext();
    if (this.offset >= this.duration) this.offset = 0;
    this.playing = true;
    this.restart();
    if (this.timer === null) this.timer = setInterval(this.tick, TICK_MS);
  }

  pause() {
    if (!this.playing) return;
    this.offset = this.getTime();
    this.playing = false;
    this.releaseBus();
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  seek(time: number) {
    this.offset = clamp(time, 0, this.duration);
    if (this.playing) this.restart();
  }

  setVolume(volume: number) {
    this.volume = clamp(volume, 0, 1);
    if (this.master && this.ctx) {
      // Squared, so the slider's halfway point sounds about half as loud.
      this.master.gain.setTargetAtTime(this.volume * this.volume, this.ctx.currentTime, 0.015);
    }
  }

  /** Low, mid and high energy, each 0 to 1, for a level meter. Null when
   *  nothing is audible. */
  getLevels(): [number, number, number] | null {
    if (!this.analyser || !this.levels || !this.playing) return null;
    this.analyser.getByteFrequencyData(this.levels);
    const band = (from: number, to: number) => {
      let sum = 0;
      for (let i = from; i < to; i++) sum += this.levels![i];
      return sum / ((to - from) * 255);
    };
    return [band(1, 5), band(5, 16), band(16, 48)];
  }

  dispose() {
    this.pause();
    this.onEnded = null;
    void this.ctx?.close().catch(() => {});
    this.ctx = null;
  }

  // ── Internals ───────────────────────────────────────────────────────────

  private ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume().catch(() => {});
      return;
    }
    const Ctor = contextCtor();
    if (!Ctor) return;
    try {
      const ctx = new Ctor();
      const master = ctx.createGain();
      master.gain.value = this.volume * this.volume;
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -14;
      limiter.ratio.value = 6;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.72;
      master.connect(limiter).connect(analyser).connect(ctx.destination);

      // One echo shared by every track: a dotted eighth, fed back through a
      // low-pass so each repeat is duller than the last.
      const echo = ctx.createGain();
      const delay = ctx.createDelay(1.5);
      const feedback = ctx.createGain();
      const damp = ctx.createBiquadFilter();
      delay.delayTime.value = 0.36;
      feedback.gain.value = 0.34;
      damp.type = "lowpass";
      damp.frequency.value = 2400;
      echo.connect(delay);
      delay.connect(damp).connect(feedback).connect(delay);
      damp.connect(master);

      const noise = ctx.createBuffer(1, ctx.sampleRate * 0.25, ctx.sampleRate);
      const data = noise.getChannelData(0);
      const random = seeded(1);
      for (let i = 0; i < data.length; i++) data[i] = random() * 2 - 1;

      this.ctx = ctx;
      this.master = master;
      this.analyser = analyser;
      this.levels = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      this.echo = echo;
      this.noise = noise;
      if (ctx.state === "suspended") void ctx.resume().catch(() => {});
    } catch {
      // No audio here: the engine keeps time and stays silent.
      this.ctx = null;
    }
  }

  /** Fades out what is sounding and drops everything still booked. */
  private releaseBus() {
    const bus = this.bus;
    this.bus = null;
    if (!bus || !this.ctx) return;
    bus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02);
    setTimeout(() => bus.disconnect(), 160);
  }

  /** Starts sounding from `offset`: a fresh bus, the chord of the bar it
   *  lands in, and the schedule from the next step on. */
  private restart() {
    this.releaseBus();
    this.startedAt = this.now();
    const track = this.track;
    if (!track) return;
    const step = barDuration(track) / STEPS_PER_BAR;
    this.nextStep = Math.ceil(this.offset / step - 1e-6);
    if (this.ctx && this.master && this.echo) {
      const bus = this.ctx.createGain();
      bus.gain.value = 0;
      bus.gain.setTargetAtTime(1, this.ctx.currentTime, 0.012);
      bus.connect(this.master);
      this.bus = bus;
      // Landing mid-bar: the pad for that bar never got booked, so it
      // starts here and holds for what is left of the bar.
      const bar = Math.floor(this.offset / barDuration(track));
      const left = (bar + 1) * barDuration(track) - this.offset;
      if (this.nextStep % STEPS_PER_BAR !== 0 && bar < track.bars) {
        this.pad(track, bar, this.ctx.currentTime, left);
      }
    }
    this.tick();
  }

  private tick = () => {
    const track = this.track;
    if (!this.playing || !track) return;
    const step = barDuration(track) / STEPS_PER_BAR;
    const total = track.bars * STEPS_PER_BAR;
    const hidden = typeof document !== "undefined" && document.hidden;
    const horizon = this.now() + (hidden ? LOOKAHEAD_HIDDEN : LOOKAHEAD);
    while (this.nextStep < total) {
      const when = this.startedAt + this.nextStep * step - this.offset;
      if (when > horizon) break;
      if (this.ctx && this.bus) this.scheduleStep(track, this.nextStep, Math.max(when, this.ctx.currentTime));
      this.nextStep++;
    }
    if (this.getTime() >= this.duration) {
      this.offset = this.duration;
      this.playing = false;
      this.releaseBus();
      if (this.timer !== null) {
        clearInterval(this.timer);
        this.timer = null;
      }
      this.onEnded?.();
    }
  };

  private scheduleStep(track: Track, index: number, when: number) {
    const bar = Math.floor(index / STEPS_PER_BAR);
    const step = index % STEPS_PER_BAR;
    const layers = layersAt(track, bar);
    const chord = track.progression[bar % track.progression.length];
    const stepLength = barDuration(track) / STEPS_PER_BAR;

    if (step === 0) this.pad(track, bar, when, barDuration(track));

    if (layers.arp && step % 2 === 0) {
      // Chord tones over 2 octaves, in the track's own order.
      const slot = this.pattern[(step / 2 + bar * 3) % this.pattern.length];
      const note = degreeNote(track, chord + slot * 2) + 12;
      this.pluck(midiToHz(note), when, stepLength * 3, step % 8 === 0 ? 0.11 : 0.075);
    }

    if (layers.bass && (step === 0 || step === 6 || step === 10)) {
      const note = degreeNote(track, chord) - 12;
      this.bass(midiToHz(note), when, stepLength * (step === 0 ? 5 : 3));
    }

    if (layers.drums) {
      if (step % 4 === 0) this.kick(when, step === 0 ? 0.5 : 0.36);
      if (step % 4 === 2) this.hat(when, 0.05);
      if (step === 15) this.hat(when, 0.03);
    }
  }

  private voice(
    type: OscillatorType,
    frequency: number,
    when: number,
    length: number,
    peak: number,
    attack: number,
    target: AudioNode,
    detune = 0
  ) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    osc.detune.value = detune;
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(peak, when + attack);
    gain.gain.setTargetAtTime(0, when + Math.max(attack, length * 0.55), length * 0.22);
    osc.connect(gain).connect(target);
    osc.start(when);
    osc.stop(when + length * 2 + 0.2);
  }

  private pad(track: Track, bar: number, when: number, length: number) {
    if (!this.ctx || !this.bus || !this.echo) return;
    const layers = layersAt(track, bar);
    const chord = track.progression[bar % track.progression.length];
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 900;
    filter.Q.value = 0.4;
    filter.connect(this.bus);
    filter.connect(this.echo);
    for (const interval of [0, 2, 4, 6]) {
      const hz = midiToHz(degreeNote(track, chord + interval));
      const level = (interval === 6 ? 0.028 : 0.05) * layers.pad;
      this.voice("sawtooth", hz, when, length, level, 0.35, filter, -6);
      this.voice("triangle", hz, when, length, level * 1.4, 0.35, filter, 5);
    }
  }

  private pluck(hz: number, when: number, length: number, level: number) {
    if (!this.bus || !this.echo) return;
    this.voice("triangle", hz, when, length, level, 0.004, this.bus);
    this.voice("sine", hz * 2, when, length * 0.5, level * 0.35, 0.004, this.echo);
  }

  private bass(hz: number, when: number, length: number) {
    if (!this.bus) return;
    this.voice("sine", hz, when, length, 0.3, 0.01, this.bus);
    this.voice("triangle", hz, when, length * 0.7, 0.08, 0.01, this.bus);
  }

  private kick(when: number, level: number) {
    if (!this.ctx || !this.bus) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.frequency.setValueAtTime(140, when);
    osc.frequency.exponentialRampToValueAtTime(46, when + 0.11);
    gain.gain.setValueAtTime(level, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.22);
    osc.connect(gain).connect(this.bus);
    osc.start(when);
    osc.stop(when + 0.25);
  }

  private hat(when: number, level: number) {
    if (!this.ctx || !this.bus || !this.noise) return;
    const source = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    source.buffer = this.noise;
    filter.type = "highpass";
    filter.frequency.value = 7000;
    gain.gain.setValueAtTime(level, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.05);
    source.connect(filter).connect(gain).connect(this.bus);
    source.start(when);
    source.stop(when + 0.08);
  }
}
