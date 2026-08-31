import { REGIONS, ROLES } from "./content";
import {
  boundedTrack,
  type CreateGameInput,
  type GameState,
  type MarketCondition,
  type RandomSource,
  type RoleId,
} from "./types";

const MARKET_CONDITIONS: readonly MarketCondition[] = ["invoice-14", "prepay-50", "prepay-100"];
const BASE_CREDIT_LIMIT = 50;
const BASE_INVOICE_TOTAL = 50_000;

const systemRandom: RandomSource = {
  int(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  },
};

export function createGame(input: CreateGameInput, random: RandomSource = systemRandom): GameState {
  validateInput(input);

  return {
    id: "game-1",
    round: 1,
    activePlayerIndex: 0,
    players: input.playerNames.map((name, index) => {
      const role = findRole(input.roleIds[index]!);

      return {
        id: `player-${index + 1}`,
        name: name.trim(),
        roleId: role.id,
        creditLimit: boundedTrack(BASE_CREDIT_LIMIT + role.creditModifier),
        creditUsed: boundedTrack(0),
        invoiceTotal: BASE_INVOICE_TOTAL,
        invoicePaid: 0,
        promises: 0,
        escaped: false,
        place: null,
        creditLocked: false,
        stopped: false,
        pendingSupportReroll: false,
        supportUsedRound: null,
      };
    }),
    regions: REGIONS.map((region) => ({
      id: region.id,
      name: region.name,
      marketCondition: drawMarketCondition(random),
      contractorModifier: region.contractorModifier,
      trust: boundedTrack(region.startingTrust),
    })),
    projects: [],
    sharedDebt: { suppliers: boundedTrack(20), state: boundedTrack(20) },
    phase: "turn-start",
    log: [{ kind: "game-created", message: "RISKanderi mäng algas." }],
    lastCompleteTurn: null,
    happyEndingPayment: null,
    directPaymentAttempt: null,
  };
}

function validateInput(input: CreateGameInput): void {
  if (input.playerNames.length < 2 || input.playerNames.length > 4) {
    throw new Error("RISKander requires between 2 and 4 players.");
  }

  if (input.roleIds.length !== input.playerNames.length) {
    throw new Error("Each player needs one role.");
  }

  if (new Set(input.roleIds).size !== input.roleIds.length) {
    throw new Error("Each player must have a different role.");
  }

  if (input.playerNames.some((name) => name.trim().length === 0)) {
    throw new Error("Each player needs a name.");
  }

  input.roleIds.forEach(findRole);
}

function findRole(roleId: RoleId) {
  const role = ROLES.find((candidate) => candidate.id === roleId);

  if (!role) {
    throw new Error(`Unknown role: ${roleId}`);
  }

  return role;
}

function drawMarketCondition(random: RandomSource): MarketCondition {
  const index = random.int(0, MARKET_CONDITIONS.length - 1);

  if (!Number.isInteger(index) || index < 0 || index >= MARKET_CONDITIONS.length) {
    throw new Error("Random source returned an invalid market condition index.");
  }

  return MARKET_CONDITIONS[index]!;
}
