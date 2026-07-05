// Tip pooling & bill-dealing engine.
//
// Rule: bartenders each take a full pile; bar porters split one shared pile
// among themselves. Every bartender pile is the same whole-dollar amount,
// every porter pile is the same whole-dollar amount. Piles are filled with
// the actual bills on hand (largest first), so when there isn't enough of a
// denomination for every pile, piles reach the same value via different
// bills instead of failing. Bills too large for any pile are "broken" into
// smaller ones first (as a bartender would at the till). Whatever can't be
// placed — odd bills plus sub-dollar cents — is the remainder to settle by
// hand.

export type Bills = Record<number, number>;

export const DENOMS = [100, 50, 20, 10, 5, 1] as const;

export function fmt(n: number): string {
  return (
    "$" +
    (Math.round((n || 0) * 100) / 100).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

export interface Chip {
  k: string;
  txt: string;
}

export function chipsFrom(obj: Bills): Chip[] {
  return DENOMS.filter((d) => (obj[d] || 0) > 0).map((d) => ({
    k: "k" + d,
    txt: `${obj[d]} × $${d}`,
  }));
}

export function sumBills(obj: Bills): number {
  return DENOMS.reduce((s, d) => s + d * (obj[d] || 0), 0);
}

// Break one oversized bill into the largest denominations that DO fit a
// pile, adding the change into the available pool.
function breakInto(amount: number, cap: number, avail: Bills): void {
  let x = amount;
  for (const d of DENOMS) {
    if (d <= cap) {
      const c = Math.floor(x / d);
      avail[d] = (avail[d] || 0) + c;
      x -= c * d;
    }
  }
}

interface Pile {
  type: "b" | "p";
  target: number;
  rem: number;
  bills: Bills;
}

interface BuiltPiles {
  piles: Pile[];
  remainder: Bills;
  broken: Bills;
}

function buildPiles(
  bills: Bills,
  B: number,
  P: number,
  bClean: number,
  pClean: number
): BuiltPiles {
  const avail: Bills = {};
  DENOMS.forEach((d) => {
    avail[d] = bills[d] || 0;
  });

  const cap = Math.max(bClean, P > 0 ? pClean : 0);
  const broken: Bills = {};
  if (cap >= 1) {
    for (const d of DENOMS) {
      while (d > cap && avail[d] > 0) {
        broken[d] = (broken[d] || 0) + 1;
        avail[d]--;
        breakInto(d, cap, avail);
      }
    }
  }

  const piles: Pile[] = [];
  for (let i = 0; i < B; i++) piles.push({ type: "b", target: bClean, rem: bClean, bills: {} });
  for (let i = 0; i < P; i++) piles.push({ type: "p", target: pClean, rem: pClean, bills: {} });

  for (const pile of piles) {
    for (const d of DENOMS) {
      while (avail[d] > 0 && pile.rem >= d) {
        pile.bills[d] = (pile.bills[d] || 0) + 1;
        pile.rem -= d;
        avail[d]--;
      }
    }
  }

  return { piles, remainder: avail, broken };
}

export interface PileGroup {
  k: string;
  count: number;
  chips: Chip[];
  valueFmt: string;
  short: boolean;
  shortFmt: string;
}

// Collapse identical piles into groups so the UI shows "×5 [bills]" rather
// than repeating every pile.
function groupPiles(piles: Pile[]): PileGroup[] {
  const map = new Map<string, { count: number; bills: Bills; rem: number; target: number }>();
  for (const p of piles) {
    const sig = DENOMS.map((d) => p.bills[d] || 0).join("-");
    if (!map.has(sig)) map.set(sig, { count: 0, bills: p.bills, rem: p.rem, target: p.target });
    map.get(sig)!.count++;
  }
  const groups = [...map.values()].sort(
    (a, b) => b.count - a.count || b.target - b.rem - (a.target - a.rem)
  );
  return groups.map((g, i) => ({
    k: "g" + i,
    count: g.count,
    chips: chipsFrom(g.bills),
    valueFmt: fmt(g.target - g.rem),
    short: g.rem > 0.5,
    shortFmt: fmt(g.rem),
  }));
}

export interface TipSplitInput {
  bartenders: number;
  porters: number;
  bills: Bills;
}

export interface TipSplitResult {
  pool: number;
  poolFmt: string;
  sharesLabel: string;
  bClean: number;
  pClean: number;
  perBartenderFmt: string;
  perPorterFmt: string;
  exactBartenderFmt: string;
  exactPorterFmt: string;
  hasBartenders: boolean;
  hasPorters: boolean;
  bartenderGroups: PileGroup[];
  porterGroups: PileGroup[];
  bartenderNote: string;
  porterNote: string;
  brokenChips: Chip[];
  hasBroken: boolean;
  remainderChips: Chip[];
  remainderFmt: string;
  remainderNote: string;
}

export function computeSplit(input: TipSplitInput): TipSplitResult {
  const { bartenders: B, porters: P, bills } = input;
  const pool = sumBills(bills);
  const totalShares = B + (P > 0 ? 1 : 0);
  const perShare = totalShares > 0 ? pool / totalShares : 0; // one full pile
  const perPorter = P > 0 ? perShare / P : 0;

  // Every bartender pile is identical, every porter pile is identical, each
  // rounded down to a whole dollar. The sub-dollar slivers that can't divide
  // evenly collect into the remainder to settle by hand.
  const bClean = B > 0 ? Math.floor(perShare + 1e-9) : 0;
  const pClean = P > 0 ? Math.floor(perPorter + 1e-9) : 0;

  const built = buildPiles(bills, B, P, bClean, pClean);
  const bartenderGroups = groupPiles(built.piles.filter((p) => p.type === "b"));
  const porterGroups = groupPiles(built.piles.filter((p) => p.type === "p"));
  const brokenChips = chipsFrom(built.broken);
  const realRemainder = sumBills(built.remainder);

  const sharesLabel =
    totalShares > 0
      ? P > 0
        ? `${totalShares} piles · ${B} bartender + 1 porter`
        : `${totalShares} bartender piles`
      : "no crew set";

  return {
    pool,
    poolFmt: fmt(pool),
    sharesLabel,
    bClean,
    pClean,
    perBartenderFmt: fmt(bClean),
    perPorterFmt: fmt(pClean),
    exactBartenderFmt: fmt(perShare),
    exactPorterFmt: fmt(perPorter),
    hasBartenders: B > 0,
    hasPorters: P > 0,
    bartenderGroups,
    porterGroups,
    bartenderNote:
      bartenderGroups.length > 1
        ? `Not enough of every bill to match — piles vary but each totals ${fmt(bClean)}`
        : "Every bartender pile is identical",
    porterNote:
      porterGroups.length > 1
        ? `Piles vary but each totals ${fmt(pClean)}`
        : "Every porter pile is identical",
    brokenChips,
    hasBroken: brokenChips.length > 0,
    remainderChips: chipsFrom(built.remainder),
    remainderFmt: fmt(realRemainder),
    remainderNote: realRemainder > 0 ? "won't divide evenly — split by hand" : "everything divided evenly",
  };
}
