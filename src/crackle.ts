/** How long the fire's sound is before it repeats, in seconds. */
const LOOP_SECONDS = 30;
/** The usual time from one snap to the next, in seconds. */
const BETWEEN_SNAPS = 0.45;

/**
 * The crackling of a wood fire: snaps, flurries of them, and now and then a deeper pop. What runs
 * past the end carries on at the start, so it can loop.
 */
export function crackling(sampleRate: number): Float32Array<ArrayBuffer> {
  const samples = new Float32Array(LOOP_SECONDS * sampleRate);
  for (let at = 0; at < LOOP_SECONDS; at += -Math.log(1 - Math.random()) * BETWEEN_SNAPS) {
    const kind = Math.random();
    if (kind < 0.07) addSnap(samples, sampleRate, at, between(450, 900), between(0.012, 0.025), between(0.3, 0.6));
    else if (kind < 0.2) addFlurry(samples, sampleRate, at);
    else addSnap(samples, sampleRate, at, between(1500, 5000), between(0.001, 0.005), 0.08 + 0.6 * Math.random() ** 3);
  }
  return samples;
}

function addFlurry(samples: Float32Array, sampleRate: number, start: number) {
  const snaps = Math.round(between(3, 8));
  for (let i = 0; i < snaps; i++) {
    const at = start + between(0, 0.35);
    addSnap(samples, sampleRate, at, between(2200, 6000), between(0.001, 0.003), between(0.06, 0.25));
  }
}

/** A short burst, half tone and half noise, that dies away. `fade` is how long it takes, in seconds. */
function addSnap(samples: Float32Array, sampleRate: number, start: number, pitch: number, fade: number, volume: number) {
  const first = Math.floor(start * sampleRate);
  const length = Math.ceil(6 * fade * sampleRate);
  for (let i = 0; i < length; i++) {
    const time = i / sampleRate;
    const wave = 0.5 * Math.sin(2 * Math.PI * pitch * time) + 0.5 * (Math.random() * 2 - 1);
    samples[(first + i) % samples.length]! += volume * Math.exp(-time / fade) * wave;
  }
}

function between(low: number, high: number): number {
  return low + Math.random() * (high - low);
}
