export type DieValue = 1 | 2 | 3 | 4 | 5 | 6;

export type RiskEffects = {
  paymentDelta: number;
  supplierDebtDelta: number;
  stateDebtDelta: number;
  creditDelta: number;
  progressDelta: number;
};

export type RiskOutcome = {
  kind: "opportunity" | "condition" | "risk" | "happy-ending" | "restart";
  effects: RiskEffects;
};

const OUTCOMES = {
  opportunity: {
    paymentDelta: 20_000,
    supplierDebtDelta: -10,
    stateDebtDelta: -5,
    creditDelta: -10,
    progressDelta: 20,
  },
  condition: {
    paymentDelta: 10_000,
    supplierDebtDelta: 0,
    stateDebtDelta: 5,
    creditDelta: 5,
    progressDelta: 10,
  },
  risk: {
    paymentDelta: 0,
    supplierDebtDelta: 10,
    stateDebtDelta: 5,
    creditDelta: 10,
    progressDelta: 0,
  },
  "happy-ending": {
    paymentDelta: 40_000,
    supplierDebtDelta: -20,
    stateDebtDelta: -10,
    creditDelta: -20,
    progressDelta: 40,
  },
  restart: {
    paymentDelta: 0,
    supplierDebtDelta: 5,
    stateDebtDelta: 5,
    creditDelta: 5,
    progressDelta: -20,
  },
} as const satisfies Record<RiskOutcome["kind"], RiskEffects>;

export function resolveRiskRoll(blue: DieValue, red: DieValue): RiskOutcome {
  if (blue === 6 && red === 6) {
    return outcome("happy-ending");
  }

  if (blue === 1 && red === 1) {
    return outcome("restart");
  }

  if (blue > red) {
    return outcome("opportunity");
  }

  if (blue === red) {
    return outcome("condition");
  }

  return outcome("risk");
}

function outcome(kind: RiskOutcome["kind"]): RiskOutcome {
  return { kind, effects: { ...OUTCOMES[kind] } };
}
