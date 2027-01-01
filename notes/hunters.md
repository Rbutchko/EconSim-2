# The yearly hunt (2027-01-01)

Hunters are the first of five stages to bring nobles, hamlets and war to the map (the author's outline). The rules are at the end of `js/parties.js`. The part before that, a party that travels, is for the nobles too.

- **Who goes:** as fall begins, the best time for meat and skins, the hunters' lodges of each town send out one party together, with its town as its faction.
- **Where:** one of the 8 dark forest hexagons that are quickest to get to. They take twice as long as a cart, stay 15 ticks and walk home: 59 to 143 ticks in all since the villages were moved apart (107 before). So they come home between late fall and the end of winter.
- **Until they're back:** every lodge in the town does a little worse each day, down to 25% less a year after the last return. It never gets worse than that.
- **When they're back:** the lodges are as good as new, and make half as much again for a season. It's one of the year's events, `hunters return` in `js/events.js`, so it shows above the graph on the Market tab,
  and Jones tells of the other towns' once the news can have come by cart. At most once a year.
- **Why:** whoever sees hunters on their way home, or sees that they never come, can trade on it (the author).
- **Who sees them:** a player whose cart is within 3 hexagons. With everything unlocked, all of them show.
- **The lodges themselves** work, hire and sell as before, so a hunt takes no extra work from the town. A player's own lodge takes part like the others.
- **Not yet:** nobody can beat them on the road, so for now they always come home.

## Measured

6 worlds of 12 years, from year 5 on, with nobody playing. First: each lodge sent its own party, once or twice a year.

| | lodges | meat sold a market day | skins sold | families |
| --- | --- | --- | --- | --- |
| Riverside, before hunters traveled | 5.0 | 240 | 159 | 510 |
| Riverside, first | 5.0 | 240 | 161 | 525 |
| Riverside, now | 5.0 | 234 | 156 | 506 |
| Crestwood, before hunters traveled | 1.8 | 144 | 92 | 403 |
| Crestwood, first | 2.4 | 177 | 114 | 408 |
| Crestwood, now | 2.0 | 152 | 99 | 414 |
| Red Rock, before hunters traveled | 5.0 | 107 | 53 | 232 |
| Red Rock, first | 5.0 | 110 | 56 | 233 |
| Red Rock, now | 5.0 | 102 | 51 | 233 |

What it does to prices when the hunters of one fall are lost: 10 worlds, each run twice. Price without their return over the price with it. In brackets: may be chance.

| | winter | spring | summer | next fall |
| --- | --- | --- | --- | --- |
| Skins in Riverside | (1.0) | 1.5 | 1.4 | (0.9) |
| Skins in Crestwood | (1.0) | 1.3 | 1.5 | (1.0) |
| Skins in Red Rock | 1.3 | 1.7 | 1.6 | (1.3) |
| Meat in Riverside | 1.2 | (1.3) | (1.2) | (1.1) |
| Meat in Crestwood | (1.0) | (1.0) | (1.0) | (1.0) |
| Meat in Red Rock | 1.05 | (1.1) | (1.0) | (1.0) |

- **40% or 60% more instead of 50%** made no difference beyond chance.
- **A deeper decline,** to 35% less, with 70% more after a return, gave about the same meat and skins, and Crestwood fewer lodges (1.6).
- **If none ever came back,** Crestwood would keep 1.4 lodges of 2.0, and Red Rock would sell 13% less meat. The other towns' lodges would stay open.
- **Earlier tries:** when the catch only came home with the party, and the lodge had nothing to sell till then, a lodge couldn't keep enough to live on. That's why the lodges go on working.
