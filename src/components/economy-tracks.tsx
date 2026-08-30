import { BOARD_CONTENT } from "@/game/content";
import type { SharedDebt } from "@/game/types";

type EconomyTracksProps = {
  debt: SharedDebt;
};

export function EconomyTracks({ debt }: EconomyTracksProps) {
  return (
    <section className="economy-panel" aria-labelledby="economy-heading">
      <header className="section-heading">
        <span className="section-code" aria-hidden="true">P / 02</span>
        <h3 id="economy-heading">{BOARD_CONTENT.economyHeading}</h3>
      </header>

      <div className="pressure-manifold">
        <DebtGauge kind="suppliers" label={BOARD_CONTENT.supplierDebt} value={debt.suppliers} />
        <div className="manifold-pipe" aria-hidden="true">
          <span className="manifold-valve" />
        </div>
        <DebtGauge kind="state" label={BOARD_CONTENT.stateDebt} value={debt.state} note={BOARD_CONTENT.arrestLine} />
      </div>
    </section>
  );
}

type DebtGaugeProps = {
  kind: "suppliers" | "state";
  label: string;
  value: number;
  note?: string;
};

function DebtGauge({ kind, label, value, note }: DebtGaugeProps) {
  return (
    <div className="debt-gauge">
      <div className="debt-gauge__readout">
        <span>{label}</span>
        <strong>{value}%</strong>
      </div>
      <div
        aria-label={`${label} ${value}%`}
        aria-valuemax={100}
        aria-valuemin={0}
        aria-valuenow={value}
        className="debt-gauge__well"
        role="progressbar"
      >
        <span
          className={`debt-gauge__fill debt-gauge__fill--${kind}`}
          style={{ height: `${value}%` }}
        />
        <span className="debt-gauge__ticks" aria-hidden="true" />
      </div>
      {note ? <small>{note}</small> : null}
    </div>
  );
}
