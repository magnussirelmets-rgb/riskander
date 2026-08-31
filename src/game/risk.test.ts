import { expect, it } from "vitest";
import { resolveRiskRoll } from "./risk";

it.each([
  [5, 2, "opportunity"],
  [3, 3, "condition"],
  [2, 5, "risk"],
  [6, 6, "happy-ending"],
  [1, 1, "restart"],
] as const)("maps blue %i and red %i to %s", (blue, red, kind) => {
  expect(resolveRiskRoll(blue, red).kind).toBe(kind);
});

it("adds a full €20,000 payment pot for an opportunity roll", () => {
  expect(resolveRiskRoll(6, 1).effects.paymentDelta).toBe(20_000);
});
