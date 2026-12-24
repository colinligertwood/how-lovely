import { Knob, type Point, type Turn } from "./knob";
import { RADIO } from "./layout";

/** How loud it is at first, from 0 to 1. */
export const USUAL_VOLUME = 0.7;

/** What each station plays, from the left of the dial to the right. The names are those of the recordings in public/music. */
export const STATIONS = ["o-tannenbaum", "deck-the-halls", "jingle-bells", "we-wish-you", "silent-night"] as const;
export type Song = (typeof STATIONS)[number];

/** How far a pointer goes to tune from one station to the next, in metres. */
const STATION_TRAVEL = 0.3;
/** The volume knob's side of the radio starts here, from its middle, in metres. The rest tunes it. */
const VOLUME_SIDE = 0.11;
/** How far the needle can be from a station before static is heard, and before the music is lost, in stations. */
const CLEAR = 0.2;
const LOST = 0.45;

/**
 * The radio that the music comes from. It has two knobs, which turn by dragging up or to the right:
 * the one at the left, or the dial, tunes it, and the one at the right sets how loud it is. When
 * the tuning knob is let go between two stations, the needle settles on the nearer one. A tap
 * anywhere switches it off or on.
 */
export class Radio extends Knob {
  /** Where the needle is on the dial: 0 is on the first station, 1 on the second, and so on. */
  needle: number;
  private isTuning = false;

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

  override grab(id: number, point: Point): boolean {
    if (!super.grab(id, point)) return false;
    this.isTuning = point.x < RADIO.x + VOLUME_SIDE;
    return true;
  }

  override release(id: number): Turn {
    const turn = super.release(id);
    if (!this.isHeld) this.isTuning = false;
    return turn;
  }

  /** Settles the needle, unless it's being tuned. */
  step(seconds: number) {
    if (this.isTuning) return;
    const station = Math.round(this.needle);
    this.needle += (station - this.needle) * (1 - Math.exp(-7 * seconds));
    if (Math.abs(station - this.needle) < 0.002) this.needle = station;
  }

  protected override drag(by: number): Turn {
    if (!this.isTuning) return super.drag(by);
    const before = this.song;
    this.needle = Math.min(Math.max(this.needle + by / STATION_TRAVEL, 0), STATIONS.length - 1);
    return this.song === before ? null : "notch";
  }
}
