/** How long the fire's sound is before it repeats, in seconds. */
const LOOP_SECONDS = 30;
/** The usual time from one pop or crack to the next, in seconds. */
const BETWEEN = 0.75;
/** The part of them that are pops. The rest are cracks. */
const POPS = 0.45;

/**
 * The crackling of a wood fire: low pops, and cracks that sometimes split again. What runs past
 * the end carries on at the start, so it can loop.
 */
export function crackling(sampleRate: number): Float32Array<ArrayBuffer> {
  const samples = new Float32Array(LOOP_SECONDS * sampleRate);
  for (let at = 0; at < LOOP_SECONDS; at += -Math.log(1 - Math.random()) * BETWEEN) {
    const volume = 0.16 + 0.49 * Math.random() ** 2;
    if (Math.random() < POPS) {
      addSnap(samples, sampleRate, at, between(130, 300), between(0.014, 0.03), volume);
    } else {
      addSnap(samples, sampleRate, at, between(380, 850), between(0.005, 0.012), volume);
      if (Math.random() < 0.35) addSnap(samples, sampleRate, at + between(0.04, 0.12), between(300, 600), between(0.006, 0.014), 0.6 * volume);
    }
  }
  return samples;
}

/** A short burst, part tone and part muffled noise, that dies away. `fade` is how long it takes, in seconds. */
function addSnap(samples: Float32Array, sampleRate: number, start: number, pitch: number, fade: number, volume: number) {
  const first = Math.floor(start * sampleRate);
  const length = Math.ceil(6 * fade * sampleRate);
  // The noise is muffled above a little more than the pitch.
  const muffle = 1 - Math.exp((-2 * Math.PI * 1.5 * pitch) / sampleRate);
  // Muffling makes it quieter, so this brings it back up.
  const loud = Math.sqrt((2 - muffle) / muffle);
  let noise = 0;
  for (let i = 0; i < length; i++) {
    const time = i / sampleRate;
    noise += (Math.random() * 2 - 1 - noise) * muffle;
    const wave = 0.4 * Math.sin(2 * Math.PI * pitch * time) + 0.6 * loud * noise;
    samples[(first + i) % samples.length]! += volume * Math.exp(-time / fade) * wave;
  }
}

function between(low: number, high: number): number {
  return low + Math.random() * (high - low);
}
