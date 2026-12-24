/**
 * "O Tannenbaum", a traditional melody, set lightly for a few brass instruments and a
 * glockenspiel. After each chorus come two phrases of harmony. The end leads straight back to the
 * beginning, so it can repeat for ever.
 *
 * Voices are lists of [MIDI note, beats], written in F with a quarter note as one beat; a null
 * note is a rest. Each phrase is four bars of 3/4 that begin with the half-beat before the first
 * bar. The harmony is silent for that half-beat, which is where a singer would breathe. The tune
 * breathes after every two bars.
 */
import { arrange, players } from "./arrange.mjs";

export const PHRASE_BEATS = 12;

/**
 * The bass keeps the time: a long note on the first beat of a bar, and a light one on the third
 * that leads to the next.
 */
const BASS_A = [[null, 0.5], [41, 2], [48, 1], [45, 2], [50, 1], [46, 2], [48, 2], [41, 1.5]];

/** The first, second, and last phrases of the tune. */
export const A = {
  melody: [
    [60, 0.5],
    [65, 0.75], [65, 0.25], [65, 1.5], [67, 0.5],
    [69, 0.75], [69, 0.25], [69, 1], [null, 0.5], [69, 0.5],
    [67, 0.5], [69, 0.5], [70, 1], [64, 1],
    [67, 1], [65, 1], [null, 0.5],
  ],
  alto: [[null, 0.5], [60, 3], [60, 3], [62, 2], [60, 1], [64, 1], [60, 1.5]],
  tenor: [[null, 0.5], [57, 3], [53, 3], [50, 2], [55, 1], [58, 1], [57, 1.5]],
  bass: BASS_A,
  descant: [
    [null, 2.5], [60, 1], [65, 2], [69, 0.5], [null, 1.5],
    [62, 1], [60, 1], [64, 1], [65, 1], [null, 0.5],
  ],
  sparkle: [
    [null, 2], [72, 0.5], [77, 0.5], [null, 2], [77, 0.5], [74, 0.5],
    [null, 5], [77, 0.5], [72, 0.5],
  ],
};

/** The third phrase, the middle of the tune. */
export const B = {
  melody: [
    [72, 0.5],
    [72, 0.75], [69, 0.25], [74, 1.5], [72, 0.5],
    [72, 0.75], [70, 0.25], [70, 1], [null, 0.5], [70, 0.5],
    [70, 0.75], [67, 0.25], [72, 1.5], [70, 0.5],
    [70, 0.75], [69, 0.25], [69, 1], [null, 0.5],
  ],
  alto: [[null, 0.5], [60, 1], [62, 2], [62, 3], [60, 3], [60, 2.5]],
  tenor: [[null, 0.5], [53, 3], [53, 3], [52, 3], [53, 2.5]],
  bass: [[null, 0.5], [45, 1], [46, 2], [43, 2], [46, 1], [48, 2], [43, 1], [41, 2.5]],
  descant: [
    [null, 1.5], [65, 2], [null, 1], [67, 1], [65, 0.5], [null, 1.5],
    [60, 2], [65, 1.5], [null, 1],
  ],
  sparkle: [
    [null, 2], [74, 0.5], [77, 0.5], [null, 2], [79, 0.5], [77, 0.5],
    [null, 2], [76, 0.5], [79, 0.5], [null, 2], [72, 0.5], [77, 0.5],
  ],
};

/**
 * The first phrase without the tune. The line has only the tune's most important notes, an
 * octave lower, and the top rises and falls slowly over it.
 */
export const OUTLINE_A = {
  top: [[null, 0.5], [57, 2], [60, 1], [65, 3], [62, 2], [58, 2], [57, 1.5]],
  line: [[null, 0.5], [53, 2.5], [55, 0.5], [57, 2.5], [null, 0.5], [55, 1], [58, 1], [52, 1], [55, 1], [53, 1.5]],
  bass: BASS_A,
};

/** The middle phrase in the same way, turned at its end to lead into the tune. */
export const OUTLINE_B = {
  top: [[null, 0.5], [65, 3], [65, 3], [64, 3], [65, 1], [64, 1.5]],
  line: [
    [null, 0.5], [60, 1], [62, 1.5], [60, 1.5], [58, 1.5],
    [null, 0.5], [58, 1], [60, 1.5], [58, 0.5], [57, 1], [55, 1.5],
  ],
  bass: [[null, 0.5], [45, 1], [46, 2], [43, 2], [46, 1], [48, 2], [43, 1], [41, 1], [48, 1.5]],
};

/** The key of B flat, as steps up from F. */
const KEY = 5;
const {
  tuba, deepTuba, tenor, underTheTune, outline, topBells, trumpetTune, bellTune,
  tromboneTune, tubaTune, descant, sparkle, trumpetAbove,
} = players(KEY);

const PHRASES = [
  // The trumpet takes turns with the bells.
  [A, trumpetTune, sparkle, ...underTheTune],
  [A, bellTune, ...underTheTune],
  [B, trumpetTune, sparkle, ...underTheTune],
  [A, bellTune, descant, ...underTheTune],

  // The trombone and tuba, with bells.
  [OUTLINE_A, outline, tuba, topBells],
  [OUTLINE_B, outline, tuba, topBells],

  // The bells have the whole chorus, over the tuba alone at first, and then the trumpet decorates it.
  [A, bellTune, tuba],
  [A, bellTune, descant, ...underTheTune],
  [B, bellTune, descant, ...underTheTune],
  [A, bellTune, descant, ...underTheTune],

  // The trombone and tuba alone, then with bells.
  [OUTLINE_A, outline, tuba],
  [OUTLINE_B, outline, tuba, topBells],

  // The low brass and the bells, while the trumpet rests. The tuba's tune is its own bass.
  [A, tubaTune, tenor, sparkle],
  [A, tromboneTune, tuba],
  [B, tubaTune, tenor, sparkle],
  [A, bellTune, ...underTheTune],

  // The trombone and tuba alone, then with bells.
  [OUTLINE_A, outline, tuba],
  [OUTLINE_B, outline, tuba, topBells],

  // The bells and the trumpet take turns, with everyone at the end and the tuba an octave lower.
  [A, bellTune, descant, tenor, deepTuba],
  [A, trumpetTune, sparkle, tenor, deepTuba],
  [B, bellTune, descant, tenor, deepTuba],
  [A, trumpetTune, sparkle, trumpetAbove, tenor, deepTuba],

  // The trombone and tuba alone, then with bells, which lead back to the beginning.
  [OUTLINE_A, outline, tuba],
  [OUTLINE_B, outline, tuba, topBells],
];

export const score = arrange({ phrases: PHRASES, phraseBeats: PHRASE_BEATS, barBeats: 3, pickup: 0.5, beatsPerMinute: 72 });
