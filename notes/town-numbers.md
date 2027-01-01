# How a town is doing: wages, food in store and the nobles' wealth (2026-12-29)

The author asked for numbers that mean something: "noble wealth, men at arms and possible military strength, wealth of population, gdp- maybe
some other obscure measures of wealth and productivity that are good for modeling pre modern societies?" Then: "Noble wealth is good, as it
will allow for certain investments in defense once we add them", "but too high a percent of wealth owned is bad".

They're in "How Riverside is doing" on the Village tab. They only read the simulation, so the economy is the same as before.

- **Wages** (`classReport`, for each class since 2027-01-01): what a typical family earns, as a share of its own food, clothes, shoes and treats at their usual prices.
  Historians call it the welfare ratio.
- **Food in store** (`foodLasts`): all the bread, meat, flour and grain in the town, whoever has it, in seasons of what households eat (75 ticks
  each; the author, 2026-12-29: "best expressed as a number of seasons or years, not ticks right?").
- **The nobles' wealth** (`nobleWealth`): what they have, which counts neither way, and their share of everyone's savings, which is bad when high.

## Measured

6 worlds of 9 years, looked at every season from the middle of year 2 on, 162 times for each town. How each goes with what happens in the
following year, from -1 to 1:

| | families, Riverside / Crestwood / Red Rock | going without clothes or shoes, the same towns |
| --- | --- | --- |
| wages | 0.25 / 0.60 / 0.48 | -0.27 / -0.50 / -0.54 |
| food in store | 0.26 / 0.61 / 0.38 | -0.42 / -0.39 / -0.52 |
| the nobles' share | -0.63 / -0.37 / -0.37 | 0.24 / 0.30 / 0.31 |

It doesn't show that one causes the other. A growing town also has young families with little saved and nobles who aren't rich yet.

**What counts as good or bad** (the numbers at the top of `js/village-subjects.js`) comes from those worlds. Wages: good from all of a decent
living, bad under half. Food: good from 1.5 seasons, bad under 0.7. The nobles' share: bad from 30%.

**The word above the list** ("Doing well", until each sign got a row with its own tag on 2027-01-01, see [village-stats.md](village-stats.md)) said something about the year to come. In 6 other worlds, not the ones the limits
came from, with the signs from before it went slightly the wrong way with growth (-0.21) and not at all with families going without (-0.09). With these it's 0.24 and -0.40.

**Riverside** often has low wages (29 to 45% of the time) and rich nobles (19 to 31%), so it reads as struggling or in trouble more often: 35 to 38%
of the time, from 8 or 9%.

**Cost:** about half a millisecond, once every 15 ticks, only for the town you look at.

## The graph of how the families live

It was on the Village tab until 2027-01-01. Now each class has a graph of its own, by what its families have, see [village-stats.md](village-stats.md).

From the mockup of the village screen (2026-12-28), and the author, 2026-12-29: "That should matter, as rich pops buy armor, and pops that are too
poor dont reproduce fast". It counted every family every 15 ticks and kept three years.
The three groups are the game's own rules for what a family spends on, at the day's prices, so a dear spring makes many of them poor for a while:

- **Poor:** less put by than it keeps for hard times (`rainyDay`), so it buys only food.
- **Getting by:** more than that, so it buys clothes, shoes and treats.
- **Rich:** enough to pay for a set of arms (`wantsToArm`) or for a child to start a family (`hasMoneyToInvest`).

In 3 worlds of 9 years, with all the drafts of 2026-12-29 in: from 2 to 82% of families are rich and 0 to 95% poor. A town with more poor families grows less
the year after (-0.17 to -0.47), and one with more rich ones a bit more (0.12 to 0.27).
