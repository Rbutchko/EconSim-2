# Steel mills and bigger towns (2026-12-31)

Builds on `artisans-and-steel.md`. What the author asked for:

- A large industrial base is needed before many shops have steel tools, and the more demand there is, the more steel is made.
- "The nobles should really only found a steelsmith when one would survive."
- Towns "should all be similarly struggling to support a steel mill without a merchant's help".
- Steel should save both labor and materials, "hopefully more so in labor".
- Shops replace worn pieces as they go, and a steelsmith makes less at a time.
- "The crafts themselves should also be needed- if in smaller numbers."

**What's new**
- **The mill.** A piece of steel takes little: 2 tools, 1 coal, 1 leather, 2 clothes and 2 labor. But the mill burns 250 coal and 300 ore every upkeep period, however little it makes (`upkeepCost` of `Steelsmith` in `js/firms.js`). Each piece
  has to bring in its share of that (`millShare` in `js/pricing.js`), so steel is dear where few shops buy it and gets cheaper the more of them there are.
- **When a town gets one.** None has a steelsmith at the start. A noble founds one when half the town's shops that could use steel would, and could, pay what a set has to cost with that many sharing the mill (`steelsmithWouldLive` in
  `js/nobles.js`). A steelsmith's family asks the same before it opens a second one.
- **It starts with its first payment** for the mill in stock, and keeps 8 more by in money, as its sales come and go.
- **A set is 20 small pieces.** It still lasts about two years. The family buys all of it at once, and then replaces pieces as they wear out. Before, every shop bought at the same time, and the steelsmith sold nothing for two years.
- **What it does.** The same work makes 40% more goods from 35% more material: 29% less work in each piece and 4% less material. So it pays most where work is dear.
- **What a family reckons with.** The price steel is offered at today, not the last one paid, which could be years old. Most shops work less than half the days, for want of buyers, so a set only saves them work and material. Only a
  busier shop counts on selling more.
- **Bigger towns.** Room for more farms, mines and ranches in each, and each is still short of something. Riverside: 60 farms, 12 mines and 17 ranches (were 50, 10, 14). Crestwood: 46 farms (37), 8 mines and 14 ranches as before, and
  better ones. Red Rock: 31 farms (27), 14 mines as before, and only 5 ranches (8).
- **Refineries keep the coal their upkeep needs** (its own draft, 103).

## Measured

Years 5 to 20, 16 worlds each. The merchant lives in Crestwood, brings raw goods (no wheat) from the other two with 15 carts each, and takes finished goods out.

| | Riverside | Crestwood | with the merchant | Red Rock |
| --- | --- | --- | --- | --- |
| families | 605 | 430 | 420 | 260 |
| artisans | 72 | 31 | 37 | 23 |
| time with a steelsmith | 11% | 15% | 39% | 9% |
| steel tools in use | 37 | 40 | 128 | 14 |
| shops with a set, of those that could | 1.5 of 63 | 1.9 of 29 | 5.9 of 35 | 0.7 of 17 |
| men at arms | 54 | 31 | 31 | 31 |

The times with a steelsmith can each be off by about 4 points, and 7 with the merchant, so alone the towns are even. One town in 16 worlds lost over 30% of its families within three years on its own (Crestwood). With the merchant,
Riverside did in 1, Crestwood in 2 and Red Rock in 1. Without any steel, and with him, Crestwood did in 2 of 8.

- **What a town needs is shops.** On its own, Crestwood has a steelsmith 8 or 9% of the time with 20 to 30 shops that could use steel, 19% with 30 to 40, and 45% with more.
- **More buyers make steel cheaper.** In Crestwood a piece costs about 10,300 copper with 3 to 6 shops using steel, 8,000 with 6 to 15, and 6,400 with more: they share the mill. That's how industrializing pays. The clothes are only
  about 5% of the price, so cheaper clothes hardly matter to it.
- **Each town lacks something else.** Riverside has the shops, but work is cheap there, so steel saves little, and coal and ore are the dearest. Crestwood pays about twice what Red Rock does for coal, and half again as much for ore.
  Red Rock has cheap coal and ore and dear work, but few shops, and clothes cost twice what they do in Crestwood.
- **Steel is rare, so finished goods get little cheaper yet:** with the merchant, clothes in Crestwood by about 7% and shoes by 4%, which could be chance.

## If the towns grow more

Every town with room for half more farms, mines and ranches. 8 worlds, no merchant.

| Riverside / Crestwood / Red Rock | as it is | half more |
| --- | --- | --- |
| families | 605 / 430 / 260 | 901 / 584 / 357 |
| time with a steelsmith | 11 / 15 / 9% | 34 / 47 / 69% |
| steel tools in use | 37 / 40 / 14 | 145 / 151 / 179 |
| men at arms | 54 / 31 / 31 | 84 / 42 / 44 |

- So a bigger base brings more steel: about four times the tools in Riverside and Crestwood, and over ten times in Red Rock, where coal and ore are cheap. No town lost over 30% of its families.

## Left out

- **No craft goods, and 400 ore for the mill:** as even, 10 / 12 / 24%, and 36% in Crestwood with the merchant. But steel then needs nothing from the crafts but leather.
- **Shoes and clothes in the mill's upkeep:** with 15 of each, Crestwood got far ahead: a steelsmith 57% of the time, against 8% in Riverside and 2% in Red Rock. With 4 shoes and 6 clothes the merchant took Crestwood to 68%, but Red
  Rock had one 1% of the time: clothes sell out there, and a mill short of 3 clothes closed. Ale as well was no better.
- **Less ore:** with 260 and two clothes a piece, Crestwood had a steelsmith 45% of the time on its own.
- **30% more work for every firm:** armies fell by more than half. Only in the clothes, shoes and book shops: Crestwood lost over 30% of its people in 4 of 8 worlds, and in none without it.
- **15% less work on offer:** smaller armies.
- **Armor that takes more work:** armies a third smaller.
- **Guild dues as upkeep:** fewer shops, and so less steel.
- **Weaker colliers, and a chance to survive a missed upkeep:** no help.
- **A fixed number of buyers before a town gets a steelsmith:** Red Rock could never reach it.

Each of these was needed, tried without one at a time: the money kept by, the first payment in stock, and counting extra sales only for busy shops.

## Open

- The land limits how many shops a town has. Hamlets, more merchants or more room would all bring more steel.
- With over 40 shops, Crestwood still has no steelsmith half the time. Half its shops are cobblers. Few of them gain enough from a set to buy one, and about a third could pay, but nobles wait for half of all shops. Asking only whether
  the shops that do want steel can keep a mill gave no clear gain (4 worlds each).
- `npm test` no longer fails when a town has no steelsmith.
