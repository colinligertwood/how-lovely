/**
 * "Jingle Bells", by James Pierpont, set lightly for a few brass instruments and a glockenspiel.
 * Each verse is followed by its chorus, and then by two phrases of harmony. The end leads
 * straight back to the beginning, so it can repeat for ever.
 *
 * Voices are lists of [MIDI note, beats], written in F with a quarter note as one beat; a null
 * note is a rest. Each phrase is four bars of 4/4. The tune breathes after every two bars, and all
 * the players breathe in the last half-beat of a phrase.
 */
import { arrange, players } from "./arrange.mjs";

export const PHRASE_BEATS = 16;

/** The bass keeps the time: a long note on the first beat of a bar, and a light one that leads to the next. */
const VERSE_BASS = [[41, 3], [48, 1], [45, 3], [43, 1], [41, 3], [45, 1], [46, 3.5], [null, 0.5]];
const VERSE_TENOR = [[57, 4], [53, 4], [57, 4], [53, 3.5], [null, 0.5]];
const VERSE_DESCANT = [[null, 5], [65, 1], [69, 1], [null, 6], [65, 1], [70, 1], [null, 1]];
const VERSE_SPARKLE = [[null, 5], [77, 1], [81, 1], [null, 6], [74, 1], [77, 1], [null, 1]];

/** The four phrases of the verse. */
export const VERSE_1 = {
  melody: [
    [60, 1], [69, 1], [67, 1], [65, 1], [60, 2], [null, 1], [60, 0.5], [60, 0.5],
    [60, 1], [69, 1], [67, 1], [65, 1], [62, 3], [null, 1],
  ],
  tenor: VERSE_TENOR,
  bass: VERSE_BASS,
  descant: VERSE_DESCANT,
  sparkle: VERSE_SPARKLE,
};

export const VERSE_2 = {
  melody: [
    [62, 1], [70, 1], [69, 1], [67, 1], [64, 3], [null, 1],
    [72, 1], [72, 1], [70, 1], [67, 1], [69, 3], [null, 1],
  ],
  tenor: [[58, 4], [55, 4], [58, 4], [57, 3.5], [null, 0.5]],
  bass: [[43, 3], [46, 1], [48, 3], [50, 1], [52, 2], [48, 2], [41, 3.5], [null, 0.5]],
  descant: [[null, 5], [67, 1], [70, 1], [null, 6], [65, 1], [72, 1], [null, 1]],
  sparkle: [[null, 5], [76, 1], [79, 1], [null, 6], [77, 1], [81, 1], [null, 1]],
};

export const VERSE_3 = {
  melody: [
    [60, 1], [69, 1], [67, 1], [65, 1], [60, 3], [null, 1],
    [60, 1], [69, 1], [67, 1], [65, 1], [62, 2], [null, 1], [62, 1],
  ],
  tenor: VERSE_TENOR,
  bass: VERSE_BASS,
  descant: VERSE_DESCANT,
  sparkle: VERSE_SPARKLE,
};

export const VERSE_4 = {
  melody: [
    [62, 1], [70, 1], [69, 1], [67, 1], [72, 1], [72, 1], [72, 0.5], [null, 0.5], [72, 1],
    [74, 1], [72, 1], [70, 1], [67, 1], [65, 3], [null, 1],
  ],
  tenor: [[53, 8], [58, 4], [57, 3.5], [null, 0.5]],
  bass: [[46, 3], [43, 1], [45, 4], [43, 2], [48, 2], [41, 3.5], [null, 0.5]],
  descant: [[null, 4], [65, 2], [69, 1.5], [null, 2.5], [64, 2], [65, 1], [69, 1], [72, 1], [null, 1]],
  sparkle: [[null, 6.5], [81, 0.5], [null, 6], [77, 1], [81, 1], [null, 1]],
};

const CHORUS_BASS = [[41, 3], [48, 1], [45, 3], [48, 1], [50, 3], [48, 1], [41, 3.5], [null, 0.5]];
const MIDDLE_BASS = [[46, 3], [48, 1], [41, 3], [45, 1], [43, 3], [47, 1], [48, 3.5], [null, 0.5]];

/** The first and third phrases of the chorus. */
export const CHORUS_1 = {
  melody: [
    [69, 1], [69, 1], [69, 2], [69, 1], [69, 1], [69, 1.5], [null, 0.5],
    [69, 1], [72, 1], [65, 1.5], [67, 0.5], [69, 3], [null, 1],
  ],
  tenor: [[60, 8], [57, 4], [60, 3.5], [null, 0.5]],
  bass: CHORUS_BASS,
  descant: [
    [null, 2.5], [60, 0.5], [65, 1], [null, 2.5], [60, 0.5], [65, 1],
    [null, 5], [60, 1], [65, 1], [null, 1],
  ],
};

export const CHORUS_2 = {
  melody: [
    [70, 1], [70, 1], [70, 1.5], [70, 0.5], [70, 1], [69, 1], [69, 0.5], [null, 0.5], [69, 0.5], [69, 0.5],
    [69, 1], [67, 1], [67, 1], [69, 1], [67, 2], [72, 1], [null, 1],
  ],
  tenor: [[62, 3], [64, 1], [60, 4], [59, 4], [64, 3.5], [null, 0.5]],
  bass: MIDDLE_BASS,
  descant: [[65, 3], [64, 1], [65, 3], [null, 1], [62, 2], [65, 2], [64, 2], [67, 1], [null, 1]],
  sparkle: [
    [null, 3], [76, 0.5], [null, 3], [81, 0.5],
    [null, 6], [79, 1], [null, 1], [76, 0.5], [79, 0.5],
  ],
};

export const CHORUS_4 = {
  melody: [
    [70, 1], [70, 1], [70, 1.5], [70, 0.5], [70, 1], [69, 1], [69, 0.5], [null, 0.5], [69, 0.5], [69, 0.5],
    [72, 1], [72, 1], [70, 1], [67, 1], [65, 3], [null, 1],
  ],
  alto: [[65, 8], [64, 4], [60, 3.5], [null, 0.5]],
  tenor: [[62, 3], [64, 1], [60, 4], [58, 4], [57, 3.5], [null, 0.5]],
  bass: [[46, 3], [48, 1], [45, 3], [46, 1], [48, 4], [41, 3.5], [null, 0.5]],
  descant: [[65, 3], [64, 1], [65, 3], [null, 3], [64, 2], [null, 1], [65, 1], [69, 1], [null, 1]],
  sparkle: [[null, 3], [76, 0.5], [null, 3], [81, 0.5], [null, 6], [77, 1], [81, 1], [null, 1]],
};

/**
 * The start of the chorus without the tune. The line has only the tune's most important notes, an
 * octave lower, and the top moves slowly over it.
 */
export const OUTLINE_A = {
  top: [[60, 2], [62, 2], [65, 4], [69, 2], [65, 2], [60, 3.5], [null, 0.5]],
  line: [
    [57, 3.5], [null, 0.5], [57, 3.5], [null, 0.5],
    [57, 1], [60, 1], [53, 1.5], [55, 0.5], [57, 3.5], [null, 0.5],
  ],
  bass: CHORUS_BASS,
};

/** The second phrase in the same way, which ends ready for the verse to start. */
export const OUTLINE_B = {
  top: [[62, 3], [64, 1], [65, 4], [62, 2], [65, 2], [64, 2], [67, 1.5], [null, 0.5]],
  line: [
    [58, 4.5], [null, 0.5], [57, 2], [null, 1],
    [57, 1], [55, 2], [57, 1], [55, 2], [60, 1.5], [null, 0.5],
  ],
  bass: MIDDLE_BASS,
};

/** The key of A flat, as steps up from F. */
const KEY = 3;
const {
  tuba, deepTuba, tenor, underTheTune, outline, topBells, openingTune, trumpetTune,
  bellTune, tromboneTune, tubaTune, descant, sparkle, trumpetAbove,
} = players(KEY);

const PHRASES = [
  // The trumpet and the trombone have half the verse each, and the bells begin the chorus.
  [VERSE_1, openingTune, sparkle, ...underTheTune],
  [VERSE_2, trumpetTune, sparkle, ...underTheTune],
  [VERSE_3, tromboneTune, tuba],
  [VERSE_4, tromboneTune, tuba, sparkle],
  [CHORUS_1, bellTune, ...underTheTune],
  [CHORUS_2, trumpetTune, sparkle, ...underTheTune],
  [CHORUS_1, bellTune, ...underTheTune],
  [CHORUS_4, bellTune, descant, ...underTheTune],

  // The trombone and tuba, with bells.
  [OUTLINE_A, outline, tuba, topBells],
  [OUTLINE_B, outline, tuba, topBells],

  // The low brass, while the trumpet rests. The tuba's tune is its own bass.
  [VERSE_1, tubaTune, tenor, sparkle],
  [VERSE_2, tubaTune, tenor, sparkle],
  [VERSE_3, tromboneTune, tuba],
  [VERSE_4, tromboneTune, tuba, sparkle],

  // The bells have the whole chorus, over the tuba alone at first, and then the trumpet decorates it.
  [CHORUS_1, bellTune, tuba],
  [CHORUS_2, bellTune, descant, ...underTheTune],
  [CHORUS_1, bellTune, descant, ...underTheTune],
  [CHORUS_4, bellTune, descant, ...underTheTune],

  // The trombone and tuba alone, then with bells.
  [OUTLINE_A, outline, tuba],
  [OUTLINE_B, outline, tuba, topBells],

  // The bells and the trumpet take turns, with everyone at the end and the tuba an octave lower.
  [VERSE_1, bellTune, descant, ...underTheTune],
  [VERSE_2, bellTune, descant, ...underTheTune],
  [VERSE_3, trumpetTune, sparkle, ...underTheTune],
  [VERSE_4, trumpetTune, sparkle, ...underTheTune],
  [CHORUS_1, bellTune, tenor, deepTuba],
  [CHORUS_2, trumpetTune, sparkle, tenor, deepTuba],
  [CHORUS_1, bellTune, descant, tenor, deepTuba],
  [CHORUS_4, trumpetTune, sparkle, trumpetAbove, tenor, deepTuba],

  // The trombone and tuba alone, then with bells, which lead back to the beginning.
  [OUTLINE_A, outline, tuba],
  [OUTLINE_B, outline, tuba, topBells],
];

export const score = arrange({ phrases: PHRASES, phraseBeats: PHRASE_BEATS, barBeats: 4, beatsPerMinute: 112 });
