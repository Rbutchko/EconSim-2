# Families that grow slowly (December 2026)

The author: it's good that firms die and multiply quickly when conditions change, but longer term impacts are interesting too, so "make
it so pops reproduce slower", "making their careful management by players important to the health of a village". And towns dying is
"acceptable. It just shouldnt happen tooo often".

## The rule

Every upkeep period (14 ticks) a household gets a point for having eaten, one if it had clothes and one if it had shoes
(`familyPoints` in `js/firms.js`). With `FAMILY_POINTS` it may have a child, if it can also afford one, as before. Then both start again from 0.
Firms are as quick as they were. It's one number a household, added to in a step that ran anyway: 30 years take as long to run as before.

`FAMILY_POINTS` is 120, so a family that always has clothes and shoes waits nearly two years between children, and one with only food
over five. The author's other idea was a chance each time a family would grow. It wasn't tried: it's as slow for a family that lives well as for one that doesn't.

At the start every family has some points already, at random, or they'd all have children at once.

## What it does

Three villages, nobody trading, 40 games of 30 years each:

| | Today | 120 points |
|---|---|---|
| games that lost a town (under 10 households) | 0 of 40 | 2 of 40 |
| when the player arrives: Riverside, Crestwood, Red Rock | 286, 151, 94 | 141, 111, 86 |
| Riverside in year 2, 3, 5, 8, 30 | 263, 342, 444, 456, 486 | 142, 176, 332, 465, 496 |
| Crestwood | 116, 180, 255, 274, 292 | 96, 132, 233, 298, 290 |
| Red Rock | 88, 108, 159, 172, 165 | 84, 95, 143, 165, 165 |
| biggest rise in a year, after year 7 (Riverside, Crestwood, Red Rock) | 14%, 24%, 17% | 10%, 13%, 11% |
| ticks between a family's children, the quickest tenth in Riverside | 15 | 558 |

Wages, savings, the number of firms and how many close stay within a few percent, and men at arms in Riverside go from 22 to 30. The price gaps
between the towns stay, some a little wider (wheat) and some narrower (tools 1.8 to 1.6).

Both lost towns were Red Rock after a blight. In one it was gone within the year. In the other a blight in year 14 left it with about 40 families, it
never grew back, and it ended eight years later. 2 of 40 against 0 of 40 can still be chance. Of 77 games with the rule at any strength (30, 60 or 120 points), 4 lost a town.

**Settled towns are as big as before.** Food and savings decide that, not time: a family needs the money for 50 upkeeps, and twice what a child costs. So
what changes is how fast they get there, and how sudden the booms are.

Households at the end of each year, 8 games:

| Riverside | Year 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 12 |
|---|---|---|---|---|---|---|---|---|---|
| today | 242 | 314 | 390 | 437 | 449 | 455 | 469 | 462 | 464 |
| 60 points | 162 | 260 | 391 | 420 | 441 | 458 | 465 | 472 | 478 |
| 120 points | 130 | 148 | 211 | 285 | 382 | 399 | 435 | 452 | 497 |
| 180 points (6 games) | 120 | 126 | 150 | 193 | 239 | 283 | 370 | 372 | 427 |

## Hard times

Forced in years 9 and 10, 12 games each. Households are the median, next to year 8.

| | Games that lost a town | Red Rock, year 15 | Crestwood, year 15 | Riverside, year 15 |
|---|---|---|---|---|
| a dry summer and a wet fall, two years in a row: today | 0 of 12 | 89% | 104% | 108% |
| the same, 120 points | 0 of 12 | 88% | 96% | 105% |
| a blight in every town, two years in a row: today | 0 of 12 | 86% | 94% | 101% |
| the same, 60 points | 0 of 12 | 73% | 99% | 100% |
| the same, 120 points | 5 of 12, always Red Rock | 56% | 85% | 103% |

Two blights in a row can't come by themselves. Red Rock mostly died in the first one: today it falls as low as 17% of its families, but the ones
left multiply within weeks. With the rule they can't.

## Bringing clothes and shoes

Every market day for two years (9 and 10), 36 shoes and 47 clothes in each town, about what ten carts carry. 12 games each. Households in year 13, next to year 8:

| | Riverside | Crestwood | Red Rock |
|---|---|---|---|
| today, without and with | 100%, 107% | 103%, 93% | 98%, 102% |
| 120 points, without and with | 112%, 123% | 94%, 81% | 106%, 108% |

- Chance alone moves these by about 5, so only Riverside's and Crestwood's are clear.
- In Riverside it leaves about a tenth more families, and they were still there in year 15 (today the gain was fading).
- Crestwood lives off making clothes and shoes, so there it does harm: its workshops close, and families go.
- One cart is little: 50 shoes are 25 points, a fifth of a child.
- About two thirds of the families go without clothes and shoes, even while the carts come, because they have no money beyond what they keep for hard times.
  So what holds most families back is still their savings.

## A trader

`tools/trader.js` with the goods of the first letters (wheat, flour, bread, ore, metal and tools), 21 games. Money as in `tools/trader.js`, in old gold:

| | Year 1 | Year 2 | Year 3 | Letters 3, 4, 5 and 6 sent on day |
|---|---|---|---|---|
| today | 305 | 526 | 636 | 208, 267, 471, 658 |
| 120 points | 234 | 385 | 582 | 210, 398, 574, 747 |

The towns are smaller while the player starts out, so they buy less. It evens out as they grow.

## To run it again

`TO=9300 node tools/collapse.js 40` for towns that die, `npm run check` for the rest, with another `FAMILY_POINTS` in `js/firms.js`.
