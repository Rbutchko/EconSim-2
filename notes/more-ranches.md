# More ranches (December 2026, tried)

The author (2026-12-26): "Skins and wool often behaving strangely might be a result of the decision to restrict ranches. If ranches, which
depend on wheat anyway, were left open, they wouldn't be an infinite source of food, but would be able to react somewhat to wool and skin
needs." Then, with the figures for twice as many: "Lets try a 21 ranch limit to keep things more moderate for now, and see if we get the
benefits while keeping skin trading weird and lucrative and grain more like where we have it now."

**Tried, and not in the game.** The limits are still 14 ranches in Riverside and Crestwood, and 8 in other villages (`FIRM_CAPS` and `PLACES` in
`js/villages.js`). A mix of meat, ale and wool for households, which the author came up with next, gave wool a use at 14 in tests, with grain only a little dearer.
To try them: 12 for the others, and 21 for the two. The figures below are from before that mix.

## Riverside, by its limit

31-year games with nobody trading, the same seeds: 25 of each, and 12 with 17. The usual price (median) from year 3 on, in copper, and in
brackets what it was between, 80% of the time:

| | 14 (as it is) | 17 | 21 | 28 |
|---|---|---|---|---|
| Skins | 2,287 (427 to 6,270) | 1,123 (361 to 4,400) | 571 (271 to 1,908) | 429 (179 to 1,009) |
| Shoes | 2,766 | 1,671 | 1,168 | 1,000 |
| Wool under 10 copper | 79% of the time | 68% | 42% | 26% |
| Wheat | 47 | 65 | 83 | 90 |
| Bread | 81 | 103 | 124 | 132 |
| Households | 432 | 496 | 547 | 571 |
| Ranches, on average | 13.6 | 16.9 | 20.3 | 24.7 |
| No brewer | 3% of the time | 7% | 20% | 24% |
| A cart's earnings in 3 years, every good open | 82 gold | 49 | 31 | 19 |

- Why it's all in Riverside: it fills its ranches by about year 3 with any of these. Tailors need leather as well, so with skins that dear, wool
  piles up. Crestwood and Red Rock seldom need the room, and prices there hardly move.
- Grain goes up with the first few ranches already: the sheep eat Riverside's wheat. At 21 it's most of the way to where it is at 28.
- No town was lost in any of these games.
- `npm run check`: the same six lines are out of range at 14, 21 and 28.
- The cart's earnings are `tools/trader.js` over 12 worlds, with what it spent on letters added back. With only the first letters' goods it does about as
  well with any limit, and the early letters go out on about the same days.

**Why dearer bread doesn't shrink the town** (3 games of 9 years, 14 and 28): with 14 a household's wages bought about twice the bread it ate. Bread is 1.7
times as dear with 28, and wages still cover it with about a quarter to spare. Each household earns about the same as before, and there are more of them.

## Own firms in Riverside

Gold a year (median), before rent, prices set once a year and never under what the good costs. 6 games of 7 years, the first year left out (for the farm, 5 years,
all counted):

| | 14 (as it is) | 21 | 28 | Rent a year |
|---|---|---|---|---|
| Ranch alone | 21 | loses about 1.5 | loses about 1.7 | 1.2 |
| Ranch, tanner, tailor and cobbler | 35 | 1.8 | 0.8 | 1.4 |
| Farm alone | 0.7 | 1.1 | 1.5 | 0.5 |

The ranch's rent (`RENTS` in `js/holdings.js`) was set when skins were very dear, so it would have to come down with more ranches.
