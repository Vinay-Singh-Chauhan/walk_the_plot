import type { AmbienceVoices, StreetEvent } from './engine.ts';

/** Loudest the street ever gets. Tara's voice plays through a media element at full volume above it. */
const MASTER = 0.5;
const SMOOTH_S = 0.35;

function pinkNoise(context: BaseAudioContext, seconds: number): AudioBuffer {
  const buffer = context.createBuffer(1, Math.round(context.sampleRate * seconds), context.sampleRate);
  const data = buffer.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99765 * b0 + white * 0.099046;
    b1 = 0.963 * b1 + white * 0.2965164;
    b2 = 0.57 * b2 + white * 1.0526913;
    data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.2;
  }
  return buffer;
}

/** Street sounds made in Web Audio, so the app ships no third-party recordings. */
export class SynthVoices implements AmbienceVoices {
  private readonly master: GainNode;
  private readonly bed: GainNode;
  private readonly noise: AudioBuffer;
  private readonly sources: AudioScheduledSourceNode[] = [];
  private readonly context: AudioContext;

  constructor(context: AudioContext) {
    this.context = context;
    this.master = context.createGain();
    this.master.gain.value = MASTER;
    this.master.connect(context.destination);
    this.noise = pinkNoise(context, 4);

    this.bed = context.createGain();
    this.bed.gain.value = 0;
    this.bed.connect(this.master);

    // Distant traffic: low rumble.
    const traffic = this.loop(this.noise);
    const trafficTone = context.createBiquadFilter();
    trafficTone.type = 'lowpass';
    trafficTone.frequency.value = 380;
    const trafficLevel = context.createGain();
    trafficLevel.gain.value = 0.32;
    traffic.connect(trafficTone).connect(trafficLevel).connect(this.bed);

    // Murmur of the lane: mid band that swells slowly.
    const murmur = this.loop(this.noise, 1.3);
    const murmurTone = context.createBiquadFilter();
    murmurTone.type = 'bandpass';
    murmurTone.frequency.value = 850;
    murmurTone.Q.value = 0.8;
    const murmurLevel = context.createGain();
    murmurLevel.gain.value = 0.12;
    const swell = context.createOscillator();
    swell.frequency.value = 0.11;
    const swellDepth = context.createGain();
    swellDepth.gain.value = 0.08;
    swell.connect(swellDepth).connect(murmurLevel.gain);
    swell.start();
    this.sources.push(swell);
    murmur.connect(murmurTone).connect(murmurLevel).connect(this.bed);
  }

  now(): number {
    return this.context.currentTime;
  }

  resume(): void {
    if (this.context.state === 'suspended') void this.context.resume().catch(() => undefined);
  }

  setBed(level: number): void {
    this.bed.gain.setTargetAtTime(level, this.context.currentTime, SMOOTH_S);
  }

  step(at: number, pan: number): void {
    const c = this.context;
    const out = this.panner(pan, 0.5);
    // Sole on stone: a short filtered scuff over a soft low thump.
    const scuff = c.createBufferSource();
    scuff.buffer = this.noise;
    const tone = c.createBiquadFilter();
    tone.type = 'bandpass';
    tone.frequency.value = 700 + Math.random() * 300;
    tone.Q.value = 1.2;
    const level = c.createGain();
    this.envelope(level.gain, at, 0.004, 0.09, 0.22);
    scuff.connect(tone).connect(level).connect(out);
    scuff.start(at, Math.random() * 3, 0.12);

    const thump = c.createOscillator();
    thump.frequency.setValueAtTime(95, at);
    thump.frequency.exponentialRampToValueAtTime(55, at + 0.08);
    const thumpLevel = c.createGain();
    this.envelope(thumpLevel.gain, at, 0.003, 0.08, 0.12);
    thump.connect(thumpLevel).connect(out);
    thump.start(at);
    thump.stop(at + 0.12);
  }

  event(kind: StreetEvent, at: number): void {
    if (kind === 'scooter') this.scooter(at);
    else if (kind === 'chai') this.chai(at);
    else this.cooker(at);
  }

  /** On a stop: one faint bell somewhere down the lane. Tara's case is a missing bell. */
  odd(at: number): void {
    const c = this.context;
    const out = this.panner(0.55, 0.6);
    const distance = c.createBiquadFilter();
    distance.type = 'lowpass';
    distance.frequency.value = 2600;
    distance.connect(out);
    for (const [ratio, gain] of [
      [1, 0.5],
      [2.02, 0.28],
      [2.98, 0.2],
      [4.16, 0.12],
    ] as const) {
      const partial = c.createOscillator();
      partial.frequency.value = 587 * ratio;
      const level = c.createGain();
      this.envelope(level.gain, at, 0.004, 2.6 / ratio, gain);
      partial.connect(level).connect(distance);
      partial.start(at);
      partial.stop(at + 3);
    }
  }

  close(): void {
    for (const source of this.sources) {
      try {
        source.stop();
      } catch {
        // already stopped
      }
    }
    void this.context.close().catch(() => undefined);
  }

  private scooter(at: number): void {
    const c = this.context;
    const length = 6;
    const pan = c.createStereoPanner();
    pan.pan.setValueAtTime(-0.9, at);
    pan.pan.linearRampToValueAtTime(0.9, at + length);
    const level = c.createGain();
    level.gain.setValueAtTime(0.0001, at);
    level.gain.exponentialRampToValueAtTime(0.42, at + length * 0.5);
    level.gain.exponentialRampToValueAtTime(0.0001, at + length);
    const tone = c.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 650;
    tone.connect(level).connect(pan).connect(this.master);
    // Two-stroke putter: a buzzing engine note, chopped at about 28 Hz, falling in pitch as it passes.
    const engine = c.createOscillator();
    engine.type = 'sawtooth';
    engine.frequency.setValueAtTime(118, at);
    engine.frequency.linearRampToValueAtTime(96, at + length);
    const chop = c.createGain();
    chop.gain.value = 0.5;
    const putter = c.createOscillator();
    putter.type = 'square';
    putter.frequency.value = 28;
    const putterDepth = c.createGain();
    putterDepth.gain.value = 0.45;
    putter.connect(putterDepth).connect(chop.gain);
    engine.connect(chop).connect(tone);
    for (const node of [engine, putter]) {
      node.start(at);
      node.stop(at + length);
    }
  }

  private chai(at: number): void {
    const c = this.context;
    const out = this.panner(Math.random() * 1.2 - 0.6, 0.8);
    for (const offset of [0, 0.19]) {
      for (const [freq, gain] of [
        [2637, 0.09],
        [3951, 0.06],
        [5274, 0.035],
      ] as const) {
        const ping = c.createOscillator();
        ping.frequency.value = freq * (1 + (Math.random() - 0.5) * 0.01);
        const level = c.createGain();
        this.envelope(level.gain, at + offset, 0.002, 0.35, gain);
        ping.connect(level).connect(out);
        ping.start(at + offset);
        ping.stop(at + offset + 0.5);
      }
    }
  }

  private cooker(at: number): void {
    const c = this.context;
    const out = this.panner(-0.6, 0.35);
    const hiss = c.createBufferSource();
    hiss.buffer = this.noise;
    const whistle = c.createBiquadFilter();
    whistle.type = 'bandpass';
    whistle.frequency.setValueAtTime(2100, at);
    whistle.frequency.linearRampToValueAtTime(2450, at + 1.2);
    whistle.Q.value = 18;
    const level = c.createGain();
    level.gain.setValueAtTime(0.0001, at);
    level.gain.exponentialRampToValueAtTime(1, at + 0.7);
    level.gain.setValueAtTime(1, at + 2);
    level.gain.exponentialRampToValueAtTime(0.0001, at + 2.9);
    hiss.connect(whistle).connect(level).connect(out);
    hiss.start(at, Math.random(), 3);
  }

  private loop(buffer: AudioBuffer, rate = 1): AudioBufferSourceNode {
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.playbackRate.value = rate;
    source.start();
    this.sources.push(source);
    return source;
  }

  private panner(pan: number, gain: number): AudioNode {
    const level = this.context.createGain();
    level.gain.value = gain;
    const stereo = this.context.createStereoPanner();
    stereo.pan.value = pan;
    level.connect(stereo).connect(this.master);
    return level;
  }

  private envelope(param: AudioParam, at: number, attack: number, decay: number, peak: number): void {
    param.setValueAtTime(0.0001, at);
    param.exponentialRampToValueAtTime(peak, at + attack);
    param.exponentialRampToValueAtTime(0.0001, at + attack + decay);
  }
}

/** The browser's street sound, or null where Web Audio is missing (the walk works without it). */
export function createBrowserVoices(): SynthVoices | null {
  const Ctor =
    typeof window === 'undefined'
      ? undefined
      : (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext);
  if (!Ctor) return null;
  try {
    return new SynthVoices(new Ctor());
  } catch {
    return null;
  }
}
