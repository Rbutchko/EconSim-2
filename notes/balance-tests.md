# Balance tests after the price range and heavier upkeep (December 2026)

Simulation only: nothing in `js/` changed. The game as of the 2026-12-20 economy work (prices over a range, upkeep
rising to 3× between ticks 300 and 900, smaller stocks). The tools that made these numbers, to run again after a change:

- `tools/seasons.js`: how prices move through the year, and the gaps a full cart could carry on each route
- `tools/trip-routes.js`: what a simple trader's cartloads actually earn, route by route
- `tools/disasters.js`: each disaster against the same world without it
- `tools/collapse.js`: whether a village loses (nearly) all its firms
- `tools/capacity.js` (already here): how busy each trade is

## Seasons (9 worlds, years 3 to 11)

The pattern is the dearest time of the year over the cheapest, averaged over years. It repeats well: a 15-tick price
strays from it by about 15% for the staple goods, so a player can plan around the seasons.

| Goods | Swing | Dearest | Cheapest |
|---|---|---|---|
| Wheat | 3 to 4× | early spring | mid summer |
| Bread, flour | about 2× | spring | fall |
| Ore, metal, tools, armor | about 2× | early summer | fall |
| Shoes, clothes, books | 1.5 to 1.8× | late spring, summer | winter |

Looks off:
- Riverside wool is nearly worthless: usually 1 (Red Ridge 22), down to about 0.15 in late fall, with over 1,000 piling
  up from 14 ranches at their cap.
- Riverside meat jumps around: usually 69, often over 500, against about 20 in the other villages.
- Woodside has no market for skins about 70% of the time.
- Woodside averages 217 households in years 3 to 11, over the 80 to 200 that `tools/check.js` expects.

## Trips (a simple trader, every good open, 6 worlds, 3 years from arrival, starting with 3 gold)

- A cartload earns 6 to 10 gold typically. 1 in 5 loses money.
- The best tenth of cartloads earn about 70% of all the profit: meat into Riverside, and books.
- After 3 years the trader has about 900 gold (170 to 1,860).
- Best routes: Riverside to Red Ridge (books, clothes, wool) and Woodside to Red Ridge (shoes, books), 10 to 17 gold a
  cartload, rarely a loss. Between Riverside and Woodside, either way, often loses.
- Sales in winter earn under 1 gold typically; in summer and fall 7 to 12.
- Books and armor often don't sell out: about half their cartloads still had some left after 30 ticks.
- The trader's second year (the world's fourth, just after upkeep reaches 3×) earns almost nothing.

## Disasters (6 worlds for each, striking in year 4, against the same world without it)

By themselves they strike about once every 3.6 years in a world, from year 12. A third are mine collapses in Riverside.

| Disaster | Households | Back | Prices |
|---|---|---|---|
| Blight, Riverside | −1 to −7% | within about a year | bread about 2× for 1 to 4 months |
| Blight, Woodside | −20 to −48% | 2 to 4 years | bread 1.6 to 2× |
| Blight, Red Ridge | −18 to −38% | mostly not within 5 years | bread 2 to 2.6× (once 4×) |
| Mine collapse, Riverside | −5% | about half a year | ore 3 to 8×, metal 2 to 10×; mines rebuilt in about 2 seasons |
| Tannery fire | barely | | leather 3 to 6× (once 29× in Red Ridge), shoes about 2× |

A blight spoils the stored grain at once: the village's food stocks fall to about 60%, and 40% a season later. The other
villages hardly feel it (bread there up 2 to 11%).

## How busy firms are (`tools/capacity.js`, 12 worlds, the world's 8th year)

Busy: the share of ticks a firm made a lot.

| Trade | Busy | Winter / spring / summer / fall | Idle mostly because |
|---|---|---|---|
| Hunters | 91% | 97 / 84 / 89 / 96 | |
| Farms | 75% | 55 / 86 / 71 / 86 | |
| Ranches | 73% | 74 / 70 / 75 / 74 | Woodside's 42%, Riverside's 94% |
| Foresters | 60% | 69 / 49 / 52 / 71 | |
| Fletchers | 54% | | |
| Mines | 49% | 74 / 27 / 33 / 61 | |
| Tanners | 47% | | |
| Refineries | 46% | 75 / 24 / 26 / 59 | |
| Smiths | 46% | | short of inputs |
| Cobblers | 40% | | |
| Bakers | 38% | 10 / 48 / 52 / 44 | short of inputs: not worth it, or can't afford |
| Tailors | 32% | | |
| Mints | 30% | 77 / 0 / 0 / 41 | not worth making |
| Mills | 28% | 8 / 25 / 50 / 30 | short of inputs: not worth it, or can't afford |
| Bookmakers | 25% | | shelves full |
| Armorers | 22% | | shelves full |

Red Ridge's trades are the least busy, even the ones it's known for (smiths 32%, mines 28%, armorers 12%). Mills and
bakers work about 10 to 17 ticks and then sit 35 to 45. Households without clothes / shoes at the end: Riverside 16%,
Woodside 61%, Red Ridge 50%.

## A village that dies (2 of 54 worlds)

In seeds 7 and 102, Riverside lost almost every firm between ticks 870 and 915, as upkeep reached 3×, and its households
starved out by year 6 with about 100,000 wheat that nobody milled. Firms closed short of tools (farms, mints, cobblers,
tanners, mills, ranches, foresters) or lumber (smiths, bakers, refineries): every trade pays its upkeep in tools or
lumber, foresters need tools, and smiths need lumber. Trading in Riverside stopped about 20 ticks before the closures.
Before the 12-20 changes, Red Ridge died the same way in 1 of 16 worlds (seed 11, around tick 1440).

It isn't the starting prices or stocks: both fall at the same moment, nearly three years in, long after the starting
values are forgotten. From the same state at tick 840, a small change decides it either way: about 2,000 extra lumber or
tools spread over Riverside's firms saved both; 20 lumber for each smith saved seed 7 but not 102; 20 tools for each
forester saved 102 but not 7; holding upkeep at 2.85× saved 102 but not 7. So the village sits at a tipping point in
the tools and lumber loop, and chance decides which side it falls.

## Mills, the winter penalty and gradual seasons (2026-12-21, on side branches, not in js/)

**Why mills are idle:** Riverside keeps about 13 mills where about 5 at full time could grind its flour. A lot (400
wheat and 20 labor for 300 flour) usually sells for 5 to 35% less than its inputs at market prices, so mills run when
wheat is cheap after the harvest (busy 8% of winter, 50% of summer). Idle mills hold about 15,000 in savings and their
upkeep is small, so they don't close.

| Tried (12 worlds, the world's 8th year; collapses in 48 worlds to tick 1200) | Mills busy | Households R / W / RR | Collapses |
|---|---|---|---|
| As it is | 28% | 336 / 258 / 152 | 1 |
| Mills capped at 6 / 4 / 3 | 59% | 318 / 199 / 27 | 26 (Red Ridge starves) |
| Mills capped at 8 / 6 / 6 | 42% | 340 / 235 / 129 | 1 |
| Mill upkeep 8 tools (was 4) | 35% | 353 / 223 / 141 | 1 |
| Winter wheat 0.75 (was 0.5) | 30% | 351 / 285 / 169 | 0 |
| Gradual seasons | 32% | 384 / 325 / 187 | 1 |

The author (2026-12-21): no caps for this, since a cap stands for a real limit (land, game), not a balancing lever.
Farms aren't shut in winter: they work 55% of it (86% in spring and fall). A milder winter (0.75) lifts that to 65%,
but Riverside's bread swings 1.6x a year instead of 2.5x, so the seasons matter less to traders. Gradual seasons are in
the ideas in todo2.txt.
