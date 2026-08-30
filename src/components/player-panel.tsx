import { BOARD_CONTENT, ROLES } from "@/game/content";
import type { PlayerState } from "@/game/types";

type PlayerPanelProps = {
  player: PlayerState;
  active: boolean;
};

const currency = new Intl.NumberFormat("et-EE", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});

export function PlayerPanel({ player, active }: PlayerPanelProps) {
  const role = ROLES.find((candidate) => candidate.id === player.roleId);
  const invoicePercent = player.invoiceTotal > 0
    ? Math.min(100, Math.round((player.invoicePaid / player.invoiceTotal) * 100))
    : 100;
  const creditPercent = player.creditLimit > 0
    ? Math.min(100, Math.round((player.creditUsed / player.creditLimit) * 100))
    : 0;

  return (
    <article className={`player-panel${active ? " player-panel--active" : ""}`} aria-current={active ? "true" : undefined}>
      <header className="player-panel__header">
        <div>
          <h4>{player.name}</h4>
          <p>{role?.name}</p>
        </div>
        <div className="status-stack">
          {active ? <span className="status-label status-label--active">{BOARD_CONTENT.activePlayer}</span> : null}
          {player.stopped ? <span className="status-label status-label--risk">{BOARD_CONTENT.stoppedPlayer}</span> : null}
          {player.escaped ? <span className="status-label status-label--escaped">{BOARD_CONTENT.escapedPlayer}</span> : null}
        </div>
      </header>

      <dl className="player-panel__metrics">
        <div>
          <dt>{BOARD_CONTENT.invoice}</dt>
          <dd>{currency.format(player.invoicePaid)} / {currency.format(player.invoiceTotal)}</dd>
          <progress aria-label={`${player.name} põhiarve`} max={100} value={invoicePercent} />
        </div>
        <div>
          <dt>{BOARD_CONTENT.credit}</dt>
          <dd>{player.creditUsed} / {player.creditLimit}</dd>
          <progress aria-label={`${player.name} tarnijakrediit`} max={100} value={creditPercent} />
        </div>
      </dl>
      <p className="promise-count">{BOARD_CONTENT.promises} {player.promises}</p>
    </article>
  );
}
