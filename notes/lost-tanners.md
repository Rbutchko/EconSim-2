# Why Crestwood never got its tanners back (2026-12-26)

In some long games Crestwood or Red Rock lost its last tanner in the first year and had none for the rest of the game, though its cobblers
wanted leather all that time.

**Why.** In the first year tools run short, and every tanner closes. The noble founds a trade that's gone, but only if its goods would sell
for 25% more than they cost to make, at the last price. With no leather sold, the last price stays where it was on the day the last tanner
closed, which can be too low for good. So the noble never founded one, however many cobblers were asking.

The trades that make food, tools and lumber already had an answer to this (`notes/dying-towns.md`): if buyers want the goods and nobody
has any, the old price doesn't count.

**What changed.** One line in `foundMissingTrade` (`js/nobles.js`): that now goes for every trade that's gone from a village. It still waits
three seasons, so the player has the chance to bring the goods, and it still founds at most one a year.

## Measured
16 worlds of 31 years each, nobody playing, so 48 towns.

| | before | with this |
| --- | --- | --- |
| towns without a tanner for 5 years or more | 3 | 0 |
| the same for tailors, for bookmakers | 1, 1 | 0, 0 |
| Crestwood has no tanner | 13% of the time | 0% |
| Riverside has no tanner | 4% of the time | 1% |

- **Prices stay where they were:** wheat, bread, skins, leather, clothes and shoes moved by 7% at most, in any town.
- **It matters more with other changes.** With the mix of meat and ale (`notes/meat-and-ale.md`) 6 of 48 towns were without a tanner for 5
  years or more, and 7 with no bookmakers in Crestwood and Red Rock, who also buy skins.
- **It doesn't save a town.** Riverside fell to 3 households in 1 of the 16 worlds, and got back to 84. On master Red Rock fell to 25 in 1 of 23.
