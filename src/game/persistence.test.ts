import { afterEach, expect, it } from "vitest";
import { boundedTrack } from "./types";
import { gameFixture } from "@/test/fixtures";
import { isValidGameState, loadGame, restoreLastCompleteTurn, saveGame } from "./persistence";

afterEach(() => {
  localStorage.clear();
});

it("returns null without overwriting a corrupt save", () => {
  localStorage.setItem("riskander.game.v1", '{"players":"broken"}');

  expect(loadGame(localStorage)).toBeNull();
  expect(localStorage.getItem("riskander.game.v1")).toBe('{"players":"broken"}');
});

it("round-trips a game in a versioned envelope", () => {
  const game = gameFixture({
    lastCompleteTurn: {
      round: 2,
      activePlayerIndex: 1,
      players: gameFixture().players,
      regions: gameFixture().regions,
      projects: [],
      sharedDebt: { suppliers: boundedTrack(10), state: boundedTrack(5) },
      phase: "turn-start",
      log: [{ kind: "turn-ended", message: "Eelmine käik lõppes." }],
    },
  });

  saveGame(localStorage, game);

  expect(JSON.parse(localStorage.getItem("riskander.game.v1")!)).toMatchObject({
    version: 1,
    savedAt: expect.any(String),
    game,
  });
  expect(loadGame(localStorage)).toEqual(game);
});

it("exposes schema validation for persistence coordinators", () => {
  expect(isValidGameState(gameFixture())).toBe(true);
  expect(isValidGameState({ ...gameFixture(), phase: "invented" })).toBe(false);
});

it("rejects an out-of-bounds branded track without altering the save", () => {
  const invalidGame = {
    ...gameFixture(),
    sharedDebt: { suppliers: 101, state: 20 },
  };
  const corruptSave = JSON.stringify({ version: 1, savedAt: "2026-08-29T12:00:00.000Z", game: invalidGame });
  localStorage.setItem("riskander.game.v1", corruptSave);

  expect(loadGame(localStorage)).toBeNull();
  expect(localStorage.getItem("riskander.game.v1")).toBe(corruptSave);
});

it("restores exactly the existing last complete turn", () => {
  const game = gameFixture({
    round: 3,
    activePlayerIndex: 1,
    phase: "event",
    lastCompleteTurn: {
      round: 2,
      activePlayerIndex: 0,
      players: gameFixture().players,
      regions: gameFixture().regions,
      projects: [],
      sharedDebt: { suppliers: boundedTrack(10), state: boundedTrack(5) },
      phase: "turn-start",
      log: [{ kind: "turn-ended", message: "Eelmine käik lõppes." }],
    },
  });

  expect(restoreLastCompleteTurn(game)).toEqual({
    id: game.id,
    ...game.lastCompleteTurn,
    lastCompleteTurn: null,
  });
});

it("leaves a game with no complete turn unchanged", () => {
  const game = gameFixture();

  expect(restoreLastCompleteTurn(game)).toBe(game);
});
