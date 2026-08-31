import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { boundedTrack, type GameState } from "@/game/types";
import {
  activePlayer,
  bankruptcyFixture,
  criticalityFixture,
  gameAtEvent,
  gameFixture,
  paymentWindowFixture,
  stoppedContractorFixture,
} from "@/test/fixtures";
import { GameBoard } from "./game-board";

function activeProject(): GameState["projects"][number] {
  return {
    id: "glass-office",
    regionId: "west",
    name: "Klaasmaja",
    requiredRoleIds: ["ventilation"],
    progress: boundedTrack(40),
    paymentAvailable: 12_000,
    active: true,
    returnStatus: "none",
    returnedContractorId: null,
    freshContractorStatus: "idle",
    freshContractorEffectiveTotal: null,
    happyEndingStatus: "idle",
  };
}

describe("guided instruction", () => {
  it("shows the digital instruction and matching physical action", () => {
    render(<GameBoard game={criticalityFixture()} dispatch={vi.fn()} />);

    expect(screen.getByText("Tõesta makse kriitilisus")).toBeVisible();
    expect(screen.getByText("Võta projektijuhi telefonimärk.")).toBeVisible();
    expect(screen.getByText("Tarnijate arved")).toBeVisible();
    expect(screen.getByText("Riigivõlg")).toBeVisible();
  });

  it("identifies the active player, round and all physical-table facts", () => {
    render(
      <GameBoard
        game={criticalityFixture({ projects: [activeProject()] })}
        dispatch={vi.fn()}
      />,
    );

    expect(screen.getByRole("heading", { name: "Mäng on pooleli" })).toBeVisible();
    expect(screen.getByText("1. voor")).toBeVisible();
    expect(screen.getByText("Marta kord")).toBeVisible();
    expect(screen.getAllByText("Ventilatsioonitöövõtja")).toHaveLength(2);
    expect(screen.getByText("Joonas")).toBeVisible();
    expect(screen.getAllByText("Lubadusi 0")).toHaveLength(2);
    expect(screen.getByText("Klaasmaja")).toBeVisible();
    expect(screen.getByText("Lääs", { selector: "dd" })).toBeVisible();
    expect(screen.getAllByText("Lääs")).toHaveLength(2);
    expect(screen.getAllByText("14 päeva arve")).toHaveLength(2);
    expect(screen.getByText("50% ettemaks")).toBeVisible();
    expect(screen.getByText("100% ettemaks")).toBeVisible();
  });

  it("shows each region's contractor availability modifier in clear copy", () => {
    render(<GameBoard game={gameFixture()} dispatch={vi.fn()} />);

    const west = screen.getByRole("heading", { name: "Lääs" }).closest("article");
    const south = screen.getByRole("heading", { name: "Lõuna" }).closest("article");

    expect(west).not.toBeNull();
    expect(south).not.toBeNull();
    expect(within(west as HTMLElement).getByText("Töövõtjate saadavus")).toBeVisible();
    expect(within(west as HTMLElement).getByText("Parem saadavus (+1)")).toBeVisible();
    expect(within(south as HTMLElement).getByText("Vähem saadavust (−1)")).toBeVisible();
  });

  it("renders debt levels with progress semantics and numeric values", () => {
    render(
      <GameBoard
        game={criticalityFixture({
          sharedDebt: { suppliers: boundedTrack(64), state: boundedTrack(79) },
        })}
        dispatch={vi.fn()}
      />,
    );

    expect(screen.getByRole("progressbar", { name: "Tarnijate arved 64%" })).toHaveAttribute("aria-valuenow", "64");
    expect(screen.getByRole("progressbar", { name: "Riigivõlg 79%" })).toHaveAttribute("aria-valuenow", "79");
    expect(screen.getByText("64%")).toBeVisible();
    expect(screen.getByText("79%")).toBeVisible();
  });

  it("renders a payment pot as euro currency", () => {
    render(
      <GameBoard
        game={paymentWindowFixture({ projects: [{ ...activeProject(), paymentAvailable: 20_000 }] })}
        dispatch={vi.fn()}
      />,
    );

    const project = screen.getByRole("heading", { name: "Klaasmaja" }).closest("article");
    expect(project).not.toBeNull();
    expect(within(project as HTMLElement).getByText(/20\s?000\s?€/)).toBeVisible();
  });
});

describe("legal phase actions", () => {
  it("dispatches exactly START_TURN from the turn start", async () => {
    const user = userEvent.setup();
    const dispatch = vi.fn();
    render(<GameBoard game={gameFixture()} dispatch={dispatch} />);

    await user.click(screen.getByRole("button", { name: "Alusta käiku" }));

    expect(dispatch).toHaveBeenCalledOnce();
    expect(dispatch).toHaveBeenCalledWith({ type: "START_TURN" });
  });

  it("dispatches the manually selected physical movement once", async () => {
    const user = userEvent.setup();
    const dispatch = vi.fn();
    render(<GameBoard game={gameFixture({ phase: "move" })} dispatch={dispatch} />);

    await user.selectOptions(screen.getByLabelText("Liikumise tulemus"), "4");
    await user.click(screen.getByRole("button", { name: "Kinnita liikumine" }));

    expect(dispatch).toHaveBeenCalledOnce();
    expect(dispatch).toHaveBeenCalledWith({ type: "MOVE", spaces: 4 });
  });

  it("offers only unopened project cards during the event", async () => {
    const user = userEvent.setup();
    const dispatch = vi.fn();
    render(
      <GameBoard
        game={gameAtEvent({ projects: [activeProject()] })}
        dispatch={dispatch}
      />,
    );

    expect(screen.queryByRole("button", { name: /Ava objekt Klaasmaja/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Ava objekt Pumplasõlm/ }));

    expect(dispatch).toHaveBeenCalledOnce();
    expect(dispatch).toHaveBeenCalledWith({ type: "OPEN_PROJECT", projectId: "district-pump" });
  });

  it("supports promises and a labeled return roll only for a stopped contractor", async () => {
    const user = userEvent.setup();
    const dispatch = vi.fn();
    const stopped = activePlayer({
      creditUsed: boundedTrack(60),
      stopped: true,
      promises: 2,
    });
    render(
      <GameBoard
        game={stoppedContractorFixture({ players: [stopped, activePlayer({ id: "player-2", name: "Joonas" })] })}
        dispatch={dispatch}
      />,
    );

    await user.selectOptions(screen.getByLabelText("Marta lubaduste arv"), "1");
    await user.click(screen.getByRole("button", { name: "Anna Martale lubadused" }));
    await user.selectOptions(screen.getByLabelText("Marta tagasituleku täring"), "5");
    await user.click(screen.getByRole("button", { name: "Kinnita Marta tagasitulek" }));

    expect(dispatch).toHaveBeenNthCalledWith(1, { type: "ADD_PROMISES", playerId: "player-1", count: 1 });
    expect(dispatch).toHaveBeenNthCalledWith(2, { type: "ROLL_RETURN", playerId: "player-1", die: 5 });
    expect(screen.queryByRole("button", { name: /Fresh Contractor/ })).not.toBeInTheDocument();
  });

  it("offers Fresh Contractor only after a failed return and dispatches its die result", async () => {
    const user = userEvent.setup();
    const dispatch = vi.fn();
    const project = { ...activeProject(), returnStatus: "failed" as const };
    render(<GameBoard game={stoppedContractorFixture({ projects: [project] })} dispatch={dispatch} />);

    await user.click(screen.getByRole("button", { name: "Käivita Fresh Contractor™: Klaasmaja" }));

    expect(dispatch).toHaveBeenCalledWith({ type: "TRIGGER_FRESH_CONTRACTOR", projectId: "glass-office" });
  });

  it("shows the branded fresh-contractor resolver and effective modifier", async () => {
    const user = userEvent.setup();
    const dispatch = vi.fn();
    const project = { ...activeProject(), freshContractorStatus: "searching" as const };
    render(<GameBoard game={gameAtEvent({ projects: [project] })} dispatch={dispatch} />);

    expect(screen.getByText("A breath of fresh air — with a serious smell of bullshit.")).toBeVisible();
    expect(screen.getByText(/Piirkond \+1, usaldus 0/i)).toBeVisible();
    await user.selectOptions(screen.getByLabelText("Fresh Contractor™ täring"), "4");
    await user.click(screen.getByRole("button", { name: "Kinnita uue töövõtja vastus" }));

    expect(dispatch).toHaveBeenCalledWith({ type: "RESOLVE_FRESH_CONTRACTOR", projectId: "glass-office", die: 4 });
  });

  it("renders the happy-ending roll and two-allocation payment controls", async () => {
    const user = userEvent.setup();
    const dispatch = vi.fn();
    const project = { ...activeProject(), returnStatus: "returned" as const, returnedContractorId: "player-1", happyEndingStatus: "ready" as const };
    const { rerender } = render(<GameBoard game={gameFixture({ phase: "happy-ending-roll", projects: [project] })} dispatch={dispatch} />);

    await user.selectOptions(screen.getByLabelText("Õnneliku lõpu täring"), "6");
    await user.click(screen.getByRole("button", { name: "Kinnita lõpuveeretus" }));
    expect(dispatch).toHaveBeenCalledWith({ type: "ROLL_HAPPY_ENDING", projectId: "glass-office", die: 6 });

    rerender(<GameBoard game={gameFixture({
      phase: "happy-ending-payment",
      projects: [{ ...project, active: false, progress: boundedTrack(100), happyEndingStatus: "complete" }],
      happyEndingPayment: { projectId: "glass-office", priorityPlayerId: "player-1", remainingAmount: 20_000, allocationsRemaining: 2 },
    })} dispatch={dispatch} />);
    expect(screen.getByText(/Esimene eelis: Marta/i)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Õnneliku lõpu makse: Marta" }));
    expect(dispatch).toHaveBeenLastCalledWith({ type: "ALLOCATE_HAPPY_ENDING", playerId: "player-1", amount: 10_000 });
  });

  it("offers the late joker and an escaped player's one legal support choice", async () => {
    const user = userEvent.setup();
    const dispatch = vi.fn();
    render(<GameBoard game={gameAtEvent({
      round: 8,
      activePlayerIndex: 1,
      players: [
        activePlayer({ id: "player-1", name: "Marta", escaped: true, place: 1, creditLocked: true, invoicePaid: 50_000 }),
        activePlayer({ id: "player-2", name: "Joonas", roleId: "supplier" }),
      ],
    })} dispatch={dispatch} />);

    await user.click(screen.getByRole("button", { name: "Joonas proovib otsetasumise jokkerit" }));
    await user.click(screen.getByRole("button", { name: "Marta annab Joonasele kordusviske" }));

    expect(dispatch).toHaveBeenNthCalledWith(1, { type: "START_DIRECT_PAYMENT", playerId: "player-2" });
    expect(dispatch).toHaveBeenNthCalledWith(2, { type: "GRANT_SUPPORT_REROLL", supporterId: "player-1", targetPlayerId: "player-2" });
    expect(screen.getByText(/Endine koostööpartner jääb uutest kohustustest välja/i)).toBeVisible();
  });

  it("dispatches one criticality action from the physical dice mode", async () => {
    const user = userEvent.setup();
    const dispatch = vi.fn();
    render(<GameBoard game={criticalityFixture()} dispatch={dispatch} />);

    await user.click(screen.getByRole("radio", { name: "Sisesta füüsiline tulemus" }));
    await user.selectOptions(screen.getByLabelText("Sinine täring"), "5");
    await user.selectOptions(screen.getByLabelText("Punane täring"), "2");
    await user.click(screen.getByRole("button", { name: "Kinnita veeretus" }));

    expect(dispatch).toHaveBeenCalledOnce();
    expect(dispatch).toHaveBeenCalledWith({ type: "ROLL_CRITICALITY", blue: 5, red: 2 });
  });

  it("allocates one positive payment to an eligible player", async () => {
    const user = userEvent.setup();
    const dispatch = vi.fn();
    render(<GameBoard game={paymentWindowFixture()} dispatch={dispatch} />);

    await user.click(screen.getByRole("button", { name: "Suuna makse: Marta" }));

    expect(dispatch).toHaveBeenCalledOnce();
    expect(dispatch).toHaveBeenCalledWith({
      type: "ALLOCATE_PAYMENT",
      target: { kind: "player", playerId: "player-1", amount: 10_000 },
    });
  });

  it("offers project funding with a positive amount", async () => {
    const user = userEvent.setup();
    const dispatch = vi.fn();
    render(
      <GameBoard
        game={paymentWindowFixture({ projects: [activeProject()] })}
        dispatch={dispatch}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Suuna ettemaks: Klaasmaja" }));

    expect(dispatch).toHaveBeenCalledOnce();
    expect(dispatch).toHaveBeenCalledWith({
      type: "ALLOCATE_PAYMENT",
      target: { kind: "project", projectId: "glass-office", amount: 10_000 },
    });
  });

  it("offers eligible escape, turn end and snapshot recovery only at turn end", async () => {
    const user = userEvent.setup();
    const dispatch = vi.fn();
    const recoverable = gameFixture();
    render(
      <GameBoard
        game={gameFixture({
          phase: "turn-end",
          players: [
            activePlayer({ invoicePaid: 50_000, creditUsed: boundedTrack(0) }),
            activePlayer({ id: "player-2", name: "Joonas", creditUsed: boundedTrack(10) }),
          ],
          lastCompleteTurn: {
            round: recoverable.round,
            activePlayerIndex: recoverable.activePlayerIndex,
            players: recoverable.players,
            regions: recoverable.regions,
            projects: recoverable.projects,
            sharedDebt: recoverable.sharedDebt,
            phase: recoverable.phase,
            log: recoverable.log,
            happyEndingPayment: recoverable.happyEndingPayment,
            directPaymentAttempt: recoverable.directPaymentAttempt,
          },
        })}
        dispatch={dispatch}
      />,
    );

    expect(screen.queryByRole("button", { name: "Joonas pääseb süsteemist" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Marta pääseb süsteemist" }));
    await user.click(screen.getByRole("button", { name: "Lõpeta käik" }));
    await user.click(screen.getByRole("button", { name: "Taasta käigu algus" }));

    expect(dispatch).toHaveBeenNthCalledWith(1, { type: "ESCAPE_PLAYER", playerId: "player-1" });
    expect(dispatch).toHaveBeenNthCalledWith(2, { type: "END_TURN" });
    expect(dispatch).toHaveBeenNthCalledWith(3, { type: "UNDO_TURN" });
  });

  it("renders a bankruptcy instruction without enabled actions", () => {
    render(<GameBoard game={bankruptcyFixture()} dispatch={vi.fn()} />);

    expect(screen.getByText("Pankrotivoor")).toBeVisible();
    expect(screen.getByText("Aseta süsteemi jäänud mängijalauad kaotuse küljele.")).toBeVisible();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
