/** Red, green, and blue, each from 0 to 1. */
export type Rgb = [number, number, number];

export interface Daylight {
  /** The sky at the horizon, and high up. */
  sky: Rgb;
  high: Rgb;
  snow: Rgb;
  /** What comes in through the window: the color that everything in the room is seen in. */
  room: Rgb;
  /** From 0 in the middle of the day to 1 at night. */
  dark: number;
}

const rgb = (color: number): Rgb => [(color >> 16) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255];

/** The light of a day in December, at each hour where it changes: the sky low and high, the snow, and the room. */
const DAY: [hour: number, sky: number, high: number, snow: number, room: number, dark: number][] = [
  [0, 0x1f2f5c, 0x0d1735, 0x2c3866, 0x42486a, 1],
  [6.4, 0x2b3c6c, 0x111c40, 0x323f70, 0x454b6e, 1],
  [7.3, 0x9a7796, 0x3f4a80, 0x8a86ad, 0x85799a, 0.65],
  [7.9, 0xf6bd8e, 0x8b93bd, 0xe6c6c6, 0xd9b3a0, 0.3],
  [8.8, 0xe6e2dc, 0x9cc0e4, 0xf6f6fa, 0xf6efe6, 0.05],
  [10, 0xcfe2f0, 0x7fb0de, 0xffffff, 0xffffff, 0],
  [14.3, 0xcfe2f0, 0x7fb0de, 0xffffff, 0xffffff, 0],
  [15.4, 0xf0dcc4, 0x9db6d6, 0xfaf0ea, 0xfbeedb, 0.05],
  [16.1, 0xf6a56c, 0x8f86b0, 0xe8bfc0, 0xdca98c, 0.3],
  [16.8, 0xb8697e, 0x454a85, 0x8f85b0, 0x86738f, 0.65],
  [17.6, 0x3d4678, 0x1a2652, 0x46528a, 0x50547a, 0.95],
  [18.6, 0x26366a, 0x101b3e, 0x323f70, 0x454b6e, 1],
  [24, 0x1f2f5c, 0x0d1735, 0x2c3866, 0x42486a, 1],
];

/** The light at a time of day, in hours from midnight. */
export function daylight(hours: number): Daylight {
  const after = Math.max(DAY.findIndex(([hour]) => hour > hours), 1);
  const [from, to] = [DAY[after - 1]!, DAY[after]!];
  const t = (hours - from[0]) / (to[0] - from[0]);
  const between = (a: number, b: number) => mixed(rgb(a), rgb(b), t);
  return {
    sky: between(from[1], to[1]),
    high: between(from[2], to[2]),
    snow: between(from[3], to[3]),
    room: between(from[4], to[4]),
    dark: from[5] + (to[5] - from[5]) * t,
  };
}

export function mixed(a: Rgb, b: Rgb, t: number): Rgb {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/** What crosses the window at a time of day, and how far across it is, from 0 to 1. */
export function inTheSky(hours: number): { body: "sun" | "moon"; across: number } {
  const [rise, set] = [7.6, 16.4];
  if (hours >= rise && hours < set) return { body: "sun", across: (hours - rise) / (set - rise) };
  return { body: "moon", across: ((hours - set + 24) % 24) / (24 - set + rise) };
}
