"use client";

import { useEffect, useReducer } from "react";
import { GameSetup } from "@/components/game-setup";
import { GameBoard } from "@/components/game-board";
import { EndScreen } from "@/components/end-screen";
import { ParodyNotice } from "@/components/parody-notice";
import { createGame } from "@/game/create-game";
import { clearGame, isValidGameState, loadGame, saveGame } from "@/game/persistence";
import { gameReducer, type GameAction } from "@/game/reducer";
import type { CreateGameInput, GameState } from "@/game/types";

type CoordinatorState = {
  hydrated: boolean;
  game: GameState | null;
};

type CoordinatorAction =
  | { type: "HYDRATE"; game: GameState | null }
  | { type: "SET_GAME"; game: GameState }
  | { type: "CLEAR_GAME" }
  | { type: "GAME_ACTION"; action: GameAction };

const INITIAL_STATE: CoordinatorState = { hydrated: false, game: null };

function coordinatorReducer(state: CoordinatorState, action: CoordinatorAction): CoordinatorState {
  switch (action.type) {
    case "HYDRATE":
      return state.hydrated ? state : { hydrated: true, game: action.game };
    case "SET_GAME":
      return { hydrated: true, game: action.game };
    case "CLEAR_GAME":
      return { hydrated: true, game: null };
    case "GAME_ACTION":
      return state.game === null ? state : { ...state, game: gameReducer(state.game, action.action) };
  }
}

export function GameApp() {
  const [state, dispatch] = useReducer(coordinatorReducer, INITIAL_STATE);

  useEffect(() => {
    dispatch({ type: "HYDRATE", game: loadGame(window.localStorage) });
  }, []);

  useEffect(() => {
    if (!state.hydrated || state.game === null || !isValidGameState(state.game)) return;
    saveGame(window.localStorage, state.game);
  }, [state.game, state.hydrated]);

  function startGame(input: CreateGameInput) {
    dispatch({ type: "SET_GAME", game: createGame(input) });
  }

  function restartGame() {
    clearGame(window.localStorage);
    dispatch({ type: "CLEAR_GAME" });
  }

  if (!state.hydrated) {
    return (
      <section aria-labelledby="game-loading-title">
        <h2 id="game-loading-title">Mängu laadimine</h2>
        <p role="status">Kontrollime, kas selles seadmes on pooleliolev mäng.</p>
        <ParodyNotice compact />
      </section>
    );
  }

  if (state.game === null) return <GameSetup onStart={startGame} />;

  if (state.game.phase === "escaped") {
    return <EndScreen game={state.game} onRestart={restartGame} />;
  }

  if (state.game.phase === "bankruptcy") {
    return <EndScreen game={state.game} onRestart={restartGame} />;
  }

  if (state.game.phase === "complete") {
    return <EndScreen game={state.game} onRestart={restartGame} />;
  }

  return <GameBoard game={state.game} dispatch={(action) => dispatch({ type: "GAME_ACTION", action })} />;
}
