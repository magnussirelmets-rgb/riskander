# RISKander Companion MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a polished, local-first web companion that guides 2–4 players through a complete RISKander prototype game with regions, credit, red/blue risk dice, projects, payments, escape, and bankruptcy.

**Architecture:** A Next.js App Router client application renders a single guided-game surface. A framework-independent TypeScript rules engine owns all state transitions; React components only render state and dispatch typed actions. Game state is validated and persisted in `localStorage`, while all parody copy lives in a separate content module.

**Tech Stack:** Next.js App Router, React, TypeScript, Tailwind CSS, Framer Motion, Vitest, React Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-08-29-riskander-board-game-design.md`

## Global Constraints

- The first prototype supports exactly 2–4 players.
- A first guided game targets 30 minutes; a repeat game targets 20–25 minutes.
- The four regions are Lääs, Põhi, Lõuna, and Ida; a project card fixes its region.
- The blue die represents opportunity and the red die represents risk.
- All user-visible parody copy is stored outside React components in typed data objects.
- The app requires no account, backend database, or AI API.
- The game persists locally and can recover the last complete turn.
- Every main view displays: “RISKander on satiiriline väljamõeldud projekt ega ole Recander OÜ ametlik mäng ega veebileht.”
- Do not include real people, contacts, projects, invoice numbers, dates, private quotations, or claims about real companies.
- The UI is desktop-first, fully responsive, premium, technical, HVAC-inspired, and not meme-styled.
- The runtime requires Node.js 20.9 or newer.

## File Structure

```text
package.json                         dependency and command manifest
tsconfig.json                        strict TypeScript configuration
next.config.ts                       Next.js configuration
eslint.config.mjs                    Next.js ESLint flat configuration
postcss.config.mjs                   Tailwind PostCSS configuration
vitest.config.ts                     unit/component test configuration
playwright.config.ts                 browser test configuration
src/app/layout.tsx                   document metadata and font setup
src/app/page.tsx                     game application entry point
src/app/globals.css                  Tailwind import, tokens, global styling
src/game/types.ts                    complete public domain model
src/game/content.ts                  parody copy and card definitions
src/game/create-game.ts              validated initial state and region draw
src/game/risk.ts                     red/blue dice outcome resolver
src/game/reducer.ts                  legal game transitions
src/game/selectors.ts                derived UI values and win/loss checks
src/game/persistence.ts              validated local save/restore
src/components/game-app.tsx          setup/game/ending screen coordinator
src/components/game-setup.tsx        player-count and role selection
src/components/game-board.tsx        main guided-turn composition
src/components/economy-tracks.tsx    shared debt and regional trust display
src/components/player-panel.tsx      player invoice, credit, and promises
src/components/risk-dice.tsx         physical/manual dice interaction
src/components/action-card.tsx       current instruction and choices
src/components/parody-notice.tsx     mandatory safety notice
src/components/end-screen.tsx        escape order or bankruptcy summary
src/test/setup.ts                    DOM matcher setup
src/test/fixtures.ts                 typed game-state builders for tests
src/game/*.test.ts                   unit tests for rules and persistence
src/components/*.test.tsx            component behavior tests
e2e/guided-game.spec.ts              complete first-turn browser path
```

---

### Task 1: Project shell and mandatory parody notice

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `next.config.ts`
- Create: `eslint.config.mjs`
- Create: `postcss.config.mjs`
- Create: `vitest.config.ts`
- Create: `src/test/setup.ts`
- Create: `src/app/layout.tsx`
- Create: `src/app/page.tsx`
- Create: `src/app/globals.css`
- Create: `src/components/parody-notice.tsx`
- Test: `src/components/parody-notice.test.tsx`

**Interfaces:**
- Produces: `ParodyNotice({ compact?: boolean }): JSX.Element`
- Produces: scripts `dev`, `build`, `lint`, `test`, `test:run`, and `test:e2e`

- [ ] **Step 1: Initialize version control**

Run: `git init`

Expected: a new `.git` directory in the project root.

- [ ] **Step 2: Create the dependency and tool configuration**

Create `package.json` with this exact script surface:

```json
{
  "name": "riskander-companion",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "eslint .",
    "test": "vitest",
    "test:run": "vitest run",
    "test:e2e": "playwright test"
  },
  "dependencies": {
    "framer-motion": "^12.0.0",
    "next": "^16.0.0",
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "zod": "^4.0.0"
  },
  "devDependencies": {
    "@playwright/test": "^1.50.0",
    "@tailwindcss/postcss": "^4.0.0",
    "@testing-library/jest-dom": "^6.0.0",
    "@testing-library/react": "^16.0.0",
    "@types/node": "^22.0.0",
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "eslint": "^9.0.0",
    "eslint-config-next": "^16.0.0",
    "jsdom": "^26.0.0",
    "tailwindcss": "^4.0.0",
    "typescript": "^5.7.0",
    "vitest": "^3.0.0"
  }
}
```

Create the configuration files with these contents:

```json
// tsconfig.json
{
  "compilerOptions": {
    "target": "ES2017",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": false,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "react-jsx",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./src/*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

```ts
// next.config.ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {};
export default nextConfig;
```

```js
// postcss.config.mjs
const config = { plugins: { "@tailwindcss/postcss": {} } };
export default config;
```

```js
// eslint.config.mjs
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

export default defineConfig([
  ...nextVitals,
  globalIgnores([".next/**", "coverage/**", "playwright-report/**", "next-env.d.ts"]),
]);
```

```ts
// vitest.config.ts
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { environment: "jsdom", setupFiles: ["./src/test/setup.ts"] },
});
```

```ts
// src/test/setup.ts
import "@testing-library/jest-dom/vitest";
```

- [ ] **Step 3: Install dependencies**

Run: `npm install`

Expected: `node_modules` and `package-lock.json` are created with no unresolved peer dependency error.

- [ ] **Step 4: Write the failing notice test**

```tsx
import { render, screen } from "@testing-library/react";
import { ParodyNotice } from "./parody-notice";

it("states that RISKander is an unofficial fictional parody", () => {
  render(<ParodyNotice />);
  expect(
    screen.getByText(
      "RISKander on satiiriline väljamõeldud projekt ega ole Recander OÜ ametlik mäng ega veebileht.",
    ),
  ).toBeVisible();
});
```

- [ ] **Step 5: Run the notice test and verify failure**

Run: `npm run test:run -- src/components/parody-notice.test.tsx`

Expected: FAIL because `./parody-notice` does not exist.

- [ ] **Step 6: Implement the notice and application shell**

Implement `ParodyNotice` as a semantic `<aside aria-label="Paroodia märkus">`. Render it from `src/app/page.tsx`. Add metadata title `RISKander — juhendatud lauamäng` and description `Kõik riskid ühest kohast.` in `layout.tsx`. In `globals.css`, define technical navy, steel, signal-red, opportunity-blue, paper, and muted tokens; use an airy grid background and visible focus rings.

- [ ] **Step 7: Run the notice test and production build**

Run: `npm run test:run -- src/components/parody-notice.test.tsx && npm run build`

Expected: one passing test and a successful Next.js production build.

- [ ] **Step 8: Commit the shell**

```bash
git add package.json package-lock.json tsconfig.json next.config.ts postcss.config.mjs eslint.config.mjs vitest.config.ts src
git commit -m "feat: scaffold RISKander companion"
```

---

### Task 2: Typed game model and deterministic game creation

**Files:**
- Create: `src/game/types.ts`
- Create: `src/game/content.ts`
- Create: `src/game/create-game.ts`
- Create: `src/test/fixtures.ts`
- Test: `src/game/create-game.test.ts`

**Interfaces:**
- Produces: `createGame(input: CreateGameInput, random?: RandomSource): GameState`
- Produces: `RandomSource = { int(min: number, max: number): number }`
- Produces: `REGIONS`, `ROLES`, `PROJECTS`, and `PARODY_NOTICE`
- Produces: typed fixture builders `gameFixture`, `gameAtEvent`, `criticalityFixture`, `paymentWindowFixture`, `escapeFixture`, `bankruptcyFixture`, `stoppedContractorFixture`, `activePlayer`, and `escapedPlayer`

- [ ] **Step 1: Write the failing deterministic creation test**

```ts
import { createGame } from "./create-game";

const fixed = { int: () => 0 };

it("creates four randomized region states and two active players", () => {
  const game = createGame(
    { playerNames: ["Marta", "Joonas"], roleIds: ["ventilation", "supplier"] },
    fixed,
  );

  expect(game.players).toHaveLength(2);
  expect(game.regions.map((region) => region.id)).toEqual(["west", "north", "south", "east"]);
  expect(game.regions.every((region) => region.marketCondition === "invoice-14")).toBe(true);
  expect(game.phase).toBe("turn-start");
  expect(game.sharedDebt).toEqual({ suppliers: 20, state: 20 });
});
```

- [ ] **Step 2: Run the creation test and verify failure**

Run: `npm run test:run -- src/game/create-game.test.ts`

Expected: FAIL because `createGame` is missing.

- [ ] **Step 3: Define the public domain model**

Define exact unions for:

```ts
export type RegionId = "west" | "north" | "south" | "east";
export type RoleId = "ventilation" | "pipes" | "automation" | "supplier";
export type GamePhase =
  | "turn-start"
  | "move"
  | "event"
  | "criticality-roll"
  | "payment-window"
  | "turn-end"
  | "escaped"
  | "bankruptcy"
  | "complete";
export type MarketCondition = "invoice-14" | "prepay-50" | "prepay-100";
```

Define `PlayerState`, `RegionState`, `ProjectState`, `SharedDebt`, `TurnSnapshot`, and `GameState` with readonly IDs, bounded numeric tracks from 0–100, an ordered `log: GameLogEntry[]`, and `lastCompleteTurn: TurnSnapshot | null`.

- [ ] **Step 4: Implement content and deterministic creation**

Create all four roles with one numeric modifier each. Create four starter project definitions, one per region. Implement `createGame` so it rejects player counts outside 2–4, duplicate role selections, and blank names. Use the injected `RandomSource` to draw region conditions so unit tests never depend on `Math.random`.

In `src/test/fixtures.ts`, export builders with these exact signatures:

```ts
export function activePlayer(overrides?: Partial<PlayerState>): PlayerState;
export function escapedPlayer(overrides?: Partial<PlayerState>): PlayerState;
export function gameFixture(overrides?: Partial<GameState>): GameState;
export function gameAtEvent(overrides?: Partial<GameState>): GameState;
export function criticalityFixture(overrides?: Partial<GameState>): GameState;
export function paymentWindowFixture(overrides?: Partial<GameState>): GameState;
export function escapeFixture(overrides?: Partial<GameState>): GameState;
export function bankruptcyFixture(overrides?: Partial<GameState>): GameState;
export function stoppedContractorFixture(overrides?: Partial<GameState>): GameState;
```

Each builder must return a complete valid object and merge only the explicitly supplied top-level overrides.

- [ ] **Step 5: Run the creation tests**

Run: `npm run test:run -- src/game/create-game.test.ts`

Expected: PASS for deterministic creation and validation cases.

- [ ] **Step 6: Commit the model**

```bash
git add src/game
git commit -m "feat: add typed RISKander game model"
```

---

### Task 3: Red/blue risk resolver and core selectors

**Files:**
- Create: `src/game/risk.ts`
- Create: `src/game/selectors.ts`
- Test: `src/game/risk.test.ts`
- Test: `src/game/selectors.test.ts`

**Interfaces:**
- Produces: `resolveRiskRoll(blue: DieValue, red: DieValue): RiskOutcome`
- Produces: `selectEscapedPlayers(game: GameState): PlayerState[]`
- Produces: `selectGameEnding(game: GameState): "active" | "bankruptcy" | "complete"`

- [ ] **Step 1: Write the failing risk table test**

```ts
import { resolveRiskRoll } from "./risk";

it.each([
  [5, 2, "opportunity"],
  [3, 3, "condition"],
  [2, 5, "risk"],
  [6, 6, "happy-ending"],
  [1, 1, "restart"],
] as const)("maps blue %i and red %i to %s", (blue, red, kind) => {
  expect(resolveRiskRoll(blue, red).kind).toBe(kind);
});
```

- [ ] **Step 2: Run the risk test and verify failure**

Run: `npm run test:run -- src/game/risk.test.ts`

Expected: FAIL because `resolveRiskRoll` is missing.

- [ ] **Step 3: Implement the risk outcome table**

Define `DieValue = 1 | 2 | 3 | 4 | 5 | 6`. Return typed effects containing `paymentDelta`, `supplierDebtDelta`, `stateDebtDelta`, `creditDelta`, and `progressDelta`. Handle double-six and double-one before ordinary comparison.

- [ ] **Step 4: Write selector tests for escape and bankruptcy**

```ts
it("preserves escaped places when remaining players enter bankruptcy", () => {
  const game = gameFixture({
    players: [escapedPlayer({ place: 1 }), activePlayer()],
    sharedDebt: { suppliers: 100, state: 82 },
  });
  expect(selectGameEnding(game)).toBe("bankruptcy");
  expect(selectEscapedPlayers(game)[0]?.place).toBe(1);
});
```

- [ ] **Step 5: Implement selectors and run both suites**

Run: `npm run test:run -- src/game/risk.test.ts src/game/selectors.test.ts`

Expected: all risk-table and ending-selector tests pass.

- [ ] **Step 6: Commit risk rules**

```bash
git add src/game/risk.ts src/game/risk.test.ts src/game/selectors.ts src/game/selectors.test.ts
git commit -m "feat: resolve opportunity and risk dice"
```

---

### Task 4: Turn reducer, payment domino, promises, and escape

**Files:**
- Create: `src/game/reducer.ts`
- Test: `src/game/reducer.test.ts`

**Interfaces:**
- Consumes: `GameState`, `RiskOutcome`, and content IDs from Tasks 2–3
- Produces: `gameReducer(state: GameState, action: GameAction): GameState`
- Produces: discriminated `GameAction` union
- Produces: `returnThreshold(promises: 1 | 2 | 3): DieValue`
- Produces: `allocateOnePayment(game: GameState, target: PaymentTarget): GameState`

- [ ] **Step 1: Write the failing new-project transition test**

```ts
it("pulls every active player into chaos when a new project opens", () => {
  const next = gameReducer(gameAtEvent(), { type: "OPEN_PROJECT", projectId: "glass-office" });
  expect(next.projects).toHaveLength(1);
  expect(next.players.filter((player) => !player.escaped).every((player) => player.creditUsed > 0)).toBe(true);
  expect(next.phase).toBe("criticality-roll");
});
```

- [ ] **Step 2: Run the reducer test and verify failure**

Run: `npm run test:run -- src/game/reducer.test.ts`

Expected: FAIL because `gameReducer` is missing.

- [ ] **Step 3: Implement legal phase transitions**

Implement actions:

```ts
type GameAction =
  | { type: "START_TURN" }
  | { type: "MOVE"; spaces: number }
  | { type: "OPEN_PROJECT"; projectId: string }
  | { type: "ROLL_CRITICALITY"; blue: DieValue; red: DieValue }
  | { type: "ALLOCATE_PAYMENT"; target: PaymentTarget }
  | { type: "ADD_PROMISES"; playerId: string; count: 1 | 2 | 3 }
  | { type: "ROLL_RETURN"; playerId: string; die: DieValue }
  | { type: "TRIGGER_FRESH_CONTRACTOR"; projectId: string }
  | { type: "ESCAPE_PLAYER"; playerId: string }
  | { type: "END_TURN" }
  | { type: "UNDO_TURN" };
```

Reject illegal actions by returning unchanged state plus a log entry with `kind: "rule-warning"`. Clamp all tracks to 0–100.

- [ ] **Step 4: Add focused reducer tests**

Add these focused tests:

```ts
it("lowers the return threshold as promises accumulate", () => {
  expect(returnThreshold(1)).toBe(6);
  expect(returnThreshold(2)).toBe(5);
  expect(returnThreshold(3)).toBe(4);
});

it("allocates one payment target per ordinary window", () => {
  const fixture = paymentWindowFixture();
  const next = allocateOnePayment(fixture, {
    kind: "player",
    playerId: fixture.players[0]!.id,
    amount: 12_000,
  });
  expect(next.players[0]!.invoicePaid).toBe(fixture.players[0]!.invoicePaid + 12_000);
  expect(next.phase).toBe("turn-end");
});

it("locks an escaped player out of future obligations", () => {
  const fixture = escapeFixture();
  const next = gameReducer(fixture, { type: "ESCAPE_PLAYER", playerId: fixture.players[0]!.id });
  expect(next.players[0]).toMatchObject({ escaped: true, place: 1, creditLocked: true });
});
```

- [ ] **Step 5: Run reducer and complete unit suites**

Run: `npm run test:run -- src/game`

Expected: all game engine tests pass.

- [ ] **Step 6: Commit turn rules**

```bash
git add src/game/reducer.ts src/game/reducer.test.ts
git commit -m "feat: implement guided turn engine"
```

---

### Task 5: Validated local persistence and recovery

**Files:**
- Create: `src/game/persistence.ts`
- Test: `src/game/persistence.test.ts`

**Interfaces:**
- Consumes: `GameState`
- Produces: `saveGame(storage: Storage, game: GameState): void`
- Produces: `loadGame(storage: Storage): GameState | null`
- Produces: `restoreLastCompleteTurn(game: GameState): GameState`

- [ ] **Step 1: Write the failing corrupt-save test**

```ts
it("returns null without overwriting a corrupt save", () => {
  localStorage.setItem("riskander.game.v1", '{"players":"broken"}');
  expect(loadGame(localStorage)).toBeNull();
  expect(localStorage.getItem("riskander.game.v1")).toBe('{"players":"broken"}');
});
```

- [ ] **Step 2: Run the persistence test and verify failure**

Run: `npm run test:run -- src/game/persistence.test.ts`

Expected: FAIL because `loadGame` is missing.

- [ ] **Step 3: Implement versioned Zod validation**

Persist `{ version: 1, savedAt: string, game: GameState }` under `riskander.game.v1`. Validate before returning. `restoreLastCompleteTurn` must use `lastCompleteTurn` and refuse to invent missing state.

- [ ] **Step 4: Run persistence tests**

Run: `npm run test:run -- src/game/persistence.test.ts`

Expected: valid games round-trip, corrupt games return null, and restore returns the last complete turn.

- [ ] **Step 5: Commit persistence**

```bash
git add src/game/persistence.ts src/game/persistence.test.ts
git commit -m "feat: persist and recover local games"
```

---

### Task 6: Setup screen and guided game coordinator

**Files:**
- Create: `src/components/game-app.tsx`
- Create: `src/components/game-setup.tsx`
- Modify: `src/app/page.tsx`
- Test: `src/components/game-setup.test.tsx`
- Test: `src/components/game-app.test.tsx`

**Interfaces:**
- Consumes: `createGame`, `gameReducer`, `saveGame`, and `loadGame`
- Produces: `GameApp(): JSX.Element`
- Produces: `GameSetup({ onStart }): JSX.Element`

- [ ] **Step 1: Write the failing two-player setup test**

```tsx
it("starts a game with two named players and unique roles", async () => {
  const onStart = vi.fn();
  render(<GameSetup onStart={onStart} />);
  await userEvent.click(screen.getByRole("button", { name: "2 mängijat" }));
  await userEvent.type(screen.getByLabelText("Mängija 1 nimi"), "Marta");
  await userEvent.type(screen.getByLabelText("Mängija 2 nimi"), "Joonas");
  await userEvent.click(screen.getByRole("button", { name: "Alusta mängu" }));
  expect(onStart).toHaveBeenCalledOnce();
});
```

- [ ] **Step 2: Run the setup test and verify failure**

Run: `npm run test:run -- src/components/game-setup.test.tsx`

Expected: FAIL because `GameSetup` is missing.

- [ ] **Step 3: Implement accessible setup controls**

Use a `<fieldset>` for player count, labeled inputs for names, and unique role selects. Disable start until all names are non-empty and roles are unique. Keep the disclaimer visible below the primary action.

- [ ] **Step 4: Implement `GameApp` coordination**

Use `useReducer(gameReducer, null, loadOrCreate)` only inside `GameApp`. Show setup when no game exists, the game board for active phases, and the end screen for bankruptcy or complete. Save state in an effect only after schema validation.

- [ ] **Step 5: Run setup and coordinator tests**

Run: `npm run test:run -- src/components/game-setup.test.tsx src/components/game-app.test.tsx`

Expected: setup starts a valid game, a saved game resumes, and an invalid save returns to setup.

- [ ] **Step 6: Commit setup flow**

```bash
git add src/app/page.tsx src/components
git commit -m "feat: add guided game setup"
```

---

### Task 7: Main play surface and physical-game prompts

**Files:**
- Create: `src/components/game-board.tsx`
- Create: `src/components/economy-tracks.tsx`
- Create: `src/components/player-panel.tsx`
- Create: `src/components/action-card.tsx`
- Test: `src/components/game-board.test.tsx`

**Interfaces:**
- Consumes: `GameState` and `(action: GameAction) => void`
- Produces: `GameBoard({ game, dispatch }): JSX.Element`

- [ ] **Step 1: Write the failing guided-instruction test**

```tsx
it("shows both the digital instruction and the matching physical action", () => {
  render(<GameBoard game={criticalityFixture()} dispatch={vi.fn()} />);
  expect(screen.getByText("Tõesta makse kriitilisus")).toBeVisible();
  expect(screen.getByText("Võta projektijuhi telefonimärk.")).toBeVisible();
  expect(screen.getByText("Tarnijate arved")).toBeVisible();
});
```

- [ ] **Step 2: Run the board test and verify failure**

Run: `npm run test:run -- src/components/game-board.test.tsx`

Expected: FAIL because `GameBoard` is missing.

- [ ] **Step 3: Implement the composed board layout**

Create a two-column desktop layout: main action card and physical prompt on the left, players/economy/regions on the right. Stack to one column below 800 px. Economy tracks use text, percentage, and pattern in addition to color.

- [ ] **Step 4: Map phases to typed instructions**

Create `PHASE_CONTENT: Record<GamePhase, PhaseContent>` in `content.ts`. `ActionCard` renders only actions legal in the current phase. Every button dispatches one exact `GameAction`.

- [ ] **Step 5: Run board and accessibility assertions**

Run: `npm run test:run -- src/components/game-board.test.tsx`

Expected: criticality, payment, turn-end, and bankruptcy fixtures show correct actions and physical prompts.

- [ ] **Step 6: Commit play surface**

```bash
git add src/components src/game/content.ts
git commit -m "feat: render guided physical game surface"
```

---

### Task 8: Animated red/blue dice and manual input

**Files:**
- Create: `src/components/risk-dice.tsx`
- Test: `src/components/risk-dice.test.tsx`

**Interfaces:**
- Produces: `RiskDice({ onResolve, allowSingleDie, reducedMotion }): JSX.Element`
- Calls: `onResolve({ blue: DieValue, red: DieValue }): void`

- [ ] **Step 1: Write the failing manual-roll test**

```tsx
it("submits a physical blue and red die result", async () => {
  const onResolve = vi.fn();
  render(<RiskDice onResolve={onResolve} />);
  await userEvent.selectOptions(screen.getByLabelText("Sinine täring"), "5");
  await userEvent.selectOptions(screen.getByLabelText("Punane täring"), "2");
  await userEvent.click(screen.getByRole("button", { name: "Kinnita veeretus" }));
  expect(onResolve).toHaveBeenCalledWith({ blue: 5, red: 2 });
});
```

- [ ] **Step 2: Run the dice test and verify failure**

Run: `npm run test:run -- src/components/risk-dice.test.tsx`

Expected: FAIL because `RiskDice` is missing.

- [ ] **Step 3: Implement physical and digital dice modes**

Provide two tabs: `Veereta rakenduses` and `Sisesta füüsiline tulemus`. Animate digital dice with Framer Motion for at most 700 ms, respect `prefers-reduced-motion`, and announce the final result through `aria-live="polite"`.

- [ ] **Step 4: Run dice tests**

Run: `npm run test:run -- src/components/risk-dice.test.tsx`

Expected: manual values dispatch exactly once, digital values stay within 1–6, and reduced-motion mode skips rotation.

- [ ] **Step 5: Commit dice interaction**

```bash
git add src/components/risk-dice.tsx src/components/risk-dice.test.tsx
git commit -m "feat: add opportunity and risk dice"
```

---

### Task 9: Fresh Contractor, happy ending, and end screen

**Files:**
- Create: `src/components/end-screen.tsx`
- Modify: `src/game/content.ts`
- Modify: `src/game/reducer.ts`
- Modify: `src/components/game-board.tsx`
- Test: `src/components/end-screen.test.tsx`
- Test: `src/game/special-events.test.ts`

**Interfaces:**
- Consumes: reducer and component interfaces from Tasks 4 and 7
- Produces: complete Fresh Contractor, happy-ending, escape, and bankruptcy flows

- [ ] **Step 1: Write the failing special-event test**

```ts
it("keeps the old contractor in the game when Fresh Contractor starts", () => {
  const next = gameReducer(stoppedContractorFixture(), {
    type: "TRIGGER_FRESH_CONTRACTOR",
    projectId: "glass-office",
  });
  expect(next.players[0]).toMatchObject({ escaped: false, invoicePaid: 0 });
  expect(next.projects[0]?.freshContractorStatus).toBe("searching");
});
```

- [ ] **Step 2: Run the special-event test and verify failure**

Run: `npm run test:run -- src/game/special-events.test.ts`

Expected: FAIL because the project state has no Fresh Contractor transition.

- [ ] **Step 3: Implement special-event transitions and copy**

Add the exact branded line `A breath of fresh air — with a serious smell of bullshit.` to `content.ts`. Implement return thresholds, regional availability modifier, happy-ending payment for up to two targets, three-promise reroll, and escaped-player support action.

- [ ] **Step 4: Write the end-screen test**

```tsx
it("ranks escaped players and labels players left in the system", () => {
  render(<EndScreen game={bankruptcyFixture()} onRestart={vi.fn()} />);
  expect(screen.getByText("1. koht")).toBeVisible();
  expect(screen.getByText("Süsteemi jäänud")).toBeVisible();
  expect(screen.getByText(/strateegilisel mereretriidil/i)).toBeVisible();
  expect(screen.getByText(/RISKander on satiiriline/i)).toBeVisible();
});
```

Implement `EndScreen` with buttons `Uus mäng` and `Jaga kokkuvõtet`. Sharing uses `navigator.share` when present and clipboard text otherwise. Use the `bankruptcyFixture` builder defined in Task 2.

- [ ] **Step 5: Run all unit and component tests**

Run: `npm run test:run`

Expected: all suites pass with no unhandled console error.

- [ ] **Step 6: Commit special and end flows**

```bash
git add src/game src/components
git commit -m "feat: complete RISKander escape and collapse flows"
```

---

### Task 10: Browser journey, responsive polish, and prototype handoff

**Files:**
- Create: `playwright.config.ts`
- Create: `e2e/guided-game.spec.ts`
- Modify: `src/app/globals.css`
- Modify: `README.md`

**Interfaces:**
- Validates: complete public application behavior
- Produces: documented local prototype and repeatable browser test

- [ ] **Step 1: Write the failing browser journey**

```ts
import { expect, test } from "@playwright/test";

test("two players reach the first payment decision", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "2 mängijat" }).click();
  await page.getByLabel("Mängija 1 nimi").fill("Marta");
  await page.getByLabel("Mängija 2 nimi").fill("Joonas");
  await page.getByRole("button", { name: "Alusta mängu" }).click();
  await expect(page.getByText("VOOR 1")).toBeVisible();
  await page.getByRole("button", { name: "Alusta käiku" }).click();
  await expect(page.getByText(/füüsilisel laual/i)).toBeVisible();
  await expect(page.getByText(/RISKander on satiiriline/i)).toBeVisible();
});
```

- [ ] **Step 2: Run the browser test and verify failure**

Run: `npx playwright install chromium && npm run test:e2e`

Expected: FAIL at the first missing or mismatched production interaction.

- [ ] **Step 3: Complete responsive and visual polish**

Use the approved premium HVAC direction: strong typographic hierarchy, technical grid, restrained airflow animation, steel surfaces, opportunity blue, risk red, and generous whitespace. Add these explicit layout constraints to `globals.css`:

```css
.game-shell { width: min(100% - 32px, 1440px); margin-inline: auto; }
.game-layout { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(320px, .65fr); gap: 24px; }
@media (max-width: 800px) {
  .game-shell { width: min(100% - 20px, 720px); }
  .game-layout { grid-template-columns: 1fr; }
  button, select, input { min-height: 44px; }
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: .01ms !important; transition-duration: .01ms !important; }
}
```

At 360 px, verify no horizontal scrolling. At 1440 px, verify the main action remains within the first viewport.

- [ ] **Step 4: Add the README runbook**

Document exact commands:

```bash
npm install
npm run dev
npm run test:run
npm run test:e2e
npm run build
```

State that the physical prototype is the next plan and list the required pieces for the current digital playtest: two colored d6 dice, four placeholder pawns, and paper promise/credit markers.

- [ ] **Step 5: Run the complete verification suite**

Run: `npm run test:run && npm run build && npm run test:e2e`

Expected: all unit/component tests pass, Next.js builds successfully, and the Chromium journey passes at desktop and mobile widths.

- [ ] **Step 6: Commit the verified MVP**

```bash
git add .
git commit -m "feat: deliver playable RISKander companion MVP"
```

## Follow-up Plan Boundary

The physical print-and-play prototype is intentionally a separate plan. It will consume the validated rules and copy from this MVP, then produce a printable board, role cards, project cards, markers, quick-start sheet, and manufacturing-ready dimensions. Splitting it avoids polishing physical assets before the digital rules survive real playtests.
