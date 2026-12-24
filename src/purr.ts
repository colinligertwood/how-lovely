/** Each breath in the loop: out and then in, twice over. A cat purrs faster and more softly as it breathes in. */
const BREATHS = [
  { seconds: 1.3, rate: 24, volume: 0.6 },
  { seconds: 1.05, rate: 27, volume: 0.36 },
  { seconds: 1.4, rate: 23.5, volume: 0.55 },
  { seconds: 1.1, rate: 26.5, volume: 0.34 },
];
/** The tones in each beat of the purr, in hertz, and how loud each is. The higher ones are what a small speaker can play. */
const TONES = [[96, 0.5], [212, 0.45], [405, 0.22]] as const;
/** How long each beat takes to die away, in seconds. */
const FADE = 0.011;

/** The purring of a cat: soft beats, swelling with each breath. It can loop. */
export function purring(sampleRate: number): Float32Array<ArrayBuffer> {
  const samples = new Float32Array(Math.round(BREATHS.reduce((sum, { seconds }) => sum + seconds, 0) * sampleRate));
  let start = 0;
  for (const { seconds, rate, volume } of BREATHS) {
    for (let at = 0; at < seconds; at += (0.94 + 0.12 * Math.random()) / rate) {
      const swell = Math.sin((Math.PI * at) / seconds) ** 0.6;
      addBeat(samples, sampleRate, start + at, volume * swell * (0.8 + 0.2 * Math.random()));
    }
    start += seconds;
  }
  return samples;
}

function addBeat(samples: Float32Array, sampleRate: number, start: number, volume: number) {
  const first = Math.floor(start * sampleRate);
  let breath = 0;
  for (let i = 0; i < 6 * FADE * sampleRate; i++) {
    const time = i / sampleRate;
    // A little air, with the hiss taken off it.
    breath += (Math.random() * 2 - 1 - breath) * 0.12;
    const tone = TONES.reduce((sum, [pitch, loud]) => sum + loud * Math.sin(2 * Math.PI * pitch * time), 0);
    samples[(first + i) % samples.length]! += volume * Math.exp(-time / FADE) * (tone + breath);
  }
}
