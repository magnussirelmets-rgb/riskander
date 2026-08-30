import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { GameSetup } from "./game-setup";

it("starts a game with two named players and unique roles", async () => {
  const user = userEvent.setup();
  const onStart = vi.fn();

  render(<GameSetup onStart={onStart} />);

  await user.click(screen.getByRole("button", { name: "2 mängijat" }));
  await user.type(screen.getByLabelText("Mängija 1 nimi"), "Marta");
  await user.type(screen.getByLabelText("Mängija 2 nimi"), "Joonas");
  await user.click(screen.getByRole("button", { name: "Alusta mängu" }));

  expect(onStart).toHaveBeenCalledOnce();
  expect(onStart).toHaveBeenCalledWith({
    playerNames: ["Marta", "Joonas"],
    roleIds: ["ventilation", "pipes"],
  });
});

it("offers exactly two to four players with labeled name and role fields", async () => {
  const user = userEvent.setup();

  render(<GameSetup onStart={vi.fn()} />);

  expect(screen.getAllByRole("button", { name: /[234] mängijat/ })).toHaveLength(3);
  await user.click(screen.getByRole("button", { name: "4 mängijat" }));

  expect(screen.getByLabelText("Mängija 4 nimi")).toBeRequired();
  expect(screen.getByLabelText("Mängija 4 roll")).toBeInTheDocument();
});

it("keeps submission disabled until names are nonblank and roles are unique", async () => {
  const user = userEvent.setup();

  render(<GameSetup onStart={vi.fn()} />);
  await user.click(screen.getByRole("button", { name: "2 mängijat" }));

  const start = screen.getByRole("button", { name: "Alusta mängu" });
  expect(start).toBeDisabled();

  await user.type(screen.getByLabelText("Mängija 1 nimi"), "   ");
  await user.type(screen.getByLabelText("Mängija 2 nimi"), "Joonas");
  expect(start).toBeDisabled();

  await user.type(screen.getByLabelText("Mängija 1 nimi"), "Marta");
  await user.selectOptions(screen.getByLabelText("Mängija 1 roll"), "pipes");
  expect(start).toBeDisabled();

  await user.selectOptions(screen.getByLabelText("Mängija 1 roll"), "ventilation");
  expect(start).toBeEnabled();
});

it("associates submit-time errors with invalid fields", async () => {
  const user = userEvent.setup();

  render(<GameSetup onStart={vi.fn()} />);
  await user.click(screen.getByRole("button", { name: "2 mängijat" }));

  fireEvent.submit(screen.getByRole("form", { name: "Mängu seadistamine" }));

  const firstName = screen.getByLabelText("Mängija 1 nimi");
  const errorId = firstName.getAttribute("aria-describedby");
  expect(firstName).toHaveAttribute("aria-invalid", "true");
  expect(errorId).not.toBeNull();
  expect(document.getElementById(errorId!)).toHaveAttribute("role", "alert");
});

it("keeps the parody disclaimer visible below the primary action", () => {
  render(<GameSetup onStart={vi.fn()} />);

  const action = screen.getByRole("button", { name: "Alusta mängu" });
  const notice = screen.getByLabelText("Paroodia märkus");

  expect(notice).toBeVisible();
  expect(action.compareDocumentPosition(notice) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});
