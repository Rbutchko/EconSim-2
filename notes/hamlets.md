# Hamlets (2027-01-01)

The second of five stages to bring nobles, hamlets and war to the map (the author's outline). The places are in `PLACES` in `js/villages.js`, the rules in `js/parties.js`, and what the nobles sell in `js/nobles.js`.

- **Five hamlets**, where the author put them: three grow grain (the crossroads, the forest's edge and the oasis), the diggings have ore, and the pasture has wool and skins. Their names and words are placeholders.
- **No market and no families yet:** a hamlet is a store that fills on a timer, with room for 150 ticks of work ("artificial things that have goods to be collected on a timer. Which would be easier and simpler").
- **How much:** a grain hamlet makes about what five farms do. The diggings make a little over two mines' ore and the pasture three ranches' wool and skins, since five would have doubled what there is in town.
- **Whose:** "Riverside starts with no hamlets. The others are given to the one closes to them". The crossroads, the oasis and the pasture are Red Rock's, the forest's edge and the diggings are Crestwood's. "Whoever owns a hamlet gets the right to collect there".
- **Nobles** ride there themselves ("for now the nobles are personally doing this"), at a cart's speed. Each goes to the hamlet that brings in the most for the time it takes, at the prices at home, once its store is half full and
  the noble has sold what it brought from there before. So one noble can't keep up with three hamlets, and the stores are often full.
- **At home** the noble sells it over 25 market days, at what it goes for in town, and for 3% less each day some is left. The king takes nothing of it yet.
- **A player** finds a hamlet by coming close to it, like a road, and there they see how much is waiting. They can't trade there. Nobles on the road show like the hunters do.
- **Not yet:** nobles don't take men along, and nobody fights over a hamlet.

## Measured

6 worlds of 12 years, from year 5 on, with nobody playing, on the map as it was before the villages were moved apart. Prices are in the game's plain money.

| | wheat | wool sold a market day | wool's price | families | men at arms | nobles' money |
| --- | --- | --- | --- | --- | --- | --- |
| Riverside, without hamlets | 3.6 | 375 | 9 | 506 | 45 | 450 |
| Riverside, with | 4.0 | 380 | 12 | 509 | 49 | 471 |
| Crestwood, without | 8.2 | 254 | 2.7 | 414 | 28 | 179 |
| Crestwood, with | 8.5 | 240 | 4.0 | 382 | 31 | 202 |
| Red Rock, without | 10.5 | 100 | 46 | 233 | 27 | 195 |
| Red Rock, with | 10.8 | 140 | 13 | 282 | 47 | 291 |

- **Red Rock gains the most,** with three of the five: a fifth more families, half as rich a noble again, and an army nearly as big as Riverside's. It has the biggest army in 40% of the time, and had it in 15%.
- **Crestwood's** are worth less to it: ore is cheap there, and about one mine in eight closes. The rest may be chance.
- **No farms closed,** and wheat didn't get cheaper: more families eat it.
- **Half as much from each hamlet** gave Red Rock about a third of that gain.
