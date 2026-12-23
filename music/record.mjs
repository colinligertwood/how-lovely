/**
 * Records the music in score.mjs as public/music.m4a. Runs on a Mac with GarageBand,
 * whose brass sounds it plays; the organ and the glockenspiel are made here.
 *
 * The music repeats exactly after a whole number of samples, and whatever is still sounding at
 * the end carries on over the beginning. The file holds one repeat and a little more on either
 * side, so a player can loop between any two moments that are one repeat apart.
 * src/music.json says which to use.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { score } from "./score.mjs";

const RATE = 44100;
const MARGIN_SECONDS = 0.5;
/** The average level of the recording, where 1 is the loudest a file can hold. */
const LOUDNESS = 0.06;
const SOUNDS = "/Library/Application Support/GarageBand/Instrument Library/Sampler/Sampler Files";

/** `tone` is the pitch, in hertz, above which a softly played instrument loses its brightness. */
const BRASS = {
  trumpet: { folder: "Trumpets/Trumpets_nA_sus_mf", gain: 0.8, pan: -0.3, tone: 2100 },
  trumpet2: { folder: "Trumpets/Trumpets_nA_sus_mf", gain: 0.8, pan: 0.35, tone: 1700 },
  horn: { folder: "Horn Solo/French Horn-L_oV_nA_sus_mf", gain: 0.95, pan: 0.2, tone: 1500 },
  trombone: { folder: "Trombones/Trombones_nA_sus_mf", gain: 0.9, pan: -0.15, tone: 1300 },
  tuba: { folder: "Tuba Solo/Tuba-L_nA_sus_mf", gain: 0.95, pan: 0.05, tone: 900 },
};

const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

/** Repeatable random numbers from 0 to 1. */
let seed = 20;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}

function readWav(path) {
  const file = readFileSync(path);
  let channels = 2;
  let bits = 16;
  for (let at = 12; at + 8 <= file.length; ) {
    const id = file.toString("latin1", at, at + 4);
    const size = file.readUInt32LE(at + 4);
    if (id === "fmt ") {
      channels = file.readUInt16LE(at + 10);
      bits = file.readUInt16LE(at + 22);
    }
    if (id === "data") {
      if (bits !== 16) throw new Error(`${path} is ${bits}-bit`);
      const frames = Math.floor(Math.min(size, file.length - at - 8) / (2 * channels));
      const mono = new Float32Array(frames);
      for (let i = 0; i < frames; i++) {
        let sum = 0;
        for (let c = 0; c < channels; c++) sum += file.readInt16LE(at + 8 + (i * channels + c) * 2);
        mono[i] = sum / channels / 32768;
      }
      return mono;
    }
    at += 8 + size + (size % 2);
  }
  throw new Error(`${path} has no sound in it`);
}

/** The recorded notes of an instrument, levelled, each starting where its sound does. */
function loadBrass({ folder }) {
  return readdirSync(join(SOUNDS, folder))
    .filter((name) => name.endsWith(".wav"))
    .map((name) => {
      const [, letter, octave] = name.match(/_([A-G]#?)(\d)\.wav$/);
      const sound = readWav(join(SOUNDS, folder, name));
      let peak = 0;
      for (const value of sound) peak = Math.max(peak, Math.abs(value));
      const start = Math.max(0, sound.findIndex((value) => Math.abs(value) > peak * 0.06) - 200);
      const from = start + RATE * 0.1;
      const to = Math.min(sound.length, start + RATE * 0.6);
      let power = 0;
      for (let i = Math.floor(from); i < to; i++) power += sound[i] ** 2;
      const level = 0.12 / Math.sqrt(power / (to - from));
      return { note: NAMES.indexOf(letter) + 12 * (Number(octave) + 1), sound, start, level };
    });
}

/** One repeat, in samples. A multiple of 147 is also a whole number of samples at 48,000 a second. */
const LENGTH = Math.round((score.beats * 60 * RATE) / score.beatsPerMinute / 147) * 147;
const SECONDS_A_BEAT = LENGTH / RATE / score.beats;

const hertz = (note) => 440 * 2 ** ((note - 69) / 12);

/** Adds to one moment of the mix. Past the end is the beginning again. */
function put(mix, index, value, pan) {
  const at = ((index % LENGTH) + LENGTH) % LENGTH;
  mix.left[at] += value * Math.cos(((pan + 1) * Math.PI) / 4);
  mix.right[at] += value * Math.sin(((pan + 1) * Math.PI) / 4);
}

function playBrass(mix, { sounds, gain, pan, tone }, note, start, seconds, volume) {
  const nearest = sounds.reduce((a, b) => (Math.abs(b.note - note) < Math.abs(a.note - note) ? b : a));
  const speed = 2 ** ((note - nearest.note) / 12);
  const first = Math.round(start * RATE);
  const release = 0.24 * RATE;
  const held = seconds * RATE;
  const attack = Math.min(0.07, seconds * 0.3) * RATE;
  const openness = 1 - Math.exp((-2 * Math.PI * tone) / RATE);
  let once = 0;
  let twice = 0;
  for (let i = 0; i < held + release; i++) {
    const at = nearest.start + i * speed;
    const whole = Math.floor(at);
    if (whole + 1 >= nearest.sound.length) break;
    const value = nearest.sound[whole] + (nearest.sound[whole + 1] - nearest.sound[whole]) * (at - whole);
    const fade = i < held ? 1 : 0.5 + 0.5 * Math.cos((Math.PI * (i - held)) / release);
    const rise = i < attack ? 0.5 - 0.5 * Math.cos((Math.PI * i) / attack) : 1;
    once += openness * (value - once);
    twice += openness * (once - twice);
    const mellow = twice * 0.85 + value * 0.15;
    put(mix, first + i, mellow * nearest.level * gain * volume * rise * fade, pan);
  }
}

/** Organ pipes: a rank at each pitch, a little out of tune with one another. */
function playOrgan(mix, ranks, note, start, seconds, volume) {
  const first = Math.round(start * RATE);
  const held = seconds * RATE;
  const release = 0.12 * RATE;
  for (const [multiple, level, wave] of ranks) {
    const pitch = hertz(note) * multiple * (1 + (random() - 0.5) * 0.0016);
    if (pitch > 9000) continue;
    const pan = (random() - 0.5) * 0.9;
    const phase = random();
    const attack = (0.03 + 12 / pitch) * RATE;
    for (let i = 0; i < held + release; i++) {
      const at = (phase + (pitch * i) / RATE) % 1 * WAVE_SIZE;
      const whole = Math.floor(at);
      const value = wave[whole] + (wave[whole + 1] - wave[whole]) * (at - whole);
      const rise = i < attack ? 0.5 - 0.5 * Math.cos((Math.PI * i) / attack) : 1;
      const fade = i < held ? 1 : 0.5 + 0.5 * Math.cos((Math.PI * (i - held)) / release);
      put(mix, first + i, value * level * volume * rise * fade * 0.055, pan);
    }
  }
}

/** One cycle of a sound made of these harmonics, with its first sample again at the end. */
const WAVE_SIZE = 4096;
function cycle(...harmonics) {
  return Float64Array.from({ length: WAVE_SIZE + 1 }, (_, i) =>
    harmonics.reduce((sum, level, h) => sum + level * Math.sin((2 * Math.PI * (h + 1) * i) / WAVE_SIZE), 0),
  );
}

const PRINCIPAL = cycle(1, 0.45, 0.2, 0.1, 0.05);
const FLUTE = cycle(1, 0.08, 0.05);
const MANUAL = [[1, 1, PRINCIPAL], [1.0015, 0.6, FLUTE], [2, 0.5, PRINCIPAL], [3, 0.12, FLUTE], [4, 0.22, FLUTE]];
const PEDAL = [[0.5, 1.1, FLUTE], [1, 1, PRINCIPAL], [2, 0.3, FLUTE]];

/** A struck metal bar: a bright tap over a long pure note. */
function playGlockenspiel(mix, note, start, volume) {
  const first = Math.round(start * RATE);
  const pitch = hertz(note);
  const partials = [[1, 1, 1.5], [2.756, 0.32, 0.45], [5.404, 0.14, 0.14]];
  for (const [multiple, level, seconds] of partials) {
    if (pitch * multiple > 18000) continue;
    for (let i = 0; i < seconds * 3 * RATE; i++) {
      const t = i / RATE;
      const rise = Math.min(i / 40, 1);
      put(mix, first + i, 0.13 * volume * level * rise * Math.exp(-t / (seconds * 0.45)) * Math.sin(2 * Math.PI * pitch * multiple * t), 0.45);
    }
  }
}

/** Makes fast Fourier transforms of one size, a power of two, that work in place. */
function transformer(size) {
  const cosines = Float64Array.from({ length: size / 2 }, (_, k) => Math.cos((2 * Math.PI * k) / size));
  const sines = Float64Array.from({ length: size / 2 }, (_, k) => Math.sin((2 * Math.PI * k) / size));
  return (real, imaginary, inverse) => {
    for (let i = 1, j = 0; i < size; i++) {
      let bit = size >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) {
        let swap = real[i];
        real[i] = real[j];
        real[j] = swap;
        swap = imaginary[i];
        imaginary[i] = imaginary[j];
        imaginary[j] = swap;
      }
    }
    const sign = inverse ? 1 : -1;
    for (let span = 2; span <= size; span *= 2) {
      const half = span / 2;
      const step = size / span;
      for (let i = 0; i < size; i += span) {
        for (let k = 0; k < half; k++) {
          const a = i + k;
          const b = a + half;
          const cosine = cosines[k * step];
          const sine = sign * sines[k * step];
          const x = real[b] * cosine - imaginary[b] * sine;
          const y = real[b] * sine + imaginary[b] * cosine;
          real[b] = real[a] - x;
          imaginary[b] = imaginary[a] - y;
          real[a] += x;
          imaginary[a] += y;
        }
      }
    }
  };
}

/** The echo of a church: noise that dies away, the high notes first. */
function church() {
  const length = Math.round(2.8 * RATE);
  const echo = new Float64Array(length);
  let smooth = 0;
  let power = 0;
  for (let i = Math.round(0.022 * RATE); i < length; i++) {
    const t = i / RATE;
    const openness = 0.55 * Math.exp(-t * 1.3) + 0.06;
    smooth += openness * (random() * 2 - 1 - smooth);
    echo[i] = smooth * Math.exp(-t * 2.9);
    power += echo[i] ** 2;
  }
  return echo.map((value) => value / Math.sqrt(power));
}

/** Adds the echo, two blocks of the music at a time. Past the end is the beginning again. */
function withEcho(dry, amount) {
  const echo = church();
  const size = 2 ** Math.ceil(Math.log2(echo.length * 2));
  const block = size - echo.length;
  const transform = transformer(size);
  const [er, ei] = [new Float64Array(size), new Float64Array(size)];
  er.set(echo);
  transform(er, ei, false);

  const wet = Float32Array.from(dry);
  for (let start = 0; start < dry.length; start += 2 * block) {
    const [real, imaginary] = [new Float64Array(size), new Float64Array(size)];
    real.set(dry.subarray(start, start + block));
    imaginary.set(dry.subarray(start + block, start + 2 * block));
    transform(real, imaginary, false);
    for (let i = 0; i < size; i++) {
      const x = real[i] * er[i] - imaginary[i] * ei[i];
      imaginary[i] = real[i] * ei[i] + imaginary[i] * er[i];
      real[i] = x;
    }
    transform(real, imaginary, true);
    for (let i = 0; i < size; i++) {
      wet[(start + i) % dry.length] += (real[i] / size) * amount;
      wet[(start + block + i) % dry.length] += (imaginary[i] / size) * amount;
    }
  }
  return wet;
}

function wav({ left, right }) {
  const file = Buffer.alloc(44 + left.length * 4);
  file.write("RIFF", 0, "latin1");
  file.writeUInt32LE(file.length - 8, 4);
  file.write("WAVEfmt ", 8, "latin1");
  file.writeUInt32LE(16, 16);
  file.writeUInt16LE(1, 20);
  file.writeUInt16LE(2, 22);
  file.writeUInt32LE(RATE, 24);
  file.writeUInt32LE(RATE * 4, 28);
  file.writeUInt16LE(4, 32);
  file.writeUInt16LE(16, 34);
  file.write("data", 36, "latin1");
  file.writeUInt32LE(left.length * 4, 40);
  for (let i = 0; i < left.length; i++) {
    file.writeInt16LE(Math.round(left[i] * 32767), 44 + i * 4);
    file.writeInt16LE(Math.round(right[i] * 32767), 46 + i * 4);
  }
  return file;
}

if (!existsSync(SOUNDS)) throw new Error("GarageBand's sounds aren't on this Mac");

const mix = { left: new Float32Array(LENGTH), right: new Float32Array(LENGTH) };
const brass = Object.fromEntries(
  Object.entries(BRASS).map(([name, plan]) => [name, { ...plan, sounds: loadBrass(plan) }]),
);

for (const { instrument, note, start, beats, gain } of score.notes) {
  const human = instrument in BRASS ? (random() - 0.5) * 0.016 : 0;
  const from = start * SECONDS_A_BEAT + human;
  const seconds = beats * SECONDS_A_BEAT * 0.95;
  if (instrument in BRASS) playBrass(mix, brass[instrument], note, from, seconds, gain);
  else if (instrument === "organ") playOrgan(mix, MANUAL, note, from, seconds, gain);
  else if (instrument === "pedal") playOrgan(mix, PEDAL, note, from, seconds, gain);
  else playGlockenspiel(mix, note, from, gain);
}

const sides = [withEcho(mix.left, 0.55), withEcho(mix.right, 0.55)];
let power = 0;
let peak = 0;
for (const side of sides) {
  for (const value of side) {
    power += value * value;
    peak = Math.max(peak, Math.abs(value));
  }
}
const volume = LOUDNESS / Math.sqrt(power / (2 * LENGTH));
if (peak * volume > 0.95) throw new Error("The loudest moment doesn't fit");

const margin = Math.round(MARGIN_SECONDS * RATE);
const [left, right] = sides.map((side) =>
  Float32Array.from({ length: LENGTH + 2 * margin }, (_, i) => side[(i - margin + LENGTH) % LENGTH] * volume),
);

const root = fileURLToPath(new URL("..", import.meta.url));
const folder = mkdtempSync(join(tmpdir(), "how-lovely-"));
const uncompressed = join(folder, "music.wav");
writeFileSync(uncompressed, wav({ left, right }));
execFileSync("afconvert", ["-f", "m4af", "-d", "aac", "-b", "160000", uncompressed, join(root, "public/music.m4a")]);
rmSync(folder, { recursive: true });

const loop = { start: MARGIN_SECONDS, seconds: LENGTH / RATE };
writeFileSync(join(root, "src/music.json"), `${JSON.stringify(loop, null, 2)}\n`);
console.log(`Recorded ${loop.seconds.toFixed(1)} seconds. The loudest moment is ${(peak * volume).toFixed(2)} of full scale.`);
