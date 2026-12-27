# Books are only made in Riverside (2026-12-26)

The author: "remove bookmakers from red ridge and woodcrest", now Red Rock and Crestwood. And where a good was never sold: "leaving it blank".

**What changed.** A cap of 0 in a village's entry (`caps` in `js/villages.js`) means that trade never opens there, at the start or later. A good that
no firm there makes when the game starts has no price in that village: a dash on the page, no line on the graph, and nobody plans on
buying it. The first sale sets the price.

## Selling where there's no price

The button that sells everything at about the market price has no price to go by, so it says to pick one on the graph. Riverside's line is
on the same graph, so there is a scale: drag a price in from the side, or click with a mouse. A sale at a time of year isn't offered, as
that sells at the market price. After the first sale it all works as anywhere else, but the price stays at the last sale until the next.

Who buys: the noble's household wants five books every upkeep period, and rich households buy one when they have the money for twenty.

## Measured

16 worlds of 31 years each, nobody playing. "Fix" is the draft that brings a trade back when buyers ask for its goods (`notes/lost-tanners.md`,
if it's merged). Middle prices in copper.

| Crestwood | before | without bookmakers | and the fix |
| --- | --- | --- | --- |
| has no tanner | 13% of the time | 45% | 0% |
| skins | 257 | 55 | 192 |
| clothes, shoes | 280, 644 | 446, 880 | 265, 588 |
| ranches | 5.4 | 3.4 | 6.0 |
| households | 286 | 251 | 278 |
| men at arms | 22 | 13 | 24 |

- **Crestwood needs the fix.** Bookmakers bought skins and used leather. Without them its tanners close in the first year more often, and never come
  back, since leather was cheap on the day the last one closed.
- **Red Rock hardly changes:** skins fall from 172 to about 70, and the rest stays where it was.
- **Riverside's books don't get dearer:** about 8,900 against 9,500, with as many bookmakers.

A cart that only carries books from Riverside, three years, 8 worlds, starting with 20 gold, with the ale, wool and taste drafts and the fix too:

| asks | Crestwood | Red Rock |
| --- | --- | --- |
| 2 times Riverside's price | 58 gold | 32 gold |
| 3 times | 96 | 34 |
| 6 times | 181 | 32 |
| 12 times | 112 | 0 |

- **Crestwood's nobles pay almost anything.** They set no limit on what they pay for their household's goods. While others made books nearby, the
  price stayed low, but whoever is the only seller can ask six times as much. For a sense of size: a cart that starts with the story's few
  silver and carries whatever pays best earns about 57 to 74.
- **In the first year they may not sell.** At a fifth over Riverside's price, 20 books put up early in the first year were gone within 90 ticks in 4 of
  6 worlds, since the noble is still poor. A year later they went within 30 ticks in all 6.
