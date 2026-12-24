import { expect, test } from "vitest";
import { RADIO } from "../src/layout";
import { Radio } from "../src/radio";

const { x, y } = RADIO;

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
});

test("a radio left off comes on at its usual volume, and ignores a touch beside it", () => {
  const radio = new Radio(0);
  expect(radio.grab(1, { x: x + 1, y })).toBe(false);
  radio.grab(1, { x, y });
  expect(radio.release(1)).toBe("on");
  expect(radio.volume).toBeGreaterThan(0.5);
});
