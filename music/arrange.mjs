/**
 * Turns a song's phrases into notes. Each phrase is its voices, then the parts that play them:
 * [instrument, voice, steps up, volume]. A voice is a list of [MIDI note, beats], where a null
 * note is a rest. Bars are counted from `pickup`, the beats before a phrase's first bar.
 */
export function arrange({ phrases, phraseBeats, barBeats, pickup = 0, beatsPerMinute }) {
  const notes = [];
  phrases.forEach(([voices, ...parts], phrase) => {
    for (const [instrument, voice, shift, volume] of parts) {
      let at = 0;
      for (const [note, beats] of voices[voice]) {
        if (note !== null) {
          // Each phrase swells slightly towards its middle, and the bass is lighter off the beat.
          const swell = 0.84 + 0.22 * Math.sin((Math.PI * at) / phraseBeats);
          const isDownbeat = (at - pickup) % barBeats === 0;
          const weight = voice === "bass" && !isDownbeat ? 0.72 : 1;
          notes.push({ instrument, note: note + shift, start: phrase * phraseBeats + at, beats, gain: volume * swell * weight });
        }
        at += beats;
      }
    }
  });
  return { notes, beats: phrases.length * phraseBeats, beatsPerMinute };
}

const OCTAVE = 12;

/**
 * The parts that the songs share, for voices written `key` steps lower than they sound. The tune
 * moves between the trumpet, the glockenspiel, the trombone, and the tuba. While one of the first
 * two has it, the other can decorate it.
 */
export function players(key) {
  const tuba = ["tuba", "bass", key, 0.29];
  const tenor = ["trombone", "tenor", key, 0.25];
  return {
    tuba,
    deepTuba: ["tuba", "bass", key - OCTAVE, 0.34],
    tenor,
    underTheTune: [tenor, tuba],
    outline: ["trombone", "line", key, 0.37],
    topBells: ["glockenspiel", "top", key + 2 * OCTAVE, 0.17],

    trumpetTune: ["trumpet", "melody", key, 0.54],
    openingTune: ["trumpet", "melody", key, 0.64],
    bellTune: ["glockenspiel", "melody", key + OCTAVE, 0.55],
    tromboneTune: ["trombone", "melody", key - OCTAVE, 0.54],
    tubaTune: ["tuba", "melody", key - 2 * OCTAVE, 0.54],

    descant: ["trumpet", "descant", key, 0.27],
    sparkle: ["glockenspiel", "sparkle", key + OCTAVE, 0.19],
    trumpetAbove: ["trumpet2", "alto", key, 0.18],
  };
}
