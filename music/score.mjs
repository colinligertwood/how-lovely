/**
 * "O Tannenbaum", a traditional melody, set lightly for a few brass instruments and a
 * glockenspiel, with a little organ. Before each chorus come two phrases of harmony. The end
 * leads straight back to the beginning, so it can repeat for ever.
 *
 * Voices are lists of [MIDI note, beats], written in F with a quarter note as one beat; a null
 * note is a rest. Each phrase is four bars of 3/4 that begin with the half-beat before the first
 * bar. The harmony is silent for that half-beat, which is where a singer would breathe.
 */
export const PHRASE_BEATS = 12;

/**
 * The bass keeps the time: a long note on the first beat of a bar, and a light one on the third
 * that leads to the next.
 */
const BASS_A = [[null, 0.5], [41, 2], [48, 1], [45, 2], [50, 1], [46, 2], [48, 2], [41, 1.5]];

/** The first, second, and last phrases of the tune. The bells answer it where it pauses. */
export const A = {
  melody: [
    [60, 0.5],
    [65, 0.75], [65, 0.25], [65, 1.5], [67, 0.5],
    [69, 0.75], [69, 0.25], [69, 1.5], [69, 0.5],
    [67, 0.5], [69, 0.5], [70, 1], [64, 1],
    [67, 1], [65, 1.5],
  ],
  alto: [[null, 0.5], [60, 3], [60, 3], [62, 2], [60, 1], [64, 1], [60, 1.5]],
  tenor: [[null, 0.5], [57, 3], [53, 3], [50, 2], [55, 1], [58, 1], [57, 1.5]],
  bass: BASS_A,
  bells: [[null, 4.5], [72, 1], [77, 1], [null, 4.5], [69, 0.5], [72, 0.5]],
};

/** The third phrase, the middle of the tune. */
export const B = {
  melody: [
    [72, 0.5],
    [72, 0.75], [69, 0.25], [74, 1.5], [72, 0.5],
    [72, 0.75], [70, 0.25], [70, 1.5], [70, 0.5],
    [70, 0.75], [67, 0.25], [72, 1.5], [70, 0.5],
    [70, 0.75], [69, 0.25], [69, 1.5],
  ],
  alto: [[null, 0.5], [60, 1], [62, 2], [62, 3], [60, 3], [60, 2.5]],
  tenor: [[null, 0.5], [53, 3], [53, 3], [52, 3], [53, 2.5]],
  bass: [[null, 0.5], [45, 1], [46, 2], [43, 2], [46, 1], [48, 2], [43, 1], [41, 2.5]],
  bells: [[null, 5], [74, 0.5], [79, 1], [null, 4.5], [72, 0.5], [77, 0.5]],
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
const OCTAVE = 12;

const tuba = ["tuba", "bass", KEY, 0.29];
const deepTuba = ["tuba", "bass", KEY - OCTAVE, 0.34];
const underTheTune = [["trombone", "tenor", KEY, 0.25], tuba];
const bells = ["glockenspiel", "bells", KEY + OCTAVE, 0.2];
const topBells = ["glockenspiel", "top", KEY + 2 * OCTAVE, 0.17];

const trumpetTune = ["trumpet", "melody", KEY, 0.54];
const hornTune = ["horn", "melody", KEY - OCTAVE, 0.56];
const tromboneTune = ["trombone", "melody", KEY - OCTAVE, 0.54];
const bellTune = ["glockenspiel", "melody", KEY + OCTAVE, 0.5];
const hornAbove = ["horn", "alto", KEY, 0.2];

/** The voices of each phrase: [instrument, voice, steps up, volume]. */
const PHRASES = [
  // Trombone and tuba. A faint organ drops out after the first phrase.
  [OUTLINE_A, ["trombone", "line", KEY, 0.37], tuba, ["organ", "top", KEY, 0.15]],
  [OUTLINE_B, ["trombone", "line", KEY, 0.37], tuba, topBells],

  // The trumpet.
  [A, trumpetTune, ...underTheTune],
  [A, trumpetTune, ...underTheTune, bells],
  [B, hornTune, ...underTheTune],
  [A, trumpetTune, ...underTheTune, bells],

  // The horn and tuba, with bells.
  [OUTLINE_A, ["horn", "line", KEY, 0.39], tuba, topBells],
  [OUTLINE_B, ["horn", "line", KEY, 0.39], tuba, topBells],

  // The horn, with a faint organ that drops out after the first phrase.
  [A, hornTune, tuba, ["organ", "tenor", KEY, 0.15]],
  [A, hornTune, ...underTheTune, bells],
  [B, bellTune, ...underTheTune],
  [A, hornTune, ...underTheTune, bells],

  // The trombone and tuba alone, then with bells.
  [OUTLINE_A, ["trombone", "line", KEY, 0.37], tuba],
  [OUTLINE_B, ["trombone", "line", KEY, 0.37], tuba, topBells],

  // The low brass, with the horn above. The tuba's tune is its own bass.
  [A, tromboneTune, tuba, hornAbove],
  [A, ["tuba", "melody", KEY - 2 * OCTAVE, 0.54], ["trombone", "tenor", KEY, 0.25], hornAbove, bells],
  [B, tromboneTune, tuba, hornAbove],
  [A, bellTune, ...underTheTune, hornAbove],

  // The horn over the trombone and tuba.
  [OUTLINE_A, ["trombone", "line", KEY, 0.35], tuba, ["horn", "top", KEY, 0.2]],
  [OUTLINE_B, ["trombone", "line", KEY, 0.35], tuba, ["horn", "top", KEY, 0.2], topBells],

  // Everyone but the organ, with the tuba an octave lower.
  [A, trumpetTune, hornAbove, ["trombone", "tenor", KEY, 0.25], deepTuba],
  [A, trumpetTune, hornAbove, ["trombone", "tenor", KEY, 0.25], deepTuba, bells],
  [B, hornTune, ["trombone", "tenor", KEY, 0.25], deepTuba, bells],
  [A, trumpetTune, hornAbove, ["trombone", "tenor", KEY, 0.25], deepTuba, bells],
];

/** Whether a moment in a phrase is the first beat of a bar. */
const isDownbeat = (at) => (at - 0.5) % 3 === 0;

const notes = [];

PHRASES.forEach(([voices, ...parts], phrase) => {
  for (const [instrument, voice, shift, volume] of parts) {
    let at = 0;
    for (const [note, beats] of voices[voice]) {
      if (note !== null) {
        // Each phrase swells slightly towards its middle, and the bass is lighter off the beat.
        const swell = 0.84 + 0.22 * Math.sin((Math.PI * at) / PHRASE_BEATS);
        const weight = voice === "bass" && !isDownbeat(at) ? 0.72 : 1;
        notes.push({ instrument, note: note + shift, start: phrase * PHRASE_BEATS + at, beats, gain: volume * swell * weight });
      }
      at += beats;
    }
  }
});

export const score = { notes, beats: PHRASES.length * PHRASE_BEATS, beatsPerMinute: 72 };
