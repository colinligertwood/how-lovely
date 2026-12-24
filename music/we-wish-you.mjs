/**
 * "We Wish You a Merry Christmas", a traditional English carol, set lightly for a few brass
 * instruments and a glockenspiel. Each time through is a verse, "Good tidings", and the verse
 * again, followed by two phrases of harmony. The end leads straight back to the beginning, so it
 * can repeat for ever.
 *
 * Voices are lists of [MIDI note, beats], written in F with a quarter note as one beat; a null
 * note is a rest. Each phrase is four bars of 3/4 that begin with the beat before the first bar.
 * The harmony is silent for that beat. The tune breathes where the words do.
 */
import { arrange, players } from "./arrange.mjs";

export const PHRASE_BEATS = 12;

/** The bass keeps the time: a long note on the first beat of a bar, and a light one on the third that leads to the next. */
const VERSE_1_BASS = [[null, 1], [41, 2], [45, 1], [46, 2], [45, 1], [43, 2], [47, 1], [48, 2]];

/** The two phrases of the verse. */
export const VERSE_1 = {
  melody: [
    [60, 1],
    [65, 1], [65, 0.5], [67, 0.5], [65, 0.5], [64, 0.5],
    [62, 1], [62, 0.5], [null, 0.5], [62, 1],
    [67, 1], [67, 0.5], [69, 0.5], [67, 0.5], [65, 0.5],
    [64, 1], [60, 0.5], [null, 0.5],
  ],
  tenor: [[null, 1], [57, 3], [53, 3], [59, 3], [55, 2]],
  bass: VERSE_1_BASS,
  descant: [[null, 3], [60, 1], [65, 2], [null, 4], [64, 1], [67, 1]],
  sparkle: [[null, 5], [74, 0.5], [77, 0.5], [null, 5], [76, 0.5], [79, 0.5]],
};

export const VERSE_2 = {
  melody: [
    [60, 1],
    [69, 1], [69, 0.5], [70, 0.5], [69, 0.5], [67, 0.5],
    [65, 1], [62, 0.5], [null, 0.5], [60, 0.5], [60, 0.5],
    [62, 1], [67, 1], [64, 1],
    [65, 1.5], [null, 0.5],
  ],
  alto: [[null, 1], [64, 3], [62, 2], [57, 1], [62, 2], [60, 3]],
  tenor: [[null, 1], [61, 3], [57, 3], [58, 3], [57, 2]],
  bass: [[null, 1], [45, 3], [50, 3], [46, 2], [48, 1], [41, 2]],
  descant: [[null, 2], [64, 2], [65, 2], [null, 3], [58, 1], [60, 1], [65, 1]],
  sparkle: [[null, 5], [74, 0.5], [77, 0.5], [null, 5], [72, 0.5], [77, 0.5]],
};

/** "Good tidings we bring", and the phrase that answers it. */
export const TIDINGS_1 = {
  melody: [
    [60, 1],
    [65, 1], [65, 1], [65, 1],
    [64, 2], [64, 1],
    [65, 1], [64, 1], [62, 1],
    [60, 1.5], [null, 0.5],
  ],
  tenor: [[null, 1], [57, 3], [55, 3], [59, 3], [55, 2]],
  bass: [[null, 1], [41, 2], [45, 1], [48, 3], [43, 2], [47, 1], [48, 2]],
  descant: [[null, 1], [60, 3], [67, 2], [null, 1], [62, 3], [64, 1], [67, 1]],
  sparkle: [[null, 5], [76, 0.5], [79, 0.5], [null, 5], [76, 0.5], [79, 0.5]],
};

export const TIDINGS_2 = {
  melody: [
    [67, 1],
    [69, 1], [67, 1], [65, 1],
    [72, 1], [60, 0.5], [null, 0.5], [60, 0.5], [60, 0.5],
    [62, 1], [67, 1], [64, 1],
    [65, 1.5], [null, 0.5],
  ],
  tenor: [[null, 1], [57, 3], [53, 3], [58, 3], [57, 2]],
  bass: [[null, 1], [41, 2], [43, 1], [45, 3], [43, 2], [48, 1], [41, 2]],
  descant: [[null, 1], [60, 3], [65, 1], [69, 1], [null, 1], [65, 2], [60, 2], [65, 1]],
  sparkle: [[null, 5], [72, 0.5], [77, 0.5], [null, 5], [72, 0.5], [77, 0.5]],
};

/**
 * The verse without the tune. The line has only the tune's most important notes, an octave lower,
 * and the top moves slowly over it.
 */
export const OUTLINE_A = {
  top: [[null, 1], [60, 3], [62, 2], [65, 3], [62, 1], [64, 2]],
  line: [
    [null, 1], [53, 2], [53, 0.5], [52, 0.5], [50, 1.5], [null, 1.5],
    [55, 2], [55, 0.5], [53, 0.5], [52, 2],
  ],
  bass: VERSE_1_BASS,
};

/** The second phrase in the same way, turned at its end to lead into the tune. */
export const OUTLINE_B = {
  top: [[null, 1], [64, 2], [61, 1], [62, 2], [57, 1], [58, 2], [64, 1], [60, 1], [58, 1]],
  line: [
    [null, 1], [57, 2], [57, 0.5], [55, 0.5], [53, 1.5], [null, 1.5],
    [50, 1], [55, 1], [52, 1], [53, 1], [52, 1],
  ],
  bass: [[null, 1], [45, 3], [50, 3], [46, 2], [48, 1], [41, 1], [48, 1]],
};

/** The key of A, as steps up from F. */
const {
  tuba, deepTuba, tenor, underTheTune, outline, topBells, openingTune, trumpetTune,
  bellTune, tromboneTune, tubaTune, descant, sparkle, trumpetAbove,
} = players(4);

const PHRASES = [
  // The trumpet has the verse, the trombone "Good tidings", and the bells the verse again.
  [VERSE_1, openingTune, sparkle, ...underTheTune],
  [VERSE_2, trumpetTune, sparkle, ...underTheTune],
  [TIDINGS_1, tromboneTune, tuba],
  [TIDINGS_2, tromboneTune, tuba, sparkle],
  [VERSE_1, bellTune, ...underTheTune],
  [VERSE_2, bellTune, descant, ...underTheTune],

  // The trombone and tuba, with bells.
  [OUTLINE_A, outline, tuba, topBells],
  [OUTLINE_B, outline, tuba, topBells],

  // The bells have the tune all the way through, over the tuba alone at first, and then the trumpet decorates it.
  [VERSE_1, bellTune, tuba],
  [VERSE_2, bellTune, tuba],
  [TIDINGS_1, bellTune, descant, ...underTheTune],
  [TIDINGS_2, bellTune, descant, ...underTheTune],
  [VERSE_1, bellTune, ...underTheTune],
  [VERSE_2, bellTune, descant, ...underTheTune],

  // The trombone and tuba alone, then with bells.
  [OUTLINE_A, outline, tuba],
  [OUTLINE_B, outline, tuba, topBells],

  // The tuba has the verse and the trombone "Good tidings", while the trumpet rests. The tuba's tune is its own bass.
  [VERSE_1, tubaTune, tenor, sparkle],
  [VERSE_2, tubaTune, tenor, sparkle],
  [TIDINGS_1, tromboneTune, tuba],
  [TIDINGS_2, tromboneTune, tuba],
  [VERSE_1, tubaTune, tenor, sparkle],
  [VERSE_2, tubaTune, tenor, sparkle],

  // The trombone and tuba alone, then with bells.
  [OUTLINE_A, outline, tuba],
  [OUTLINE_B, outline, tuba, topBells],

  // The bells, the trombone, and then the trumpet with everyone, and the tuba an octave lower.
  [VERSE_1, bellTune, descant, ...underTheTune],
  [VERSE_2, bellTune, descant, ...underTheTune],
  [TIDINGS_1, tromboneTune, tuba],
  [TIDINGS_2, tromboneTune, tuba, sparkle],
  [VERSE_1, trumpetTune, sparkle, tenor, deepTuba],
  [VERSE_2, trumpetTune, sparkle, trumpetAbove, tenor, deepTuba],

  // The trombone and tuba alone, then with bells, which lead back to the beginning.
  [OUTLINE_A, outline, tuba],
  [OUTLINE_B, outline, tuba, topBells],
];

export const score = arrange({ phrases: PHRASES, phraseBeats: PHRASE_BEATS, barBeats: 3, pickup: 1, beatsPerMinute: 96 });
