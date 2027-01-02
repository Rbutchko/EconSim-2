# Hamlets (2027-01-01)

The second of five stages to bring nobles, hamlets and war to the map (the author's outline). The places are in `PLACES` in `js/villages.js`, the rules in `js/parties.js`, and what the nobles sell in `js/nobles.js`.

- **Five hamlets**, where the author put them: three grow grain (the crossroads, the forest's edge and the oasis), the diggings have ore, and the pasture has wool and skins. Their names and words are placeholders.
- **No market and no families yet:** a hamlet is a store that fills on a timer, with room for 150 ticks of work ("artificial things that have goods to be collected on a timer. Which would be easier and simpler").
- **How much:** a grain hamlet makes about what five farms do. The diggings make a little over two mines' ore and the pasture three ranches' wool and skins, since five would have doubled what there is in town.
- **Whose:** "Riverside starts with no hamlets. The others are given to the one closes to them". The crossroads, the oasis and the pasture are Red Rock's, the forest's edge and the diggings are Crestwood's. "Whoever owns a hamlet gets the right to collect there".
- **Nobles** ride there themselves ("for now the nobles are personally doing this"), at a cart's speed. Each goes to the hamlet that brings in the most for the time it takes, at the prices at home, once its store is half full. One noble
  for three hamlets is always on the road, and the stores are often full: each hamlet is visited about once a year.
- **At home** the noble sells it over 25 market days, at what it goes for in town, and for 3% less each day some is left. The king takes nothing of it yet.
- **A player** finds a hamlet by coming close to it, like a road, and there they see how much is waiting. They can't trade there. Nobles on the road show like the hunters do.
- **Not yet:** no town takes a hamlet from another. Nobles have men along since the patrols (`notes/patrols.md`), and bandits rob hamlets (`notes/bandits.md`).

## Measured

6 worlds of 12 years, from year 5 on, with nobody playing, on the map with the villages twice as far apart. Prices are in the game's plain money.

| | wheat's price | wool sold a market day | wool's price | ore sold | families | men at arms | biggest army | nobles' money |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Riverside, without hamlets | 3.7 | 376 | 11 | 1728 | 518 | 50 | 88% of the time | 476 |
| Riverside, with | 3.4 | 371 | 11 | 1692 | 486 | 40 | 39% | 417 |
| Crestwood, without | 9.0 | 265 | 4 | 844 | 368 | 23 | 3% | 165 |
| Crestwood, with | 8.2 | 259 | 2 | 991 | 431 | 37 | 13% | 217 |
| Red Rock, without | 10.8 | 102 | 47 | 583 | 226 | 26 | 10% | 184 |
| Red Rock, with | 9.3 | 126 | 32 | 773 | 265 | 44 | 51% | 271 |

- **The towns come closer together,** as the author hoped ("hopefully adding the hamlets and giving more to start to other towns will help even things out slightly"). The sums of six worlds still move by a tenth or so by chance.
- **Nothing closes:** as many farms, mines and ranches as without.
- **Does a town die out more often?** No town was lost in 16 games of 10 years. The fewest families one ever had was 108.
- **A store with room for a year** instead of half a year made no difference beyond chance.
- **Waiting until the last lot of the same good was sold** left the oasis without a visit, since the crossroads are closer and have grain too. So they don't wait, and ask less for what's left.
- **How often a player sees somebody:** a cart that goes round between the towns has a party within 3 hexagons for a fifth of its time on the road, and meets about three a year.
