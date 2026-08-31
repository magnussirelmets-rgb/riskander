import { render, screen } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import Home from "./page";

beforeEach(() => {
  localStorage.clear();
});

it("hosts the guided game coordinator", async () => {
  render(<Home />);

  expect(screen.getByRole("heading", { name: "RISKander", level: 1 })).toBeVisible();
  expect(
    screen.getByRole("img", {
      name: "RISKander — circular airflows around a diamond-shaped plate heat exchanger",
    }),
  ).toHaveAttribute("src", expect.stringContaining("/brand/riskander-logo.svg"));
  expect(await screen.findByRole("heading", { name: "Mängu seadistamine" })).toBeVisible();
});
