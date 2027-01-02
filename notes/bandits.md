# Bandits (2027-01-01)

Between patrols and war, at the author's suggestion: "treat them as permanently at war with everyone else, and then use them as a jumping off point for war". The rules are in `js/parties.js`, after the patrols. The camp is the old charcoal
burners' camp, `The hideout` in `PLACES`.

## Three bands (later the same day)

"multiple bands of bandits, with different prowling grounds", "One close, two farther away", "Still one base", and "We should probably buff bandits as well, a larger camp since it sending out three parties" (the author). `BANDS` in `js/parties.js`.

| | Hamlets | Hunters | Goes home |
|---|---|---|---|
| The near one | the pasture, the oasis and the crossroads | Red Rock's | after two raids that brought something, or 200 ticks |
| The northern one | the forest's edge | Crestwood's | once it has something |
| The western one | the diggings | nobody's | once it has something |

- **Smaller grounds far away:** they "should be smaller, as it is easier for the close one to cover more ground" (the author). At first the northern one had the oasis too, and the western one the crossroads and Riverside's hunters.
- **The far ones stay out:** "the far bands should stay out until they get something or lose a fight or something, and then head home". With nothing to rob yet, they lie in wait on the way the nobles take home from their hamlets. When they've run from someone stronger and haven't seen him for 50 ticks,
  they go on. After two years with nothing they go home anyway.
- **The camp** has 24 men at first and never fewer than 15. A band rides out with a third of them. Four join for each raid that brought something, and a quarter leave every winter.
- **A beaten band** loses a third of its men and is gone for half a year. The other two go on.
- **Hunters** are only chased by the band on whose grounds they hunt. Without that, all three came across Red Rock's on their way, and those hardly ever got home.
- Everyone at the camp knows what a band has seen once it's back.

**Measured**, 8 worlds of 9 years with one band and with three:

| | One band | Three, larger grounds far away | Three, as they are now |
|---|---|---|---|
| Robberies a year, years 1 to 3 | 1.7 | 3.1 | 3.3 |
| Robberies a year after that | 0.5 | 2.2 | 1.9 |
| Hamlets, nobles, hunters robbed | 42, 14, 9 | 102, 51, 26 | 83, 61, 25 |
| Of Red Rock, Crestwood, Riverside | 57, 6, 2 | 150, 19, 10 | 104, 57, 8 |
| Fights lost: near, north, west | 20 | 7, 4, 15 | 10, 11, 16 |
| Men at arms from year 4, in Riverside, Crestwood, Red Rock | 46, 27, 33 | 52, 24, 27 | 54, 27, 29 |
| Families | 463, 369, 236 | 484, 351, 220 | 514, 366, 224 |

Now the pasture was robbed 23 times, the forest's edge 22, the oasis 19, the crossroads 10 and the diggings 9. The camp had 16 to 30 men on average, and 37 at most.

**Tried,** with the larger grounds: 18 men, never fewer than 9 and two for each raid: after the third year the bands were as weak as the one is now, and robbed once a year. 30, 21 and six: the camp grew to 62, and hardly anybody could beat them.

## The rules for every band

What's below was written for one band, with 6 men at first. Where it differs, the above holds.

- **Where to:** by chance, and the more there is to take for the time it takes, the likelier. That's one of these:
  - a hamlet whose store is half full, unless the band has robbed it within a year
  - the way the nobles take home from a hamlet it has robbed, to lie in wait there for 45 ticks
  - in fall, the dark forest where a town's hunters go, if the band has more men than they are
  It stays away for a while from where it saw stronger nobles. After a raid it goes on to the next place, and home after two that brought something, or after 200 ticks.
- **Chasing:** the band goes after hunters and nobles with goods if it has more men, and turns back when it sees a stronger noble. Any noble who isn't bringing goods home goes after the band if it has more men. They head the others off: they ride
  to the first place on their way that they get to sooner. "Nobles should chase, but not infinitely. They still have a timeline generally to get home by", and "a noble is on a timetable to be home by, so they only fully chase
  them down if caught them early" (the author). Every trip has a time to be home by: the way there, the stay, the way back and 20 ticks to spare. A chase or a search goes on for as long as the noble can still make that. Afterwards he goes on with his
  errand if there's time for it, and home if not. Armies can have such a time too.
- **Running:** "bandits should run from fights they think they cant win". When the band sees a stronger noble it turns round and goes home, off the roads and round him and the towns. If he could get in the way, it first goes 6 hexagons to where he'd be
  furthest behind. It does so with goods too. Who runs has to be caught up with, while others fight as soon as they're next to each other.
- **Speed:** a cart and a noble take 1, bandits 1.25 (1.5 at first: "lets just make them a bit faster"), and hunters 2. Nobles with goods needn't be slower: the band heads them off.
- **Fights** start next to each other and take 10 ticks. The side with more men wins. Hunters count as one man for each lodge, so 3 to 5.
- **Who loses:** beaten hunters never come home that year, so there's no good season after their return. A beaten noble loses the goods and nothing else for now. A beaten band loses a third of its men, and is gone for half a year. Whoever beats it
  takes what it had home and sells it.
- **What it takes** is destroyed at the camp: "count a successful raid, and then destroy the goods and reward the bandits- dont have them sell in a specific town as it m8ght throw off balence numbers". So no coins come into the world or leave it.
  Two men join for each raid that brought something, once the band is home.
- **How big it gets:** a quarter of the men leave every winter, and never below three. So a big band needs many raids, and there's no limit to set.
- **News:** somebody from a robbed hamlet goes and tells its town, and nobles patrol by that as by any sighting.
- **Brothers:** in every house one noble collects and a brother patrols, each with half the men ("We dont need other noble houses to have multiple nobles- brothers are a thing"). In Riverside, without hamlets, there's nothing to collect, so the one on
  patrol has them all.
- **Before the barn door:** a quiet round goes to where there's the most to lose, and nobody has been for a while, twice a year for each house. "Patrolling a place where the enemy raided before is a bit closing the barn door when the horse bolted".
- **Players** are left alone, "as we havent had you become part of a faction yet". They see bandits near their cart like everyone else, with crossed swords over a fight. The story at the camp is as it was.
- **Not yet:** nobles don't attack the camp, and "bandits will get their own full village and market eventually".
- **No road to the camp:** "we should remove the road to the hideout" (the author). From Red Rock it takes a cart 63 ticks in place of 30, and from Riverside 129 in place of 72, or 141 for a player who hasn't seen the forest. Bandits take a quarter longer.

## Measured

8 worlds of 9 years, with nobody playing.

- **Robbed:** 31 hamlets: 16 times the pasture, 6 the oasis, 5 the crossroads, 4 the forest's edge and never the diggings. Also 16 nobles with goods, and 8 parties of hunters, all of them Red Rock's: it's the closest town, with three of the five hamlets.
  Riverside's hunters are far from the camp, and carry too little to ride that far for.
- **When:** in the first three years, while the towns have few men at arms, 3 robberies in two years. From the fourth on, 2 in five years.
- **Beaten:** the band lost 25 fights, so one in three years, and one in two years from the fourth on. It had 11 men at most, and mostly 3 later.
- **Chases:** it met stronger nobles 50 times. Those with 50 ticks or more to spare caught it 14 times of 31, the others 4 of 19.
- **A bigger band:** never fewer than 6 and three more for each raid didn't rob more. 12 at first, never fewer than 8 and four more for each raid, tried before it ran as well as now, grew to 28 men and hardly ever lost, so the numbers are the ones from the plan.
- **The towns,** averages of years 3 to 8 in 8 worlds, before marks and now: men at arms in Red Rock 24 and 30, more in each of the worlds, as it's robbed less. In Crestwood 21 and 18, in Riverside 44 and 42: both within chance, as Crestwood goes from 5 to 31 between
  worlds. Families and prices are about the same, and no town died out.
- **Speed:** 9.4 ms a tick before and 8.2 now, so no slower.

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
