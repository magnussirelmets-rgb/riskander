import { z } from "zod";
import { boundedTrack, type GameState } from "./types";

const STORAGE_KEY = "riskander.game.v1";

const boundedTrackSchema = z.number().finite().min(0).max(100).transform(boundedTrack);
const finiteNumberSchema = z.number().finite();
const gamePhaseSchema = z.enum([
  "turn-start",
  "move",
  "event",
  "criticality-roll",
  "payment-window",
  "happy-ending-roll",
  "happy-ending-payment",
  "direct-payment-roll",
  "direct-payment-confirmation",
  "turn-end",
  "escaped",
  "bankruptcy",
  "complete",
]);
const gameLogKindSchema = z.enum([
  "game-created",
  "turn-started",
  "moved",
  "project-opened",
  "risk-resolved",
  "payment-allocated",
  "promises-added",
  "return-rolled",
  "fresh-contractor",
  "happy-ending",
  "direct-payment",
  "former-partner-support",
  "player-escaped",
  "turn-ended",
  "rule-warning",
]);

const playerSchema = z.object({
  id: z.string(),
  name: z.string(),
  roleId: z.enum(["ventilation", "pipes", "automation", "supplier"]),
  creditLimit: boundedTrackSchema,
  creditUsed: boundedTrackSchema,
  invoiceTotal: finiteNumberSchema,
  invoicePaid: finiteNumberSchema,
  promises: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  escaped: z.boolean(),
  place: finiteNumberSchema.nullable(),
  creditLocked: z.boolean(),
  stopped: z.boolean(),
  pendingSupportReroll: z.boolean(),
  supportUsedRound: finiteNumberSchema.nullable(),
}).strict();

const regionSchema = z.object({
  id: z.enum(["west", "north", "south", "east"]),
  name: z.string(),
  marketCondition: z.enum(["invoice-14", "prepay-50", "prepay-100"]),
  contractorModifier: finiteNumberSchema,
  trust: boundedTrackSchema,
}).strict();

const projectSchema = z.object({
  id: z.string(),
  regionId: z.enum(["west", "north", "south", "east"]),
  name: z.string(),
  requiredRoleIds: z.array(z.enum(["ventilation", "pipes", "automation", "supplier"])),
  progress: boundedTrackSchema,
  paymentAvailable: finiteNumberSchema,
  active: z.boolean(),
  returnStatus: z.enum(["none", "failed", "returned"]),
  returnedContractorId: z.string().nullable(),
  freshContractorStatus: z.enum(["idle", "searching", "refused", "one-turn-only", "prepayment-required", "standard-terms"]),
  freshContractorEffectiveTotal: finiteNumberSchema.nullable(),
  happyEndingStatus: z.enum(["idle", "ready", "new-question", "approval-loop", "partial-payment", "complete"]),
}).strict();

const happyEndingPaymentSchema = z.object({
  projectId: z.string(),
  priorityPlayerId: z.string(),
  remainingAmount: finiteNumberSchema.nonnegative(),
  allocationsRemaining: z.union([z.literal(1), z.literal(2)]),
}).strict();

const dieValueSchema = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6)]);
const directPaymentAttemptSchema = z.object({
  playerId: z.string(),
  status: z.enum(["awaiting-roll", "reroll-available", "confirmation"]),
  blue: dieValueSchema.nullable(),
  red: dieValueSchema.nullable(),
  rerollUsed: z.boolean(),
}).strict();

const sharedDebtSchema = z.object({
  suppliers: boundedTrackSchema,
  state: boundedTrackSchema,
}).strict();

const logEntrySchema = z.object({
  kind: gameLogKindSchema,
  message: z.string(),
}).strict();

const turnSnapshotSchema = z.object({
  round: finiteNumberSchema,
  activePlayerIndex: finiteNumberSchema,
  players: z.array(playerSchema),
  regions: z.array(regionSchema),
  projects: z.array(projectSchema),
  sharedDebt: sharedDebtSchema,
  phase: gamePhaseSchema,
  log: z.array(logEntrySchema),
  happyEndingPayment: happyEndingPaymentSchema.nullable(),
  directPaymentAttempt: directPaymentAttemptSchema.nullable(),
}).strict().superRefine(validateSpecialEventState);

const gameStateSchema = z.object({
  id: z.string(),
  round: finiteNumberSchema,
  activePlayerIndex: finiteNumberSchema,
  players: z.array(playerSchema),
  regions: z.array(regionSchema),
  projects: z.array(projectSchema),
  sharedDebt: sharedDebtSchema,
  phase: gamePhaseSchema,
  log: z.array(logEntrySchema),
  lastCompleteTurn: turnSnapshotSchema.nullable(),
  happyEndingPayment: happyEndingPaymentSchema.nullable(),
  directPaymentAttempt: directPaymentAttemptSchema.nullable(),
}).strict().superRefine(validateSpecialEventState);

function validateSpecialEventState(state: {
  phase: string;
  players: Array<{ id: string; escaped: boolean }>;
  projects: Array<{ id: string; happyEndingStatus: string }>;
  happyEndingPayment: { projectId: string; priorityPlayerId: string } | null;
  directPaymentAttempt: {
    playerId: string;
    status: "awaiting-roll" | "reroll-available" | "confirmation";
    blue: number | null;
    red: number | null;
    rerollUsed: boolean;
  } | null;
}, context: z.RefinementCtx): void {
  const directRoll = state.phase === "direct-payment-roll";
  const directConfirmation = state.phase === "direct-payment-confirmation";
  const attempt = state.directPaymentAttempt;
  if ((directRoll || directConfirmation) && attempt === null) {
    context.addIssue({ code: "custom", path: ["directPaymentAttempt"], message: "Direct-payment phase requires a complete attempt." });
  }
  if (!directRoll && !directConfirmation && attempt !== null) {
    context.addIssue({ code: "custom", path: ["directPaymentAttempt"], message: "Direct-payment attempt must match its phase." });
  }
  if (attempt) {
    const player = state.players.find((candidate) => candidate.id === attempt.playerId && !candidate.escaped);
    if (!player) context.addIssue({ code: "custom", path: ["directPaymentAttempt", "playerId"], message: "Direct-payment player must remain in the system." });
    if (attempt.status === "awaiting-roll" && (attempt.blue !== null || attempt.red !== null || attempt.rerollUsed || !directRoll)) {
      context.addIssue({ code: "custom", path: ["directPaymentAttempt"], message: "Awaiting roll requires the direct-payment roll phase without dice or a used reroll." });
    }
    if (attempt.status === "reroll-available" && (attempt.blue === null || attempt.red === null || attempt.rerollUsed || !directRoll)) {
      context.addIssue({ code: "custom", path: ["directPaymentAttempt"], message: "Reroll state requires one established pair." });
    }
    if (attempt.status === "confirmation" && (attempt.blue !== 6 || attempt.red !== 6 || !directConfirmation)) {
      context.addIssue({ code: "custom", path: ["directPaymentAttempt"], message: "Confirmation requires a double six." });
    }
  }

  const happyPayment = state.happyEndingPayment;
  if ((state.phase === "happy-ending-payment") !== (happyPayment !== null)) {
    context.addIssue({ code: "custom", path: ["happyEndingPayment"], message: "Happy-ending payment must match its phase." });
  }
  if (happyPayment) {
    if (!state.projects.some((project) => project.id === happyPayment.projectId)) {
      context.addIssue({ code: "custom", path: ["happyEndingPayment", "projectId"], message: "Happy-ending project is missing." });
    }
    if (!state.players.some((player) => player.id === happyPayment.priorityPlayerId)) {
      context.addIssue({ code: "custom", path: ["happyEndingPayment", "priorityPlayerId"], message: "Happy-ending priority player is missing." });
    }
  }
  if (state.phase === "happy-ending-roll" && !state.projects.some((project) => project.happyEndingStatus === "ready")) {
    context.addIssue({ code: "custom", path: ["projects"], message: "Happy-ending roll requires a ready project." });
  }
}

const savedGameSchema = z.object({
  version: z.literal(1),
  savedAt: z.string().datetime({ offset: true }),
  game: gameStateSchema,
}).strict();

export function isValidGameState(value: unknown): value is GameState {
  return gameStateSchema.safeParse(value).success;
}

export function saveGame(storage: Storage, game: GameState): void {
  storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, savedAt: new Date().toISOString(), game }));
}

export function loadGame(storage: Storage): GameState | null {
  const savedGame = storage.getItem(STORAGE_KEY);
  if (savedGame === null) return null;

  try {
    const parsed = savedGameSchema.safeParse(JSON.parse(savedGame));
    return parsed.success ? parsed.data.game : null;
  } catch {
    return null;
  }
}

export function restoreLastCompleteTurn(game: GameState): GameState {
  if (game.lastCompleteTurn === null) return game;

  return { id: game.id, ...game.lastCompleteTurn, lastCompleteTurn: null };
}

export function clearGame(storage: Storage): void {
  storage.removeItem(STORAGE_KEY);
}
