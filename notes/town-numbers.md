# How a town is doing: wages, food in store and the nobles' wealth (2026-12-29)

The author asked for numbers that mean something: "noble wealth, men at arms and possible military strength, wealth of population, gdp- maybe
some other obscure measures of wealth and productivity that are good for modeling pre modern societies?" Then: "Noble wealth is good, as it
will allow for certain investments in defense once we add them", "but too high a percent of wealth owned is bad".

They're in "How Riverside is doing" on the Village tab. They only read the simulation, so the economy is the same as before.

- **Wages** (`livingEarned`): what a typical family earns, as a share of its own food, clothes, shoes and treats at their usual prices.
  Historians call it the welfare ratio.
- **Food in store** (`foodLasts`): all the bread, meat, flour and grain in the town, whoever has it, in ticks of what households eat.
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

**What counts as good or bad** (the numbers above `villageHealth` in `js/village-ui.js`) comes from those worlds. Wages: good from all of a decent
living, bad under half. Food: good from 110 ticks, bad under 50. The nobles' share: bad from 30%.

**The word above the list** ("Doing well") now says something about the year to come. In 6 other worlds, not the ones the limits
came from, with the signs from before it went slightly the wrong way with growth (-0.21) and not at all with families going without (-0.09). With these it's 0.24 and -0.40.

**Riverside** often has low wages (29 to 45% of the time) and rich nobles (19 to 31%), so it reads as struggling or in trouble more often: 35 to 38%
of the time, from 8 or 9%.

**Cost:** about half a millisecond, once every 15 ticks, only for the town you look at.
