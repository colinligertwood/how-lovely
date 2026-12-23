type Voice = [note: number | null, beats: number][];
type Voices = Record<string, Voice>;

export const PHRASE_BEATS: number;
export const A: Voices;
export const B: Voices;
export const OUTLINE_A: Voices;
export const OUTLINE_B: Voices;
export const score: {
  notes: { instrument: string; note: number; start: number; beats: number; gain: number }[];
  beats: number;
  beatsPerMinute: number;
};
