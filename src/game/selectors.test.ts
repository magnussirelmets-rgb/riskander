import { expect, it } from "vitest";
import { activePlayer, escapedPlayer, gameFixture } from "@/test/fixtures";
import { boundedTrack } from "./types";
import { selectEscapedPlayers, selectGameEnding } from "./selectors";

it("preserves escaped places when remaining players enter bankruptcy", () => {
  const game = gameFixture({
    players: [escapedPlayer({ place: 1 }), activePlayer()],
    sharedDebt: { suppliers: boundedTrack(100), state: boundedTrack(82) },
  });

  expect(selectGameEnding(game)).toBe("bankruptcy");
  expect(selectEscapedPlayers(game)[0]?.place).toBe(1);
});

it("completes when every player has escaped", () => {
  const game = gameFixture({
    players: [escapedPlayer({ place: 2 }), escapedPlayer({ id: "player-2", place: 1 })],
  });

  expect(selectGameEnding(game)).toBe("complete");
  expect(selectEscapedPlayers(game).map((player) => player.place)).toEqual([1, 2]);
});

it("remains active before an ending condition", () => {
  expect(selectGameEnding(gameFixture())).toBe("active");
});
