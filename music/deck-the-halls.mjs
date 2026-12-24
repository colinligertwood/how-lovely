/**
 * "Deck the Halls", a traditional Welsh melody, set lightly for a few brass instruments and a
 * glockenspiel. After each chorus come two phrases of harmony, and in some
 * choruses one player answers another with the "fa la la". The end leads straight back to the
 * beginning, so it can repeat for ever.
 *
 * Voices are lists of [MIDI note, beats], written in F with a quarter note as one beat; a null
 * note is a rest. Each phrase is four bars of 4/4. The tune breathes after every two bars, and all
 * the players breathe in the last half-beat of a phrase.
 */
import { arrange, players } from "./arrange.mjs";

export const PHRASE_BEATS = 16;

/** The bass keeps the time: a long note on the first beat of a bar, and a light one that leads to the next. */
const BASS_A = [[41, 3], [48, 1], [50, 3], [43, 1], [48, 2], [45, 2], [48, 2], [41, 1.5], [null, 0.5]];

/** The first two phrases of the tune. */
export const A = {
  melody: [
    [72, 1.5], [70, 0.5], [69, 1], [67, 1],
    [65, 1], [67, 1], [69, 1], [65, 0.5], [null, 0.5],
    [67, 0.5], [69, 0.5], [70, 0.5], [67, 0.5], [69, 1.5], [67, 0.5],
    [65, 1], [64, 1], [65, 1], [null, 1],
  ],
  alto: [[60, 3], [64, 1], [62, 4], [64, 2], [65, 2], [60, 3.5], [null, 0.5]],
  tenor: [[57, 3], [58, 1], [57, 3], [58, 3], [60, 2], [55, 2], [57, 1.5], [null, 0.5]],
  bass: BASS_A,
  descant: [
    [null, 3], [64, 1], [65, 2.5], [null, 3],
    [64, 0.5], [69, 1.5], [null, 3], [65, 0.5], [69, 0.5], [null, 0.5],
  ],
  sparkle: [
    [null, 0.5], [77, 0.5], [81, 0.5], [null, 6], [82, 0.5],
    [null, 2.5], [77, 0.5], [81, 0.5], [null, 3.5], [72, 0.5], [77, 0.5],
  ],
};

/** The third phrase, the middle of the tune. */
export const B = {
  melody: [
    [67, 1.5], [69, 0.5], [70, 1], [67, 1],
    [69, 1.5], [70, 0.5], [72, 1], [67, 0.5], [null, 0.5],
    [69, 0.5], [71, 0.5], [72, 1], [74, 0.5], [76, 0.5], [77, 1],
    [76, 1], [74, 1], [72, 1], [null, 1],
  ],
  alto: [[64, 4], [65, 3], [64, 1], [65, 4], [67, 1], [65, 1], [64, 1.5], [null, 0.5]],
  tenor: [[58, 3], [60, 4], [58, 1], [57, 4], [60, 1], [59, 1], [60, 1.5], [null, 0.5]],
  bass: [[48, 3], [46, 1], [45, 3], [48, 1], [41, 2], [50, 2], [43, 2], [48, 1.5], [null, 0.5]],
  descant: [
    [null, 3], [60, 1], [65, 2.5], [null, 3.5],
    [62, 1], [69, 1], [67, 1], [65, 1], [64, 1], [null, 1],
  ],
  sparkle: [
    [null, 0.5], [76, 0.5], [79, 0.5], [null, 3], [77, 0.5], [81, 0.5], [null, 2], [79, 0.5],
    [null, 7], [76, 0.5], [79, 0.5],
  ],
};

/** The last phrase, which starts as the first does and ends higher. */
export const END = {
  melody: [
    [72, 1.5], [70, 0.5], [69, 1], [67, 1],
    [65, 1], [67, 1], [69, 1], [65, 0.5], [null, 0.5],
    [74, 0.5], [74, 0.5], [74, 0.5], [74, 0.5], [72, 1.5], [70, 0.5],
    [69, 1], [67, 1], [65, 1], [null, 1],
  ],
  alto: [[60, 3], [64, 1], [62, 3], [65, 6], [64, 1], [60, 1.5], [null, 0.5]],
  tenor: [[57, 3], [58, 1], [57, 3], [58, 3], [60, 3], [58, 1], [57, 1.5], [null, 0.5]],
  bass: [[41, 3], [48, 1], [50, 3], [43, 1], [46, 2], [45, 2], [48, 2], [41, 1.5], [null, 0.5]],
  descant: [
    [null, 3], [64, 1], [65, 2.5], [null, 3.5],
    [69, 1.5], [67, 0.5], [65, 1], [64, 1], [65, 1], [null, 1],
  ],
  sparkle: [
    [null, 0.5], [77, 0.5], [81, 0.5], [null, 6], [82, 0.5],
    [null, 2.5], [77, 0.5], [81, 0.5], [null, 3.5], [72, 0.5], [77, 0.5],
  ],
};

/**
 * The first phrase without the tune. The line has only the tune's most important notes, an
 * octave lower, and the top moves slowly over it.
 */
export const OUTLINE_A = {
  top: [[65, 3], [64, 1], [62, 4], [64, 2], [60, 4], [57, 1.5], [null, 0.5]],
  line: [
    [60, 2], [57, 1.5], [null, 0.5], [53, 2], [57, 1.5], [null, 0.5],
    [55, 1], [58, 1], [57, 2], [53, 1], [52, 1], [53, 1.5], [null, 0.5],
  ],
  bass: BASS_A,
};

/** The middle phrase in the same way, which ends ready for the tune to start. */
export const OUTLINE_B = {
  top: [[64, 4], [65, 3], [64, 1], [65, 2], [69, 2], [67, 3.5], [null, 0.5]],
  line: [
    [55, 2], [58, 1.5], [null, 0.5], [57, 2], [60, 1.5], [null, 0.5],
    [57, 1], [60, 1], [62, 2], [64, 1], [62, 1], [60, 1.5], [null, 0.5],
  ],
  bass: [[48, 3], [43, 1], [45, 3], [48, 1], [41, 2], [50, 2], [43, 2], [48, 1.5], [null, 0.5]],
};

/** A phrase with its tune shared out: the call is the words, and the answer is the "fa la la". */
function shared(voices) {
  const half = PHRASE_BEATS / 2;
  let at = 0;
  const words = voices.melody.filter(([, beats]) => (at += beats) <= half);
  const refrain = voices.melody.slice(words.length);
  return { ...voices, call: [...words, [null, half]], answer: [[null, half], ...refrain] };
}

/** The key of G, as steps up from F. */
const KEY = 2;
const {
  tuba, deepTuba, tenor, underTheTune, outline, topBells, openingTune, trumpetTune,
  bellTune, tromboneTune, tubaTune, descant, sparkle, trumpetAbove,
} = players(KEY);

/** The words of a phrase, and the "fa la la" that answers them. */
const trumpetCall = ["trumpet", "call", KEY, 0.54];
const tromboneCall = ["trombone", "call", KEY - 12, 0.54];
const bellAnswer = ["glockenspiel", "answer", KEY + 12, 0.5];

const PHRASES = [
  // The trumpet, a little louder to open, takes turns with the bells.
  [A, openingTune, sparkle, ...underTheTune],
  [A, bellTune, ...underTheTune],
  [shared(B), trumpetCall, bellAnswer, ...underTheTune],
  [END, bellTune, descant, ...underTheTune],

  // The trombone and tuba, with bells.
  [OUTLINE_A, outline, tuba, topBells],
  [OUTLINE_B, outline, tuba, topBells],

  // The bells have the whole chorus, over the tuba alone at first, and then the trumpet decorates it.
  [A, bellTune, tuba],
  [A, bellTune, descant, ...underTheTune],
  [B, bellTune, descant, ...underTheTune],
  [END, bellTune, descant, ...underTheTune],

  // The trombone and tuba alone, then with bells.
  [OUTLINE_A, outline, tuba],
  [OUTLINE_B, outline, tuba, topBells],

  // The low brass and the bells, while the trumpet rests. The tuba's tune is its own bass.
  [A, tubaTune, tenor, sparkle],
  [A, tromboneTune, tuba],
  [shared(B), tromboneCall, bellAnswer, tuba],
  [END, bellTune, ...underTheTune],

  // The trombone and tuba alone, then with bells.
  [OUTLINE_A, outline, tuba],
  [OUTLINE_B, outline, tuba, topBells],

  // The bells and the trumpet take turns, with everyone at the end and the tuba an octave lower.
  [A, bellTune, descant, tenor, deepTuba],
  [A, trumpetTune, sparkle, tenor, deepTuba],
  [B, bellTune, descant, tenor, deepTuba],
  [END, trumpetTune, sparkle, trumpetAbove, tenor, deepTuba],

  // The trombone and tuba alone, then with bells, which lead back to the beginning.
  [OUTLINE_A, outline, tuba],
  [OUTLINE_B, outline, tuba, topBells],
];

export const score = arrange({ phrases: PHRASES, phraseBeats: PHRASE_BEATS, barBeats: 4, beatsPerMinute: 100 });
