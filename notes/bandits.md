# Bandits (2027-01-01)

Between patrols and war, at the author's suggestion: "treat them as permanently at war with everyone else, and then use them as a jumping off point for war". The rules are in `js/parties.js`, after the patrols. The camp is the old charcoal
burners' camp, `The hideout` in `PLACES`.

- **One band,** with a chief who takes all the men along. It starts with 12.
- **Where to:** by chance, and the more there is to take for the time it takes, the likelier. That's one of these:
  - a hamlet whose store is half full, unless the band has robbed it within a year
  - the way the nobles take home from a hamlet it has robbed, to lie in wait there for 45 ticks
  - in fall, the dark forest where a town's hunters go, if the band has more men than they are
  It stays away for a while from where it saw stronger nobles. After a raid it goes on to the next place, and home after two that brought something, or after 200 ticks.
- **Chasing:** the band goes after hunters and nobles with goods if it has more men, and turns back when it sees a stronger noble. Any noble who isn't bringing goods home goes after the band if it has more men. They head the others off: they ride
  to the first place on their way that they get to sooner. "Nobles should chase, but not infinitely. They still have a timeline generally to get home by", so it's 60 ticks at most on one trip, with the time they spend searching (`notes/marks.md`).
- **Speed:** a cart and a noble take 1, bandits 1.5, and hunters 2. Nobles with goods needn't be slower: the band heads them off.
- **Fights** start next to each other and take 10 ticks. The side with more men wins. Hunters count as one man for each lodge, so 3 to 5.
- **Who loses:** beaten hunters never come home that year, so there's no good season after their return. A beaten noble loses the goods and nothing else for now. A beaten band loses a third of its men, and is gone for a season. Whoever beats it
  takes what it had home and sells it.
- **What it takes** is destroyed at the camp: "count a successful raid, and then destroy the goods and reward the bandits- dont have them sell in a specific town as it m8ght throw off balence numbers". So no coins come into the world or leave it.
  Four men join for each raid that brought something, once the band is home.
- **How big it gets:** a quarter of the men leave every winter, and never below eight. So a big band needs many raids, and there's no limit to set.
- **News:** somebody from a robbed hamlet goes and tells its town, and nobles patrol by that as by any sighting.
- **Brothers:** in every house one noble collects and a brother patrols, each with half the men ("We dont need other noble houses to have multiple nobles- brothers are a thing"). In Riverside, without hamlets, there's nothing to collect, so the one on
  patrol has them all.
- **Before the barn door:** a quiet round goes to where there's the most to lose, and nobody has been for a while, twice a year for each house. "Patrolling a place where the enemy raided before is a bit closing the barn door when the horse bolted".
- **Players** are left alone, "as we havent had you become part of a faction yet". They see bandits near their cart like everyone else, with crossed swords over a fight. The story at the camp is as it was.
- **Not yet:** nobles don't attack the camp, and "bandits will get their own full village and market eventually".
- **No road to the camp:** "we should remove the road to the hideout" (the author). From Red Rock it takes a cart 63 ticks in place of 30, and from Riverside 129 in place of 72, or 141 for a player who hasn't seen the forest. Bandits take half as long again.

## Measured

8 worlds of 9 years, with nobody playing.

- **Robbed:** 38 hamlets, so one every two years: 18 times the pasture, 14 the oasis, 3 the forest's edge, 2 the crossroads and 1 the diggings. Also 25 nobles with goods, and 21 parties of hunters, all of them Red Rock's: it's the closest town, with three of the five hamlets.
  Riverside's hunters are 177 ticks from the camp, and carry too little to ride that far for. Weighing what there is to take less made no difference.
- **Beaten:** the band lost 39 fights. It had 28 men at most, and in four of the worlds it stayed at eight from the sixth year on.
- **The towns,** averages of years 3 to 8 in 4 worlds, as it was before and now: men at arms in Red Rock 24 and 25, in Crestwood 22 and 23, in Riverside 46 and 48. Families and prices are within chance.
- **Speed:** 9.4 ms a tick before and 8.7 now, so no slower.

## Measured with the first version

One hamlet at a time, the best one, with roads to the camp, 3 hexagons of sight, and a band of 6.

4 worlds of 10 years, with nobody playing.

- **Robbed:** 34 hamlets, so nearly one a year, and 32 of them the pasture: it's 25 ticks from the camp, and the next one is 66. Also 19 nobles with goods, and 3 parties of hunters, all in one world.
- **Beaten:** the band lost 27 fights, nearly all from the fourth year on. In one world nobody beat it in ten years.
- **When:** the towns have hardly any men at arms for the first three years, so that's the bandits' time.
- **The biggest band** had 17 men. With 3 men after each raid in place of 2 it was 27, and nobles who only have half their men along hardly ever won.
- **The towns,** years 3 to 8, without bandits and with them: men at arms in Red Rock 31 and 23, in Crestwood 26 and 21, in Riverside 19 and 26. Red Rock had fewer in each of the four worlds, since the pasture is its own. The rest is within chance.
  Families and prices are about the same.
- **Speed:** 9.4 to 10.2 ms a tick, and about 9.6 before.
