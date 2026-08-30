"use client";

import { useState, type FormEvent } from "react";
import { ParodyNotice } from "@/components/parody-notice";
import { ROLES } from "@/game/content";
import type { CreateGameInput, RoleId } from "@/game/types";

type GameSetupProps = {
  onStart(input: CreateGameInput): void;
};

const PLAYER_COUNTS = [2, 3, 4] as const;
const INITIAL_NAMES = ["", "", "", ""];
const INITIAL_ROLES = ROLES.map((role) => role.id);

export function GameSetup({ onStart }: GameSetupProps) {
  const [playerCount, setPlayerCount] = useState<number | null>(null);
  const [names, setNames] = useState(INITIAL_NAMES);
  const [roleIds, setRoleIds] = useState<RoleId[]>(INITIAL_ROLES);
  const [submitted, setSubmitted] = useState(false);

  const visibleNames = playerCount === null ? [] : names.slice(0, playerCount);
  const visibleRoleIds = playerCount === null ? [] : roleIds.slice(0, playerCount);
  const namesAreValid = visibleNames.every((name) => name.trim().length > 0);
  const rolesAreUnique = new Set(visibleRoleIds).size === visibleRoleIds.length;
  const isValid = playerCount !== null && namesAreValid && rolesAreUnique;
  const duplicateRoles = visibleRoleIds.filter(
    (roleId, index, roles) => roles.indexOf(roleId) !== roles.lastIndexOf(roleId),
  );

  function choosePlayerCount(count: number) {
    setPlayerCount(count);
    setSubmitted(false);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);

    if (!isValid) return;

    onStart({
      playerNames: visibleNames.map((name) => name.trim()),
      roleIds: visibleRoleIds,
    });
  }

  return (
    <form aria-labelledby="game-setup-title" noValidate onSubmit={submit}>
      <h2 id="game-setup-title">Mängu seadistamine</h2>

      <fieldset
        aria-describedby={submitted && playerCount === null ? "player-count-error" : undefined}
        aria-invalid={submitted && playerCount === null ? true : undefined}
      >
        <legend>Mängijate arv</legend>
        {PLAYER_COUNTS.map((count) => (
          <button
            aria-pressed={playerCount === count}
            key={count}
            type="button"
            onClick={() => choosePlayerCount(count)}
          >
            {count} mängijat
          </button>
        ))}
        {submitted && playerCount === null ? (
          <p id="player-count-error" role="alert">Vali kaks kuni neli mängijat.</p>
        ) : null}
      </fieldset>

      {visibleNames.map((name, index) => {
        const playerNumber = index + 1;
        const nameId = `player-${playerNumber}-name`;
        const nameErrorId = `${nameId}-error`;
        const roleId = `player-${playerNumber}-role`;
        const roleErrorId = `${roleId}-error`;
        const nameError = submitted && name.trim().length === 0;
        const roleError = submitted && duplicateRoles.includes(visibleRoleIds[index]!);

        return (
          <fieldset key={playerNumber}>
            <legend>Mängija {playerNumber}</legend>

            <label htmlFor={nameId}>Mängija {playerNumber} nimi</label>
            <input
              aria-describedby={nameError ? nameErrorId : undefined}
              aria-invalid={nameError ? true : undefined}
              autoComplete="off"
              id={nameId}
              required
              value={name}
              onChange={(event) => {
                const value = event.target.value;
                setNames((currentNames) => currentNames.map(
                  (currentName, currentIndex) => currentIndex === index ? value : currentName,
                ));
              }}
            />
            {nameError ? (
              <p id={nameErrorId} role="alert">Sisesta mängija nimi.</p>
            ) : null}

            <label htmlFor={roleId}>Mängija {playerNumber} roll</label>
            <select
              aria-describedby={roleError ? roleErrorId : undefined}
              aria-invalid={roleError ? true : undefined}
              id={roleId}
              required
              value={visibleRoleIds[index]}
              onChange={(event) => {
                const value = event.target.value as RoleId;
                setRoleIds((currentRoleIds) => currentRoleIds.map(
                  (currentRoleId, currentIndex) => currentIndex === index ? value : currentRoleId,
                ));
              }}
            >
              {ROLES.map((role) => (
                <option key={role.id} value={role.id}>{role.name}</option>
              ))}
            </select>
            {roleError ? (
              <p id={roleErrorId} role="alert">Vali igale mängijale erinev roll.</p>
            ) : null}
          </fieldset>
        );
      })}

      <button type="submit" disabled={!isValid}>Alusta mängu</button>
      <ParodyNotice compact />
    </form>
  );
}
