import { PROJECTS } from "./content";
import { resolveRiskRoll, type DieValue } from "./risk";
import { boundedTrack, type BoundedTrack, type GameLogKind, type GameState, type PaymentTarget, type TurnSnapshot } from "./types";

export type GameAction =
  | { type: "START_TURN" }
  | { type: "MOVE"; spaces: number }
  | { type: "OPEN_PROJECT"; projectId: string }
  | { type: "ROLL_CRITICALITY"; blue: DieValue; red: DieValue }
  | { type: "ALLOCATE_PAYMENT"; target: PaymentTarget }
  | { type: "ADD_PROMISES"; playerId: string; count: 1 | 2 | 3 }
  | { type: "ROLL_RETURN"; playerId: string; die: DieValue }
  | { type: "TRIGGER_FRESH_CONTRACTOR"; projectId: string }
  | { type: "RESOLVE_FRESH_CONTRACTOR"; projectId: string; die: DieValue }
  | { type: "ROLL_HAPPY_ENDING"; projectId: string; die: DieValue }
  | { type: "ALLOCATE_HAPPY_ENDING"; playerId: string; amount: number }
  | { type: "START_DIRECT_PAYMENT"; playerId: string }
  | { type: "ROLL_DIRECT_PAYMENT"; blue: DieValue; red: DieValue }
  | { type: "REROLL_DIRECT_PAYMENT"; die: "blue" | "red"; value: DieValue }
  | { type: "CONFIRM_DIRECT_PAYMENT" }
  | { type: "GRANT_SUPPORT_REROLL"; supporterId: string; targetPlayerId: string }
  | { type: "GRANT_SUPPORT_TRUST"; supporterId: string; regionId: GameState["regions"][number]["id"] }
  | { type: "ESCAPE_PLAYER"; playerId: string }
  | { type: "END_TURN" }
  | { type: "UNDO_TURN" };

const CHAOS_CREDIT_COST = 10;
const RETURN_CREDIT_COST = 10;
const HAPPY_ENDING_POT = 20_000;

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case "START_TURN":
      return state.phase === "turn-start"
        ? update(state, { phase: "move", lastCompleteTurn: takeSnapshot(state), log: log(state, "turn-started", "Käik algas.") })
        : warning(state, "Alusta käiku saab kasutada ainult käigu alguses.");
    case "MOVE":
      return state.phase === "move" && Number.isInteger(action.spaces) && action.spaces > 0
        ? update(state, { phase: "event", log: log(state, "moved", `Liiguti ${action.spaces} ruutu.`) })
        : warning(state, "Liikumine peab olema positiivne täisarv käigu liikumisfaasis.");
    case "OPEN_PROJECT":
      return openProject(state, action.projectId);
    case "ROLL_CRITICALITY":
      return rollCriticality(state, action.blue, action.red);
    case "ALLOCATE_PAYMENT":
      return allocateOnePayment(state, action.target);
    case "ADD_PROMISES":
      return addPromises(state, action.playerId, action.count);
    case "ROLL_RETURN":
      return rollReturn(state, action.playerId, action.die);
    case "TRIGGER_FRESH_CONTRACTOR":
      return triggerFreshContractor(state, action.projectId);
    case "RESOLVE_FRESH_CONTRACTOR":
      return resolveFreshContractorSearch(state, action.projectId, action.die);
    case "ROLL_HAPPY_ENDING":
      return rollHappyEnding(state, action.projectId, action.die);
    case "ALLOCATE_HAPPY_ENDING":
      return allocateHappyEnding(state, action.playerId, action.amount);
    case "START_DIRECT_PAYMENT":
      return startDirectPayment(state, action.playerId);
    case "ROLL_DIRECT_PAYMENT":
      return rollDirectPayment(state, action.blue, action.red);
    case "REROLL_DIRECT_PAYMENT":
      return rerollDirectPayment(state, action.die, action.value);
    case "CONFIRM_DIRECT_PAYMENT":
      return confirmDirectPayment(state);
    case "GRANT_SUPPORT_REROLL":
      return grantSupportReroll(state, action.supporterId, action.targetPlayerId);
    case "GRANT_SUPPORT_TRUST":
      return grantSupportTrust(state, action.supporterId, action.regionId);
    case "ESCAPE_PLAYER":
      return escape(state, action.playerId);
    case "END_TURN":
      return endTurn(state);
    case "UNDO_TURN":
      return undoTurn(state);
  }
}

export function returnThreshold(promises: 1 | 2 | 3): DieValue {
  return (7 - promises) as DieValue;
}

export function allocateOnePayment(game: GameState, target: PaymentTarget): GameState {
  if (game.phase !== "payment-window") return warning(game, "Makse saab suunata ainult avatud makseaknas.");
  if (!Number.isFinite(target.amount) || target.amount <= 0) return warning(game, "Makse summa peab olema positiivne lõplik arv.");

  if (target.kind === "player") {
    const player = game.players.find((candidate) => candidate.id === target.playerId);
    if (!player || player.escaped || player.creditLocked || player.invoicePaid >= player.invoiceTotal) {
      return warning(game, "Sellele mängijale ei saa makset suunata.");
    }

    const paid = Math.min(target.amount, player.invoiceTotal - player.invoicePaid);
    return update(game, {
      players: game.players.map((candidate) => candidate.id === player.id
        ? { ...candidate, invoicePaid: candidate.invoicePaid + paid, creditUsed: track(candidate.creditUsed - paid / 1_000) }
        : candidate),
      phase: "turn-end",
      log: log(game, "payment-allocated", `${player.name} arvele suunati makse.`),
    });
  }

  const project = game.projects.find((candidate) => candidate.id === target.projectId && candidate.active);
  if (!project) return warning(game, "Makse sihtprojekt ei ole aktiivne.");

  return update(game, {
    projects: game.projects.map((candidate) => candidate.id === project.id
      ? { ...candidate, paymentAvailable: candidate.paymentAvailable + target.amount }
      : candidate),
    phase: "turn-end",
    log: log(game, "payment-allocated", `${project.name} ettemaksu suunati makse.`),
  });
}

function openProject(state: GameState, projectId: string): GameState {
  if (state.phase !== "event") return warning(state, "Uue objekti saab avada ainult sündmusefaasis.");
  const definition = PROJECTS.find((candidate) => candidate.id === projectId);
  if (!definition || state.projects.some((project) => project.id === projectId)) return warning(state, "Seda projekti ei saa avada.");

  return update(state, {
    players: state.players.map((player) => player.escaped
      ? player
      : { ...player, creditUsed: track(player.creditUsed + CHAOS_CREDIT_COST) }),
    projects: [...state.projects, {
      id: definition.id,
      regionId: definition.regionId,
      name: definition.name,
      requiredRoleIds: [...definition.requiredRoleIds],
      progress: track(0),
      paymentAvailable: 0,
      active: true,
      returnStatus: "none",
      returnedContractorId: null,
      freshContractorStatus: "idle",
      freshContractorEffectiveTotal: null,
      happyEndingStatus: "idle",
    }],
    phase: "criticality-roll",
    log: log(state, "project-opened", `${definition.name} avati uue objektina.`),
  });
}

function rollCriticality(state: GameState, blue: DieValue, red: DieValue): GameState {
  if (state.phase !== "criticality-roll") return warning(state, "Kriitilisuse täringuid saab veeretada ainult kriitilisusefaasis.");
  const outcome = resolveRiskRoll(blue, red);
  const latestProject = state.projects.at(-1);
  const next = update(state, {
    players: state.players.map((player) => player.escaped || player.creditLocked
      ? player
      : { ...player, creditUsed: track(player.creditUsed + outcome.effects.creditDelta) }),
    projects: state.projects.map((project) => project.id === latestProject?.id
      ? {
          ...project,
          progress: track(project.progress + outcome.effects.progressDelta),
          paymentAvailable: Math.max(0, project.paymentAvailable + outcome.effects.paymentDelta),
        }
      : project),
    sharedDebt: {
      suppliers: track(state.sharedDebt.suppliers + outcome.effects.supplierDebtDelta),
      state: track(state.sharedDebt.state + outcome.effects.stateDebtDelta),
    },
    phase: outcome.effects.paymentDelta > 0 ? "payment-window" : "turn-end",
    log: log(state, "risk-resolved", `Kriitilisuse tulemus: ${outcome.kind}.`),
  });
  return applyEnding(next);
}

function addPromises(state: GameState, playerId: string, count: 1 | 2 | 3): GameState {
  if (state.phase !== "event") return warning(state, "Lubadusi saab anda ainult sündmusefaasis.");
  const player = state.players.find((candidate) => candidate.id === playerId);
  if (!player || player.escaped || !player.stopped) return warning(state, "Lubadusi saab anda ainult peatunud süsteemi jäänud mängijale.");

  return update(state, {
    players: state.players.map((candidate) => candidate.id === player.id
      ? { ...candidate, promises: Math.min(3, candidate.promises + count) as 0 | 1 | 2 | 3 }
      : candidate),
    log: log(state, "promises-added", `${player.name} sai lubadusi.`),
  });
}

function rollReturn(state: GameState, playerId: string, die: DieValue): GameState {
  if (state.phase !== "event") return warning(state, "Tagasituleku täringut saab veeretada ainult sündmusefaasis.");
  const player = state.players.find((candidate) => candidate.id === playerId);
  if (!player || player.escaped || !player.stopped || player.promises === 0) {
    return warning(state, "Tagasitulekut saab proovida ainult lubadustega peatunud mängijale.");
  }

  const returns = die >= returnThreshold(player.promises);
  const project = state.projects.find((candidate) => candidate.active && candidate.requiredRoleIds.includes(player.roleId));
  return update(state, {
    players: state.players.map((candidate) => candidate.id === player.id
      ? { ...candidate, stopped: !returns, creditUsed: returns ? track(candidate.creditUsed + RETURN_CREDIT_COST) : candidate.creditUsed }
      : candidate),
    projects: project
      ? state.projects.map((candidate) => candidate.id === project.id ? {
          ...candidate,
          progress: returns ? track(candidate.progress + 10) : candidate.progress,
          returnStatus: returns ? "returned" : "failed",
          returnedContractorId: returns ? player.id : null,
          happyEndingStatus: returns ? "ready" : candidate.happyEndingStatus,
        } : candidate)
      : state.projects,
    regions: !returns && project
      ? state.regions.map((region) => region.id === project.regionId ? { ...region, trust: track(region.trust - 10) } : region)
      : state.regions,
    phase: returns && project ? "happy-ending-roll" : returns ? "turn-end" : "event",
    log: log(state, "return-rolled", returns ? `${player.name} tuli tagasi.` : `${player.name} ei tulnud tagasi.`),
  });
}

export type FreshContractorOutcome = "refused" | "one-turn-only" | "prepayment-required" | "standard-terms";

export function resolveFreshContractor(
  die: DieValue,
  contractorModifier: number,
  trust: BoundedTrack,
): { outcome: FreshContractorOutcome; effectiveTotal: number; trustModifier: -1 | 0 | 1 } {
  const trustModifier = freshContractorTrustModifier(trust);
  const effectiveTotal = Math.max(0, die + contractorModifier + trustModifier);
  const outcome = effectiveTotal >= 7
    ? "standard-terms"
    : effectiveTotal >= 5
      ? "prepayment-required"
      : effectiveTotal >= 3
        ? "one-turn-only"
        : "refused";
  return { outcome, effectiveTotal, trustModifier };
}

export function freshContractorTrustModifier(trust: BoundedTrack): -1 | 0 | 1 {
  return trust >= 70 ? 1 : trust < 40 ? -1 : 0;
}

function triggerFreshContractor(state: GameState, projectId: string): GameState {
  if (state.phase !== "event") return warning(state, "Fresh Contractor™ saab käivitada ainult sündmusefaasis.");
  const project = state.projects.find((candidate) => candidate.id === projectId && candidate.active);
  if (!project || project.returnStatus !== "failed" || project.freshContractorStatus !== "idle") {
    return warning(state, "Uut töövõtjat saab otsida pärast sama objekti ebaõnnestunud tagasitulekut.");
  }
  return update(state, {
    projects: state.projects.map((candidate) => candidate.id === project.id
      ? { ...candidate, freshContractorStatus: "searching", freshContractorEffectiveTotal: null }
      : candidate),
    log: log(state, "fresh-contractor", `${project.name}: uue töövõtja otsing algas.`),
  });
}

function resolveFreshContractorSearch(state: GameState, projectId: string, die: DieValue): GameState {
  if (state.phase !== "event") return warning(state, "Uue töövõtja vastust saab kinnitada ainult sündmusefaasis.");
  const project = state.projects.find((candidate) => candidate.id === projectId && candidate.active);
  const region = state.regions.find((candidate) => candidate.id === project?.regionId);
  if (!project || !region || project.freshContractorStatus !== "searching") {
    return warning(state, "Sellel objektil ei ole aktiivset uue töövõtja otsingut.");
  }
  const result = resolveFreshContractor(die, region.contractorModifier, region.trust);
  return update(state, {
    projects: state.projects.map((candidate) => candidate.id === project.id ? {
      ...candidate,
      freshContractorStatus: result.outcome,
      freshContractorEffectiveTotal: result.effectiveTotal,
    } : candidate),
    phase: "turn-end",
    log: log(state, "fresh-contractor", `${project.name}: uue töövõtja tingimus on ${result.outcome}.`),
  });
}

function rollHappyEnding(state: GameState, projectId: string, die: DieValue): GameState {
  if (state.phase !== "happy-ending-roll") return warning(state, "Lõpuveeretus ei ole praegu avatud.");
  const project = state.projects.find((candidate) => candidate.id === projectId && candidate.active);
  if (!project || project.happyEndingStatus !== "ready" || !project.returnedContractorId) {
    return warning(state, "Sellel objektil ei ole tagasitulnud töövõtja lõpuveeretust.");
  }
  if (die === 6) {
    return update(state, {
      projects: state.projects.map((candidate) => candidate.id === project.id ? {
        ...candidate,
        active: false,
        progress: track(100),
        happyEndingStatus: "complete",
      } : candidate),
      happyEndingPayment: {
        projectId: project.id,
        priorityPlayerId: project.returnedContractorId,
        remainingAmount: HAPPY_ENDING_POT,
        allocationsRemaining: 2,
      },
      phase: "happy-ending-payment",
      log: log(state, "happy-ending", `${project.name}: Õnnelik lõpp avas kahe makse jaotuse.`),
    });
  }
  const status = die <= 2 ? "new-question" : die <= 4 ? "approval-loop" : "partial-payment";
  return update(state, {
    projects: state.projects.map((candidate) => candidate.id === project.id
      ? { ...candidate, happyEndingStatus: status }
      : candidate),
    phase: die === 5 ? "payment-window" : die <= 2 ? "event" : "turn-end",
    log: log(state, "happy-ending", die <= 2 ? "Uus küsimus avas protsessi uuesti." : die <= 4 ? "Akt läks kinnitusringi." : "Avanes osaline makseaken."),
  });
}

function allocateHappyEnding(state: GameState, playerId: string, amount: number): GameState {
  const payment = state.happyEndingPayment;
  if (state.phase !== "happy-ending-payment" || !payment) return warning(state, "Õnneliku lõpu maksepott ei ole avatud.");
  if (!Number.isFinite(amount) || amount <= 0) return warning(state, "Makse summa peab olema positiivne lõplik arv.");
  const player = state.players.find((candidate) => candidate.id === playerId && !candidate.escaped && candidate.invoicePaid < candidate.invoiceTotal);
  if (!player) return warning(state, "Sellele mängijale ei saa Õnneliku lõpu makset suunata.");
  const priority = state.players.find((candidate) => candidate.id === payment.priorityPlayerId);
  const priorityEligible = priority && !priority.escaped && priority.invoicePaid < priority.invoiceTotal;
  if (payment.allocationsRemaining === 2 && priorityEligible && player.id !== priority.id) {
    return warning(state, "Esimene Õnneliku lõpu makse kuulub tagasitulnud töövõtjale.");
  }
  const paid = Math.min(amount, payment.remainingAmount, player.invoiceTotal - player.invoicePaid);
  const remainingAmount = payment.remainingAmount - paid;
  const allocationsRemaining = payment.allocationsRemaining - 1;
  const finished = remainingAmount <= 0 || allocationsRemaining <= 0;
  return update(state, {
    players: state.players.map((candidate) => candidate.id === player.id ? {
      ...candidate,
      invoicePaid: candidate.invoicePaid + paid,
      creditUsed: track(candidate.creditUsed - paid / 1_000),
    } : candidate),
    happyEndingPayment: finished ? null : {
      ...payment,
      remainingAmount,
      allocationsRemaining: allocationsRemaining as 1,
    },
    phase: finished ? "turn-end" : "happy-ending-payment",
    log: log(state, "payment-allocated", `${player.name} sai Õnneliku lõpu maksest ${paid} eurot.`),
  });
}

export function isDirectPaymentEligible(state: GameState): boolean {
  return state.round >= 8 || state.sharedDebt.suppliers > 75 || state.sharedDebt.state > 75;
}

function startDirectPayment(state: GameState, playerId: string): GameState {
  if (state.phase !== "event" || !isDirectPaymentEligible(state)) return warning(state, "Otsetasumise jokker ei ole veel avatud.");
  const player = state.players.find((candidate) => candidate.id === playerId && !candidate.escaped && candidate.invoicePaid < candidate.invoiceTotal);
  if (!player || state.directPaymentAttempt) return warning(state, "See mängija ei saa praegu otsetasumise jokkerit kasutada.");
  return update(state, {
    phase: "direct-payment-roll",
    directPaymentAttempt: { playerId, status: "awaiting-roll", blue: null, red: null, rerollUsed: false },
    log: log(state, "direct-payment", `${player.name} alustas kolmepoolse otsetasumise katset.`),
  });
}

function rollDirectPayment(state: GameState, blue: DieValue, red: DieValue): GameState {
  const attempt = state.directPaymentAttempt;
  if (state.phase !== "direct-payment-roll" || !attempt || attempt.status !== "awaiting-roll") {
    return warning(state, "Otsetasumise algveeretus ei ole praegu avatud.");
  }
  if (blue === 6 && red === 6) {
    return update(state, {
      phase: "direct-payment-confirmation",
      directPaymentAttempt: { ...attempt, blue, red, status: "confirmation" },
      log: log(state, "direct-payment", "Topeltkuus avas otsetasumise kinnituse."),
    });
  }
  const player = state.players.find((candidate) => candidate.id === attempt.playerId);
  if (player && (player.promises === 3 || player.pendingSupportReroll)) {
    return update(state, {
      directPaymentAttempt: { ...attempt, blue, red, status: "reroll-available" },
      log: log(state, "direct-payment", "Otsetasumine vajab ühe täringu kordusviset."),
    });
  }
  return update(state, {
    phase: "event",
    directPaymentAttempt: null,
    log: log(state, "direct-payment", "Uus küsimus: otsetasumise katse jäi seekord ootele."),
  });
}

function rerollDirectPayment(state: GameState, die: "blue" | "red", value: DieValue): GameState {
  const attempt = state.directPaymentAttempt;
  if (state.phase !== "direct-payment-roll" || !attempt || attempt.status !== "reroll-available" || attempt.rerollUsed || attempt.blue === null || attempt.red === null) {
    return warning(state, "Otsetasumise kordusvise ei ole praegu lubatud.");
  }
  const player = state.players.find((candidate) => candidate.id === attempt.playerId);
  if (!player || (player.promises !== 3 && !player.pendingSupportReroll)) return warning(state, "Mängijal ei ole kordusviske boonust.");
  const blue = die === "blue" ? value : attempt.blue;
  const red = die === "red" ? value : attempt.red;
  const success = blue === 6 && red === 6;
  return update(state, {
    players: state.players.map((candidate) => candidate.id === player.id ? {
      ...candidate,
      promises: candidate.promises === 3 ? 0 : candidate.promises,
      pendingSupportReroll: candidate.promises === 3 ? candidate.pendingSupportReroll : false,
    } : candidate),
    phase: success ? "direct-payment-confirmation" : "event",
    directPaymentAttempt: success ? { ...attempt, blue, red, status: "confirmation", rerollUsed: true } : null,
    log: log(state, "direct-payment", success ? "Kordusvise avas otsetasumise kinnituse." : "Uus küsimus: kordusvise jäi alla topeltkuue."),
  });
}

function confirmDirectPayment(state: GameState): GameState {
  const attempt = state.directPaymentAttempt;
  if (state.phase !== "direct-payment-confirmation" || !attempt || attempt.status !== "confirmation") {
    return warning(state, "Otsetasumise kinnitust ei ole avatud.");
  }
  const player = state.players.find((candidate) => candidate.id === attempt.playerId && !candidate.escaped);
  if (!player) return warning(state, "Otsetasumise saajat ei leitud.");
  return update(state, {
    players: state.players.map((candidate) => candidate.id === player.id
      ? { ...candidate, invoicePaid: candidate.invoiceTotal }
      : candidate),
    phase: "turn-end",
    directPaymentAttempt: null,
    log: log(state, "direct-payment", `${player.name} põhiarve tasuti otse; tarnijakrediit jäi eraldi taastada.`),
  });
}

function grantSupportReroll(state: GameState, supporterId: string, targetPlayerId: string): GameState {
  const supporter = state.players.find((candidate) => candidate.id === supporterId);
  const target = state.players.find((candidate) => candidate.id === targetPlayerId);
  if (isTerminalPhase(state) || !supporter?.escaped || supporter.supportUsedRound === state.round || !target || target.escaped || target.pendingSupportReroll) {
    return warning(state, "Endise koostööpartneri kordusviske abi ei ole praegu lubatud.");
  }
  return update(state, {
    players: state.players.map((candidate) => candidate.id === supporter.id
      ? { ...candidate, supportUsedRound: state.round }
      : candidate.id === target.id ? { ...candidate, pendingSupportReroll: true } : candidate),
    log: log(state, "former-partner-support", `${supporter.name} andis ${target.name}le ühe kordusviske.`),
  });
}

function grantSupportTrust(state: GameState, supporterId: string, regionId: GameState["regions"][number]["id"]): GameState {
  const supporter = state.players.find((candidate) => candidate.id === supporterId);
  const region = state.regions.find((candidate) => candidate.id === regionId);
  if (isTerminalPhase(state) || !supporter?.escaped || supporter.supportUsedRound === state.round || !region) {
    return warning(state, "Endise koostööpartneri usaldusabi ei ole praegu lubatud.");
  }
  return update(state, {
    players: state.players.map((candidate) => candidate.id === supporter.id ? { ...candidate, supportUsedRound: state.round } : candidate),
    regions: state.regions.map((candidate) => candidate.id === region.id ? { ...candidate, trust: track(candidate.trust + 10) } : candidate),
    log: log(state, "former-partner-support", `${supporter.name} lisas ${region.name} piirkonnale usaldusmarkeri.`),
  });
}

function isTerminalPhase(state: GameState): boolean {
  return state.phase === "escaped" || state.phase === "bankruptcy" || state.phase === "complete";
}

function escape(state: GameState, playerId: string): GameState {
  if (state.phase !== "turn-end") return warning(state, "Pääsemist saab kinnitada ainult käigu lõpus.");
  const player = state.players.find((candidate) => candidate.id === playerId);
  if (!player || player.escaped || player.invoicePaid < player.invoiceTotal || player.creditUsed !== 0) {
    return warning(state, "Pääsemiseks peab põhiarve olema tasutud ja tarnijakrediit taastatud.");
  }

  const next = update(state, {
    players: state.players.map((candidate) => candidate.id === player.id
      ? { ...candidate, escaped: true, place: state.players.filter((other) => other.escaped).length + 1, creditLocked: true, stopped: false }
      : candidate),
    phase: "turn-end",
    log: log(state, "player-escaped", `${player.name} pääses süsteemist.`),
  });
  return applyEnding(next);
}

function endTurn(state: GameState): GameState {
  if (state.phase !== "turn-end") return warning(state, "Käigu saab lõpetada ainult käigu lõpus.");
  const active = state.players.flatMap((player, index) => player.escaped ? [] : [index]);
  if (active.length === 0) return applyEnding(state);

  const current = active.indexOf(state.activePlayerIndex);
  const nextPosition = current === -1 ? 0 : (current + 1) % active.length;
  const next = update(state, {
    activePlayerIndex: active[nextPosition]!,
    round: nextPosition === 0 ? state.round + 1 : state.round,
    phase: "turn-start",
    log: log(state, "turn-ended", "Käik lõppes."),
  });
  return applyEnding(next);
}

function undoTurn(state: GameState): GameState {
  if (!state.lastCompleteTurn) return warning(state, "Eelmist käiku ei ole võimalik taastada.");
  return {
    ...state,
    ...state.lastCompleteTurn,
    lastCompleteTurn: null,
    log: [...state.lastCompleteTurn.log, { kind: "turn-ended", message: "Käik taastati eelmisse seisu." }],
  };
}

function applyEnding(state: GameState): GameState {
  if (state.players.every((player) => player.escaped)) return { ...state, phase: "complete" };
  if (state.sharedDebt.suppliers >= 100 || state.sharedDebt.state >= 80) return { ...state, phase: "bankruptcy" };
  return state;
}

function track(value: number): BoundedTrack {
  return boundedTrack(Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0)));
}

function update(state: GameState, changes: Partial<GameState>): GameState {
  return { ...state, ...changes };
}

function log(state: GameState, kind: GameLogKind, message: string) {
  return [...state.log, { kind, message }];
}

function warning(state: GameState, message: string): GameState {
  return { ...state, log: log(state, "rule-warning", message) };
}

function takeSnapshot(state: GameState): TurnSnapshot {
  return {
    round: state.round,
    activePlayerIndex: state.activePlayerIndex,
    players: state.players,
    regions: state.regions,
    projects: state.projects,
    sharedDebt: state.sharedDebt,
    phase: state.phase,
    log: state.log,
    happyEndingPayment: state.happyEndingPayment,
    directPaymentAttempt: state.directPaymentAttempt,
  };
}
