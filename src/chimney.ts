/** How long the sound is before it repeats, in seconds. */
const LOOP_SECONDS = 9;
/** The notes a chimney sounds as wind blows over it, in hertz, how loud each is, and how pure. The last is only breath. */
const NOTES = [
  { pitch: 215, loud: 1, purity: 30 },
  { pitch: 433, loud: 0.45, purity: 34 },
  { pitch: 652, loud: 0.2, purity: 34 },
  { pitch: 380, loud: 0.12, purity: 1 },
];
/** How loud the whole of it is. */
const LOUDNESS = 0.1;

/** The low, hollow moan of wind over a chimney: noise that rings at a few notes. It can loop. */
export function moaning(sampleRate: number): Float32Array<ArrayBuffer> {
  const air = Float32Array.from({ length: LOOP_SECONDS * sampleRate }, () => Math.random() * 2 - 1);
  const sum = new Float32Array(air.length);
  for (const { pitch, loud, purity } of NOTES) {
    const note = ring(air, pitch / sampleRate, purity);
    const scale = loud / loudness(note);
    note.forEach((value, i) => (sum[i]! += value * scale));
  }
  const scale = LOUDNESS / loudness(sum);
  return sum.map((value) => value * scale);
}

/** What's left of some noise near one pitch, in cycles a sample. */
function ring(air: Float32Array, pitch: number, purity: number): Float32Array {
  const { length } = air;
  const ringing = new Float32Array(length);
  const keep = Math.exp((-Math.PI * pitch) / purity);
  const turn = 2 * keep * Math.cos(2 * Math.PI * pitch);
  let [last, before] = [0, 0];
  // The second time round starts with what's still ringing from the end, so that the loop has no seam.
  for (let i = 0; i < 2 * length; i++) {
    const at = i % length;
    const next = air[at]! - air[(at + length - 2) % length]! + turn * last - keep ** 2 * before;
    [before, last] = [last, next];
    ringing[at] = next;
  }
  return ringing;
}

const loudness = (samples: Float32Array) => Math.sqrt(samples.reduce((sum, value) => sum + value ** 2, 0) / samples.length);
