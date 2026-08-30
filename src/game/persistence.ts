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
}).strict();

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
}).strict();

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
