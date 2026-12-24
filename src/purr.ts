/** Each breath in the loop: out and then in, twice over. A cat purrs faster and more softly as it breathes in. */
const BREATHS = [
  { beats: 32, rate: 23, volume: 1 },
  { beats: 27, rate: 25, volume: 0.65 },
  { beats: 34, rate: 22.5, volume: 0.94 },
  { beats: 28, rate: 24.5, volume: 0.62 },
];
/** How loud each overtone of the beat is, from the second, near 46 Hz, to the eleventh. The higher ones are what a small speaker can play. */
const OVERTONES = [0.5, 0.9, 1, 0.8, 0.6, 0.42, 0.28, 0.17, 0.1, 0.05].map((loud, i) => ({
  number: i + 2,
  loud,
  // Overtones that start at different points make a steady rumble. Together, they'd make a click.
  start: 2.4 * i * i,
}));
/** How much of the rumble fades between beats, from 0 to 1. */
const THROB = 0.55;
/** How loud the air in it is, and the pitch above which the air is muffled, in hertz. */
const AIR = 16;
const MUFFLED = 130;
/** What the sum is scaled by, to stay within a sample's range. */
const SCALE = 0.2;

/** The purring of a cat: a low rumble that throbs, and swells with each breath. It can loop. */
export function purring(sampleRate: number): Float32Array<ArrayBuffer> {
  const beats = BREATHS.flatMap(({ beats, rate, volume }) =>
    Array.from({ length: beats }, (_, i) => ({
      length: Math.round(((0.97 + 0.06 * Math.random()) / rate) * sampleRate),
      volume: volume * (0.25 + 0.75 * Math.sin((Math.PI * i) / beats)) * (0.88 + 0.12 * Math.random()),
    })),
  );
  const samples = new Float32Array(beats.reduce((sum, { length }) => sum + length, 0));
  const muffle = 1 - Math.exp((-2 * Math.PI * MUFFLED) / sampleRate);
  let at = 0;
  let air = 0;
  let softAir = 0;
  beats.forEach(({ length, volume }, beat) => {
    const next = beats[(beat + 1) % beats.length]!.volume;
    for (let i = 0; i < length; i++) {
      const part = i / length;
      const swell = (1 - Math.cos(2 * Math.PI * part)) / 2;
      air += (Math.random() * 2 - 1 - air) * muffle;
      softAir += (air - softAir) * muffle;
      const rumble = OVERTONES.reduce((sum, { number, loud, start }) => sum + loud * Math.sin(2 * Math.PI * number * part + start), 0);
      const sound = rumble * (1 - THROB + THROB * swell) + AIR * softAir * swell;
      samples[at++] = SCALE * sound * (volume + (next - volume) * part);
    }
  });
  return samples;
}
