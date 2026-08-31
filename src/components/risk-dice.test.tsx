import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RiskDice } from "./risk-dice";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("RiskDice", () => {
  it("submits a physical blue and red die result exactly once", async () => {
    const user = userEvent.setup();
    const onResolve = vi.fn();
    render(<RiskDice onResolve={onResolve} />);

    await user.click(screen.getByRole("radio", { name: "Sisesta füüsiline tulemus" }));
    await user.selectOptions(screen.getByLabelText("Sinine täring"), "5");
    await user.selectOptions(screen.getByLabelText("Punane täring"), "2");
    await user.click(screen.getByRole("button", { name: "Kinnita veeretus" }));

    expect(onResolve).toHaveBeenCalledOnce();
    expect(onResolve).toHaveBeenCalledWith({ blue: 5, red: 2 });
  });

  it("keeps a digital result within the two dice ranges until the roll completes", () => {
    vi.useFakeTimers();
    vi.spyOn(Math, "random").mockReturnValueOnce(0).mockReturnValueOnce(0.999);
    const onResolve = vi.fn();
    render(<RiskDice onResolve={onResolve} />);

    fireEvent.click(screen.getByRole("button", { name: "Veereta täringuid" }));
    expect(onResolve).not.toHaveBeenCalled();

    act(() => vi.advanceTimersByTime(700));

    expect(onResolve).toHaveBeenCalledOnce();
    expect(onResolve).toHaveBeenCalledWith({ blue: 1, red: 6 });
  });

  it("resolves immediately when reduced motion is requested", () => {
    vi.spyOn(Math, "random").mockReturnValueOnce(0.5).mockReturnValueOnce(0.2);
    const onResolve = vi.fn();
    render(<RiskDice onResolve={onResolve} reducedMotion />);

    fireEvent.click(screen.getByRole("button", { name: "Veereta täringuid" }));

    expect(onResolve).toHaveBeenCalledOnce();
    expect(onResolve).toHaveBeenCalledWith({ blue: 4, red: 2 });
  });

  it("announces only the established final values in a polite live region", () => {
    vi.spyOn(Math, "random").mockReturnValueOnce(0.5).mockReturnValueOnce(0.2);
    render(<RiskDice onResolve={vi.fn()} reducedMotion />);

    const liveRegion = screen.getByTestId("dice-result-announcement");
    expect(liveRegion).toHaveAttribute("aria-live", "polite");
    expect(liveRegion).toBeEmptyDOMElement();

    fireEvent.click(screen.getByRole("button", { name: "Veereta täringuid" }));

    expect(liveRegion).toHaveTextContent("Tulemus: sinine 4, punane 2.");
  });

  it("prevents a duplicate digital submission while a roll is resolving", () => {
    vi.useFakeTimers();
    vi.spyOn(Math, "random").mockReturnValue(0.4);
    const onResolve = vi.fn();
    render(<RiskDice onResolve={onResolve} />);

    const rollButton = screen.getByRole("button", { name: "Veereta täringuid" });
    fireEvent.click(rollButton);
    expect(rollButton).toBeDisabled();
    fireEvent.click(rollButton);

    act(() => vi.advanceTimersByTime(700));

    expect(onResolve).toHaveBeenCalledOnce();
  });

  it("cancels an unresolved roll when it unmounts", () => {
    vi.useFakeTimers();
    const onResolve = vi.fn();
    const { unmount } = render(<RiskDice onResolve={onResolve} />);

    fireEvent.click(screen.getByRole("button", { name: "Veereta täringuid" }));
    unmount();
    act(() => vi.advanceTimersByTime(700));

    expect(onResolve).not.toHaveBeenCalled();
  });

  it("rerolls one selected die only after a prior pair exists", () => {
    vi.spyOn(Math, "random")
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0.999)
      .mockReturnValueOnce(0.5);
    const onResolve = vi.fn();
    render(<RiskDice onResolve={onResolve} allowSingleDie reducedMotion />);

    expect(screen.queryByRole("radio", { name: "Veereta ainult sinine" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Veereta täringuid" }));
    fireEvent.click(screen.getByRole("radio", { name: "Veereta ainult sinine" }));
    fireEvent.click(screen.getByRole("button", { name: "Veereta täringuid" }));

    expect(onResolve).toHaveBeenNthCalledWith(1, { blue: 1, red: 6 });
    expect(onResolve).toHaveBeenNthCalledWith(2, { blue: 4, red: 6 });
  });

  it("uses an established pair for one single-die-only reroll", async () => {
    const user = userEvent.setup();
    const onResolve = vi.fn();
    const onSingleReroll = vi.fn();
    render(
      <RiskDice
        onResolve={onResolve}
        onSingleReroll={onSingleReroll}
        initialResult={{ blue: 6, red: 2 }}
        allowSingleDie
        singleDieOnly
        reducedMotion
      />,
    );

    expect(screen.queryByRole("radio", { name: "Veereta mõlemad" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "Veereta ainult punane" }));
    await user.click(screen.getByRole("radio", { name: "Sisesta füüsiline tulemus" }));
    await user.selectOptions(screen.getByLabelText("Punane täring"), "6");
    await user.click(screen.getByRole("button", { name: "Kinnita veeretus" }));

    expect(onResolve).not.toHaveBeenCalled();
    expect(onSingleReroll).toHaveBeenCalledOnce();
    expect(onSingleReroll).toHaveBeenCalledWith({ blue: 6, red: 6 }, "red");
  });
});
