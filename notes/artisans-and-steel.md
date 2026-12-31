# Artisans, steel and men at arms (2026-12-31)

The author: "Let's just have the overall mechanics working- more craftsmen and artisans (especially artisans), more steel tools, more strength", in a way that
"further encourages mercantalism. The import of raw goods, and the export of finished goods." And: "It would be better if the default without help [...] was some amount of capital in the village, but it takes
mercantilism to really industrialize". Balance comes later.

Artisans are the guilds' members: tailors, cobblers, bookmakers, armorers, brewers and steelsmiths. Craftsmen, the self employed, aren't in yet.

**What's new**
- **A set of steel tools is a big purchase.** Ten pieces, bought by the family out of its savings, all at once. It wears out in about two years, whether the shop works or not (the author: "having an upkeep period also tick
  wear on tools"), so it pays only in a busy shop. The family buys when the lots it made in the last year say that a set would earn 1.25 times its price.
- **More goods from the same work.** With a set, a lot takes a third more material and makes a third more. The material in each piece stays as it was, so armor takes as much metal as ever. Before, steel only saved work, and refineries bought most of it.
- **Who uses it.** Armorers, tailors, cobblers and bookmakers. Not refineries or mines, until the town's politics can decide it (see `todo2.txt`).
- **Steelsmiths.** One a town at the start. 12 tools, 6 coal, 6 leather and 4 labor make one piece. They use up ale and shoes. Leather and not clothes, or a town that sold its clothes away would make its own steel dearer.
- **Four things a family does** (`modeOf`): it gets by, buys steel, opens another shop, or sets up a son as a man at arms. Another shop needs its own to have worked half the days of the last year (`GUILD_BUSY`), and not a
  high profit on the day (the author: "consistent uptime seems a better measure"). Days when something it needs wasn't for sale are left out, but they're rare: at most 6%. An idle shop mostly has its shelves full, or finds
  a lot not worth its inputs. The guilds' lowest price is still 25% over cost.
- **Artisans' sons serve.** When the trade has no work for another shop, the child takes the family's arms and joins a noble who has a place. Other volunteers still serve too, and pay and armor are as they were.
- **The owner is paid** the going wage for work in their own shop, and **nobody hires when they're full.**
- **No more bonuses** for Crestwood's tailors and cobblers and Red Rock's smiths. Red Rock's armorers keep theirs. Crestwood's ranches graze: 4 wheat and 10 labor for a run, not 16 and 5.

## Measured

Years 11 to 20, 8 worlds each. Before is master 460707b (11 worlds). The merchant lives in Crestwood, brings raw goods (no wheat) from the other two with 15 carts each, and takes finished goods out.
No town was lost, and no errors.

| | Crestwood, before | Crestwood | with the merchant | Red Rock, before | Red Rock | Riverside, before | Riverside |
| --- | --- | --- | --- | --- | --- | --- | --- |
| households | 396 | 352 | 367 | 254 | 232 | 592 | 548 |
| artisans | 44 | 21 | 30 | 39 | 16 | 79 | 59 |
| shops with steel, of those that could | | 6 of 19 | 12 of 26 | | 5 of 12 | | 7 of 51 |
| households with clothes and shoes | 124 | 93 | 127 | 56 | 43 | 143 | 159 |
| men at arms | 44 | 28 | 31 | 38 | 26 | 50 | 48 |
| poor households | 71% | 76% | 68% | 80% | 84% | 62% | 58% |

- **Fewer artisans, but richer.** In Crestwood each has saved about 11,900 silver. In the version before this one, with 36 families, it was 4,200. Clothes, shoes and armor don't get dearer.
- **The merchant doubles Crestwood's shops with steel.** Most of it slips back by year 20 (from 16 to 7 shops), and the men at arms he brings could be chance.
- **How big a set is decides how many shops have one.** Shops with steel in Crestwood: 20 pieces, 2 of 26. 12 pieces, 6 of 24. 8 pieces, 13 of 23. 5 pieces, 16 of 23.
- **The days a shop has to work before another opens:** at 40%, 50% and 60% of the year, 22, 22 and 18 artisans in Crestwood, and 62, 61 and 52 in Riverside.

## Open

- About half the sons without a shop find no noble with a place, so a rich town of artisans doesn't get a much bigger army.
- To Riverside, a cart of Crestwood's hides (about 930 silver) still beats shoes (about 400).
- A bigger Crestwood gets no more steel: the price of a set rises until one steelsmith can live.

## Tried on the way

- **Steel that saves work, worn out by each lot** (the first version of this draft): it hung on dear labor alone, and refineries bought more than half.
- **Steel that makes a fifth more from the same material:** every shop wants it. It cuts the metal in armor, and metal is meant to be a necessity.
- **A shop that can't expand saves for steel, whatever it would earn:** good sellers open another shop and never buy steel, so trade doesn't bring any.
- **30% profit before a new shop opens:** 36 artisans in Crestwood and not 59, and each with three times the savings. Days worked does the same without hanging on a price.
