import { expect, test } from "vitest";
import { RADIO } from "../src/layout";
import loops from "../src/music.json";
import { Radio, STATIONS } from "../src/radio";

const { y } = RADIO;
/** On the volume knob, and on the tuning knob. */
const x = RADIO.x + 0.21;
const tuner = RADIO.x - 0.21;

test("a tap switches the radio off, and on again as loud as it was", () => {
  const radio = new Radio(0.4);
  const tap = () => {
    expect(radio.grab(1, { x, y })).toBe(true);
    return radio.release(1);
  };
  expect(tap()).toBe("off");
  expect(radio.volume).toBe(0);
  expect(tap()).toBe("on");
  expect(radio.volume).toBe(0.4);
});

test("dragging up is louder, and down is quieter until it's off", () => {
  const radio = new Radio(0.5);
  radio.grab(1, { x, y });
  radio.move(1, { x, y: y + 0.2 });
  expect(radio.volume).toBeGreaterThan(0.6);
  expect(radio.move(1, { x, y: y - 2 })).toBe("off");
  expect(radio.volume).toBe(0);
  expect(radio.move(1, { x, y })).toBe("on");
  expect(radio.release(1)).toBe(null);
  expect(radio.volume).toBe(1);
  expect(radio.song).toBe(STATIONS[0]);
});

test("a radio left off comes on at its usual volume, and ignores a touch beside it", () => {
  const radio = new Radio(0);
  expect(radio.grab(1, { x: x + 1, y })).toBe(false);
  radio.grab(1, { x, y });
  expect(radio.release(1)).toBe("on");
  expect(radio.volume).toBeGreaterThan(0.5);
});

/** Lets time pass, in seconds. */
const wait = (radio: Radio, seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) radio.step(1 / 60);
};

test.each([
  ["to the right", 1, 0],
  ["up", 0, 1],
])("dragging the tuning knob %s reaches every station in turn, and doesn't change the volume", (_, right, up) => {
  const radio = new Radio(0.5);
  const heard = new Set([radio.song]);
  radio.grab(1, { x: tuner, y });
  for (let by = 0; by < 1.4; by += 0.02) {
    radio.move(1, { x: tuner + by * right, y: y + by * up });
    heard.add(radio.song);
  }
  expect([...heard]).toEqual([...STATIONS]);
  expect(radio.volume).toBe(0.5);
  expect(radio.release(1)).toBe(null);
  expect(radio.volume).toBe(0.5);
});

test("between two stations there's only static, until it's let go and settles on one", () => {
  const radio = new Radio(0.5);
  radio.grab(1, { x: tuner, y });
  for (let by = 0; radio.needle < 0.48 && by < 1; by += 0.005) radio.move(1, { x: tuner + by, y });
  expect(radio.reception).toBeLessThan(0.3);
  const held = radio.needle;
  wait(radio, 1);
  expect(radio.needle).toBe(held);
  radio.release(1);
  wait(radio, 1.5);
  expect(radio.needle).toBe(Math.round(held));
  expect(radio.reception).toBe(1);
});

test("the radio starts where it was left, and every station has a recording", () => {
  expect(new Radio(0.5, "silent-night").song).toBe("silent-night");
  expect(Object.keys(loops).sort()).toEqual([...STATIONS].sort());
});
