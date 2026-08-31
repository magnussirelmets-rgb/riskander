# RISKander

RISKander is a local, guided companion for a fictional satirical board-game prototype about project risk, payment pressure, and improbable escape routes.

> RISKander on satiiriline väljamõeldud projekt ega ole Recander OÜ ametlik mäng ega veebileht.

## Run it locally

Requires Node.js `>=20.9.0`.

```bash
npm install
npm run dev
```

Open the address printed by Next.js (normally `http://localhost:3000`). The game has no account, backend, or networked game service: the current game is saved only in the browser's local storage on that device.

## Check the prototype

```bash
npm run test:run
npm run test:e2e
npm run build -- --webpack
```

The Playwright suite launches the local app and covers a two-player guided journey at desktop and mobile viewports. It assumes a compatible local Chrome installation; run `npx playwright install chromium` if a browser is not already available.

## Table playtest kit

Bring these physical pieces to the table:

- one blue d6 (opportunity);
- one red d6 (risk);
- four placeholder pawns;
- paper promise markers;
- paper credit markers.

The screen guides phases and records the shared state; the dice and pawns keep the session grounded as a board-game playtest.

## What comes next

This MVP is for digital playtesting. Production-ready print files — board, cards, markers, rulebook, and packaging — are the next phase after the tabletop rules have been tuned through real sessions.
