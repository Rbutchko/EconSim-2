# War (2027-01-01)

The fourth of five stages to bring nobles, hamlets and war to the map. The author wrote notes on the plan ("80 ticks is better, 20 is really short"; hunters "should be fair game, as they will report the location of enemy armies"), and where there was no note
the plan's pick stands. The rules are in `js/parties.js`, and the vote is in `js/politics.js`. Peace treaties are the fifth stage: until then a war just ends.

## The vote

- **War is a policy like the others,** voted on as the year ends, and the only one that's carried out so far.
- **For which hamlet:** the one that would bring the most home for the time it takes to get there, of those that other towns hold. A town needs 10 men at arms to think of it (`WAR_NEEDS`).
- **Nobles** want it by what the hamlet's goods are worth next to what the land brings in, and less if they have fewer men than the town that holds it. **Craftsmen** want its raw materials, if those would be cheaper.
- **Artisans and craftsmen** fear for their sons: a quarter as much as the share of them who are rich (`FEARS_WAR`), and more with every man the town has lost in the last year.
- **Workers** have no say in it until there's a militia that pays them.
- **Spirit:** everyone in the town that began it wants it a little more (`WAR_SPIRIT`), half as much every year. A war has no other momentum: it's over as soon as they want something else more.

## The war

- **The army** is the brothers who would be on patrol, riding together with half the town's men, or all of them in a town that has nothing to collect. The nobles go on collecting.
- **Who marches:** whoever doesn't hold the hamlet. The other side waits until it hears of an enemy army: from the hamlet's people, or from hunters or nobles who saw it and came home.
- **Taking a hamlet** takes 80 ticks with no enemy army in sight. From then on the nobles of the new owner collect there. It can be taken back for as long as the war lasts. Then the attacker goes on to the next hamlet of the same enemy, if they still want it.
- **Battles** are decided by who has more men. The loser's army loses a third of its men: they lose their arms and go back to work. The rest ride home, nobody chases them, and they rest for a season.
- **On the way** an army takes what it finds on the enemy's nobles and hunters, and on bandits, if they come next to it. It doesn't go after them.
- **The end:** whoever holds the hamlet keeps it, and the two towns can't go to war for five years.

Everyone hears who is at war: the map says it for each town. Lines that announce a war or a peace are for the author to write.

**For later:** the peace treaties, with tolls on the loser's merchants as something the winner demands ("tolls are a peace concession or war demand"); militia; feeding an army. (A market tax by vote, the other thing that waited, is in the game: `notes/market-tax.md`.)

## Measured

8 worlds of 12 years, with war and without.

- **12 wars, about one in eight years in a world.** 8 of them were Riverside's on Red Rock for the pasture, in years 5 to 9, 3 were Red Rock's on Crestwood for the forest's edge, and 1 was Red Rock's to get the pasture back. They took 1.9 years on average,
  and the town that began it came out of 9 of the 11 that ended with the hamlet.
- **27 times a hamlet was taken,** 17 of them the pasture, which goes back and forth. 8 battles between armies, and 19 nobles caught on the road. No hunters were.
- **The towns don't get worse from it:** men at arms in years 5 to 12 were 48, 32 and 38 in Riverside, Crestwood and Red Rock, and 51, 32 and 40 without war. Families were 492, 407 and 259, and 499, 404 and 258 without.
- **In one of the worlds Riverside starves in year 7,** and keeps 50 of its 470 families. It does without war too, and in the game before this. It happened in 1 of 15 worlds.
- **Speed:** 11.3 ms a tick with war and 10.5 without, on a busy machine.

Tried and left out: with no lower limit on men, towns went to war in the first year with one man each. When armies chased nobles who collect, they caught the same one again and again, all year, and never got to the hamlet.
