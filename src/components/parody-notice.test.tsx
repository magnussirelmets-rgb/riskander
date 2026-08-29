import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { ParodyNotice } from "./parody-notice";

it("states that RISKander is an unofficial fictional parody", () => {
  render(<ParodyNotice />);
  expect(
    screen.getByText(
      "RISKander on satiiriline väljamõeldud projekt ega ole Recander OÜ ametlik mäng ega veebileht.",
    ),
  ).toBeVisible();
});
