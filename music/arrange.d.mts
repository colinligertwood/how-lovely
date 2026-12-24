type Voice = [note: number | null, beats: number][];

export interface Score {
  notes: { instrument: string; note: number; start: number; beats: number; gain: number }[];
  beats: number;
  beatsPerMinute: number;
}

/** What a song's file exports: the length of its phrases, its finished score, and the voices of each phrase. */
export interface Song {
  PHRASE_BEATS: number;
  score: Score;
  [phrase: string]: Record<string, Voice> | Score | number;
}
