# Patrols (2027-01-01)

The third of five stages to bring nobles, hamlets and war to the map (the author's outline). The rules are in `js/parties.js`. Nobody fights yet: that's the fourth.

**Since then, with the bandits** (`notes/bandits.md`): a noble has half the men along, as a brother patrols while the other one collects, and the quiet rounds are twice a year, to where there's the most to lose. Where they go is by chance, and the better the place the likelier, and on a road it's never quite the same stretch. They see 2 hexagons, and look
for tracks where enemies were seen (`notes/marks.md`). The rest holds, but for what was measured.

- **Men at arms** ride along with their noble, all of the house's, to collect and on patrol ("for now nobles just march with all their men at arms"). They're paid and fed as if they were at home.
- **When:** a noble who's free collects if there's enough to collect, then goes on patrol if that's worth it, and stays at home otherwise ("When not collecting rent they patroll or stay at home").
- **Where:** to one of the town's own hamlets, or half the way to another town. It picks as it does when it collects: what the town would likely lose there, for the time the trip takes. That's what is there to take, at the prices at home,
  times how likely the enemies seen near the way are to be there still.
- **How often:** once the likely loss is bigger than what it costs to be out. That cost is nothing for now: `costOfBeingOut` is where "extra costs for being out of the village" go.
- **How long:** one trip with a stay of 10 ticks. 76 to 168 ticks in all: 94 for Riverside on the road to Crestwood, and 76 on the one to Red Rock.
- **Sightings:** hunters and nobles see enemies within 3 hexagons, like a player does, and tell of them when they're home. Until then the town doesn't know. A sighting counts for less every day, and for nothing after 150 ticks.
  A patrol that finds nobody where they were seen tells that too.
- **A quiet round:** nobody has enemies yet, so there's nobody to see. Until then each free noble goes out once a year, to the place that has gone longest without a visit.
- **Who goes:** Red Rock's and Crestwood's one noble is out collecting nearly all the time, so it's Riverside's three who patrol, on the roads to the other two towns. With their men along, the others visit their hamlets as they collect.

## Measured

- **The economy is the same as without, to the last coin,** in 2 worlds of 8 years: patrols use no dice and cost nothing. So prices, armies and the towns' chances don't change.
- **About 3 patrols a year,** all Riverside's, and 3.7 parties out at a time in the whole valley, with hunters and collectors.
- **With wars switched on by hand** (`wars` in `js/parties.js`), Riverside's nobles ride out more often: 11 times in three years, and 8 without. Nothing else happens when two parties meet.
- **Speed:** no difference (9.6 ms a tick).
