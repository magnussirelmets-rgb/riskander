import { describe, expect, it } from "vitest";
import { activePlayer, escapedPlayer, gameAtEvent, gameFixture, stoppedContractorFixture } from "@/test/fixtures";
import { boundedTrack } from "./types";
import {
  gameReducer,
  isDirectPaymentEligible,
  resolveFreshContractor,
} from "./reducer";

describe("Fresh Contractor™", () => {
  it("keeps the old contractor unpaid and in the system while search starts", () => {
    const base = stoppedContractorFixture();
    const fixture = stoppedContractorFixture({ projects: [{ ...base.projects[0]!, returnStatus: "failed" }] });
    const oldContractor = fixture.players[0];

    const next = gameReducer(fixture, {
      type: "TRIGGER_FRESH_CONTRACTOR",
      projectId: "glass-office",
    });

    expect(next.players[0]).toEqual(oldContractor);
    expect(next.players[0]).toMatchObject({ escaped: false, invoicePaid: 0 });
    expect(next.projects[0]?.freshContractorStatus).toBe("searching");
  });

  it.each([
    [1, -1, 30, "refused", 0],
    [3, 0, 50, "one-turn-only", 3],
    [4, 1, 50, "prepayment-required", 5],
    [5, 1, 80, "standard-terms", 7],
  ] as const)(
    "maps die %i, region %i and trust %i to %s",
    (die, contractorModifier, trust, outcome, effectiveTotal) => {
      expect(resolveFreshContractor(die, contractorModifier, boundedTrack(trust))).toEqual({
        outcome,
        effectiveTotal,
        trustModifier: trust >= 70 ? 1 : trust < 40 ? -1 : 0,
      });
    },
  );

  it("stores the resolved contractor terms on the searched project", () => {
    const base = stoppedContractorFixture();
    const searching = gameReducer(stoppedContractorFixture({ projects: [{ ...base.projects[0]!, returnStatus: "failed" }] }), {
      type: "TRIGGER_FRESH_CONTRACTOR",
      projectId: "glass-office",
    });
    const next = gameReducer(searching, {
      type: "RESOLVE_FRESH_CONTRACTOR",
      projectId: "glass-office",
      die: 4,
    });

    expect(next.projects[0]).toMatchObject({
      freshContractorStatus: "prepayment-required",
      freshContractorEffectiveTotal: 5,
    });
    expect(next.phase).toBe("turn-end");
  });
});

describe("happy ending", () => {
  it("opens a represented happy-ending roll after a successful return", () => {
    const fixture = stoppedContractorFixture({
      players: [
        activePlayer({ stopped: true, promises: 3, creditUsed: boundedTrack(60) }),
        activePlayer({ id: "player-2", name: "Joonas", roleId: "supplier" }),
      ],
    });

    const next = gameReducer(fixture, { type: "ROLL_RETURN", playerId: "player-1", die: 4 });

    expect(next.phase).toBe("happy-ending-roll");
    expect(next.projects[0]).toMatchObject({
      returnStatus: "returned",
      returnedContractorId: "player-1",
      happyEndingStatus: "ready",
    });
  });

  it("a six completes the project and creates a two-allocation pot with contractor priority", () => {
    const returned = gameReducer(
      stoppedContractorFixture({
        players: [
          activePlayer({ stopped: true, promises: 3, creditUsed: boundedTrack(60) }),
          activePlayer({ id: "player-2", name: "Joonas", roleId: "supplier" }),
        ],
      }),
      { type: "ROLL_RETURN", playerId: "player-1", die: 6 },
    );
    const next = gameReducer(returned, {
      type: "ROLL_HAPPY_ENDING",
      projectId: "glass-office",
      die: 6,
    });

    expect(next.phase).toBe("happy-ending-payment");
    expect(next.projects[0]).toMatchObject({ active: false, progress: 100, happyEndingStatus: "complete" });
    expect(next.happyEndingPayment).toEqual({
      projectId: "glass-office",
      priorityPlayerId: "player-1",
      remainingAmount: 20_000,
      allocationsRemaining: 2,
    });
  });

  it("enforces first priority, clamps invoice/pot, and closes after two allocations", () => {
    const fixture = gameFixture({
      phase: "happy-ending-payment",
      players: [
        activePlayer({ invoiceTotal: 50_000, invoicePaid: 45_000, creditUsed: boundedTrack(5) }),
        activePlayer({ id: "player-2", name: "Joonas", roleId: "supplier" }),
      ],
      happyEndingPayment: {
        projectId: "glass-office",
        priorityPlayerId: "player-1",
        remainingAmount: 20_000,
        allocationsRemaining: 2,
      },
    });
    const rejected = gameReducer(fixture, {
      type: "ALLOCATE_HAPPY_ENDING",
      playerId: "player-2",
      amount: 10_000,
    });
    expect(rejected.players[1]?.invoicePaid).toBe(0);
    expect(rejected.log.at(-1)?.kind).toBe("rule-warning");

    const first = gameReducer(fixture, {
      type: "ALLOCATE_HAPPY_ENDING",
      playerId: "player-1",
      amount: 10_000,
    });
    expect(first.players[0]).toMatchObject({ invoicePaid: 50_000, creditUsed: 0 });
    expect(first.happyEndingPayment).toMatchObject({ remainingAmount: 15_000, allocationsRemaining: 1 });

    const second = gameReducer(first, {
      type: "ALLOCATE_HAPPY_ENDING",
      playerId: "player-2",
      amount: 99_000,
    });
    expect(second.players[1]?.invoicePaid).toBe(15_000);
    expect(second.happyEndingPayment).toBeNull();
    expect(second.phase).toBe("turn-end");
  });
});

describe("three-party direct payment", () => {
  it("becomes eligible only above 75 percent debt or from round eight", () => {
    expect(isDirectPaymentEligible(gameFixture({ sharedDebt: { suppliers: boundedTrack(75), state: boundedTrack(75) }, round: 7 }))).toBe(false);
    expect(isDirectPaymentEligible(gameFixture({ sharedDebt: { suppliers: boundedTrack(76), state: boundedTrack(20) }, round: 7 }))).toBe(true);
    expect(isDirectPaymentEligible(gameFixture({ sharedDebt: { suppliers: boundedTrack(20), state: boundedTrack(20) }, round: 8 }))).toBe(true);
  });

  it("double six opens confirmation and confirmation pays only the remaining invoice", () => {
    const started = gameReducer(gameAtEvent({ round: 8, players: [activePlayer({ invoicePaid: 10_000 }), activePlayer({ id: "player-2" })] }), {
      type: "START_DIRECT_PAYMENT",
      playerId: "player-1",
    });
    const rolled = gameReducer(started, { type: "ROLL_DIRECT_PAYMENT", blue: 6, red: 6 });
    const confirmed = gameReducer(rolled, { type: "CONFIRM_DIRECT_PAYMENT" });

    expect(rolled.phase).toBe("direct-payment-confirmation");
    expect(confirmed.players[0]).toMatchObject({ invoicePaid: 50_000, creditUsed: 0, escaped: false });
    expect(confirmed.phase).toBe("turn-end");
  });

  it("allows exactly one single-die reroll for exactly three promises and consumes the benefit", () => {
    const started = gameReducer(gameAtEvent({
      round: 8,
      players: [activePlayer({ promises: 3 }), activePlayer({ id: "player-2" })],
    }), { type: "START_DIRECT_PAYMENT", playerId: "player-1" });
    const failed = gameReducer(started, { type: "ROLL_DIRECT_PAYMENT", blue: 6, red: 2 });
    expect(failed.directPaymentAttempt).toMatchObject({ status: "reroll-available", rerollUsed: false });

    const rerolled = gameReducer(failed, { type: "REROLL_DIRECT_PAYMENT", die: "red", value: 6 });
    expect(rerolled.players[0]?.promises).toBe(0);
    expect(rerolled.directPaymentAttempt).toMatchObject({ status: "confirmation", rerollUsed: true, blue: 6, red: 6 });

    const repeated = gameReducer(rerolled, { type: "REROLL_DIRECT_PAYMENT", die: "blue", value: 6 });
    expect(repeated.log.at(-1)?.kind).toBe("rule-warning");
  });

  it("a failed attempt without a reroll leaves the invoice untouched and produces Uus küsimus", () => {
    const fixture = gameAtEvent({ round: 8 });
    const started = gameReducer(fixture, { type: "START_DIRECT_PAYMENT", playerId: "player-1" });
    const next = gameReducer(started, { type: "ROLL_DIRECT_PAYMENT", blue: 5, red: 6 });

    expect(next.players[0]?.invoicePaid).toBe(0);
    expect(next.phase).toBe("event");
    expect(next.log.at(-1)?.message).toMatch(/Uus küsimus/i);
  });
});

describe("escaped-player support", () => {
  it("is limited to once per round and changes no escaped-player finances", () => {
    const supporter = escapedPlayer({ id: "player-1", supportUsedRound: null });
    const target = activePlayer({ id: "player-2", name: "Joonas", creditUsed: boundedTrack(20) });
    const fixture = gameFixture({ players: [supporter, target], activePlayerIndex: 1, round: 4 });

    const supported = gameReducer(fixture, {
      type: "GRANT_SUPPORT_REROLL",
      supporterId: "player-1",
      targetPlayerId: "player-2",
    });
    expect(supported.players[0]).toMatchObject({
      invoicePaid: supporter.invoicePaid,
      creditUsed: supporter.creditUsed,
      supportUsedRound: 4,
    });
    expect(supported.players[1]?.pendingSupportReroll).toBe(true);

    const repeated = gameReducer(supported, {
      type: "GRANT_SUPPORT_TRUST",
      supporterId: "player-1",
      regionId: "west",
    });
    expect(repeated.regions[0]?.trust).toBe(fixture.regions[0]?.trust);
    expect(repeated.log.at(-1)?.kind).toBe("rule-warning");
  });

  it("rejects support after the game has entered a terminal phase", () => {
    const supporter = escapedPlayer({ id: "player-1", supportUsedRound: null });
    const target = activePlayer({ id: "player-2", name: "Joonas" });
    const fixture = gameFixture({ players: [supporter, target], phase: "bankruptcy" });

    const next = gameReducer(fixture, {
      type: "GRANT_SUPPORT_REROLL",
      supporterId: "player-1",
      targetPlayerId: "player-2",
    });

    expect(next.players[1]?.pendingSupportReroll).toBe(false);
    expect(next.log.at(-1)?.kind).toBe("rule-warning");
  });
});
