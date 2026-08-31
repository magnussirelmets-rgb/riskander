"use client";

import { useState } from "react";
import { RiskDice } from "@/components/risk-dice";
import { BOARD_CONTENT, PHASE_CONTENT, PROJECTS, SPECIAL_EVENT_CONTENT } from "@/game/content";
import { freshContractorTrustModifier, isDirectPaymentEligible, type GameAction } from "@/game/reducer";
import type { DieValue } from "@/game/risk";
import type { GameState } from "@/game/types";

type ActionCardProps = {
  game: GameState;
  dispatch(action: GameAction): void;
};

const DIE_VALUES: readonly DieValue[] = [1, 2, 3, 4, 5, 6];
const PAYMENT_AMOUNT = 10_000;
const currency = new Intl.NumberFormat("et-EE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

export function ActionCard({ game, dispatch }: ActionCardProps) {
  const phase = PHASE_CONTENT[game.phase];

  return (
    <section className="action-card" aria-labelledby="phase-title">
      <header className="action-card__header">
        <div>
          <span className="section-code">{phase.code} · {BOARD_CONTENT.actionHeading}</span>
          <h3 id="phase-title">{phase.title}</h3>
        </div>
        <span className="airflow-mark" aria-hidden="true">→ → →</span>
      </header>
      <p className="action-card__instruction">{phase.instruction}</p>

      <aside className="physical-prompt" aria-labelledby="physical-prompt-title">
        <span className="physical-prompt__icon" aria-hidden="true">PH</span>
        <div>
          <h4 id="physical-prompt-title">{BOARD_CONTENT.physicalAction}</h4>
          <p>{phase.physicalInstruction}</p>
        </div>
      </aside>

      <PhaseActions game={game} dispatch={dispatch} />
    </section>
  );
}

function PhaseActions({ game, dispatch }: ActionCardProps) {
  switch (game.phase) {
    case "turn-start":
      return <button className="primary-action" type="button" onClick={() => dispatch({ type: "START_TURN" })}>{BOARD_CONTENT.startTurn}</button>;
    case "move":
      return <MovementAction dispatch={dispatch} />;
    case "event":
      return <EventActions game={game} dispatch={dispatch} />;
    case "criticality-roll":
      return <CriticalityAction dispatch={dispatch} />;
    case "payment-window":
      return <PaymentActions game={game} dispatch={dispatch} />;
    case "happy-ending-roll":
      return <HappyEndingRoll game={game} dispatch={dispatch} />;
    case "happy-ending-payment":
      return <HappyEndingPaymentActions game={game} dispatch={dispatch} />;
    case "direct-payment-roll":
      return <DirectPaymentRoll game={game} dispatch={dispatch} />;
    case "direct-payment-confirmation":
      return <button className="primary-action" type="button" onClick={() => dispatch({ type: "CONFIRM_DIRECT_PAYMENT" })}>{SPECIAL_EVENT_CONTENT.directConfirm}</button>;
    case "turn-end":
      return <TurnEndActions game={game} dispatch={dispatch} />;
    case "escaped":
    case "bankruptcy":
    case "complete":
      return null;
  }
}

function MovementAction({ dispatch }: Pick<ActionCardProps, "dispatch">) {
  const [spaces, setSpaces] = useState<DieValue>(1);
  return (
    <div className="phase-controls phase-controls--inline">
      <label htmlFor="movement-result">{BOARD_CONTENT.movementLabel}</label>
      <DieSelect id="movement-result" value={spaces} onChange={setSpaces} />
      <button type="button" onClick={() => dispatch({ type: "MOVE", spaces })}>{BOARD_CONTENT.confirmMovement}</button>
    </div>
  );
}

function EventActions({ game, dispatch }: ActionCardProps) {
  const unopened = PROJECTS.filter((project) => !game.projects.some((active) => active.id === project.id));
  const stopped = game.players.filter((player) => player.stopped && !player.escaped);
  const searchingProject = game.projects.find((project) => project.active && project.freshContractorStatus === "searching");
  const failedProjects = game.projects.filter((project) => project.active && project.returnStatus === "failed" && project.freshContractorStatus === "idle");
  const activePlayer = game.players[game.activePlayerIndex];
  const supporters = game.players.filter((player) => player.escaped && player.supportUsedRound !== game.round);
  return (
    <div className="phase-controls">
      {searchingProject ? <FreshContractorResolver game={game} project={searchingProject} dispatch={dispatch} /> : null}
      {unopened.length > 0 ? (
        <div className="control-group">
          {unopened.map((project) => (
            <button key={project.id} type="button" onClick={() => dispatch({ type: "OPEN_PROJECT", projectId: project.id })}>
              {BOARD_CONTENT.openProject} {project.name}
            </button>
          ))}
        </div>
      ) : null}
      {stopped.map((player) => <StoppedPlayerActions key={player.id} player={player} dispatch={dispatch} />)}
      {failedProjects.map((project) => (
        <button key={project.id} type="button" onClick={() => dispatch({ type: "TRIGGER_FRESH_CONTRACTOR", projectId: project.id })}>
          {SPECIAL_EVENT_CONTENT.freshStart}: {project.name}
        </button>
      ))}
      {activePlayer && !activePlayer.escaped && activePlayer.invoicePaid < activePlayer.invoiceTotal && isDirectPaymentEligible(game) ? (
        <button type="button" onClick={() => dispatch({ type: "START_DIRECT_PAYMENT", playerId: activePlayer.id })}>
          {SPECIAL_EVENT_CONTENT.directStart(activePlayer.name)}
        </button>
      ) : null}
      {supporters.length > 0 ? <p>{SPECIAL_EVENT_CONTENT.supportNote}</p> : null}
      {supporters.map((supporter) => (
        <div className="control-group" key={supporter.id}>
          {game.players.filter((player) => !player.escaped && !player.pendingSupportReroll).map((target) => (
            <button key={target.id} type="button" onClick={() => dispatch({ type: "GRANT_SUPPORT_REROLL", supporterId: supporter.id, targetPlayerId: target.id })}>
              {SPECIAL_EVENT_CONTENT.supportReroll(supporter.name, target.name)}
            </button>
          ))}
          {game.regions.map((region) => (
            <button key={region.id} type="button" onClick={() => dispatch({ type: "GRANT_SUPPORT_TRUST", supporterId: supporter.id, regionId: region.id })}>
              {SPECIAL_EVENT_CONTENT.supportTrust(supporter.name, region.name)}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

function FreshContractorResolver({ game, project, dispatch }: ActionCardProps & { project: GameState["projects"][number] }) {
  const [die, setDie] = useState<DieValue>(1);
  const region = game.regions.find((candidate) => candidate.id === project.regionId);
  if (!region) return null;
  const trustModifier = freshContractorTrustModifier(region.trust);
  return (
    <fieldset className="stopped-controls">
      <legend>Fresh Contractor™ · {project.name}</legend>
      <p>{SPECIAL_EVENT_CONTENT.freshContractorLine}</p>
      <p>{SPECIAL_EVENT_CONTENT.freshModifier(region.contractorModifier, trustModifier)}</p>
      <label htmlFor={`fresh-${project.id}`}>{SPECIAL_EVENT_CONTENT.freshDieLabel}</label>
      <DieSelect id={`fresh-${project.id}`} value={die} onChange={setDie} />
      <button type="button" onClick={() => dispatch({ type: "RESOLVE_FRESH_CONTRACTOR", projectId: project.id, die })}>
        {SPECIAL_EVENT_CONTENT.freshConfirm}
      </button>
    </fieldset>
  );
}

function StoppedPlayerActions({ player, dispatch }: {
  player: GameState["players"][number];
  dispatch(action: GameAction): void;
}) {
  const [promiseCount, setPromiseCount] = useState<1 | 2 | 3>(1);
  const [returnDie, setReturnDie] = useState<DieValue>(1);
  return (
    <fieldset className="stopped-controls">
      <legend>{player.name} · {BOARD_CONTENT.stoppedPlayer}</legend>
      <label htmlFor={`promises-${player.id}`}>{player.name} {BOARD_CONTENT.promiseCount}</label>
      <select id={`promises-${player.id}`} value={promiseCount} onChange={(event) => setPromiseCount(Number(event.target.value) as 1 | 2 | 3)}>
        {[1, 2, 3].map((value) => <option key={value} value={value}>{value}</option>)}
      </select>
      <button type="button" onClick={() => dispatch({ type: "ADD_PROMISES", playerId: player.id, count: promiseCount })}>
        Anna {player.name}le lubadused
      </button>
      {player.promises > 0 ? (
        <>
          <label htmlFor={`return-${player.id}`}>{player.name} {BOARD_CONTENT.returnDie}</label>
          <DieSelect id={`return-${player.id}`} value={returnDie} onChange={setReturnDie} />
          <button type="button" onClick={() => dispatch({ type: "ROLL_RETURN", playerId: player.id, die: returnDie })}>
            Kinnita {player.name} tagasitulek
          </button>
        </>
      ) : null}
    </fieldset>
  );
}

function CriticalityAction({ dispatch }: Pick<ActionCardProps, "dispatch">) {
  return (
    <RiskDice onResolve={({ blue, red }) => dispatch({ type: "ROLL_CRITICALITY", blue, red })} />
  );
}

function PaymentActions({ game, dispatch }: ActionCardProps) {
  const players = game.players.filter((player) => !player.escaped && !player.creditLocked && player.invoicePaid < player.invoiceTotal);
  const projects = game.projects.filter((project) => project.active);
  return (
    <div className="phase-controls">
      <p className="payment-amount">{BOARD_CONTENT.paymentAmount}</p>
      <div className="control-group">
        {players.map((player) => (
          <button key={player.id} type="button" onClick={() => dispatch({
            type: "ALLOCATE_PAYMENT",
            target: { kind: "player", playerId: player.id, amount: PAYMENT_AMOUNT },
          })}>
            {BOARD_CONTENT.payPlayer}: {player.name}
          </button>
        ))}
        {projects.map((project) => (
          <button key={project.id} type="button" onClick={() => dispatch({
            type: "ALLOCATE_PAYMENT",
            target: { kind: "project", projectId: project.id, amount: PAYMENT_AMOUNT },
          })}>
            {BOARD_CONTENT.payProject}: {project.name}
          </button>
        ))}
      </div>
    </div>
  );
}

function HappyEndingRoll({ game, dispatch }: ActionCardProps) {
  const [die, setDie] = useState<DieValue>(1);
  const project = game.projects.find((candidate) => candidate.happyEndingStatus === "ready");
  if (!project) return null;
  return (
    <div className="phase-controls phase-controls--inline">
      <label htmlFor={`happy-ending-${project.id}`}>{SPECIAL_EVENT_CONTENT.happyDieLabel}</label>
      <DieSelect id={`happy-ending-${project.id}`} value={die} onChange={setDie} />
      <button type="button" onClick={() => dispatch({ type: "ROLL_HAPPY_ENDING", projectId: project.id, die })}>{SPECIAL_EVENT_CONTENT.happyConfirm}</button>
    </div>
  );
}

function HappyEndingPaymentActions({ game, dispatch }: ActionCardProps) {
  const payment = game.happyEndingPayment;
  if (!payment) return null;
  const priority = game.players.find((player) => player.id === payment.priorityPlayerId);
  const eligible = game.players.filter((player) => !player.escaped && player.invoicePaid < player.invoiceTotal);
  return (
    <div className="phase-controls">
      {priority ? <p>{SPECIAL_EVENT_CONTENT.happyPriority(priority.name)}</p> : null}
      <p>{SPECIAL_EVENT_CONTENT.happyPot(currency.format(payment.remainingAmount), payment.allocationsRemaining)}</p>
      <div className="control-group">
        {eligible.map((player) => (
          <button key={player.id} type="button" onClick={() => dispatch({ type: "ALLOCATE_HAPPY_ENDING", playerId: player.id, amount: PAYMENT_AMOUNT })}>
            {SPECIAL_EVENT_CONTENT.happyPayment(player.name)}
          </button>
        ))}
      </div>
    </div>
  );
}

function DirectPaymentRoll({ game, dispatch }: ActionCardProps) {
  const attempt = game.directPaymentAttempt;
  if (!attempt) return null;
  if (attempt.status === "reroll-available" && attempt.blue !== null && attempt.red !== null) {
    return (
      <RiskDice
        initialResult={{ blue: attempt.blue, red: attempt.red }}
        allowSingleDie
        singleDieOnly
        onResolve={() => undefined}
        onSingleReroll={(result, die) => dispatch({ type: "REROLL_DIRECT_PAYMENT", die, value: result[die] })}
      />
    );
  }
  return <RiskDice onResolve={({ blue, red }) => dispatch({ type: "ROLL_DIRECT_PAYMENT", blue, red })} />;
}

function TurnEndActions({ game, dispatch }: ActionCardProps) {
  const eligible = game.players.filter((player) => !player.escaped && player.invoicePaid >= player.invoiceTotal && player.creditUsed === 0);
  return (
    <div className="phase-controls">
      <div className="control-group">
        {eligible.map((player) => (
          <button key={player.id} type="button" onClick={() => dispatch({ type: "ESCAPE_PLAYER", playerId: player.id })}>
            {player.name} {BOARD_CONTENT.escape}
          </button>
        ))}
      </div>
      <button className="primary-action" type="button" onClick={() => dispatch({ type: "END_TURN" })}>{BOARD_CONTENT.endTurn}</button>
      {game.lastCompleteTurn ? <button type="button" onClick={() => dispatch({ type: "UNDO_TURN" })}>{BOARD_CONTENT.undoTurn}</button> : null}
    </div>
  );
}

function DieSelect({ id, value, onChange }: {
  id: string;
  value: DieValue;
  onChange(value: DieValue): void;
}) {
  return (
    <select id={id} value={value} onChange={(event) => onChange(Number(event.target.value) as DieValue)}>
      {DIE_VALUES.map((die) => <option key={die} value={die}>{die}</option>)}
    </select>
  );
}
