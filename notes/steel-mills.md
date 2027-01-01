# Steel mills and bigger towns (2026-12-31)

Builds on `artisans-and-steel.md`. What the author asked for:

- A large industrial base is needed before many shops have steel tools, and the more demand there is, the more steel is made.
- "The nobles should really only found a steelsmith when one would survive."
- Towns "should all be similarly struggling to support a steel mill without a merchant's help".
- Steel should save both labor and materials, "hopefully more so in labor".
- Shops replace worn pieces as they go, and a steelsmith makes less at a time.

**What's new**
- **The mill.** A piece of steel takes little: 2 tools, 1 coal, 1 leather and 2 labor. But the mill burns 250 coal and 400 ore every upkeep period, however little it makes (`upkeepCost` of `Steelsmith` in `js/firms.js`). Each piece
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

Years 5 to 20, 8 worlds each. The merchant lives in Crestwood, brings raw goods (no wheat) from the other two with 15 carts each, and takes finished goods out.

| | Riverside | Crestwood | with the merchant | Red Rock |
| --- | --- | --- | --- | --- |
| families | 604 | 423 | 421 | 258 |
| artisans | 74 | 31 | 39 | 23 |
| time with a steelsmith | 10% | 10% | 34% | 18% |
| steel tools in use | 43 | 31 | 118 | 45 |
| shops with a set, of those that could | 1.7 of 65 | 1.5 of 29 | 5.8 of 36 | 2.3 of 17 |
| men at arms | 54 | 31 | 32 | 30 |

No town lost over 30% of its families within three years on its own. With the merchant, Crestwood did in 2 of 8 worlds.

- **What a town needs is shops.** On its own, Crestwood never had a steelsmith with under 30 shops that could use steel. With 30 to 40 it had one 16% of the time, and with more than 40, 51%.
- **Each town lacks something else.** Riverside has the shops, but work is cheap there, so steel saves little, and coal and ore are the dearest. Crestwood pays about twice what Red Rock does for coal, and half again as much for ore.
  Red Rock has cheap coal and ore and dear work, but few shops.
- **Steelsmiths last.** About 9 in 10 in Crestwood are still there after two years, with a mill that burned shoes and clothes instead of ore. Before that, fewer than 1 in 10 were.
- **Steel is rare, so finished goods don't get clearly cheaper yet.** With shoes and clothes in place of ore, where Crestwood had a steelsmith most of the time, they did: clothes by about 12% and shoes by 9%, with the merchant.

## If the towns grow more

Every town with room for a quarter, and for a half, more farms, mines and ranches. 8 worlds each, no merchant.

| Riverside / Crestwood / Red Rock | as it is | a quarter more | a half more |
| --- | --- | --- | --- |
| families | 604 / 423 / 258 | 748 / 506 / 293 | 869 / 573 / 341 |
| time with a steelsmith | 10 / 10 / 18% | 20 / 21 / 55% | 35 / 32 / 76% |
| steel tools in use | 43 / 31 / 45 | 91 / 71 / 132 | 134 / 95 / 219 |
| men at arms | 54 / 31 / 30 | 62 / 35 / 37 | 78 / 40 / 43 |
| lost over 30% of its families | 0 / 0 / 0 | 0 / 2 / 0 | 0 / 0 / 0 |

- So a bigger base does bring more steel: with room for half more, the towns have a third to nearly half more families, and three to five times the steel tools.
- Red Rock gains the most, as coal costs half as much there as in the other two, and ore about two thirds. With over 25 shops it has a steelsmith 9 years in 10.
- The merchant in Crestwood (4 worlds, a half more room) brought more families and men at arms, 626 and 48, but no more steelsmiths: 32% of the time.

## Left out

- **Shoes, clothes and ale for the mill:** those are cheapest in Crestwood, so it got far ahead: a steelsmith 57% of the time, against 8% in Riverside and 2% in Red Rock.
- **30% more work for every firm:** armies fell by more than half. Only in the clothes, shoes and book shops: Crestwood lost over 30% of its people in 4 of 8 worlds, and in none without it.
- **15% less work on offer:** smaller armies.
- **Armor that takes more work:** armies a third smaller.
- **Guild dues as upkeep:** fewer shops, and so less steel.
- **Weaker colliers, and a chance to survive a missed upkeep:** no help.
- **A fixed number of buyers before a town gets a steelsmith:** Red Rock could never reach it.

Each of these was needed, tried without one at a time: the money kept by, the first payment in stock, and counting extra sales only for busy shops.

## Open

- The land limits how many shops a town has. Hamlets, more merchants or more room would all bring more steel.
- Half the years with over 40 shops, Crestwood still has no steelsmith. Not looked into.
- `npm test` no longer fails when a town has no steelsmith.
