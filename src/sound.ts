import { crackling } from "./crackle";
import type { Turn } from "./knob";
import type { Inside, Kind } from "./layout";
import loops from "./music.json";
import { type Radio, type Song, USUAL_VOLUME } from "./radio";
import type { SimEvent } from "./sim";

/** With the radio at its usual volume. */
const MUSIC_VOLUME = 0.5;
const EFFECTS_VOLUME = 0.45;
const FIRE_VOLUME = 0.12;
/** Between two stations, with the radio at its usual volume. */
const STATIC_VOLUME = 0.035;
/** In hertz. Nobody hears a sound that's higher. */
const HIGHEST_PITCH = 18000;

/** How long the longer sounds inside presents last before they can be heard again, in seconds. */
const LASTS: Partial<Record<Inside, number>> = { moo: 1.3, quack: 0.35, boing: 0.45, slosh: 0.3, squeak: 0.2 };

/**
 * The radio and the fire, which play all the time, and a sound for each thing that happens, made
 * from oscillators. Browsers keep them all silent until the first touch or click.
 */
export class Sounds {
  private readonly context = new AudioContext();
  private readonly out = this.context.createGain();
  private readonly music = this.context.createGain();
  private readonly betweenStations = this.context.createGain();
  private readonly hiss = this.makeHiss();
  /** What the radio is tuned to, and its recording once it's playing. */
  private song: Song | null = null;
  private player: AudioBufferSourceNode | null = null;
  private isLoading = false;
  /** What each volume was last set to. */
  private readonly settings = new Map<AudioParam, number>();
  /** Stops the loading of a song that the radio has been tuned away from. */
  private loading = new AbortController();
  private readonly busyUntil = new Map<Inside, number>();

  constructor() {
    this.out.gain.value = EFFECTS_VOLUME;
    this.out.connect(this.context.createDynamicsCompressor()).connect(this.context.destination);
    this.music.gain.value = 0;
    this.music.connect(this.context.destination);
    this.startStatic();
    this.startFire();
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) void this.context.suspend();
      else void this.context.resume();
    });
  }

  /** Whether it can be heard. */
  get isOn(): boolean {
    return this.context.state === "running";
  }

  /** Lets the sound be heard. Call it while handling a touch or a click. */
  unlock() {
    if (this.context.state !== "running") void this.context.resume();
  }

  /** Plays what the radio is tuned to, as loud and as clear as it comes in. Call it often. */
  listen({ song, reception, volume }: Radio) {
    // The needle has to be well inside a station before it's worth loading.
    if (song !== this.song && (reception > 0.5 || this.song === null)) void this.tune(song);
    const loudness = (volume / USUAL_VOLUME) ** 2;
    const clear = song === this.song ? reception : 0;
    this.glide(this.music.gain, MUSIC_VOLUME * loudness * clear ** 2);
    this.glide(this.betweenStations.gain, STATIC_VOLUME * loudness * (this.isLoading ? 1 : 1 - clear));
  }

  /** Moves a volume smoothly to a new setting. */
  private glide(gain: AudioParam, to: number) {
    if (this.settings.get(gain) === to) return;
    this.settings.set(gain, to);
    gain.setTargetAtTime(to, this.context.currentTime, 0.05);
  }

  /** The radio's knob. The set crackles as it's switched on. */
  knob(turn: Turn) {
    this.dimmer(turn);
    if (turn !== "on") return;
    this.noise(1100, 0.7, 0.05, 0.08, 2600);
    for (let i = 0; i < 6; i++) this.noise(2400, 0.02, 0.05 + Math.random() * 0.08, 0.1 + Math.random() * 0.6);
  }

  /** Loads a song and loops it from its beginning. Its clock stands still until the sound is unlocked. */
  private async tune(song: Song) {
    this.loading.abort();
    this.player?.stop();
    this.player?.disconnect();
    this.player = null;
    this.song = song;
    this.isLoading = true;
    const { signal } = (this.loading = new AbortController());
    try {
      const response = await fetch(`./music/${song}.m4a`, { signal });
      if (!response.ok) throw new Error(`${song} didn't load: ${response.status}`);
      const buffer = await this.context.decodeAudioData(await response.arrayBuffer());
      if (signal.aborted) return;
      const { start, seconds } = loops[song];
      smoothJoin(buffer, start, seconds);
      this.player = this.context.createBufferSource();
      this.player.buffer = buffer;
      this.player.loop = true;
      this.player.loopStart = start;
      this.player.loopEnd = start + seconds;
      this.player.connect(this.music);
      this.player.start(0, start);
    } catch (error) {
      if (!signal.aborted) console.error(error);
    } finally {
      if (!signal.aborted) this.isLoading = false;
    }
  }

  /** Loops the hiss that's heard between stations. */
  private startStatic() {
    const noise = this.context.createBufferSource();
    noise.buffer = this.hiss;
    noise.loop = true;
    const filter = this.context.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1400;
    filter.Q.value = 0.5;
    this.betweenStations.gain.value = 0;
    noise.connect(filter).connect(this.betweenStations).connect(this.context.destination);
    noise.start();
  }

  /** Loops the fire's crackling, which the radio doesn't change. */
  private startFire() {
    const { context } = this;
    const samples = crackling(context.sampleRate);
    const fire = context.createBufferSource();
    fire.buffer = context.createBuffer(1, samples.length, context.sampleRate);
    fire.buffer.copyToChannel(samples, 0);
    fire.loop = true;
    const volume = context.createGain();
    volume.gain.value = FIRE_VOLUME;
    fire.connect(volume).connect(context.destination);
    fire.start();
  }

  /** The floor lamp's dimmer. */
  dimmer(turn: Turn) {
    if (turn === "notch") return this.ring(1500, [1, 1.8], 0.02, 0.04);
    if (turn === null) return;
    this.ring(1900, [1, 1.6], 0.03, 0.16);
    this.thump(160, 0.05, 0.2);
  }

  /** The clock's works, as its hands are turned. */
  tick() {
    this.ring(2300, [1, 1.7], 0.025, 0.05);
  }

  play(event: SimEvent) {
    if (!this.isOn) return;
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
        return this.chime();
      case "twirl":
        return this.whistle(700, 1500, 0.5, 0.04);
      case "shake":
        return this.shake(event.inside, 0.25 + event.strength * 0.75);
      case "thud":
        return this.thump(95, 0.12, 0.1 + event.strength * 0.3);
      case "bulb":
        return this.ring(1760, [1, 2.7], 0.25, 0.08);
    }
  }

  /** What's inside a present, from a gentle shake to a hard one of 1. */
  private shake(inside: Inside, strength: number) {
    // The longer sounds finish before they start again.
    const now = this.context.currentTime;
    if (now < (this.busyUntil.get(inside) ?? 0)) return;
    this.busyUntil.set(inside, now + (LASTS[inside] ?? 0.07));
    switch (inside) {
      case "rattle":
        for (let i = 0; i < 5; i++) this.noise(3200, 0.03, 0.22 * strength, i * 0.022 + Math.random() * 0.012);
        return;
      case "jingle":
        for (let i = 0; i < 5; i++) this.ring(2300 + Math.random() * 1500, [1, 1.5], 0.22, 0.09 * strength, i * 0.03);
        return;
      case "thunk":
        this.thump(70, 0.22, 0.7 * strength);
        return this.noise(300, 0.06, 0.3 * strength);
      case "squeak":
        this.whistle(900 + strength * 300, 1900, 0.09, 0.09 * strength);
        return this.whistle(1900, 1100, 0.1, 0.07 * strength, 0.09);
      case "slosh":
        this.noise(500, 0.28, 0.4 * strength, 0, 1500);
        return this.whistle(260, 520, 0.16, 0.08 * strength, 0.05);
      case "moo":
        return this.voice([150, 185, 178, 120], 1.15, 620, 0.3 * strength);
      case "marbles":
        for (let i = 0; i < 6; i++) this.ring(1900 + Math.random() * 900, [1, 2.4], 0.06, 0.12 * strength, i * 0.035 + Math.random() * 0.02);
        return;
      case "boing":
        return this.boing(190 + strength * 90, 0.6, 0.25 * strength);
      case "quack":
        return this.voice([330, 300, 210], 0.17, 1300, 0.3 * strength);
      case "socks":
        return this.noise(240, 0.14, 0.45 * strength);
      case "tick":
        this.ring(1500, [1, 1.7], 0.04, 0.16 * strength);
        return this.ring(1120, [1, 1.7], 0.04, 0.16 * strength, 0.12);
      case "clack":
        return this.ring(820, [1, 2.6, 4.1], 0.07, 0.35 * strength);
    }
  }

  /** Bells that climb through the chord of B flat, the music's key, as the reward is written, and ring out together. */
  private chime() {
    this.jingle();
    const chord = [466.16, 587.33, 698.46, 932.33, 1174.66, 1396.91, 1864.66];
    chord.forEach((pitch, i) => this.ring(pitch, [1, 2.76, 5.4], 1.6, 0.09, 0.7 + i * 0.32));
    for (const pitch of [466.16, 932.33, 1174.66, 1396.91]) this.ring(pitch, [0.5, 1, 2, 2.76], 3.2, 0.09, 3.2);
    for (let i = 0; i < 12; i++) this.ring(2794 + Math.random() * 2400, [1, 1.5], 0.35, 0.025, 3.3 + i * 0.09);
  }

  private jingle() {
    for (let i = 0; i < 9; i++) this.ring(2100 + Math.random() * 1500, [1, 1.5], 0.3, 0.05, i * 0.06);
  }

  private ornament(kind: Kind, size: number, volume: number) {
    switch (kind) {
      case "cone":
      case "cane":
        return this.ring(150 / size, [1, 2.3], 0.07, volume * 1.2);
      case "icicle":
        return this.ring(2637, [1, 2.4], 0.5, volume * 0.5);
      case "bird":
        this.whistle(2100, 3000, 0.08, volume * 0.35);
        return this.whistle(2500, 3400, 0.09, volume * 0.35, 0.12);
      case "pickle":
        return this.whistle(500, 900, 0.09, volume * 0.6);
      case "bauble":
      case "reflector":
      case "drop":
      case "spinner":
      case "grapes":
      case "lantern":
      case "santa":
        return this.ring(420 / size, [1, 2.76, 5.4], 0.35, volume);
      case "bell":
        return this.ring(698, [0.5, 1, 1.19, 1.5, 2, 2.74], 1.4, volume);
      case "star":
        return this.ring(1397, [1, 1.5, 2.1], 0.6, volume * 0.8);
      case "garland":
        return this.ring(3200, [1, 1.4], 0.08, volume * 0.35);
    }
  }

  /** Several sine waves that fade together, the higher ones first. */
  private ring(pitch: number, partials: number[], seconds: number, volume: number, delay = 0) {
    const start = this.context.currentTime + delay;
    partials.forEach((partial, i) => {
      if (pitch * partial > HIGHEST_PITCH) return;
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

  private whistle(from: number, to: number, seconds: number, volume: number, delay = 0) {
    const { context } = this;
    const start = context.currentTime + delay;
    const tone = this.tone("sine", start, seconds);
    const { frequency } = tone;
    frequency.setValueAtTime(from, start);
    frequency.exponentialRampToValueAtTime(to, start + seconds);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, context.currentTime);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + Math.min(0.04, seconds * 0.3));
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

  /** A low knock. */
  private thump(pitch: number, seconds: number, volume: number) {
    const start = this.context.currentTime;
    const tone = this.tone("sine", start, seconds);
    tone.frequency.setValueAtTime(pitch * 2, start);
    tone.frequency.exponentialRampToValueAtTime(pitch, start + seconds * 0.4);
    tone.connect(this.fade(start, volume, seconds));
  }

  /** A burst of hiss around a pitch, which can glide to another. */
  private noise(pitch: number, seconds: number, volume: number, delay = 0, to = pitch) {
    const { context } = this;
    const start = context.currentTime + delay;
    const hiss = context.createBufferSource();
    hiss.buffer = this.hiss;
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 1.2;
    filter.frequency.setValueAtTime(pitch, start);
    filter.frequency.exponentialRampToValueAtTime(to, start + seconds);
    hiss.connect(filter).connect(this.fade(start, volume, seconds));
    hiss.start(start, Math.random() * 0.5, seconds);
  }

  /** An animal's call: a buzz through a throat, gliding through some pitches. */
  private voice(pitches: number[], seconds: number, throat: number, volume: number) {
    const { context } = this;
    const start = context.currentTime;
    const tone = this.tone("sawtooth", start, seconds);
    pitches.forEach((pitch, i) => {
      const at = start + (seconds * i) / (pitches.length - 1);
      if (i === 0) tone.frequency.setValueAtTime(pitch, at);
      else tone.frequency.linearRampToValueAtTime(pitch, at);
    });
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = 5;
    filter.frequency.setValueAtTime(throat * 0.5, start);
    filter.frequency.linearRampToValueAtTime(throat, start + seconds * 0.35);
    filter.frequency.linearRampToValueAtTime(throat * 0.45, start + seconds);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + seconds * 0.15);
    gain.gain.setValueAtTime(volume, start + seconds * 0.65);
    gain.gain.linearRampToValueAtTime(0, start + seconds);
    tone.connect(filter).connect(gain).connect(this.out);
  }

  private makeHiss(): AudioBuffer {
    const { sampleRate } = this.context;
    const buffer = this.context.createBuffer(1, sampleRate, sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    return buffer;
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
function smoothJoin(buffer: AudioBuffer, start: number, seconds: number) {
  const length = Math.round(seconds * buffer.sampleRate);
  const end = Math.round((start + seconds) * buffer.sampleRate);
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
