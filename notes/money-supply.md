# More money (December 2026)

The author (2026-12-26): copper should matter in prices, with many goods below 100 copper, but without fractions of a copper counting
for much. So: more money at the start, more money from each mint, and slightly fewer mints. "Just increasing money supply is a temporary
solution, as mints determine long run prices", and only richer mints would make the savings firms start with worth less.

## What changed

| | Before | Now |
|---|---|---|
| Money at the start, every firm and noble, and `STARTING_PRICES` | 1 | 1.25 times |
| What a mint's run makes (`Mint` in `js/firms.js`) | 500 | 650 |
| Room for mints (`FIRM_CAPS` and `PLACES` in `js/villages.js`) | 24 in Riverside, 12 elsewhere | 20 and 10 |
| Mints at the start, a village (`START_MIX`) | 11 | 9 |

And the amounts that don't follow prices by themselves went up with them, so they're about as hard to pay as before:

| In the simulation's money (10 copper each) | Before | Now |
|---|---|---|
| Letters 1 and 2: price, and what to keep (since then one amount, with nothing to keep: `LETTERS` in `js/letters.js`) | 100, 400 | 120, 500 |
| Rent for five years: warehouse, workshop, farm, hunter, ranch | 250, 500, 4000, 8000, 10000 | 300, 600, 5000, 10000, 12500 |
| Money without the story (`?skipstory`) | 1000 | 1250 |

The later letters, the carter's cart, the fines and the merchant hall's offers already go by prices.

## Why 650

A mint works as long as a run makes more than its labor and metal cost. So prices rise until a run costs about what it makes, and what
a run makes counts for more than how many mints there are. With 750 a run prices rose 35 to 40%, more than the quarter firms start with
on top. 650 comes out at about a quarter for both.

## Before and after

59 games to year 31 (tick 9300), the same seeds, simulation only, nobody trading. Prices are medians in copper.

| | Year 2 | Years 3-4 | Years 5-8 | Years 9-31 |
|---|---|---|---|---|
| wheat | 62 → 77 | 74 → 91 | 84 → 105 | 91 → 119 |
| flour | 81 → 99 | 103 → 129 | 118 → 147 | 126 → 164 |
| bread | 88 → 108 | 111 → 139 | 123 → 152 | 131 → 169 |
| lumber | 46 → 60 | 53 → 67 | 60 → 72 | 57 → 70 |
| ore | 56 → 74 | 55 → 68 | 59 → 73 | 59 → 74 |
| metal | 114 → 147 | 115 → 147 | 126 → 156 | 124 → 157 |
| tools | 107 → 143 | 108 → 135 | 120 → 146 | 117 → 146 |
| arrows | 40 → 51 | 38 → 48 | 46 → 57 | 45 → 57 |
| wool | 68 → 80 | 37 → 29 | 35 → 35 | 32 → 42 |
| all money, in millions | 4.9 → 6.5 | 8.2 → 10.2 | 10.2 → 12.3 | 11.6 → 13.4 |

By village in years 5 to 8 (Riverside / Crestwood / Red Rock): wheat 40 / 86 / 108 → 46 / 107 / 136, bread 67 / 125 / 154 → 80 / 151 / 193,
wool 0 / 35 / 170 → 0 / 32 / 211.

- **Below a silver as it was then (100 copper; it's 144 since):** lumber, ore and arrows everywhere, and wheat, flour and bread in Riverside. In the other two villages
  wheat passes a silver from about year 5.
- **Wool isn't helped.** Riverside has far more than it can use, so it's still nearly free there, as it was. That's left alone on
  purpose (the author).
- **Towns:** none of 59 games lost one, 1 of 59 before. Too few to tell them apart. Usual households in years 9 to 16: Riverside
  439 → 424, Crestwood 279 → 293, Red Rock 172 → 173.
- **Trades:** a village lacks one a little less often: 0.41 trades missing at a time in `npm run check`, 0.9 before (4 games).
- **A simple trader** (`tools/trader.js`, 16 games, the first goods) sends letters 1 and 2 after about 41 ticks, 27 before, and
  letters 3 to 6 at about the same time as before.
