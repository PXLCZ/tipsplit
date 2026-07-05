import { fmt, type PileGroup } from "./engine";
import { useTipSplit } from "./useTipSplit";
import "./App.css";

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

function App() {
  const { state, result, denoms, setBartenders, setPorters, setBill, setShiftDate, setWorked } =
    useTipSplit();

  const parseBillInput = (raw: string): number => {
    const n = parseInt(raw.replace(/[^0-9]/g, ""), 10);
    return Number.isNaN(n) ? 0 : n;
  };

  return (
    <div className="page">
      <div className="app-shell">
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
                <div
                  className="denom-subtotal"
                  style={{ color: sub > 0 ? "#9aa4ab" : "#4a5359" }}
                >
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
                <span className="result-title--bartender">
                  Each bartender ({state.bartenders})
                </span>
                <span className="result-fair">fair {result.exactBartenderFmt}</span>
              </div>
              <div className="result-value result-value--bartender">
                {result.perBartenderFmt}
              </div>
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
        </div>
      </div>
    </div>
  );
}

export default App;
