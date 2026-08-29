import { expect, it } from "vitest";
import { createGame } from "./create-game";
import type { CreateGameInput } from "./types";

const fixed = { int: () => 0 };

it("creates four deterministic region states and two active players", () => {
  const game = createGame(
    { playerNames: ["Marta", "Joonas"], roleIds: ["ventilation", "supplier"] },
    fixed,
  );

  expect(game.players).toHaveLength(2);
  expect(game.regions.map((region) => region.id)).toEqual(["west", "north", "south", "east"]);
  expect(game.regions.every((region) => region.marketCondition === "invoice-14")).toBe(true);
  expect(game.phase).toBe("turn-start");
  expect(game.sharedDebt).toEqual({ suppliers: 20, state: 20 });
});

const invalidInputs: { input: CreateGameInput; message: string }[] = [
  {
    input: { playerNames: ["Marta"], roleIds: ["ventilation"] },
    message: "RISKander requires between 2 and 4 players.",
  },
  {
    input: {
      playerNames: ["Marta", "Joonas", "Liis", "Karl", "Anu"],
      roleIds: ["ventilation", "pipes", "automation", "supplier", "ventilation"],
    },
    message: "RISKander requires between 2 and 4 players.",
  },
  {
    input: { playerNames: ["Marta", "Joonas"], roleIds: ["ventilation", "ventilation"] },
    message: "Each player must have a different role.",
  },
  {
    input: { playerNames: ["Marta", "   "], roleIds: ["ventilation", "supplier"] },
    message: "Each player needs a name.",
  },
];

it.each(invalidInputs)("rejects invalid setup: $message", ({ input, message }) => {
  expect(() => createGame(input, fixed)).toThrow(message);
});
