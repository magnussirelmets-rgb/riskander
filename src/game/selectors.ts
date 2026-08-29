import type { GameState, PlayerState } from "./types";

const SUPPLIER_BANKRUPTCY_THRESHOLD = 100;
const STATE_BANKRUPTCY_THRESHOLD = 80;

export function selectEscapedPlayers(game: GameState): PlayerState[] {
  return game.players
    .filter((player) => player.escaped)
    .sort((left, right) => (left.place ?? Number.MAX_SAFE_INTEGER) - (right.place ?? Number.MAX_SAFE_INTEGER));
}

export function selectGameEnding(game: GameState): "active" | "bankruptcy" | "complete" {
  if (game.players.every((player) => player.escaped)) {
    return "complete";
  }

  if (
    game.sharedDebt.suppliers >= SUPPLIER_BANKRUPTCY_THRESHOLD ||
    game.sharedDebt.state >= STATE_BANKRUPTCY_THRESHOLD
  ) {
    return "bankruptcy";
  }

  return "active";
}
