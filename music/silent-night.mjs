/**
 * "Silent Night", by Franz Xaver Gruber, set lightly for a few brass instruments and a
 * glockenspiel. Each time through is the whole carol, followed by two phrases of harmony. The end
 * leads straight back to the beginning, so it can repeat for ever.
 *
 * Voices are lists of [MIDI note, beats], written in F, with three beats to a bar; a null note is
 * a rest. Each phrase is four bars. The tune breathes where the words do.
 */
import { arrange, players } from "./arrange.mjs";

export const PHRASE_BEATS = 12;

/** The bass rocks: a long note on the first beat of a bar, and a light one on the third. */
const NIGHT_BASS = [[41, 2], [36, 1], [41, 2], [36, 1], [33, 2], [36, 1], [41, 2.5], [null, 0.5]];

/** "Silent night". */
export const NIGHT = {
  melody: [
    [60, 1.5], [62, 0.5], [60, 1], [57, 2.5], [null, 0.5],
    [60, 1.5], [62, 0.5], [60, 1], [57, 2.5], [null, 0.5],
  ],
  tenor: [[57, 3], [53, 3], [57, 3], [53, 2.5], [null, 0.5]],
  bass: NIGHT_BASS,
  descant: [[null, 4], [60, 2], [null, 4], [65, 1.5], [null, 0.5]],
  sparkle: [[null, 4], [72, 1], [77, 1], [null, 4], [77, 1], [72, 1]],
};

/** "All is calm". */
export const CALM = {
  melody: [
    [67, 2], [67, 1], [64, 2.5], [null, 0.5],
    [65, 2], [65, 1], [60, 2.5], [null, 0.5],
  ],
  tenor: [[52, 3], [58, 3], [57, 5.5], [null, 0.5]],
  bass: [[36, 3], [40, 2], [36, 1], [41, 2], [36, 1], [33, 2.5], [null, 0.5]],
  descant: [[null, 4], [60, 1], [55, 1], [57, 2], [null, 2], [65, 1.5], [null, 0.5]],
  sparkle: [[null, 4], [70, 1], [76, 1], [null, 4], [72, 1], [77, 1]],
};

/** "Round yon virgin", which is heard twice. */
export const ROUND = {
  melody: [
    [62, 2], [62, 1], [65, 1.5], [64, 0.5], [62, 0.5], [null, 0.5],
    [60, 1.5], [62, 0.5], [60, 1], [57, 2.5], [null, 0.5],
  ],
  tenor: [[53, 6], [57, 3], [53, 2.5], [null, 0.5]],
  bass: [[34, 2], [41, 1], [34, 2], [38, 1], [41, 3], [33, 2.5], [null, 0.5]],
  descant: [[null, 3], [62, 1.5], [60, 0.5], [58, 1], [57, 2], [null, 2], [60, 1.5], [null, 0.5]],
  sparkle: [[null, 1], [74, 1], [null, 8], [77, 1], [72, 1]],
};

/** "Sleep in heavenly peace", the first time, which rises. */
export const SLEEP = {
  melody: [
    [67, 2], [67, 1], [70, 1.5], [67, 0.5], [64, 1],
    [65, 3], [69, 2.5], [null, 0.5],
  ],
  alto: [[64, 6], [60, 5.5], [null, 0.5]],
  tenor: [[58, 3], [60, 3], [57, 3], [60, 2.5], [null, 0.5]],
  bass: [[36, 2], [43, 1], [36, 2], [43, 1], [41, 5.5], [null, 0.5]],
  descant: [[null, 1], [64, 3], [null, 3], [57, 1], [60, 1], [65, 2.5], [null, 0.5]],
  sparkle: [[null, 1], [76, 1], [null, 5], [69, 1], [72, 1], [null, 1], [72, 1], [77, 1]],
};

/** The second time, which comes to rest. */
export const PEACE = {
  melody: [
    [65, 1], [60, 1], [57, 1], [60, 1.5], [58, 0.5], [55, 1],
    [53, 5], [null, 1],
  ],
  tenor: [[57, 2], [53, 1], [52, 3], [48, 3], [45, 2], [null, 1]],
  bass: [[36, 6], [41, 3], [29, 2], [null, 1]],
  descant: [[null, 7], [57, 1], [60, 1], [65, 2], [null, 1]],
  sparkle: [[null, 7], [69, 1], [72, 1], [77, 2], [null, 1]],
};

/**
 * The first phrase without the tune. The line has only the tune's most important notes, an
 * octave lower, and the top moves slowly over it.
 */
export const OUTLINE_A = {
  top: [[57, 3], [60, 3], [65, 3], [60, 2.5], [null, 0.5]],
  line: [
    [48, 1.5], [50, 0.5], [48, 1], [45, 2.5], [null, 0.5],
    [48, 3], [45, 2.5], [null, 0.5],
  ],
  bass: NIGHT_BASS,
};

/** The second phrase in the same way, turned at its end to lead into the tune. */
export const OUTLINE_B = {
  top: [[64, 3], [58, 3], [57, 3], [58, 2.5], [null, 0.5]],
  line: [[55, 3], [52, 2.5], [null, 0.5], [53, 3], [48, 2.5], [null, 0.5]],
  bass: [[36, 3], [40, 2], [36, 1], [41, 3], [40, 2.5], [null, 0.5]],
};

/** The key of C, as steps up from F. */
const {
  tuba, deepTuba, tenor, underTheTune, outline, topBells, openingTune, trumpetTune,
  bellTune, tromboneTune, tubaTune, descant, sparkle, trumpetAbove,
} = players(7);

const PHRASES = [
  // The trumpet and the bells take turns.
  [NIGHT, openingTune, ...underTheTune],
  [CALM, bellTune, ...underTheTune],
  [ROUND, trumpetTune, sparkle, ...underTheTune],
  [ROUND, bellTune, descant, ...underTheTune],
  [SLEEP, trumpetTune, sparkle, ...underTheTune],
  [PEACE, bellTune, ...underTheTune],

  // The trombone and tuba, with bells.
  [OUTLINE_A, outline, tuba, topBells],
  [OUTLINE_B, outline, tuba, topBells],

  // The bells have the whole carol, over the tuba alone at first, and then the trumpet decorates it.
  [NIGHT, bellTune, tuba],
  [CALM, bellTune, tuba],
  [ROUND, bellTune, ...underTheTune],
  [ROUND, bellTune, descant, ...underTheTune],
  [SLEEP, bellTune, descant, ...underTheTune],
  [PEACE, bellTune, descant, ...underTheTune],

  // The trombone and tuba alone, then with bells.
  [OUTLINE_A, outline, tuba],
  [OUTLINE_B, outline, tuba, topBells],

  // The low brass, while the trumpet rests, and the bells to finish. The tuba's tune is its own bass.
  [NIGHT, tubaTune, tenor],
  [CALM, tromboneTune, tuba, sparkle],
  [ROUND, tubaTune, tenor, sparkle],
  [ROUND, tromboneTune, tuba],
  [SLEEP, bellTune, ...underTheTune],
  [PEACE, bellTune, ...underTheTune],

  // The trombone and tuba alone, then with bells.
  [OUTLINE_A, outline, tuba],
  [OUTLINE_B, outline, tuba, topBells],

  // The bells and the trumpet take turns, with the tuba an octave lower as the tune rises.
  [NIGHT, bellTune, descant, ...underTheTune],
  [CALM, trumpetTune, sparkle, ...underTheTune],
  [ROUND, bellTune, descant, tenor, deepTuba],
  [ROUND, trumpetTune, sparkle, tenor, deepTuba],
  [SLEEP, bellTune, trumpetAbove, tenor, deepTuba],
  [PEACE, trumpetTune, sparkle, ...underTheTune],

  // The trombone and tuba alone, then with bells, which lead back to the beginning.
  [OUTLINE_A, outline, tuba],
  [OUTLINE_B, outline, tuba, topBells],
];

export const score = arrange({ phrases: PHRASES, phraseBeats: PHRASE_BEATS, barBeats: 3, beatsPerMinute: 84 });
