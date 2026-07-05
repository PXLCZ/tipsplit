import { useState } from "react";
import { computeSplit, fmt, type PileGroup } from "./engine";
import { useTipSplit, type SavedShift, type TipSplitState } from "./useTipSplit";
import "./App.css";

function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function Stepper({
  value,
  onChange,
}: {
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="stepper">
      <button
        type="button"
        className="stepper-btn"
        onClick={() => onChange(Math.max(0, value - 1))}
        aria-label="decrease"
      >
        −
      </button>
      <span className="stepper-value">{value}</span>
      <button
        type="button"
        className="stepper-btn"
        onClick={() => onChange(value + 1)}
        aria-label="increase"
      >
        +
      </button>
    </div>
  );
}

function PileGroups({
  groups,
  role,
}: {
  groups: PileGroup[];
  role: "bartender" | "porter";
}) {
  return (
    <>
      {groups.map((g) => (
        <div className="pile-group" key={g.k}>
          <span className={`pile-count-chip pile-count-chip--${role}`}>×{g.count}</span>
          {g.chips.map((c) => (
            <span className={`bill-chip bill-chip--${role}`} key={c.k}>
              {c.txt}
            </span>
          ))}
          {g.short && <span className="short-label">{g.shortFmt} short</span>}
        </div>
      ))}
    </>
  );
}

function ClearConfirmModal({ onCancel, onConfirm }: { onCancel: () => void; onConfirm: () => void }) {
  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-title">Start a new shift?</div>
        <div className="modal-body">
          This clears the crew, drawer count, and notes on screen. Anything you've saved to
          history stays put.
        </div>
        <div className="modal-actions">
          <button type="button" className="modal-btn modal-btn--ghost" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="modal-btn modal-btn--danger" onClick={onConfirm}>
            Clear
          </button>
        </div>
      </div>
    </div>
  );
}

function HistoryScreen({
  shifts,
  onBack,
  onLoad,
  onDelete,
}: {
  shifts: SavedShift[];
  onBack: () => void;
  onLoad: (shift: SavedShift) => void;
  onDelete: (shiftDate: string) => void;
}) {
  const [expanded, setExpanded] = useState<string | null>(null);

  return (
    <>
      <div className="app-header">
        <div>
          <button type="button" className="back-btn" onClick={onBack}>
            ‹ Back
          </button>
          <h1 className="app-title" style={{ marginTop: 8 }}>
            Shift history
          </h1>
          <div className="app-subtitle">
            {shifts.length} saved {shifts.length === 1 ? "shift" : "shifts"}
          </div>
        </div>
      </div>

      {shifts.length === 0 ? (
        <div className="card history-empty">
          No shifts saved yet. Save one from the calculator to see it here.
        </div>
      ) : (
        <div className="history-list">
          {shifts.map((shift) => {
            const result = computeSplit({
              bartenders: shift.bartenders,
              porters: shift.porters,
              bills: shift.bills,
            });
            const isOpen = expanded === shift.shiftDate;
            return (
              <div className="history-item" key={shift.shiftDate}>
                <button
                  type="button"
                  className="history-item-header"
                  onClick={() => setExpanded(isOpen ? null : shift.shiftDate)}
                >
                  <div>
                    <div className="history-item-date">{formatDate(shift.shiftDate)}</div>
                    <div className="history-item-summary">
                      {shift.bartenders} bartender{shift.bartenders === 1 ? "" : "s"} ·{" "}
                      {shift.porters} porter{shift.porters === 1 ? "" : "s"} · {result.poolFmt}
                    </div>
                  </div>
                  <span className="history-item-chevron">{isOpen ? "−" : "+"}</span>
                </button>

                {isOpen && (
                  <div className="history-item-body">
                    <div className="history-item-row">
                      <span>Each bartender</span>
                      <span>{result.perBartenderFmt}</span>
                    </div>
                    <div className="history-item-row">
                      <span>Each porter</span>
                      <span>{result.perPorterFmt}</span>
                    </div>
                    <div className="history-item-row">
                      <span>Remainder</span>
                      <span>{result.remainderFmt}</span>
                    </div>
                    {shift.worked && <div className="history-item-notes">{shift.worked}</div>}
                    <div className="history-item-actions">
                      <button type="button" className="ghost-btn" onClick={() => onLoad(shift)}>
                        Load into calculator
                      </button>
                      <button
                        type="button"
                        className="ghost-btn ghost-btn--danger"
                        onClick={() => onDelete(shift.shiftDate)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

function CalculatorScreen({
  state,
  result,
  denoms,
  setBartenders,
  setPorters,
  setBill,
  setShiftDate,
  setWorked,
  historyCount,
  onOpenHistory,
  onOpenClearConfirm,
  onSave,
  justSaved,
}: {
  state: TipSplitState;
  result: ReturnType<typeof useTipSplit>["result"];
  denoms: readonly number[];
  setBartenders: (n: number) => void;
  setPorters: (n: number) => void;
  setBill: (d: number, n: number) => void;
  setShiftDate: (v: string) => void;
  setWorked: (v: string) => void;
  historyCount: number;
  onOpenHistory: () => void;
  onOpenClearConfirm: () => void;
  onSave: () => void;
  justSaved: boolean;
}) {
  const parseBillInput = (raw: string): number => {
    const n = parseInt(raw.replace(/[^0-9]/g, ""), 10);
    return Number.isNaN(n) ? 0 : n;
  };

  return (
    <>
      {/* header */}
      <div className="app-header">
        <div>
          <h1 className="app-title">Tip Split</h1>
          <div className="app-subtitle">Pool the shift, deal the piles</div>
        </div>
        <input
          type="date"
          className="date-input"
          value={state.shiftDate}
          onChange={(e) => setShiftDate(e.target.value)}
        />
      </div>

      <div className="header-actions">
        <button type="button" className="ghost-btn" onClick={onOpenHistory}>
          History{historyCount > 0 ? ` · ${historyCount}` : ""}
        </button>
        <button type="button" className="ghost-btn ghost-btn--danger" onClick={onOpenClearConfirm}>
          Clear
        </button>
      </div>

      {/* who's working */}
      <div className="card">
        <div className="card-label">On the shift</div>

        <div className="crew-row" style={{ marginBottom: 14 }}>
          <div>
            <span className="crew-row-name">Bartenders</span>
            <span className="crew-row-sub">one full pile each</span>
          </div>
          <Stepper value={state.bartenders} onChange={setBartenders} />
        </div>

        <div className="divider" />

        <div className="crew-row">
          <div>
            <span className="crew-row-name">Bar porters</span>
            <span className="crew-row-sub">split one pile between them</span>
          </div>
          <Stepper value={state.porters} onChange={setPorters} />
        </div>

        <div className="pool-row">
          <span className="pool-row-label">Pool splits into</span>
          <span className="pool-row-value">{result.sharesLabel}</span>
        </div>
      </div>

      {/* cash counted */}
      <div className="card">
        <div className="card-header-row">
          <div className="card-label" style={{ marginBottom: 0 }}>
            Cash counted
          </div>
          <div className="card-hint">tap ± per bill</div>
        </div>

        {denoms.map((d) => {
          const count = state.bills[d] || 0;
          const sub = d * count;
          return (
            <div className="denom-row" key={d}>
              <div className="denom-label">${d}</div>
              <div className="denom-stepper">
                <button
                  type="button"
                  className="denom-stepper-btn"
                  onClick={() => setBill(d, Math.max(0, count - 1))}
                  aria-label={`decrease $${d} count`}
                >
                  −
                </button>
                <input
                  className="denom-input"
                  value={count}
                  inputMode="numeric"
                  onChange={(e) => setBill(d, parseBillInput(e.target.value))}
                />
                <button
                  type="button"
                  className="denom-stepper-btn"
                  onClick={() => setBill(d, count + 1)}
                  aria-label={`increase $${d} count`}
                >
                  +
                </button>
              </div>
              <div className="denom-subtotal" style={{ color: sub > 0 ? "#9aa4ab" : "#4a5359" }}>
                {fmt(sub)}
              </div>
            </div>
          );
        })}

        <div className="divider-thin" />
        <div className="total-row">
          <span className="total-row-label">Total pool</span>
          <span className="total-row-value">{result.poolFmt}</span>
        </div>
      </div>

      {/* results */}
      <div className="results">
        {result.hasBartenders && (
          <div className="result-card result-card--bartender">
            <div className="result-header">
              <span className="result-title--bartender">Each bartender ({state.bartenders})</span>
              <span className="result-fair">fair {result.exactBartenderFmt}</span>
            </div>
            <div className="result-value result-value--bartender">{result.perBartenderFmt}</div>
            <PileGroups groups={result.bartenderGroups} role="bartender" />
            <div className="result-note">{result.bartenderNote}</div>
          </div>
        )}

        {result.hasPorters && (
          <div className="result-card result-card--porter">
            <div className="result-header">
              <span className="result-title--porter">Each bar porter ({state.porters})</span>
              <span className="result-fair">fair {result.exactPorterFmt}</span>
            </div>
            <div className="result-value result-value--porter">{result.perPorterFmt}</div>
            <PileGroups groups={result.porterGroups} role="porter" />
            <div className="result-note">{result.porterNote}</div>
          </div>
        )}

        {result.hasBroken && (
          <div className="broken-banner">
            <span className="broken-banner-label">
              Break at the till first — too big for a pile
            </span>
            <div className="broken-chips">
              {result.brokenChips.map((c) => (
                <span className="blue-chip" key={c.k}>
                  {c.txt}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="remainder-row">
          <div>
            <span className="remainder-label">Remainder</span>
            <span className="remainder-note">{result.remainderNote}</span>
          </div>
          <span className="remainder-value">{result.remainderFmt}</span>
        </div>
      </div>

      {/* notes */}
      <div className="card">
        <div className="card-label">Shift notes</div>
        <textarea
          className="notes-textarea"
          value={state.worked}
          onChange={(e) => setWorked(e.target.value)}
          placeholder="Who worked, any adjustments…"
        />
        <div className="save-row">
          <button type="button" className="save-btn" onClick={onSave}>
            Save this shift
          </button>
          <span className="save-hint">
            {justSaved ? "Saved to history ✓" : `Saves as ${formatDate(state.shiftDate)}`}
          </span>
        </div>
      </div>
    </>
  );
}

function App() {
  const {
    state,
    result,
    denoms,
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
  } = useTipSplit();

  const [view, setView] = useState<"calculator" | "history">("calculator");
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  const handleSave = () => {
    saveShift();
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 2000);
  };

  const handleLoad = (shift: SavedShift) => {
    loadShift(shift);
    setView("calculator");
  };

  return (
    <div className="page">
      <div className="app-shell">
        {view === "calculator" ? (
          <CalculatorScreen
            state={state}
            result={result}
            denoms={denoms}
            setBartenders={setBartenders}
            setPorters={setPorters}
            setBill={setBill}
            setShiftDate={setShiftDate}
            setWorked={setWorked}
            historyCount={history.length}
            onOpenHistory={() => setView("history")}
            onOpenClearConfirm={() => setConfirmClearOpen(true)}
            onSave={handleSave}
            justSaved={justSaved}
          />
        ) : (
          <HistoryScreen
            shifts={history}
            onBack={() => setView("calculator")}
            onLoad={handleLoad}
            onDelete={deleteShift}
          />
        )}
      </div>

      {confirmClearOpen && (
        <ClearConfirmModal
          onCancel={() => setConfirmClearOpen(false)}
          onConfirm={() => {
            clearDraft();
            setConfirmClearOpen(false);
          }}
        />
      )}
    </div>
  );
}

export default App;
