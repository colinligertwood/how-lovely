import { describe, expect, test } from "vitest";
import { A, B, OUTLINE_A, OUTLINE_B, PHRASE_BEATS, score } from "../music/score.mjs";

type Voices = typeof A;
type Voice = Voices[string];

/** The names of a phrase's voices, from the highest to the lowest. The bells only decorate. */
const names = (voices: Voices) => Object.keys(voices).filter((name) => name !== "bells");
const pairs = (voices: Voices) =>
  names(voices).flatMap((first, i) => names(voices).slice(i + 1).map((second) => [first, second] as const));

const starts = (voice: Voice) => {
  let at = 0;
  return voice.map(([note, beats]) => ({ note, at: (at += beats) - beats }));
};

/** Every moment in a phrase when some voice starts a note or a rest, in beats. */
function moments(voices: Voices): number[] {
  const all = names(voices).flatMap((name) => starts(voices[name]!).map(({ at }) => at));
  return [...new Set(all)].sort((a, b) => a - b);
}

function noteAt(voice: Voice, beat: number): number | null {
  let at = 0;
  return voice.find(([, beats]) => (at += beats) > beat)![0];
}

describe.each([
  ["A", A],
  ["B", B],
  ["OUTLINE_A", OUTLINE_A],
  ["OUTLINE_B", OUTLINE_B],
])("phrase %s", (_, voices) => {
  test.each(Object.keys(voices))("the %s fills the phrase", (name) => {
    expect(voices[name]!.reduce((sum, [, beats]) => sum + beats, 0)).toBe(PHRASE_BEATS);
  });

  test.each(pairs(voices))("the %s and %s never move in parallel fifths or octaves", (first, second) => {
    const times = moments(voices);
    const wrong = times.slice(1).filter((time, i) => {
      const [a, b] = [noteAt(voices[first]!, times[i]!), noteAt(voices[first]!, time)];
      const [c, d] = [noteAt(voices[second]!, times[i]!), noteAt(voices[second]!, time)];
      if (a === null || b === null || c === null || d === null) return false;
      const [before, now] = [(a - c) % 12, (b - d) % 12];
      return a !== b && c !== d && before === now && (now === 0 || now === 7);
    });
    expect(wrong).toEqual([]);
  });

  test("the voices never cross", () => {
    for (const time of moments(voices)) {
      const notes = names(voices).map((name) => noteAt(voices[name]!, time)).filter((note) => note !== null);
      expect(notes, `at beat ${time}`).toEqual([...notes].sort((a, b) => b - a));
    }
  });

  test("the inner voices move by small steps", () => {
    for (const name of ["alto", "tenor", "line"]) {
      const notes = (voices[name] ?? []).map(([note]) => note).filter((note) => note !== null);
      notes.slice(1).forEach((note, i) => expect(Math.abs(note - notes[i]!), name).toBeLessThanOrEqual(6));
    }
  });

  test("only the tune sounds in the breath before the first bar", () => {
    for (const name of Object.keys(voices)) {
      if (name !== "melody") expect(voices[name]![0], name).toEqual([null, expect.any(Number)]);
    }
  });

  test("the bass marks the first beat of every bar but the last", () => {
    const at = starts(voices.bass!).map((start) => start.at);
    expect(at).toEqual(expect.arrayContaining([0.5, 3.5, 6.5]));
  });
});

test.each([
  ["first", OUTLINE_A, A, PHRASE_BEATS],
  ["middle", OUTLINE_B, B, 9.5],
])("the line has notes of the tune's %s phrase, where the tune has them", (_, outline, tune, until) => {
  for (const { note, at } of starts(outline.line!)) {
    if (note !== null && at < until) expect(note + 12, `at beat ${at}`).toBe(noteAt(tune.melody!, at));
  }
});

test("every instrument stays in its range", () => {
  const ranges: Record<string, [low: number, high: number]> = {
    trumpet: [57, 84],
    trumpet2: [57, 84],
    horn: [47, 72],
    trombone: [41, 67],
    tuba: [26, 57],
    organ: [48, 89],
    pedal: [41, 62],
    glockenspiel: [70, 96],
  };
  for (const { instrument, note } of score.notes) {
    const [low, high] = ranges[instrument]!;
    expect(note, instrument).toBeGreaterThanOrEqual(low);
    expect(note, instrument).toBeLessThanOrEqual(high);
  }
});

test("the organ is heard only now and then", () => {
  const organ = new Set(score.notes.flatMap((note) => (note.instrument === "organ" ? [Math.floor(note.start / PHRASE_BEATS)] : [])));
  expect(organ.size).toBeLessThanOrEqual(3);
});
