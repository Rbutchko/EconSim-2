# Hunters on the map (2027-01-01)

The first of five stages to bring nobles, hamlets and war to the map (the author's outline). "For now they dont actually have to do anything, they just have to go, spend some time out, and come back regularly."
The rules are at the end of `js/parties.js`. The part before that, a party that travels, is for the nobles too.

- **Who goes:** each hunters' lodge sends one party, with its town as its faction. They go into the dark forest, 11 to 20 ticks away, stay 15 ticks and walk home.
- **How often:** every 150 to 300 ticks, so once or twice a year. Twice a season would "clutter the whole map with hunters constantly being out". About two parties are out at a time, in the whole valley.
- **What it does:** back from a hunt, the lodge makes 40% more for 60 ticks, and 10% less the rest of the time (the author: "breifly just cuase an event that increases hunter productivity. Slightly nerf the hunters so that
  things ultimately more or less even out").
- **The penalty:** none of its own. Without a return there's no good time.
- **Who sees them:** a player whose cart is within 3 hexagons. With everything unlocked, all of them show.
- **Not yet:** the player's own lodges send nobody out, and work as before.

## Measured

6 worlds of 12 years, from year 5 on, with nobody playing. Lots: how many a lodge makes a tick.

| | lodges | lots | meat sold a market day | skins sold | families | men at arms |
| --- | --- | --- | --- | --- | --- | --- |
| Riverside, before | 5.0 | 0.90 | 240 | 159 | 510 | 49 |
| Riverside, now | 5.0 | 0.89 | 240 | 161 | 525 | 53 |
| Crestwood, before | 1.8 | 0.87 | 144 | 92 | 403 | 26 |
| Crestwood, now | 2.4 | 0.86 | 177 | 114 | 408 | 31 |
| Red Rock, before | 5.0 | 0.88 | 107 | 53 | 232 | 27 |
| Red Rock, now | 5.0 | 0.86 | 110 | 56 | 233 | 29 |

- **Crestwood's gain is most likely chance:** its worlds differ by more than that, from 1 to 3 lodges.
- **13% less instead of 10%** cost Riverside 6% of its meat, and 8% less changed nothing that shows.
- **A bigger boost** (80%, with 46% less) cost Crestwood a third of its lodges: in the long poor time they close.
- **If none ever came back,** at 23% less, Crestwood would lose half of its lodges. Riverside and Red Rock would keep theirs, and sell 6 and 12% less meat.
- **If the catch only came home with the party,** and the lodge had nothing to sell till then, a lodge couldn't keep enough to live on. That's why the lodge goes on working.
- **Speed:** no difference that shows. Ways are worked out once and kept.
- **Does a town die out more often?** No. 32 games of 10 years with hunters and 32 without, and no town was lost in any. The fewest families a town ever had were 107 with them and 95 without.
