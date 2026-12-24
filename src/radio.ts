import { Knob, type Point, type Turn } from "./knob";
import { RADIO } from "./layout";

/** How loud it is at first, from 0 to 1. */
export const USUAL_VOLUME = 0.7;

/** What each station plays, from the left of the dial to the right. The names are those of the recordings in public/music. */
export const STATIONS = ["o-tannenbaum", "deck-the-halls", "jingle-bells", "we-wish-you", "silent-night"] as const;
export type Song = (typeof STATIONS)[number];

/** How far a pointer goes to tune from one station to the next, in metres. */
const STATION_TRAVEL = 0.24;
/** How far the needle can be from a station before static is heard, and before the music is lost, in stations. */
const CLEAR = 0.12;
const LOST = 0.42;

/**
 * The radio that the music comes from. A touch anywhere on it turns its knobs: dragging up or down
 * sets how loud it is, and dragging left or right tunes it. When it's let go between two stations,
 * the needle settles on the nearer one.
 */
export class Radio extends Knob {
  /** Where the needle is on the dial: 0 is on the first station, 1 on the second, and so on. */
  needle: number;
  /** What the drag under way does. The way it starts out decides. */
  private turning: "tuning" | "volume" | null = null;

  constructor(volume = USUAL_VOLUME, song: Song = STATIONS[0]) {
    super(volume, USUAL_VOLUME, ({ x, y }) => Math.abs(x - RADIO.x) <= RADIO.width / 2 + 0.08 && Math.abs(y - RADIO.y) <= RADIO.height / 2 + 0.08);
    this.needle = STATIONS.indexOf(song);
  }

  /** How loud the radio is, from 0 to 1. */
  get volume(): number {
    return this.level;
  }

  /** What the station nearest the needle plays. */
  get song(): Song {
    return STATIONS[Math.round(this.needle)]!;
  }

  /** How well that station comes in, from 0, which is only static, to 1. */
  get reception(): number {
    const away = Math.abs(this.needle - Math.round(this.needle));
    return Math.min(Math.max((LOST - away) / (LOST - CLEAR), 0), 1);
  }

  override release(id: number): Turn {
    const turn = super.release(id);
    if (!this.isHeld) this.turning = null;
    return turn;
  }

  /** Settles the needle, unless it's being tuned. */
  step(seconds: number) {
    if (this.turning === "tuning") return;
    const station = Math.round(this.needle);
    this.needle += (station - this.needle) * (1 - Math.exp(-7 * seconds));
    if (Math.abs(station - this.needle) < 0.002) this.needle = station;
  }

  protected override drag(by: Point, total: Point): Turn {
    this.turning ??= Math.abs(total.x) > Math.abs(total.y) ? "tuning" : "volume";
    if (this.turning === "volume") return super.drag({ x: 0, y: by.y }, total);
    const before = this.song;
    this.needle = Math.min(Math.max(this.needle + by.x / STATION_TRAVEL, 0), STATIONS.length - 1);
    return this.song === before ? null : "notch";
  }
}
