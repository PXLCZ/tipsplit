import { useEffect, useMemo, useState } from "react";
import { computeSplit, DENOMS, type Bills, type TipSplitResult } from "./engine";

const STORAGE_KEY = "tip-split:v1";
const HISTORY_KEY = "tip-split:history:v1";

export interface TipSplitState {
  bartenders: number;
  porters: number;
  bills: Bills;
  shiftDate: string;
  worked: string;
}

// A saved shift is a snapshot of the draft, keyed by date — saving again on
// the same date overwrites that date's entry rather than piling up dupes.
export interface SavedShift {
  shiftDate: string;
  bartenders: number;
  porters: number;
  bills: Bills;
  worked: string;
  savedAt: string;
}

export function todayISO(): string {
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

const BLANK_BILLS: Bills = { 100: 0, 50: 0, 20: 0, 10: 0, 5: 0, 1: 0 };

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

function loadHistory(): SavedShift[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function useTipSplit() {
  const [state, setState] = useState<TipSplitState>(loadState);
  const [history, setHistory] = useState<SavedShift[]>(loadHistory);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  useEffect(() => {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  }, [history]);

  const setBartenders = (n: number) =>
    setState((s) => ({ ...s, bartenders: Math.max(0, n) }));
  const setPorters = (n: number) =>
    setState((s) => ({ ...s, porters: Math.max(0, n) }));
  const setBill = (d: number, n: number) =>
    setState((s) => ({ ...s, bills: { ...s.bills, [d]: Math.max(0, n) } }));
  const setShiftDate = (v: string) => setState((s) => ({ ...s, shiftDate: v }));
  const setWorked = (v: string) => setState((s) => ({ ...s, worked: v }));

  // Reset the on-screen draft to a blank slate. Saved history is untouched.
  const clearDraft = () =>
    setState({ bartenders: 0, porters: 0, bills: { ...BLANK_BILLS }, shiftDate: todayISO(), worked: "" });

  // Upsert the current draft into history, keyed by its shift date.
  const saveShift = () => {
    const snapshot: SavedShift = {
      shiftDate: state.shiftDate,
      bartenders: state.bartenders,
      porters: state.porters,
      bills: state.bills,
      worked: state.worked,
      savedAt: new Date().toISOString(),
    };
    setHistory((h) => {
      const rest = h.filter((s) => s.shiftDate !== snapshot.shiftDate);
      return [...rest, snapshot].sort((a, b) => b.shiftDate.localeCompare(a.shiftDate));
    });
  };

  const deleteShift = (shiftDate: string) =>
    setHistory((h) => h.filter((s) => s.shiftDate !== shiftDate));

  const loadShift = (shift: SavedShift) =>
    setState({
      bartenders: shift.bartenders,
      porters: shift.porters,
      bills: shift.bills,
      worked: shift.worked,
      shiftDate: shift.shiftDate,
    });

  const result: TipSplitResult = useMemo(
    () => computeSplit({ bartenders: state.bartenders, porters: state.porters, bills: state.bills }),
    [state.bartenders, state.porters, state.bills]
  );

  return {
    state,
    result,
    denoms: DENOMS,
    setBartenders,
    setPorters,
    setBill,
    setShiftDate,
    setWorked,
    clearDraft,
    history,
    saveShift,
    deleteShift,
    loadShift,
  };
}
