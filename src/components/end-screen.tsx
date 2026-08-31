"use client";

import { useState } from "react";
import { ParodyNotice } from "@/components/parody-notice";
import { END_SCREEN_CONTENT } from "@/game/content";
import { selectEscapedPlayers } from "@/game/selectors";
import type { GameState } from "@/game/types";

type EndScreenProps = {
  game: GameState;
  onRestart(): void;
};

export function EndScreen({ game, onRestart }: EndScreenProps) {
  const [shareStatus, setShareStatus] = useState("");
  const escaped = selectEscapedPlayers(game);
  const remaining = game.players.filter((player) => !player.escaped);
  const heading = game.phase === "bankruptcy"
    ? END_SCREEN_CONTENT.bankruptcyHeading
    : game.phase === "escaped"
      ? END_SCREEN_CONTENT.escapedHeading
      : END_SCREEN_CONTENT.completeHeading;

  async function shareSummary() {
    const text = createSummary(game);
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title: END_SCREEN_CONTENT.shareTitle, text });
      } else {
        await navigator.clipboard.writeText(text);
      }
      setShareStatus(END_SCREEN_CONTENT.shared);
    } catch {
      setShareStatus(END_SCREEN_CONTENT.shareFailed);
    }
  }

  return (
    <section className="end-screen" aria-labelledby="end-screen-title">
      <span className="section-code">X / RISKANDER</span>
      <h2 id="end-screen-title">{heading}</h2>
      {game.phase === "bankruptcy" ? <p>{END_SCREEN_CONTENT.retreat}</p> : null}

      {escaped.length > 0 ? (
        <section aria-labelledby="escaped-ranking-title">
          <h3 id="escaped-ranking-title">{END_SCREEN_CONTENT.escapedList}</h3>
          <ol>
            {escaped.map((player) => <li key={player.id}><strong>{player.place}. koht</strong> <span>{player.name}</span></li>)}
          </ol>
        </section>
      ) : null}

      {remaining.length > 0 ? (
        <section aria-labelledby="remaining-players-title">
          <h3 id="remaining-players-title">{END_SCREEN_CONTENT.remainingList}</h3>
          <ul>{remaining.map((player) => <li key={player.id}>{player.name}</li>)}</ul>
        </section>
      ) : null}

      <div className="phase-controls phase-controls--inline">
        <button className="primary-action" type="button" onClick={onRestart}>{END_SCREEN_CONTENT.newGame}</button>
        <button type="button" onClick={shareSummary}>{END_SCREEN_CONTENT.share}</button>
      </div>
      <p role="status" aria-live="polite" aria-atomic="true">{shareStatus}</p>
      <ParodyNotice compact />
    </section>
  );
}

function createSummary(game: GameState): string {
  const ranked = selectEscapedPlayers(game).map((player) => `${player.place}. koht: ${player.name}`);
  const remaining = game.players.filter((player) => !player.escaped).map((player) => player.name);
  return [
    END_SCREEN_CONTENT.shareTitle,
    ...ranked,
    remaining.length > 0 ? `Süsteemi jäänud: ${remaining.join(", ")}` : "Kõik pääsesid süsteemist.",
  ].join("\n");
}
