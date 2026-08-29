import type { GameState, PlayerState } from "@/game/types";

export function activePlayer(overrides: Partial<PlayerState> = {}): PlayerState {
  return {
    id: "player-1",
    name: "Marta",
    roleId: "ventilation",
    creditLimit: 60,
    creditUsed: 0,
    invoiceTotal: 50_000,
    invoicePaid: 0,
    promises: 0,
    escaped: false,
    place: null,
    creditLocked: false,
    stopped: false,
    ...overrides,
  };
}

export function escapedPlayer(overrides: Partial<PlayerState> = {}): PlayerState {
  return activePlayer({
    escaped: true,
    place: 1,
    creditLocked: true,
    invoicePaid: 50_000,
    creditUsed: 0,
    ...overrides,
  });
}

export function gameFixture(overrides: Partial<GameState> = {}): GameState {
  return {
    id: "game-fixture",
    round: 1,
    activePlayerIndex: 0,
    players: [activePlayer(), activePlayer({ id: "player-2", name: "Joonas", roleId: "supplier" })],
    regions: [
      { id: "west", name: "Lääs", marketCondition: "invoice-14", contractorModifier: 1, trust: 50 },
      { id: "north", name: "Põhi", marketCondition: "prepay-50", contractorModifier: 0, trust: 50 },
      { id: "south", name: "Lõuna", marketCondition: "prepay-100", contractorModifier: -1, trust: 50 },
      { id: "east", name: "Ida", marketCondition: "invoice-14", contractorModifier: 0, trust: 50 },
    ],
    projects: [],
    sharedDebt: { suppliers: 20, state: 20 },
    phase: "turn-start",
    log: [],
    lastCompleteTurn: null,
    ...overrides,
  };
}

export function gameAtEvent(overrides: Partial<GameState> = {}): GameState {
  return gameFixture({ phase: "event", ...overrides });
}

export function criticalityFixture(overrides: Partial<GameState> = {}): GameState {
  return gameFixture({ phase: "criticality-roll", ...overrides });
}

export function paymentWindowFixture(overrides: Partial<GameState> = {}): GameState {
  return gameFixture({ phase: "payment-window", ...overrides });
}

export function escapeFixture(overrides: Partial<GameState> = {}): GameState {
  return gameFixture({
    players: [activePlayer({ invoicePaid: 50_000, creditUsed: 0 }), activePlayer({ id: "player-2", name: "Joonas" })],
    phase: "escaped",
    ...overrides,
  });
}

export function bankruptcyFixture(overrides: Partial<GameState> = {}): GameState {
  return gameFixture({ sharedDebt: { suppliers: 100, state: 82 }, phase: "bankruptcy", ...overrides });
}

export function stoppedContractorFixture(overrides: Partial<GameState> = {}): GameState {
  return gameFixture({
    players: [activePlayer({ creditUsed: 60, stopped: true }), activePlayer({ id: "player-2", name: "Joonas" })],
    phase: "event",
    ...overrides,
  });
}
