# Tip Split

A tip-pooling calculator for bartenders and bar porters. Pool the shift's tips,
count the drawer, and get the exact per-person split plus which bills to
physically pull for each pile.

## How the split works

- Every bartender takes one full pile. Bar porters split one shared pile
  among themselves (e.g. 7 bartenders + 3 porters = 8 piles: 7 for
  bartenders, the 8th split 3 ways).
- Each role's piles are equal, whole-dollar amounts.
- Piles are filled with the actual bills counted — largest first — so when
  there isn't enough of a denomination for every pile, piles still reach the
  same value, just via different bills.
- Bills too large to fit any pile are flagged to break at the till first.
- Whatever can't be evenly placed (odd bills, sub-dollar cents) shows as the
  remainder to settle by hand.

## Development

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```
