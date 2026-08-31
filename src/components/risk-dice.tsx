"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useId, useRef, useState } from "react";
import { DICE_CONTENT } from "@/game/content";
import type { DieValue } from "@/game/risk";

type DicePair = {
  blue: DieValue;
  red: DieValue;
};

type RiskDiceProps = {
  onResolve(result: DicePair): void;
  onSingleReroll?(result: DicePair, die: "blue" | "red"): void;
  initialResult?: DicePair;
  allowSingleDie?: boolean;
  singleDieOnly?: boolean;
  reducedMotion?: boolean;
};

type DiceMode = "digital" | "physical";
type RerollTarget = "both" | "blue" | "red";

const DIE_VALUES: readonly DieValue[] = [1, 2, 3, 4, 5, 6];
const ROLL_DURATION_MS = 600;

export function RiskDice({
  onResolve,
  onSingleReroll,
  initialResult,
  allowSingleDie = false,
  singleDieOnly = false,
  reducedMotion = false,
}: RiskDiceProps) {
  const systemReducedMotion = useReducedMotion();
  const shouldReduceMotion = reducedMotion || systemReducedMotion === true;
  const [mode, setMode] = useState<DiceMode>("digital");
  const [manualBlue, setManualBlue] = useState<DieValue>(initialResult?.blue ?? 1);
  const [manualRed, setManualRed] = useState<DieValue>(initialResult?.red ?? 1);
  const [result, setResult] = useState<DicePair | null>(initialResult ?? null);
  const [announcement, setAnnouncement] = useState("");
  const [rerollTarget, setRerollTarget] = useState<RerollTarget>(singleDieOnly ? "blue" : "both");
  const [isResolving, setIsResolving] = useState(false);
  const resolvingRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const id = useId();

  useEffect(() => () => {
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    resolvingRef.current = false;
  }, []);

  const canRerollSingleDie = allowSingleDie && result !== null;
  const effectiveTarget = canRerollSingleDie ? (singleDieOnly && rerollTarget === "both" ? "blue" : rerollTarget) : "both";

  function establish(finalResult: DicePair) {
    timerRef.current = null;
    resolvingRef.current = false;
    setIsResolving(false);
    setResult(finalResult);
    setManualBlue(finalResult.blue);
    setManualRed(finalResult.red);
    setAnnouncement(DICE_CONTENT.result(finalResult.blue, finalResult.red));
    if (singleDieOnly && effectiveTarget !== "both" && onSingleReroll) {
      onSingleReroll(finalResult, effectiveTarget);
    } else {
      onResolve(finalResult);
    }
  }

  function rollDigitally() {
    if (resolvingRef.current) return;

    const finalResult: DicePair = {
      blue: effectiveTarget === "red" && result ? result.blue : randomDie(),
      red: effectiveTarget === "blue" && result ? result.red : randomDie(),
    };
    resolvingRef.current = true;
    setIsResolving(true);

    if (shouldReduceMotion) {
      establish(finalResult);
      return;
    }

    timerRef.current = setTimeout(() => establish(finalResult), ROLL_DURATION_MS);
  }

  function confirmPhysicalResult() {
    if (resolvingRef.current) return;
    establish({
      blue: effectiveTarget === "red" && result ? result.blue : manualBlue,
      red: effectiveTarget === "blue" && result ? result.red : manualRed,
    });
  }

  const visibleBlue = mode === "physical" ? manualBlue : result?.blue ?? null;
  const visibleRed = mode === "physical" ? manualRed : result?.red ?? null;
  const motionTurns = isResolving && !shouldReduceMotion ? 360 : 0;

  return (
    <div className="risk-dice">
      <fieldset className="risk-dice__mode">
        <legend>{DICE_CONTENT.modeLegend}</legend>
        <div className="risk-dice__mode-options">
          <label htmlFor={`${id}-digital`}>
            <input
              id={`${id}-digital`}
              type="radio"
              name={`${id}-mode`}
              value="digital"
              checked={mode === "digital"}
              disabled={isResolving}
              onChange={() => setMode("digital")}
            />
            {DICE_CONTENT.digitalMode}
          </label>
          <label htmlFor={`${id}-physical`}>
            <input
              id={`${id}-physical`}
              type="radio"
              name={`${id}-mode`}
              value="physical"
              checked={mode === "physical"}
              disabled={isResolving}
              onChange={() => setMode("physical")}
            />
            {DICE_CONTENT.physicalMode}
          </label>
        </div>
      </fieldset>

      <div className="risk-dice__instruments" role="group" aria-label={DICE_CONTENT.pairLabel}>
        <DieInstrument
          kind="blue"
          label={DICE_CONTENT.opportunityLabel}
          meaning={DICE_CONTENT.opportunityMeaning}
          value={visibleBlue}
          rotation={motionTurns}
        />
        <span className="risk-dice__air-link" aria-hidden="true"><i /></span>
        <DieInstrument
          kind="red"
          label={DICE_CONTENT.riskLabel}
          meaning={DICE_CONTENT.riskMeaning}
          value={visibleRed}
          rotation={-motionTurns}
        />
      </div>

      {canRerollSingleDie ? (
        <fieldset className="risk-dice__reroll">
          <legend>{DICE_CONTENT.rerollLegend}</legend>
          {!singleDieOnly ? <RerollOption id={`${id}-both`} name={`${id}-reroll`} value="both" label={DICE_CONTENT.rerollBoth} current={rerollTarget} onChange={setRerollTarget} /> : null}
          <RerollOption id={`${id}-blue`} name={`${id}-reroll`} value="blue" label={DICE_CONTENT.rerollBlue} current={rerollTarget} onChange={setRerollTarget} />
          <RerollOption id={`${id}-red`} name={`${id}-reroll`} value="red" label={DICE_CONTENT.rerollRed} current={rerollTarget} onChange={setRerollTarget} />
        </fieldset>
      ) : null}

      {mode === "physical" ? (
        <div className="risk-dice__manual">
          <DieField id={`${id}-blue-value`} label={DICE_CONTENT.opportunityLabel} value={manualBlue} disabled={isResolving || effectiveTarget === "red"} onChange={setManualBlue} />
          <DieField id={`${id}-red-value`} label={DICE_CONTENT.riskLabel} value={manualRed} disabled={isResolving || effectiveTarget === "blue"} onChange={setManualRed} />
          <button className="primary-action" type="button" disabled={isResolving} onClick={confirmPhysicalResult}>
            {DICE_CONTENT.confirmPhysical}
          </button>
        </div>
      ) : (
        <button className="primary-action risk-dice__roll" type="button" disabled={isResolving} onClick={rollDigitally}>
          {isResolving ? DICE_CONTENT.rolling : DICE_CONTENT.digitalRoll}
        </button>
      )}

      <p
        className="risk-dice__announcement"
        aria-live="polite"
        aria-atomic="true"
        data-testid="dice-result-announcement"
      >
        {announcement}
      </p>
    </div>
  );
}

function DieInstrument({ kind, label, meaning, value, rotation }: {
  kind: "blue" | "red";
  label: string;
  meaning: string;
  value: DieValue | null;
  rotation: number;
}) {
  return (
    <div className={`risk-dice__instrument risk-dice__instrument--${kind}`}>
      <span>{label}</span>
      <motion.output
        aria-label={DICE_CONTENT.dieResult(label, value ?? "—")}
        animate={{ rotate: rotation, scale: rotation === 0 ? 1 : [1, 0.88, 1] }}
        transition={{ duration: rotation === 0 ? 0 : ROLL_DURATION_MS / 1000, ease: "easeInOut" }}
      >
        {value ?? "—"}
      </motion.output>
      <small>{meaning}</small>
    </div>
  );
}

function DieField({ id, label, value, disabled, onChange }: {
  id: string;
  label: string;
  value: DieValue;
  disabled: boolean;
  onChange(value: DieValue): void;
}) {
  return (
    <div className="risk-dice__field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} disabled={disabled} onChange={(event) => onChange(Number(event.target.value) as DieValue)}>
        {DIE_VALUES.map((die) => <option key={die} value={die}>{die}</option>)}
      </select>
    </div>
  );
}

function RerollOption({ id, name, value, label, current, onChange }: {
  id: string;
  name: string;
  value: RerollTarget;
  label: string;
  current: RerollTarget;
  onChange(value: RerollTarget): void;
}) {
  return (
    <label htmlFor={id}>
      <input id={id} type="radio" name={name} value={value} checked={current === value} onChange={() => onChange(value)} />
      {label}
    </label>
  );
}

function randomDie(): DieValue {
  return (Math.floor(Math.random() * 6) + 1) as DieValue;
}
