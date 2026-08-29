import { expect, it } from "vitest";
import { boundedTrack } from "./types";

it.each([0, 100])("accepts %i as a bounded track", (value) => {
  expect(boundedTrack(value)).toBe(value);
});

it.each([-1, 101, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
  "rejects %s as an out-of-range bounded track",
  (value) => {
    expect(() => boundedTrack(value)).toThrow("Bounded tracks must be finite numbers from 0 through 100.");
  },
);
