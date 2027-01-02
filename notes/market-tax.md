# A market tax and bread for the hungry, each with a vote of its own (2027-01-01)

The author: "If I want to put more of the cost of war on the craftsmen and merchants, how could I?", "a market tax low or high sounds promising", "2% is the low end, it would go to 5% on high tax", and "an increased tax (2 vs 5) would be
something nobles wanted and craftsmen opposed". And on food for the hungry, which the towns could choose but nobody paid for: "we should have votes to distribute bread actually use noble money to do that". The rules are in `js/politics.js`.

## How it works

- **The tax** is 2% of every sale at a market, or 5% (`TAX_RATES`). Whoever sells pays it, a player too, and the town's noble houses get equal parts after each market day. The king gets none of it.
- **Food and work are free of it** (`UNTAXED`). Most of what a tax on food brings comes out of the farms' rents, which the nobles get anyway, and at 5% bread got 6 to 14% dearer.
- **Shops reckon with it** in what they ask, in whether a lot is worth making, and in what steel is worth to them. So do nobles when they start a firm, and the player's Market buttons and warehouses. Buyers and price graphs see one price, with the tax in it.
- **Bread:** where it's the law, each market day opens with the nobles giving every family without food or money the price of two meals, which it buys like anyone (`feedHungry`). A house gives no more than half its money in a day. It costs nothing while nobody is hungry.
- **Both are votes of their own** (`LAWS`), as each year ends, beside the town's one choice. Otherwise a town at war couldn't feed anyone. They use the same power as the choice. A law comes with 3 points for it, goes with 3 against, and stays as it was in between (`MOMENTUM`).

| Vote | For | Against |
|---|---|---|
| A high tax | nobles, by how many more men at arms it would pay | craftsmen and artisans, by what it could take of their earnings |
| Bread for the hungry | workers, by how many can't pay for a season's food | nobles, by what it takes of their money |

- **War pushes the tax up.** In peace the nobles want it only for the families with arms who wait to serve, and to make up for the men they lost in the last year. At war they want all it can pay.
- "Feed the hungry" is no longer one of the things a town can choose as its one choice.

## Measured

12 worlds of 12 years, with and without both votes, averages of years 4 to 12. First on the game as it is, then with the two famine fixes of draft 125. After ± is how far chance alone could easily move the difference (one standard error), so only twice that or more means
something.

| Riverside / Crestwood / Red Rock | Without | With both | Difference |
|---|---|---|---|
| The tax brings in, gold a year | 0 | 442 / 80 / 110 | |
| Men at arms | 53 / 26 / 33 | 55 / 31 / 31 | 3 ± 5 / 5 ± 4 / -1 ± 2 |
| Families | 523 / 358 / 235 | 498 / 392 / 232 | -25 ± 14 / 34 ± 24 / -3 ± 7 |
| Tools, price in the simulation's money | 15.5 / 18.7 / 14.5 | 17.3 / 17.0 / 15.7 | 1.9 ± 0.4 / -1.8 ± 3.9 / 1.2 ± 0.4 |
| Nobles' share of everyone's savings | 25 / 9 / 21% | 32 / 11 / 23% | 7 ± 2 / 2 ± 1 / 2 ± 1 |
| **With the famine fixes:** men at arms | 50 / 31 / 30 | 46 / 25 / 34 | -4 ± 5 / -6 ± 4 / 3 ± 2 |
| families | 511 / 379 / 233 | 509 / 352 / 234 | -2 ± 19 / -27 ± 25 / 1 ± 5 |

- **How they voted:** the tax was high in 24, 8 and 11% of peace years in the three towns, and in 90, 64 and 79% of war years. Crestwood was at war in only 11 of its 108 years. With the famine fixes: 17, 24 and 12%, and 77, 38 and 82%.
- **Armies aren't bigger for it.** The families who'd serve are few, as they need arms of their own, and the tax makes arms dearer. Until nobles can hire someone else, like a militia, the money mostly stays with them.
- **So Riverside's nobles are often too rich:** over 30% of everyone's savings, where the Village tab calls it too much, in 70 of 108 years, and 33 without the votes. With the famine fixes 48, and 22 without. The other towns stay about the same.
- **Bread for the hungry helps, and costs little.** The same 12 worlds with the famine fixes and the tax, with and without bread: Crestwood loses 8.4 families a year to hunger or debt and not 12.0 (± 1.5), and has 17 more (± 4). Red Rock loses 0.2 and not 0.5 (± 0.1). In Riverside,
  where few are hungry since the fixes, nothing clearly changes. It costs the nobles of Crestwood 6 gold a year on average and 227 in the worst, and the others next to nothing.
- **It doesn't end famines.** Crestwood still lost 268 families in its worst year with it, and 324 without. It was the law there in 82% of years, in Riverside in 97% and in Red Rock in 69%: once it's voted in, it mostly stays, as it's nearly free.
- **A player who trades pays it too.** At 5% all the time it would be about 1.8 gold of the 21 made in three years of simple trades (`tools/trader.js`, 12 worlds before war was in). Who only trades grain and bread pays nothing.
- **Speed:** too little to measure, about 0.01 ms of the 9 a tick takes.

Before that, 260 worlds without war compared 2, 5, 10 and 20%, with and without food. At 10% and up shops and their families get poorer and armies shrink.

## For later

- Something for the nobles to spend it on. The author has an idea for a militia they hire themselves. They don't buy arms for men at arms: "they still have ti have their own".
- If Riverside's nobles stay too rich, a low tax of 1% or none would be the simplest change (`TAX_RATES`). Not tested with the votes.
- The words on the Village tab and in the Market are Claude's for now (WIP).
