import { describe, expect, test } from "vitest";
import { daylight, inTheSky } from "../src/daylight";
import { DIMMER, LEAST_HEIGHT, clockPlace } from "../src/layout";
import { Room } from "../src/room";

const { x, y, face } = clockPlace(LEAST_HEIGHT);
/** A point on the clock's face at an angle, in hours on its dial. */
const at = (hour: number) => ({ x: x + Math.sin((hour * Math.PI) / 6) * face * 0.7, y: y + Math.cos((hour * Math.PI) / 6) * face * 0.7 });

function roomAt(hours: number) {
  const room = new Room(hours);
  room.fit(LEAST_HEIGHT);
  return room;
}

/** Drags the hands round from one place on the dial to another, a little at a time. */
function drag(room: Room, from: number, to: number) {
  expect(room.grab(1, at(from))).toBe(true);
  for (let i = 1; i <= 60; i++) room.move(1, at(from + ((to - from) * i) / 60));
  room.release(1);
}

describe("the clock", () => {
  test.each([
    [9, 9, 11, 11],
    [9, 9, 15, 15],
    [15, 3, 1, 13],
    [22, 10, 14, 2],
    [1, 1, -2, 22],
    [6, 6, 30, 6],
  ])("at %d, dragged from %d to %d, says %d", (hours, from, to, expected) => {
    const room = roomAt(hours);
    drag(room, from, to);
    expect(room.hours).toBeCloseTo(expected, 5);
  });

  test("keeps time", () => {
    const room = roomAt(23.5);
    for (let i = 0; i < 3600; i++) room.step(1);
    expect(room.hours).toBeCloseTo(0.5, 3);
  });

  test("catches up after a long sleep", () => {
    const room = roomAt(22);
    room.step(51 * 3600);
    expect(room.hours).toBeCloseTo(1, 5);
    room.step(-3 * 3600);
    expect(room.hours).toBeCloseTo(22, 5);
  });

  test("ignores a touch that isn't on it, and a second finger", () => {
    const room = roomAt(9);
    expect(room.grab(1, { x: 0, y: 3 })).toBe(false);
    expect(room.grab(1, at(9))).toBe(true);
    expect(room.grab(2, at(3))).toBe(false);
    room.move(2, at(6));
    expect(room.hours).toBe(9);
  });
});

describe("the dimmer", () => {
  const settle = (room: Room) => {
    for (let i = 0; i < 60; i++) room.step(1 / 60);
  };
  const tap = ({ dimmer }: Room) => {
    expect(dimmer.grab(1, DIMMER)).toBe(true);
    return dimmer.release(1);
  };

  test("switches the lamp on and off with a tap", () => {
    const room = roomAt(20);
    expect(room.dimmer.grab(1, { x: 0, y: 3 })).toBe(false);
    expect(tap(room)).toBe("on");
    settle(room);
    expect(room.lamp).toBeCloseTo(0.7, 2);
    expect(tap(room)).toBe("off");
    settle(room);
    expect(room.lamp).toBeLessThan(0.05);
  });

  test("sets how bright the lamp is, and a tap brings that back", () => {
    const room = roomAt(20);
    room.dimmer.grab(1, DIMMER);
    room.dimmer.move(1, { x: DIMMER.x, y: DIMMER.y + 0.27 });
    room.dimmer.release(1);
    settle(room);
    expect(room.lamp).toBeCloseTo(0.3, 2);
    tap(room);
    tap(room);
    expect(room.dimmer.level).toBeCloseTo(0.3, 5);
  });
});

describe("the daylight", () => {
  test("is brightest in the middle of the day, and dark at night", () => {
    expect(daylight(12).dark).toBe(0);
    expect(daylight(12).room).toEqual([1, 1, 1]);
    for (const hour of [0, 3, 21, 23.99]) expect(daylight(hour).dark).toBe(1);
  });

  test("never jumps", () => {
    const parts = (hours: number) => {
      const { sky, high, snow, room, dark } = daylight(hours % 24);
      return [...sky, ...high, ...snow, ...room, dark];
    };
    for (let minute = 0; minute < 24 * 60; minute++) {
      const next = parts((minute + 1) / 60);
      parts(minute / 60).forEach((value, i) => expect(Math.abs(next[i]! - value)).toBeLessThan(0.02));
    }
  });

  test("has the sun by day and the moon by night", () => {
    expect(inTheSky(12).body).toBe("sun");
    expect(inTheSky(12).across).toBeCloseTo(0.5, 5);
    expect(inTheSky(0).body).toBe("moon");
    expect(inTheSky(0).across).toBeCloseTo(0.5, 5);
  });
});
