import { expect, it } from "vitest";
import { activePlayer, criticalityFixture, escapedPlayer, gameAtEvent, gameFixture, paymentWindowFixture, stoppedContractorFixture } from "@/test/fixtures";
import { boundedTrack } from "./types";
import { allocateOnePayment, gameReducer, returnThreshold } from "./reducer";

it("pulls every active player into chaos when a new project opens", () => {
  const next = gameReducer(gameAtEvent(), { type: "OPEN_PROJECT", projectId: "glass-office" });

  expect(next.projects).toHaveLength(1);
  expect(next.players.filter((player) => !player.escaped).every((player) => player.creditUsed > 0)).toBe(true);
  expect(next.phase).toBe("criticality-roll");
});

it("pulls every non-escaped player into chaos regardless of a stale credit lock", () => {
  const fixture = gameAtEvent({
    players: [activePlayer({ creditLocked: true }), escapedPlayer({ id: "player-2" })],
  });
  const next = gameReducer(fixture, { type: "OPEN_PROJECT", projectId: "glass-office" });

  expect(next.players[0]!.creditUsed).toBe(10);
  expect(next.players[1]!.creditUsed).toBe(0);
});

it("lowers the return threshold as promises accumulate", () => {
  expect(returnThreshold(1)).toBe(6);
  expect(returnThreshold(2)).toBe(5);
  expect(returnThreshold(3)).toBe(4);
});

it("allocates one payment target per ordinary window", () => {
  const fixture = paymentWindowFixture();
  const next = allocateOnePayment(fixture, {
    kind: "player",
    playerId: fixture.players[0]!.id,
    amount: 12_000,
  });

  expect(next.players[0]!.invoicePaid).toBe(fixture.players[0]!.invoicePaid + 12_000);
  expect(next.phase).toBe("turn-end");
});

it("creates an opportunity payment pot in euros", () => {
  const fixture = criticalityFixture({
    projects: [{
      id: "glass-office",
      regionId: "west",
      name: "Klaasmaja",
      requiredRoleIds: ["ventilation"],
      progress: boundedTrack(0),
      paymentAvailable: 0,
      active: true,
      returnStatus: "none",
      returnedContractorId: null,
      freshContractorStatus: "idle",
      freshContractorEffectiveTotal: null,
      happyEndingStatus: "idle",
    }],
  });

  const next = gameReducer(fixture, { type: "ROLL_CRITICALITY", blue: 6, red: 1 });

  expect(next.projects[0]!.paymentAvailable).toBe(20_000);
  expect(next.phase).toBe("payment-window");
});

it("escapes after the final ordinary payment restores invoice and credit", () => {
  const fixture = paymentWindowFixture({
    players: [
      activePlayer({ invoicePaid: 49_000, creditUsed: boundedTrack(1) }),
      activePlayer({ id: "player-2" }),
    ],
  });
  const paid = gameReducer(fixture, {
    type: "ALLOCATE_PAYMENT",
    target: { kind: "player", playerId: "player-1", amount: 1_000 },
  });
  const next = gameReducer(paid, { type: "ESCAPE_PLAYER", playerId: "player-1" });

  expect(paid.phase).toBe("turn-end");
  expect(next.players[0]).toMatchObject({ escaped: true, place: 1, creditLocked: true });
  expect(next.phase).toBe("turn-end");
});

it("completes when the final player escapes at turn end", () => {
  const fixture = gameFixture({
    players: [
      activePlayer({ invoicePaid: 50_000, creditUsed: boundedTrack(0) }),
      escapedPlayer({ id: "player-2", place: 1 }),
    ],
    phase: "turn-end",
  });
  const next = gameReducer(fixture, { type: "ESCAPE_PLAYER", playerId: "player-1" });

  expect(next.players[0]).toMatchObject({ escaped: true, place: 2, creditLocked: true });
  expect(next.phase).toBe("complete");
});

it("leaves game data intact and appends one warning for an illegal action", () => {
  const fixture = gameFixture();
  const next = gameReducer(fixture, { type: "OPEN_PROJECT", projectId: "glass-office" });

  expect({ ...next, log: fixture.log }).toEqual(fixture);
  expect(next.log).toEqual([{ kind: "rule-warning", message: expect.any(String) }]);
});

it("clamps risk effects before creating bounded tracks", () => {
  const fixture = criticalityFixture({
    players: [activePlayer({ creditUsed: boundedTrack(95) }), activePlayer({ id: "player-2", creditUsed: boundedTrack(95) })],
    projects: [{
      id: "glass-office",
      regionId: "west",
      name: "Klaasmaja",
      requiredRoleIds: ["ventilation"],
      progress: boundedTrack(95),
      paymentAvailable: 0,
      active: true,
      returnStatus: "none",
      returnedContractorId: null,
      freshContractorStatus: "idle",
      freshContractorEffectiveTotal: null,
      happyEndingStatus: "idle",
    }],
    sharedDebt: { suppliers: boundedTrack(95), state: boundedTrack(95) },
  });
  const next = gameReducer(fixture, { type: "ROLL_CRITICALITY", blue: 2, red: 5 });

  expect(next.players.every((player) => player.creditUsed === 100)).toBe(true);
  expect(next.sharedDebt).toEqual({ suppliers: 100, state: 100 });
  expect(next.phase).toBe("bankruptcy");
});

it("cannot escape before the full invoice is paid", () => {
  const fixture = gameFixture({
    players: [activePlayer({ invoicePaid: 49_999, creditUsed: boundedTrack(0) }), activePlayer({ id: "player-2" })],
    phase: "turn-end",
  });
  const next = gameReducer(fixture, { type: "ESCAPE_PLAYER", playerId: "player-1" });

  expect(next.players[0]!.escaped).toBe(false);
  expect(next.log.at(-1)?.kind).toBe("rule-warning");
});

it("cannot escape before credit is restored", () => {
  const fixture = gameFixture({
    players: [activePlayer({ invoicePaid: 50_000, creditUsed: boundedTrack(1) }), activePlayer({ id: "player-2" })],
    phase: "turn-end",
  });
  const next = gameReducer(fixture, { type: "ESCAPE_PLAYER", playerId: "player-1" });

  expect(next.players[0]!.escaped).toBe(false);
  expect(next.log.at(-1)?.kind).toBe("rule-warning");
});

it("gives promises to a stopped player and restores work on a qualifying return roll", () => {
  const fixture = stoppedContractorFixture();
  const promised = gameReducer(fixture, { type: "ADD_PROMISES", playerId: "player-1", count: 2 });
  const next = gameReducer(promised, { type: "ROLL_RETURN", playerId: "player-1", die: 5 });

  expect(next.players[0]).toMatchObject({ promises: 2, stopped: false, creditUsed: 70 });
  expect(next.phase).toBe("happy-ending-roll");
});

it("restores the state captured at the start of a turn", () => {
  const fixture = gameFixture();
  const started = gameReducer(fixture, { type: "START_TURN" });
  const moved = gameReducer(started, { type: "MOVE", spaces: 3 });
  const next = gameReducer(moved, { type: "UNDO_TURN" });

  expect(next.phase).toBe("turn-start");
  expect(next.activePlayerIndex).toBe(fixture.activePlayerIndex);
  expect(next.lastCompleteTurn).toBeNull();
});
