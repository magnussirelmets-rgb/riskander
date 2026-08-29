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
  | { type: "ESCAPE_PLAYER"; playerId: string }
  | { type: "END_TURN" }
  | { type: "UNDO_TURN" };

const CHAOS_CREDIT_COST = 10;
const RETURN_CREDIT_COST = 10;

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
      return warning(state, "Fresh Contractor™ lahendatakse järgmises mängureeglite etapis.");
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
    projects: returns && project
      ? state.projects.map((candidate) => candidate.id === project.id ? { ...candidate, progress: track(candidate.progress + 10) } : candidate)
      : state.projects,
    regions: !returns && project
      ? state.regions.map((region) => region.id === project.regionId ? { ...region, trust: track(region.trust - 10) } : region)
      : state.regions,
    phase: returns ? "turn-end" : "event",
    log: log(state, "return-rolled", returns ? `${player.name} tuli tagasi.` : `${player.name} ei tulnud tagasi.`),
  });
}

function escape(state: GameState, playerId: string): GameState {
  if (state.phase !== "escaped") return warning(state, "Pääsemist saab kinnitada ainult pääsemisfaasis.");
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
  };
}
