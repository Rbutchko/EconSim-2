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
  Artisans themselves don't any more, see the end.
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

## Only the sons serve

Until now an artisan could also join the men at arms himself, when the pay beat his shop. He got the shop straight back 94% of the time: it goes to the richest free family, and that was still his. So about 20 men at arms in the three
towns owned a shop too. The author took that rule out: artisans stay in their shops, and their sons serve. Other families who own arms still can.

Years 5 to 20, 24 worlds each, before (master 2f5bad4) and after.

| | Riverside | Crestwood | Red Rock |
| --- | --- | --- | --- |
| men at arms | 57 to 49 | 32 to 32 | 32 to 32 |
| of them artisans' sons, joining at once | 24 to 26 | 9 to 13 | 16 to 21 |
| of them artisans | 23 to 0 | 11 to 0 | 10 to 0 |
| of them others with arms | 10 to 23 | 11 to 19 | 6 to 11 |
| artisans who work in their shops | 61 to 77 | 28 to 31 | 18 to 23 |
| shops | 74 to 77 | 31 to 31 | 22 to 22 |
| families | 627 to 597 | 437 to 428 | 265 to 261 |
| time with a steelsmith | 7 to 7% | 17 to 22% | 11 to 15% |
| armor sold a year | 1619 to 1529 | 858 to 879 | 801 to 809 |

- **Only Riverside's army shrinks,** by 8 men (give or take 2). Hardly more sons join there, 7.7 a year and not 7.5. In the other two towns sons and other families fill every place the artisans left.
- **Sons and places miss each other.** In Riverside 6 or 7 sons a year find no noble with a place, and become ordinary families without arms. Yet about half the time a place is free and hardly anyone is armed and willing.
- **More artisans, but not more shops.** Nearly all of the gain is men who owned a shop while they served, and now count as artisans.
- **Steelsmiths, armor's price and the other towns' armor sales** change no more than chance. Riverside's 30 fewer families are at the edge of chance (give or take 14), and its bread is a little cheaper.
- A town lost over 30% of its families within three years 7 times in the 72 towns, and 6 times before.
- **Red Rock doesn't have the most men at arms,** which the author wants. For its size it does: 12 for every 100 families, against 8 in Riverside and 7 in Crestwood.
