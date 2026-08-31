export type RegionId = "west" | "north" | "south" | "east";

export type RoleId = "ventilation" | "pipes" | "automation" | "supplier";

export type GamePhase =
  | "turn-start"
  | "move"
  | "event"
  | "criticality-roll"
  | "payment-window"
  | "happy-ending-roll"
  | "happy-ending-payment"
  | "direct-payment-roll"
  | "direct-payment-confirmation"
  | "turn-end"
  | "escaped"
  | "bankruptcy"
  | "complete";

export type MarketCondition = "invoice-14" | "prepay-50" | "prepay-100";

declare const boundedTrackBrand: unique symbol;

/** A game track that has been validated as a finite number from 0 through 100. */
export type BoundedTrack = number & { readonly [boundedTrackBrand]: "BoundedTrack" };

export function boundedTrack(value: number): BoundedTrack {
  if (!Number.isFinite(value) || value < 0 || value > 100) {
    throw new RangeError("Bounded tracks must be finite numbers from 0 through 100.");
  }

  return value as BoundedTrack;
}

export type PlayerState = {
  readonly id: string;
  name: string;
  roleId: RoleId;
  creditLimit: BoundedTrack;
  creditUsed: BoundedTrack;
  invoiceTotal: number;
  invoicePaid: number;
  promises: 0 | 1 | 2 | 3;
  escaped: boolean;
  place: number | null;
  creditLocked: boolean;
  stopped: boolean;
  pendingSupportReroll: boolean;
  supportUsedRound: number | null;
};

export type RegionState = {
  readonly id: RegionId;
  name: string;
  marketCondition: MarketCondition;
  contractorModifier: number;
  trust: BoundedTrack;
};

export type ProjectState = {
  readonly id: string;
  readonly regionId: RegionId;
  name: string;
  requiredRoleIds: RoleId[];
  progress: BoundedTrack;
  paymentAvailable: number;
  active: boolean;
  returnStatus: "none" | "failed" | "returned";
  returnedContractorId: string | null;
  freshContractorStatus:
    | "idle"
    | "searching"
    | "refused"
    | "one-turn-only"
    | "prepayment-required"
    | "standard-terms";
  freshContractorEffectiveTotal: number | null;
  happyEndingStatus: "idle" | "ready" | "new-question" | "approval-loop" | "partial-payment" | "complete";
};

export type HappyEndingPayment = {
  readonly projectId: string;
  readonly priorityPlayerId: string;
  remainingAmount: number;
  allocationsRemaining: 1 | 2;
};

export type DirectPaymentAttempt = {
  readonly playerId: string;
  status: "awaiting-roll" | "reroll-available" | "confirmation";
  blue: 1 | 2 | 3 | 4 | 5 | 6 | null;
  red: 1 | 2 | 3 | 4 | 5 | 6 | null;
  rerollUsed: boolean;
};

export type SharedDebt = {
  suppliers: BoundedTrack;
  state: BoundedTrack;
};

export type GameLogKind =
  | "game-created"
  | "turn-started"
  | "moved"
  | "project-opened"
  | "risk-resolved"
  | "payment-allocated"
  | "promises-added"
  | "return-rolled"
  | "fresh-contractor"
  | "happy-ending"
  | "direct-payment"
  | "former-partner-support"
  | "player-escaped"
  | "turn-ended"
  | "rule-warning";

export type GameLogEntry = {
  readonly kind: GameLogKind;
  readonly message: string;
};

export type TurnSnapshot = {
  readonly round: number;
  readonly activePlayerIndex: number;
  readonly players: PlayerState[];
  readonly regions: RegionState[];
  readonly projects: ProjectState[];
  readonly sharedDebt: SharedDebt;
  readonly phase: GamePhase;
  readonly log: GameLogEntry[];
  readonly happyEndingPayment: HappyEndingPayment | null;
  readonly directPaymentAttempt: DirectPaymentAttempt | null;
};

export type GameState = {
  readonly id: string;
  round: number;
  activePlayerIndex: number;
  players: PlayerState[];
  regions: RegionState[];
  projects: ProjectState[];
  sharedDebt: SharedDebt;
  phase: GamePhase;
  log: GameLogEntry[];
  lastCompleteTurn: TurnSnapshot | null;
  happyEndingPayment: HappyEndingPayment | null;
  directPaymentAttempt: DirectPaymentAttempt | null;
};

export type CreateGameInput = {
  playerNames: string[];
  roleIds: RoleId[];
};

export type RandomSource = {
  int(min: number, max: number): number;
};

export type PaymentTarget =
  | { kind: "player"; playerId: string; amount: number }
  | { kind: "project"; projectId: string; amount: number };
