# Towns that die (December 2026)

The author played to about year 27 and Red Rock died: "We want to avoid death of towns", and "I want to change as little as
possible". Simulation only, the three villages to year 30 (tick 9300), the same seeds before and after. A town counts as dead with
under 10 households. None of them came back. To run it again: `TO=9300 node tools/collapse.js 40`

## How often

| Games that lost a town by year 30 | Before | After |
|---|---|---|
| nobody trading | 17 of 120 | 1 of 120 |
| one trader always on the road, every good open | 9 of 37 | 0 of 40 |
| the same, with longer roads (20, 20 and 30 ticks) | not run | 0 of 40 |
| 300 carts, as in a busy shared world | 15 of 16 | 2 of 20 |

Before, with nobody trading, it was Riverside 9 times, Red Rock 5 and Crestwood 4 (one game lost two). 5 of the 17 came by year 5.
Over half of the later ones began within half a year of a disaster in that town.

## Why

Every trade pays its upkeep in tools or lumber. It takes metal and lumber to make tools, ore to make metal, and tools to get
lumber and ore. When one link went, everything did, within about 50 ticks:

1. **Something cuts off ore or tools.** In Red Rock the mines closed in a glut of ore in the first two years. In Riverside it was
   often a mine collapse.
2. **Nobody founds the trade again.** A good nobody sells keeps its last price. Ore last sold for almost nothing, so a new mine
   never looked worth it to the noble, though every refinery wanted ore.
3. **The tools run out, and nearly every firm closes, the rich ones too.** Upkeep had risen to three times the tools, and there were
   none to buy.
4. **The ones left can't start again.** Foresters need tools and smiths need lumber. Even a mine with 200 tools of its own stopped,
   because it couldn't get a price for tools it didn't need to buy.
5. **People starve** once their stores of bread are gone.

## What changed

- **No wait for food, tools and lumber** (the author's idea). The noble founds these trades again at once (`VITAL_TRADES`). The
  others still wait three seasons, so the player has the chance to bring the goods.
- **An old price doesn't stop it.** When buyers want such a good and nobody has any, the trade is founded whatever the good last
  sold for. If the noble can't pay, the richest household does.
- **Use what you have.** A firm with an input in stock goes on, though there's none for sale.
- **Upkeep rises to 2 times, not 3** (`UPKEEP_RISE`).

Is it all needed? Games that lost a town by year 30, with only some of it:

| | Lost a town |
|---|---|
| nothing | 17 of 120 |
| no wait, alone | 7 of 60 (the same as nothing, in those 60) |
| no wait, an old price doesn't stop it, use what you have | 10 of 120 |
| upkeep rises to 2 times, alone | 4 of 60 |
| all of it | 1 of 120 |

## The rest of the economy

Most of it stays the same: in years 8 to 30 the usual number of households (median) in Riverside, Crestwood and Red Rock went from
366 / 273 / 160 to 363 / 275 / 162, and food, tools and lumber cost within about 7% of what they did.

The lighter upkeep does change some of it, because it was raised to 3 to close firms that sit idle (see notes/fallow-firms.md):

- There are 3 to 6% more firms, and a quarter fewer close (161 a world in six years, 214 before).
- Some trades are idler: smiths work 36% of the time (47% before), tanners 36% (49%), most others within 5 points.
- A trader earns a little more: about 1,740 gold by year 30, 1,590 before.
- In `npm run check` over 8 worlds the same lines are out of range as before, and one more, just: villages have no men at arms 17% of
  the time (15% before, and 15% is the limit).
- Tanners, which still wait three seasons, can still be missing for a while, so `npm test` still ends with "died out" in some worlds.

## A bigger version

Commit 89f9ee8 keeps upkeep at 3 times and changes more: when tools or lumber are scarce, firms can miss payments for half a year,
won't pay over twice the usual price for upkeep, and farms, foresters and mines can work by hand for half the output. It loses as
few towns with nobody trading (1 of 120), and none with 300 carts (0 of 16). Worth another look when there's a shared world.
