# Rich families with a shop live in style (2027-01-01)

The author: money piles up with artisans and craftsmen, and "maybe what we need is to increase luxury consumption for craftsmen and artisans as they make more and dont have anything to spend on". A tax was tried first, see [savings-tax.md](savings-tax.md).

## How it works

- A family with a shop first puts by what it has other uses for: money for hard times (`rainyDay`), a child, the child's shop, and a set of arms (`putBy` in `js/masters.js`).
- Of what it has beyond that, it spends 1% every upkeep period (`LUXURY_SHARE`), about a fifth in a year, on finery: clothes, shoes, ale and books, in the nobles' own mix and less of whichever is dear. It's used up right away.
- So nobody buys any until they have nothing better to do with their money, and the richer they are, the more they buy.
- It counts as luxuries in politics, so it gives their class power.
- The Village tab says how many artisans or craftsmen live that way.

## What it does

The same 20 worlds with and without it, averages of years 5 to 11. After ± is how far chance alone could easily move the difference (one standard error), so only differences of twice that or more mean something. Beside it the tax of 10 or 30% a year, by vote.

| | Riverside | Crestwood | Red Rock |
|---|---|---|---|
| Artisans' savings, gold | 2250 to 1278 (-972 ± 190) | 1768 to 1156 (-613 ± 138) | 825 to 545 (-281 ± 61) |
| ... with the tax | 1320 | 1356 | 567 |
| Craftsmen's | 250 to 165 (-85 ± 47) | 626 to 455 (-171 ± 49) | 129 to 98 (-31 ± 17) |
| Workers' | 318 to 286 (-32 ± 25) | 462 to 477 (+16 ± 44) | 242 to 244 (+2 ± 11) |
| Nobles' share of everyone's savings | 17 to 25% | 8 to 12% | 19 to 25% |
| Men at arms | 56 to 57 (+1 ± 2) | 34 to 33 (-1 ± 2) | 36 to 35 (0 ± 2) |
| Families | 552 to 534 (-19 ± 17) | 408 to 393 (-15 ± 16) | 243 to 239 (-4 ± 4) |
| ... with the tax | 520 | 392 | 238 |
| What people buy in a year (GDP) | +10% | +19% | +6% |
| Artisans' political power | 20 to 25% | 17 to 34% | 20 to 25% |
| Nobles' | 28 to 27% | 24 to 16% | 35 to 33% |
| What artisans spend on finery, gold a year | 145 | 163 | 55 |

- **The pile drains as well as with the tax**, and Riverside keeps more of its families. Its nobles hold over 30% of everyone's savings in 25 of 140 years, 59 with the tax and 3 with neither.
- **Craftsmen** are seldom rich enough for it: they spend 4, 19 and 1 gold a year. Their savings fall anyway.
- **Armies** stay as they are.

## What was tried

- **3% instead of 1%** (8 worlds): artisans' savings fall by two thirds in Riverside, by half elsewhere, but Red Rock has a fifth fewer men at arms and 8% fewer families.
- **2% of everything beyond the money for hard times**, without putting by for a child, a shop and arms (8 worlds): Red Rock loses as much, and Riverside 11% of its families.
- **With the tax too**, half of it for craftsmen: the pile falls by 64, 44 and 47%, but Riverside has 9% fewer families, and its nobles over 30% of savings in most years.
- **With a tax that's nothing when it's low, and 20% when it's high**: Riverside has 11% fewer families, and nothing is better for it.

## To watch

- **Artisans get a bigger say.** In Crestwood they have twice the power, more than its nobles. Nothing but the town's choice on the Village tab goes by it yet, but with wars it will matter: they're the ones who want peace.
- **Clothes** are 13% dearer in Riverside (67 to 76 coins).
