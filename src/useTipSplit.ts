import { useEffect, useMemo, useState } from "react";
import { computeSplit, DENOMS, type Bills, type TipSplitResult } from "./engine";

const STORAGE_KEY = "tip-split:v1";

export interface TipSplitState {
  bartenders: number;
  porters: number;
  bills: Bills;
  shiftDate: string;
  worked: string;
}

function todayISO(): string {
  const d = new Date();
  const tz = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tz).toISOString().slice(0, 10);
}

const DEFAULT_STATE: TipSplitState = {
  bartenders: 7,
  porters: 3,
  bills: { 100: 2, 50: 3, 20: 10, 10: 8, 5: 12, 1: 40 },
  shiftDate: todayISO(),
  worked: "",
};

function loadState(): TipSplitState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_STATE,
      ...parsed,
      bills: { ...DEFAULT_STATE.bills, ...(parsed.bills || {}) },
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function useTipSplit() {
  const [state, setState] = useState<TipSplitState>(loadState);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const setBartenders = (n: number) =>
    setState((s) => ({ ...s, bartenders: Math.max(0, n) }));
  const setPorters = (n: number) =>
    setState((s) => ({ ...s, porters: Math.max(0, n) }));
  const setBill = (d: number, n: number) =>
    setState((s) => ({ ...s, bills: { ...s.bills, [d]: Math.max(0, n) } }));
  const setShiftDate = (v: string) => setState((s) => ({ ...s, shiftDate: v }));
  const setWorked = (v: string) => setState((s) => ({ ...s, worked: v }));

  const result: TipSplitResult = useMemo(
    () => computeSplit({ bartenders: state.bartenders, porters: state.porters, bills: state.bills }),
    [state.bartenders, state.porters, state.bills]
  );

  return { state, result, denoms: DENOMS, setBartenders, setPorters, setBill, setShiftDate, setWorked };
}
