import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { saveGame } from "@/game/persistence";
import { bankruptcyFixture, escapeFixture, gameFixture } from "@/test/fixtures";
import { GameApp } from "./game-app";

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

it("does not read local storage during server rendering", () => {
  const read = vi.spyOn(Storage.prototype, "getItem");

  const html = renderToString(<GameApp />);

  expect(read).not.toHaveBeenCalled();
  expect(html).toContain("Mängu laadimine");
});

it("resumes a validated saved game after client hydration", async () => {
  saveGame(localStorage, gameFixture({ round: 3 }));

  render(<GameApp />);

  expect(await screen.findByRole("heading", { name: "Mäng on pooleli" })).toBeVisible();
  expect(screen.getByText("3. voor")).toBeVisible();
  expect(screen.getByText("Marta kord")).toBeVisible();
});

it("returns a corrupt save to setup without overwriting it", async () => {
  const corruptSave = '{"players":"broken"}';
  localStorage.setItem("riskander.game.v1", corruptSave);

  render(<GameApp />);

  expect(await screen.findByRole("heading", { name: "Mängu seadistamine" })).toBeVisible();
  expect(localStorage.getItem("riskander.game.v1")).toBe(corruptSave);
});

it("creates and persists a game only after valid setup submission", async () => {
  const user = userEvent.setup();

  render(<GameApp />);
  await screen.findByRole("heading", { name: "Mängu seadistamine" });
  expect(localStorage.getItem("riskander.game.v1")).toBeNull();

  await user.click(screen.getByRole("button", { name: "2 mängijat" }));
  await user.type(screen.getByLabelText("Mängija 1 nimi"), "Marta");
  await user.type(screen.getByLabelText("Mängija 2 nimi"), "Joonas");
  await user.click(screen.getByRole("button", { name: "Alusta mängu" }));

  expect(await screen.findByRole("heading", { name: "Mäng on pooleli" })).toBeVisible();
  await waitFor(() => expect(localStorage.getItem("riskander.game.v1")).not.toBeNull());
});

describe("terminal routing", () => {
  it.each([
    [escapeFixture(), "Mängija pääses süsteemist"],
    [bankruptcyFixture(), "Mäng lõppes pankrotiga"],
    [gameFixture({ phase: "complete" }), "Mäng on lõppenud"],
  ] as const)("shows the end screen for %s", async (game, heading) => {
    saveGame(localStorage, game);

    render(<GameApp />);

    expect(await screen.findByRole("heading", { name: heading })).toBeVisible();
  });

  it("clears the saved game and returns to setup without reloading", async () => {
    const user = userEvent.setup();
    saveGame(localStorage, bankruptcyFixture());

    render(<GameApp />);
    await user.click(await screen.findByRole("button", { name: "Uus mäng" }));

    expect(await screen.findByRole("heading", { name: "Mängu seadistamine" })).toBeVisible();
    expect(localStorage.getItem("riskander.game.v1")).toBeNull();
  });
});
