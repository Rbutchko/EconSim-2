# Towns that die (December 2026)

The author played to about year 27 and Red Rock died: "We want to avoid death of towns". Simulation only, the three villages to
year 30 (tick 9300), the same seeds before and after. A town counts as dead with under 10 households. None of them came back.
To run it again: `TO=9300 node tools/collapse.js 40`

## How often

| 120 games, lost a town by | Before | After |
|---|---|---|
| year 5 | 5 | 0 |
| year 12 | 5 | 0 |
| year 20 | 9 | 0 |
| year 30 | 17 | 1 |

Before, it was Riverside 9 times, Red Rock 5 and Crestwood 4 (one game lost two). After, Riverside in year 30 (seed 96): a blight, a
famine that left 105 of 356 households, and then all its firms reaching the limit of 12 missed payments together.

Over half of the later deaths (7 of the 12 looked at after year 11) began within half a year of a disaster in that town. The early ones,
around year 3, had none.

## Why

Every trade pays its upkeep in tools or lumber. It takes metal and lumber to make tools, ore to make metal, and tools to get
lumber and ore. When one link went, everything did, within about 50 ticks:

1. **Something cuts off ore or tools.** In Red Rock the mines closed in a glut of ore in the first two years. In Riverside it was
   often a mine collapse.
2. **Nobody founds the trade again.** A good nobody sells keeps its last price. Ore last sold for almost nothing, so a new mine
   never looked worth it to the noble, though every refinery wanted ore. (Seen before with Red Rock's tannery, see todo2.txt.)
3. **The tools run out, and nearly every firm closes, the rich ones too.** In normal years almost all the firms that close are
   broke. In these weeks most of them had the money, but there was nothing to buy.
4. **The ones left can't start again.** Foresters need tools and smiths need lumber. Even a mine with 200 tools of its own stopped,
   because it couldn't get a price for tools it didn't need to buy.
5. **People starve** once their stores of bread are gone, some of them beside 100,000 wheat that nobody mills.

## What changed

A good is *scarce* when buyers went without at the last market, or when it costs over twice what it usually does. In a normal year
that's about 2% of market days, so the rules tied to it hardly touch ordinary times.

- **Wait out a shortage.** A firm short of something scarce can miss up to 12 upkeep payments, about half a year, before it closes.
- **Don't pay anything for upkeep.** A firm pays at most twice the usual price for its upkeep goods. Farms used to spend all they
  had on tools at 20 to 40 times the price, and then couldn't pay anyone to work the fields.
- **Work by hand.** While tools are scarce, farms, foresters and mines can work without them, for half the output.
- **Use what you have.** A firm with an input in stock goes on, though there's none for sale.
- **Found what's wanted.** A trade that's gone, whose goods buyers want and nobody has, is founded whatever they last sold for. If
  the noble can't pay, the richest household does. Food, tools and lumber (`VITAL_TRADES`) after one season, the rest after three
  as before, so the player still has the chance to bring the goods.

## Is it all needed?

18 towns that died, from the same moment, about 30 ticks before the fall, with only some of the rules switched on from then:

| Rules on | Towns saved, of 18 |
|---|---|
| none | 0 |
| waiting only for firms that have the money, nothing else | 0 of the 5 tried |
| pay at most twice, use what you have | 1 |
| those, and wait out a shortage | 5 |
| those, and found what's wanted | 10 |
| all of them | 14 |

The other four were starving already when the rules came on. Waiting three seasons for the vital trades too saved fewer (8 instead
of 11, tried before the price limit was in).

Tried instead of the limit of 12 payments: a 1 in 8 chance to close at each missed one, so firms would go a few at a time. It
saved only 11.

## The rest of the economy

Hardly moves. The usual number of households (median of years 8, 12, 20 and 30) went from 364 / 271 / 158 in Riverside, Crestwood
and Red Rock to 363 / 274 / 160. `npm run check` has the same lines out of range as before, but for households in Riverside, which are
back inside.

Hard times still come, but fewer, and towns get over them. A town lost over a fifth of its households within a year 30 times
before, and 8 of those came back to where they were; after, 11 times, and 9 came back. A blight does the same as before.

## With a trader in the game

A simple trader, always on the road with every good open (like `tools/trader.js`), makes it worse as it was: 9 of 37 games lost a
town by year 30 (Riverside 5, Red Rock 4). With the rules, none of the same 37 did. Nor did any of 40 with longer roads (Riverside to Red
Rock and Crestwood to Red Rock 20 ticks, Riverside to Crestwood 30). The trader ends up as rich as before: about 1,600 gold.
