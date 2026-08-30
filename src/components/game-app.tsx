"use client";

import { useEffect, useReducer } from "react";
import { GameSetup } from "@/components/game-setup";
import { ParodyNotice } from "@/components/parody-notice";
import { createGame } from "@/game/create-game";
import { isValidGameState, loadGame, saveGame } from "@/game/persistence";
import { gameReducer, type GameAction } from "@/game/reducer";
import type { CreateGameInput, GameState } from "@/game/types";

type CoordinatorState = {
  hydrated: boolean;
  game: GameState | null;
};

type CoordinatorAction =
  | { type: "HYDRATE"; game: GameState | null }
  | { type: "SET_GAME"; game: GameState }
  | { type: "GAME_ACTION"; action: GameAction };

const INITIAL_STATE: CoordinatorState = { hydrated: false, game: null };

function coordinatorReducer(state: CoordinatorState, action: CoordinatorAction): CoordinatorState {
  switch (action.type) {
    case "HYDRATE":
      return state.hydrated ? state : { hydrated: true, game: action.game };
    case "SET_GAME":
      return { hydrated: true, game: action.game };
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

  if (state.game.phase === "bankruptcy") {
    return <EndScreen heading="Mäng lõppes pankrotiga" />;
  }

  if (state.game.phase === "complete") {
    return <EndScreen heading="Mäng on lõppenud" />;
  }

  const activePlayer = state.game.players[state.game.activePlayerIndex];

  return (
    <section aria-labelledby="active-game-title">
      <h2 id="active-game-title">Mäng on pooleli</h2>
      <p>{state.game.round}. voor</p>
      <p>{activePlayer ? `${activePlayer.name} kord` : "Aktiivne mängija puudub"}</p>
      <p>Juhendatud mängulaud lisatakse järgmises etapis.</p>
      <ParodyNotice compact />
    </section>
  );
}

function EndScreen({ heading }: { heading: string }) {
  return (
    <section aria-labelledby="end-screen-title">
      <h2 id="end-screen-title">{heading}</h2>
      <p>Mänguseis on lõpetatud.</p>
      <ParodyNotice compact />
    </section>
  );
}
