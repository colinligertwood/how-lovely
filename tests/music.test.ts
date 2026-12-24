import { describe, expect, test } from "vitest";
import type { Song } from "../music/arrange.mjs";
import { STATIONS } from "../src/radio";

type Voices = Exclude<Song[string], number | Song["score"]>;
type Voice = Voices[string];

const files = import.meta.glob<Song>(["../music/*.mjs", "!../music/arrange.mjs", "!../music/record.mjs"], { eager: true });
const songs = Object.entries(files).map(([path, song]) => {
  const phrases = Object.entries(song).filter((entry): entry is [string, Voices] => typeof entry[1] === "object" && "bass" in entry[1]);
  return { name: path.match(/([^/]+)\.mjs$/)![1]!, song, phrases };
});

/** The voices that make the harmony, from the highest to the lowest. The others only decorate the tune. */
const HARMONY = ["melody", "top", "alto", "line", "tenor", "bass"];
const ordered = (voices: Voices) => HARMONY.filter((name) => name in voices);
/** The voices that can be heard together, two at a time. The bells' decorations are too short to be a voice, and nobody plays the alto with the descant. */
const pairs = (voices: Voices) => {
  const names = [...ordered(voices), ...("descant" in voices ? ["descant"] : [])];
  return names
    .flatMap((first, i) => names.slice(i + 1).map((second) => [first, second] as const))
    .filter((pair) => !(pair.includes("alto") && pair.includes("descant")));
};

const starts = (voice: Voice) => {
  let at = 0;
  return voice.map(([note, beats]) => ({ note, at: (at += beats) - beats }));
};

/** Every moment in a phrase when some voice starts a note or a rest, in beats. */
function moments(voices: Voices): number[] {
  const names = [...ordered(voices), "descant"].filter((name) => name in voices);
  return [...new Set(names.flatMap((name) => starts(voices[name]!).map(({ at }) => at)))].sort((a, b) => a - b);
}

function noteAt(voice: Voice, beat: number): number | null {
  let at = 0;
  return voice.find(([, beats]) => (at += beats) > beat)![0];
}

test("there's a song for every station", () => {
  expect(songs.map(({ name }) => name).sort()).toEqual([...STATIONS].sort());
});

describe.each(songs)("$name", ({ song, phrases }) => {
  test.each(phrases)("every voice fills %s", (_, voices) => {
    for (const [name, voice] of Object.entries(voices)) {
      expect(voice.reduce((sum, [, beats]) => sum + beats, 0), name).toBe(song.PHRASE_BEATS);
    }
  });

  test.each(phrases)("no two voices move in parallel fifths or octaves in %s", (_, voices) => {
    const times = moments(voices);
    for (const [first, second] of pairs(voices)) {
      const wrong = times.slice(1).filter((time, i) => {
        const [a, b] = [noteAt(voices[first]!, times[i]!), noteAt(voices[first]!, time)];
        const [c, d] = [noteAt(voices[second]!, times[i]!), noteAt(voices[second]!, time)];
        if (a === null || b === null || c === null || d === null) return false;
        const [before, now] = [Math.abs(a - c) % 12, Math.abs(b - d) % 12];
        return a !== b && c !== d && before === now && (now === 0 || now === 7);
      });
      expect(wrong, `${first} and ${second}`).toEqual([]);
    }
  });

  test.each(phrases)("the harmony never crosses in %s", (_, voices) => {
    const names = ordered(voices).filter((name) => name !== "melody");
    for (const time of moments(voices)) {
      const notes = names.map((name) => noteAt(voices[name]!, time)).filter((note) => note !== null);
      expect(notes, `at beat ${time}`).toEqual([...notes].sort((a, b) => b - a));
    }
  });

  test.each(phrases)("the inner voices move by small steps in %s", (_, voices) => {
    for (const name of ["alto", "tenor"]) {
      const notes = (voices[name] ?? []).map(([note]) => note).filter((note) => note !== null);
      notes.slice(1).forEach((note, i) => expect(Math.abs(note - notes[i]!), name).toBeLessThanOrEqual(6));
    }
  });

  test("everyone rests somewhere in every phrase of the tune", () => {
    for (const [phrase, { melody }] of phrases) if (melody) expect(melody.some(([note]) => note === null), phrase).toBe(true);
  });

  test("every instrument stays in its range", () => {
    const ranges: Record<string, [low: number, high: number]> = {
      trumpet: [57, 84],
      trumpet2: [57, 84],
      trombone: [41, 67],
      tuba: [26, 57],
      glockenspiel: [70, 96],
    };
    for (const { instrument, note } of song.score.notes) {
      const [low, high] = ranges[instrument]!;
      expect(note, instrument).toBeGreaterThanOrEqual(low);
      expect(note, instrument).toBeLessThanOrEqual(high);
    }
  });

  test("the trumpets play no more than half the time", () => {
    const beats = new Set(song.score.notes.filter(({ instrument }) => instrument.startsWith("trumpet")).flatMap(({ start, beats }) => {
      const first = Math.floor(start * 2);
      return Array.from({ length: Math.ceil((start + beats) * 2) - first }, (_, i) => first + i);
    }));
    expect(beats.size / 2 / song.score.beats).toBeLessThan(0.5);
  });
});
