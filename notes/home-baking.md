# Better mills, and baking at home (December 2026)

The author (2026-12-28): "What if we allowed households to mill and bake their own flour- that is to say, make them able to use wheat or flour as a
substitute for bread, but at a steep decrease in efficiency?" and "Maybe baking and milling should be buffed?" Then (2026-12-29): "instead of or in
addition to the inefficient use of raw grain and flour by pops, we also made home milling and baking reduce the amount of labor they produced?"

**In the game:**

- **Mills** make a third more flour: 4 wheat make 4 flour, and then 4 bread. It was 3.
- **At home** 4 wheat make as much food as 2.4 bread, and a flour as much as 0.8 (`NEEDS` in `js/needs.js`).
- **It takes work:** a household living on wheat alone loses about a fifth of its working time, on flour a tenth (`HOME_WORK`). That work comes out of what it
  can hire out or put into its strip.
- **It's weighed:** households count that work at the day's wage when they choose what to eat. In the towns, 96 to 98% of what they eat is still bread.
- **Their own grain:** when wheat is the cheapest food, they eat what their strips grow instead of selling it.

## In the towns

8 worlds of 13 years each, nobody trading, a mine collapse in Riverside in year 11. Averages of years 3 to 10. The profit is on a full cart of ore from
Red Rock to Riverside. A fall is when Riverside lost more than half its households within a year:

| | Riverside | Crestwood | Red Rock | Men at arms, all three | A cart of ore | Falls |
|---|---|---|---|---|---|---|
| Before, 48 farms and 16 mines | 436 households | 248 | 151 | 38 | 30 silver | 0 of 8 |
| This, 48 and 16 | 442 | 390 | 243 | 90 | 23 silver | 0 of 8 |
| This, 50 farms and 10 mines | 448 | 379 | 240 | 79 | 46 silver | 1 of 8 |
| The same, and families growing slowly | 410 | 375 | 232 | 85 | 53 silver | 0 of 8 |

- Better mills bring a hard spring now and then in Riverside: wheat over 5 times its usual price on about 1% of market days, and never before.
- With families growing slowly (`claude/slow-families`, not in this change) Riverside never lost more than a tenth in a year. The falls came after good years,
  when it had grown faster than its food and tools could follow.
- Adding the two artisan rules as well (`claude/artisan-rules`): a cart of ore 116 silver, 111 men at arms, no falls in Riverside, but one Crestwood shrank to 44 households.

## A small village without a mill or a baker

Only farms, foresters, mines, refineries, smiths and mints, for 7 years. Without home baking everyone dies. With it, 270 to 320 households live there.
With families growing slowly too, about 70.

## Tried, and not used

- **Work instead of the waste** (4 wheat make 4 bread at home): work costs little, because about half of the households' time isn't hired. Whoever didn't weigh
  it stopped buying bread, and whole towns died. A small village filled with over 1,000 mostly idle households.
- **Not weighing the work:** more swings, and in Riverside only a third of the food was bread.

## What it costs the computer

About 1 to 2% for the same number of households and firms: what food costs is worked out once for each market day, and finding the cheapest offer makes nothing
until it has chosen. More people cost more: the three towns together have a quarter to a third more.

`npm run holdings` needed one line changed: a warehouse offered 5 times the usual price for wheat, and one hard spring asked more.
