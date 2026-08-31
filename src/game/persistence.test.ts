import { afterEach, expect, it } from "vitest";
import { boundedTrack } from "./types";
import { gameFixture } from "@/test/fixtures";
import { clearGame, isValidGameState, loadGame, restoreLastCompleteTurn, saveGame } from "./persistence";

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
      happyEndingPayment: null,
      directPaymentAttempt: null,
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
      happyEndingPayment: null,
      directPaymentAttempt: null,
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

it("round-trips strict late-game state without dropping special-event data", () => {
  const game = gameFixture({
    phase: "direct-payment-roll",
    players: [
      { ...gameFixture().players[0]!, promises: 3, pendingSupportReroll: true, supportUsedRound: null },
      gameFixture().players[1]!,
    ],
    directPaymentAttempt: {
      playerId: "player-1",
      status: "reroll-available",
      blue: 6,
      red: 2,
      rerollUsed: false,
    },
  });

  saveGame(localStorage, game);

  expect(loadGame(localStorage)).toEqual(game);
});

it("rejects a partial direct-payment phase instead of trusting malformed event state", () => {
  const malformed = gameFixture({ phase: "direct-payment-roll", directPaymentAttempt: null });
  localStorage.setItem("riskander.game.v1", JSON.stringify({
    version: 1,
    savedAt: "2026-08-29T12:00:00.000Z",
    game: malformed,
  }));

  expect(loadGame(localStorage)).toBeNull();
});

it("rejects an awaiting direct-payment roll during confirmation without overwriting the save", () => {
  const malformed = gameFixture({
    phase: "direct-payment-confirmation",
    directPaymentAttempt: {
      playerId: "player-1",
      status: "awaiting-roll",
      blue: null,
      red: null,
      rerollUsed: false,
    },
  });
  const corruptSave = JSON.stringify({
    version: 1,
    savedAt: "2026-08-29T12:00:00.000Z",
    game: malformed,
  });
  localStorage.setItem("riskander.game.v1", corruptSave);

  expect(loadGame(localStorage)).toBeNull();
  expect(localStorage.getItem("riskander.game.v1")).toBe(corruptSave);
});

it("clears only the versioned RISKander save", () => {
  localStorage.setItem("riskander.game.v1", "saved");
  localStorage.setItem("unrelated", "keep");

  clearGame(localStorage);

  expect(localStorage.getItem("riskander.game.v1")).toBeNull();
  expect(localStorage.getItem("unrelated")).toBe("keep");
});
