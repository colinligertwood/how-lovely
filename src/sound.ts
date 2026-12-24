import { moaning } from "./chimney";
import { crackling } from "./crackle";
import type { Turn } from "./knob";
import type { HearthEvent } from "./hearth";
import type { Inside, Kind } from "./layout";
import loops from "./music.json";
import { purring } from "./purr";
import { type Radio, type Song, STATIONS, USUAL_VOLUME } from "./radio";
import type { SimEvent } from "./sim";

/** With the radio at its usual volume. */
const MUSIC_VOLUME = 0.5;
const EFFECTS_VOLUME = 0.45;
const FIRE_VOLUME = 0.12;
/** What a fire at its hottest adds. */
const BLAZE_VOLUME = 0.17;
const PURR_VOLUME = 0.26;
/** In the hardest gust. */
const CHIMNEY_VOLUME = 0.22;
/** Between two stations, with the radio at its usual volume. */
const STATIC_VOLUME = 0.035;
/** How long the radio stays on a station before its whole song loads. */
const STAY_SECONDS = 1;
/** How long a whole song takes to fade in over its opening. */
const HANDOVER_SECONDS = 0.05;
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
  private readonly blaze = this.context.createGain();
  private readonly purrs = this.context.createGain();
  private readonly moan = this.context.createGain();
  private readonly chimney = this.context.createBufferSource();
  private readonly hiss = this.makeHiss();
  /** What the radio is tuned to, and its recordings that are playing. */
  private song: Song | null = null;
  private playing: { source: AudioBufferSourceNode; gain: GainNode }[] = [];
  private readonly openings = new Map<Song, Promise<AudioBuffer>>();
  private isLoading = false;
  /** What each volume and speed was last set to. */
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
    this.startPurr();
    this.startChimney();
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
    if (song !== this.song && (reception > 0 || this.song === null)) void this.tune(song);
    const loudness = (volume / USUAL_VOLUME) ** 2;
    const clear = song === this.song ? reception : 0;
    this.glide(this.music.gain, MUSIC_VOLUME * loudness * clear ** 2);
    this.glide(this.betweenStations.gain, STATIC_VOLUME * loudness * (this.isLoading ? 1 : 1 - clear));
  }

  /** Sets how hot the fire is, from 0 to 1. A hotter one crackles more. */
  warm(heat: number) {
    this.glide(this.blaze.gain, BLAZE_VOLUME * Math.round(heat * 20) * 0.05);
  }

  /** Sets how loudly the cat purrs, from 0 to 1. */
  purr(loudness: number) {
    this.glide(this.purrs.gain, PURR_VOLUME * loudness);
  }

  /** Sets how hard the wind draws on the chimney, from 0 to 1. It moans louder and higher in a harder gust. */
  draft(strength: number) {
    this.glide(this.moan.gain, CHIMNEY_VOLUME * strength ** 1.5);
    this.glide(this.chimney.playbackRate, 0.85 + 0.3 * strength);
  }

  /** Moves a volume or a speed smoothly to a new setting. */
  private glide(setting: AudioParam, to: number) {
    if (this.settings.get(setting) === to) return;
    this.settings.set(setting, to);
    setting.setTargetAtTime(to, this.context.currentTime, 0.05);
  }

  /** The radio's knob. The set crackles as it's switched on. */
  knob(turn: Turn) {
    this.dimmer(turn);
    if (turn !== "on") return;
    this.noise(1100, 0.7, 0.05, 0.08, 2600);
    for (let i = 0; i < 6; i++) this.noise(2400, 0.02, 0.05 + Math.random() * 0.08, 0.1 + Math.random() * 0.6);
  }

  /**
   * Plays a song from its beginning, and loops it. Its short opening plays first. Once the radio
   * has stayed on the station for a moment, the whole song loads, and takes over where the opening
   * has got to. The clock stands still until the sound is unlocked.
   */
  private async tune(song: Song) {
    this.loading.abort();
    for (const { source } of this.playing) source.stop();
    this.playing = [];
    this.song = song;
    this.isLoading = true;
    const { signal } = (this.loading = new AbortController());
    const { context } = this;
    const { start, seconds, opening } = loops[song];
    try {
      const first = await this.opening(song);
      if (signal.aborted) return;
      const began = context.currentTime;
      const intro = this.playFrom(first, start, began);
      this.isLoading = false;
      for (const other of STATIONS) this.opening(other).catch(console.error);

      await new Promise((done) => setTimeout(done, STAY_SECONDS * 1000));
      if (signal.aborted) return;
      const whole = await this.load(`${song}.m4a`, signal);
      if (signal.aborted) return;
      smoothJoin(whole, start, seconds);
      const at = context.currentTime + 0.1;
      const played = at + HANDOVER_SECONDS - began;
      const { source, gain } = this.playFrom(whole, played < opening ? start + at - began : start, at);
      source.loop = true;
      source.loopStart = start;
      source.loopEnd = start + seconds;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(1, at + HANDOVER_SECONDS);
      intro.gain.gain.setValueAtTime(1, at);
      intro.gain.gain.linearRampToValueAtTime(0, at + HANDOVER_SECONDS);
    } catch (error) {
      if (signal.aborted) return;
      this.isLoading = false;
      console.error(error);
    }
  }

  /** Plays a recording on the radio from some point in it, at a time on the context's clock. */
  private playFrom(buffer: AudioBuffer, from: number, at: number) {
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    const gain = this.context.createGain();
    source.connect(gain).connect(this.music);
    source.start(at, from);
    const playing = { source, gain };
    this.playing.push(playing);
    return playing;
  }

  /** The opening of a song, which is kept once it's loaded. */
  private opening(song: Song): Promise<AudioBuffer> {
    const kept = this.openings.get(song);
    if (kept) return kept;
    const loading = this.load(`${song}-opening.m4a`);
    this.openings.set(song, loading);
    loading.catch(() => this.openings.delete(song));
    return loading;
  }

  private async load(file: string, signal?: AbortSignal): Promise<AudioBuffer> {
    const response = await fetch(`./music/${file}`, signal ? { signal } : {});
    if (!response.ok) throw new Error(`${file} didn't load: ${response.status}`);
    return this.context.decodeAudioData(await response.arrayBuffer());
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

  /** Loops the fire's crackling, which the radio doesn't change. A second copy, from another place in the loop, is for a hotter fire. */
  private startFire() {
    const { context } = this;
    const samples = crackling(context.sampleRate);
    const buffer = context.createBuffer(1, samples.length, context.sampleRate);
    buffer.copyToChannel(samples, 0);
    const usual = context.createGain();
    usual.gain.value = FIRE_VOLUME;
    this.blaze.gain.value = 0;
    for (const [volume, from] of [[usual, 0], [this.blaze, buffer.duration / 3]] as const) {
      const fire = context.createBufferSource();
      fire.buffer = buffer;
      fire.loop = true;
      fire.connect(volume).connect(context.destination);
      fire.start(0, from);
    }
  }

  /** Loops the cat's purring, which is silent until `purr()` turns it up. */
  private startPurr() {
    const { context } = this;
    const samples = purring(context.sampleRate);
    const cat = context.createBufferSource();
    cat.buffer = context.createBuffer(1, samples.length, context.sampleRate);
    cat.buffer.copyToChannel(samples, 0);
    cat.loop = true;
    this.purrs.gain.value = 0;
    cat.connect(this.purrs).connect(context.destination);
    cat.start();
  }

  /** Loops the moan of the chimney, which is silent until `draft()` turns it up. */
  private startChimney() {
    const { context, chimney } = this;
    const samples = moaning(context.sampleRate);
    chimney.buffer = context.createBuffer(1, samples.length, context.sampleRate);
    chimney.buffer.copyToChannel(samples, 0);
    chimney.loop = true;
    this.moan.gain.value = 0;
    chimney.connect(this.moan).connect(context.destination);
    chimney.start();
  }

  /** The floor lamp's dimmer. */
  dimmer(turn: Turn) {
    if (turn === "notch") return this.ring(1500, [1, 1.8], 0.02, 0.04);
    if (turn === null) return;
    this.ring(1900, [1, 1.6], 0.03, 0.16);
    this.thump(160, 0.05, 0.2);
  }

  /** A card, flicked with a finger. */
  flick() {
    this.noise(2600, 0.035, 0.25, 0, 1200);
  }

  /** The cat, as it's woken. */
  chirrup() {
    this.voice([390, 470, 620, 560], 0.32, 1700, 0.1);
  }

  /** The clock's works, as its hands are turned. */
  tick() {
    this.ring(2300, [1, 1.7], 0.025, 0.05);
  }

  play(event: SimEvent | HearthEvent) {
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
      case "poke":
        this.knock(190, 0.3);
        this.noise(620, 0.05, 0.5, 0.07);
        return this.snaps(4, 0.5);
      case "blaze":
        return this.snaps(10, 1.6);
      case "feed":
        this.thump(85, 0.14, 0.45);
        this.knock(150, 0.35);
        return this.snaps(8, 1.6);
      case "basket":
        this.knock(230, 0.3);
        return this.knock(270, 0.18, 0.09);
      case "gulp":
        return this.whistle(620, 170, 0.32, 0.12);
      case "spit":
        // A pop of the lips, "too", and a cough.
        this.thump(240, 0.06, 0.4);
        this.noise(1300, 0.05, 0.6);
        this.whistle(430, 980, 0.17, 0.14, 0.03);
        return this.noise(380, 0.22, 0.4, 0.2, 170);
    }
  }

  /** Wood on wood. */
  private knock(pitch: number, volume: number, delay = 0) {
    this.ring(pitch, [1, 2.3, 3.9], 0.08, volume, delay);
  }

  /** Wood popping and cracking, most of it at the start. */
  private snaps(count: number, seconds: number) {
    for (let i = 0; i < count; i++) this.noise(260 + Math.random() * 640, 0.05, 0.3 + Math.random() * 0.5, Math.random() ** 2 * seconds);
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
