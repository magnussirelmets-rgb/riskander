import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { bankruptcyFixture, escapedPlayer, activePlayer } from "@/test/fixtures";
import { EndScreen } from "./end-screen";

afterEach(() => {
  vi.restoreAllMocks();
});

function rankedBankruptcy() {
  return bankruptcyFixture({
    players: [
      escapedPlayer({ id: "player-1", name: "Marta", place: 2 }),
      escapedPlayer({ id: "player-2", name: "Joonas", place: 1 }),
      activePlayer({ id: "player-3", name: "Kadi", roleId: "automation" }),
    ],
  });
}

it("ranks escaped players and labels players left in the system", () => {
  render(<EndScreen game={rankedBankruptcy()} onRestart={vi.fn()} />);

  expect(screen.getByText("1. koht")).toBeVisible();
  expect(screen.getByText("Joonas")).toBeVisible();
  expect(screen.getByText("2. koht")).toBeVisible();
  expect(screen.getByText("Süsteemi jäänud")).toBeVisible();
  expect(screen.getByText("Kadi")).toBeVisible();
  expect(screen.getByText(/strateegilisel mereretriidil/i)).toBeVisible();
  expect(screen.getByText(/RISKander on satiiriline/i)).toBeVisible();
});

it("uses native share when available and announces success", async () => {
  const user = userEvent.setup();
  const share = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "share", { configurable: true, value: share });

  render(<EndScreen game={rankedBankruptcy()} onRestart={vi.fn()} />);
  await user.click(screen.getByRole("button", { name: "Jaga kokkuvõtet" }));

  expect(share).toHaveBeenCalledWith(expect.objectContaining({ text: expect.stringContaining("1. koht: Joonas") }));
  expect(await screen.findByRole("status")).toHaveTextContent("Kokkuvõte jagatud.");
});

it("falls back to clipboard and reports share failures accessibly", async () => {
  const user = userEvent.setup();
  Object.defineProperty(navigator, "share", { configurable: true, value: undefined });
  const writeText = vi.fn().mockRejectedValue(new Error("denied"));
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });

  render(<EndScreen game={rankedBankruptcy()} onRestart={vi.fn()} />);
  await user.click(screen.getByRole("button", { name: "Jaga kokkuvõtet" }));

  expect(writeText).toHaveBeenCalledWith(expect.stringContaining("Süsteemi jäänud: Kadi"));
  expect(await screen.findByRole("status")).toHaveTextContent("Kokkuvõtte jagamine ei õnnestunud.");
});

it("requests a restart from a native button", async () => {
  const user = userEvent.setup();
  const onRestart = vi.fn();
  render(<EndScreen game={rankedBankruptcy()} onRestart={onRestart} />);

  await user.click(screen.getByRole("button", { name: "Uus mäng" }));

  expect(onRestart).toHaveBeenCalledOnce();
});
