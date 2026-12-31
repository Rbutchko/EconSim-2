# Artisans, steel and men at arms (2026-12-31)

The author: "Let's just have the overall mechanics working- more craftsmen and artisans (especially artisans), more steel tools, more strength", in a way that
"further encourages mercantalism. The import of raw goods, and the export of finished goods." Balance comes later.

Artisans are the guilds' members: tailors, cobblers, bookmakers, armorers, brewers and steelsmiths. Craftsmen, the self employed, aren't in yet.

**What's new**
- **Steel is a pinnacle good.** Each town starts with one steelsmith. 12 tools, 6 coal, 6 leather and 4 labor make about 6 (the author: "not require a lot of labor, but require a lot of artisan and
  craftsman goods"). They live well, on ale and shoes (`WEAR` in `js/main.js`), so a town has to have enough shops buying from one to keep it.
- **Leather and not clothes.** Clothes were tried first. But then a town that sold its clothes away made its own steel dearer, and leather can come in as a raw good. Steel is about as common with either, and in Red Rock leather does better.
- **Who uses steel.** Refineries and armorers as before, now tailors (7 of 15 labor) and cobblers (4 of 8) too, foresters and colliers hardly, and mines not at all until the town's politics can decide it (see `todo2.txt`).
- **A new guild shop needs 30%** over what a lot costs (`GUILD_OPENS`), and the shop's usual profit counts, over about half a year, not the day's. The lowest price stays 25% over.
- **The owner is paid** the going wage for work in their own shop. What the shop has left still goes home too.
- **Nobody hires when they're full**: a firm with plenty unsold buys no work.
- **Artisans' sons serve.** When the family grows and the trade has no room for another shop, the child takes the family's arms and joins a noble who has a place. The family needs a new set of arms put by, not the price of a
  shop. Other volunteers still serve too, and pay and armor are as they were.
- **No more bonuses** for Crestwood's tailors and cobblers and Red Rock's smiths. Red Rock's armorers keep theirs. Crestwood's ranches graze: 4 wheat and 10 labor for a run, not 16 and 5.

## Measured

Nobody playing, years 11 to 20. Before is master 460707b (11 worlds), the rest 8 worlds each. No town was lost, and no errors.

| | Riverside, before | Riverside | Crestwood, before | Crestwood | Red Rock, before | Red Rock |
| --- | --- | --- | --- | --- | --- | --- |
| households | 592 | 540 | 396 | 363 | 254 | 219 |
| artisans | 79 | 70 | 44 | 36 | 39 | 22 |
| men at arms | 50 | 47 | 44 | 33 | 38 | 26 |
| of the work steel could save, saved | 45% | 0% | 97% | 55% | 94% | 28% |
| households with clothes and shoes | 143 | 163 | 124 | 105 | 56 | 49 |
| poor households | 62% | 58% | 71% | 73% | 80% | 81% |

What each part does (Riverside, Crestwood, Red Rock):

| | artisans | men at arms | steel |
| --- | --- | --- | --- |
| as it is | 70, 36, 22 | 47, 33, 26 | 0, 55, 28% |
| no steel at all | 69, 27, 20 | 49, 30, 25 | none |
| artisans' sons don't serve | 73, 39, 24 | 36, 31, 22 | 0, 61, 27% |
| Red Rock's smiths make double again | 69, 41, 27 | 53, 34, 35 | 0, 61, 46% |
| Red Rock's armorers lose their bonus too (4 worlds) | 74, 37, 23 | 49, 36, 21 | 0, 58, 20% |
| new shops at 27% (4 worlds) | 74, 42, 25 | 47, 33, 27 | 0, 67, 29% |
| new shops at 25% (4 worlds) | 83, 59, 41 | 39, 34, 22 | 0, 47, 21% |

A few men at arms, or a few percent of steel, either way is chance.

## The chain, link by link

- **Steel brings artisans**: yes in Crestwood (27 without, 36 with), hardly in Red Rock.
- **More artisans bring more steel**: not shown. With the bar at 25% there are many more artisans and no more steel.
- **More artisans bring more men at arms**: through their sons, most of all in Riverside. At 25% every child gets a shop and hardly any serve, so the bar decides between shops and soldiers.
- **Steel brings strength**: hardly yet. It makes armor only about 6% cheaper in Crestwood, because a piece costs about three quarters of the work it saves, and because most of armor's cost is metal.
- **Steel makes raw goods in and finished goods out pay more**: only in places. Shoes from Crestwood to Red Rock go from 36 to 101 silver a cart, and leather the same way from 6 to 122. To Riverside, a cart of hides (about 995) or leather (about 850)
  still beats shoes (about 420) from Crestwood, with steel or without. That's the wrong way round for a town that should sell what it makes.
