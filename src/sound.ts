import type { Kind } from "./layout";
import loop from "./music.json";
import type { SimEvent } from "./sim";

const MUSIC_VOLUME = 0.5;
const EFFECTS_VOLUME = 0.45;

/**
 * The music, which plays all the time, and a sound for each thing that happens, made from
 * oscillators. Browsers keep both silent until the first touch or click.
 */
export class Sounds {
  private readonly context = new AudioContext();
  private readonly out = this.context.createGain();

  constructor() {
    this.out.gain.value = EFFECTS_VOLUME;
    this.out.connect(this.context.createDynamicsCompressor()).connect(this.context.destination);
    void this.startMusic();
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) void this.context.suspend();
      else void this.context.resume();
    });
  }

  /** Lets the sound be heard. Call it while handling a touch or a click. */
  unlock() {
    if (this.context.state !== "running") void this.context.resume();
  }

  /** Loops the recording. Its clock stands still until the sound is unlocked. */
  private async startMusic() {
    const response = await fetch("./music.m4a");
    if (!response.ok) throw new Error(`The music didn't load: ${response.status}`);
    const music = this.context.createBufferSource();
    music.buffer = await this.context.decodeAudioData(await response.arrayBuffer());
    smoothJoin(music.buffer);
    music.loop = true;
    music.loopStart = loop.start;
    music.loopEnd = loop.start + loop.seconds;
    const volume = this.context.createGain();
    volume.gain.value = MUSIC_VOLUME;
    music.connect(volume).connect(this.context.destination);
    music.start(0, loop.start);
  }

  play(event: SimEvent) {
    if (this.context.state !== "running") return;
    switch (event.type) {
      case "hang":
        return this.ornament(event.kind, event.size, 0.16);
      case "hit":
        return this.ornament(event.kind, event.size, 0.05 + event.strength * 0.25);
      case "clink":
        return this.ornament("bauble", event.size, 0.12);
      case "bob":
        return this.boing(230 - event.size * 25, 0.8, 0.22);
      case "drop":
        return this.whistle(1250, 420, 0.75, 0.07);
      case "slide":
        return this.whistle(520, 980, 0.9, 0.07);
      case "hop":
        this.boing(210, 0.5, 0.25);
        return this.whistle(480, 1300, 0.6, 0.06);
      case "shiver":
        return this.jingle();
      case "full":
        return this.jingle();
    }
  }

  private jingle() {
    for (let i = 0; i < 9; i++) this.ring(2100 + Math.random() * 1500, [1, 1.5], 0.3, 0.05, i * 0.06);
  }

  private ornament(kind: Kind, size: number, volume: number) {
    switch (kind) {
      case "bauble":
        return this.ring(420 / size, [1, 2.76, 5.4], 0.35, volume);
      case "bell":
        return this.ring(698, [0.5, 1, 1.19, 1.5, 2, 2.74], 1.4, volume);
      case "star":
        return this.ring(1397, [1, 1.5, 2.1], 0.6, volume * 0.8);
      case "lights":
        return this.ring(3200, [1, 1.4], 0.08, volume * 0.35);
    }
  }

  /** Several sine waves that fade together, the higher ones first. */
  private ring(pitch: number, partials: number[], seconds: number, volume: number, delay = 0) {
    const start = this.context.currentTime + delay;
    partials.forEach((partial, i) => {
      const length = seconds / (1 + i * 0.6);
      const gain = this.fade(start, (volume * 0.5) / (i + 1), length);
      const tone = this.tone("sine", start, length);
      tone.frequency.value = pitch * partial;
      tone.connect(gain);
    });
  }

  /** A spring: a low note whose wobble slows and settles. */
  private boing(pitch: number, seconds: number, volume: number) {
    const start = this.context.currentTime;
    const tone = this.tone("triangle", start, seconds);
    const { frequency } = tone;
    tone.connect(this.fade(start, volume, seconds));
    frequency.setValueAtTime(pitch * 1.9, start);
    frequency.exponentialRampToValueAtTime(pitch, start + seconds * 0.35);

    const wobble = this.context.createOscillator();
    const depth = this.context.createGain();
    wobble.frequency.setValueAtTime(26, start);
    wobble.frequency.linearRampToValueAtTime(11, start + seconds);
    depth.gain.setValueAtTime(pitch * 0.6, start);
    depth.gain.linearRampToValueAtTime(0, start + seconds);
    wobble.connect(depth).connect(frequency);
    wobble.start(start);
    wobble.stop(start + seconds);
  }

  private whistle(from: number, to: number, seconds: number, volume: number) {
    const { context } = this;
    const start = context.currentTime;
    const tone = this.tone("sine", start, seconds);
    const { frequency } = tone;
    frequency.setValueAtTime(from, start);
    frequency.exponentialRampToValueAtTime(to, start + seconds);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.04);
    gain.gain.setValueAtTime(volume, start + seconds * 0.8);
    gain.gain.linearRampToValueAtTime(0, start + seconds);
    tone.connect(gain).connect(this.out);

    const vibrato = context.createOscillator();
    const depth = context.createGain();
    vibrato.frequency.value = 7;
    depth.gain.value = Math.min(from, to) * 0.06;
    vibrato.connect(depth).connect(frequency);
    vibrato.start(start);
    vibrato.stop(start + seconds);
  }

  private tone(type: OscillatorType, start: number, seconds: number): OscillatorNode {
    const oscillator = this.context.createOscillator();
    oscillator.type = type;
    oscillator.start(start);
    oscillator.stop(start + seconds);
    return oscillator;
  }

  private fade(start: number, volume: number, seconds: number): GainNode {
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(0, this.context.currentTime);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    gain.connect(this.out);
    return gain;
  }
}

/**
 * Fades the end of the loop into the same moment one repeat earlier, just before the loop
 * starts, so that playing on from the start continues the same wave.
 */
export function smoothJoin(buffer: Pick<AudioBuffer, "sampleRate" | "numberOfChannels" | "getChannelData">) {
  const length = Math.round(loop.seconds * buffer.sampleRate);
  const end = Math.round((loop.start + loop.seconds) * buffer.sampleRate);
  const fade = Math.round(0.05 * buffer.sampleRate);
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const samples = buffer.getChannelData(channel);
    for (let i = 0; i < fade; i++) {
      const at = end - fade + i;
      const amount = (i + 1) / fade;
      samples[at] = samples[at]! * (1 - amount) + samples[at - length]! * amount;
    }
  }
}
