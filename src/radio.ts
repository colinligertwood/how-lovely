import { Knob } from "./knob";
import { RADIO } from "./layout";

/** How loud it is at first, from 0 to 1. */
export const USUAL_VOLUME = 0.7;

/** The radio that the music comes from. A touch anywhere on it turns its knob. */
export class Radio extends Knob {
  constructor(volume = USUAL_VOLUME) {
    super(volume, USUAL_VOLUME, ({ x, y }) => Math.abs(x - RADIO.x) <= RADIO.width / 2 + 0.08 && Math.abs(y - RADIO.y) <= RADIO.height / 2 + 0.08);
  }

  /** How loud the music is, from 0 to 1. */
  get volume(): number {
    return this.level;
  }
}
