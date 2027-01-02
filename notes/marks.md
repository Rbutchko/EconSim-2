# Marks and searches (2027-01-01)

"everyone should every 10 ticks or so (just a guess) leave a mark that they were there, allowing them to be tracked. Then we slightly reduce vision to two hexes instead of three, and have a very simple search algorithm that parties looking for others use"
(the author). The rules are in `js/parties.js`, after the chases. War can use the same.

- **Marks:** every party leaves one in every second hexagon it comes through, so from one the next is in sight. At the speeds they have, that's one in 6 to 32 ticks. It says whose it is and when it was left, and fades after 50 ticks, two thirds of a season.
- **Sight** is 2 hexagons, for parties and for players.
- **Who looks for whom:** nobles on patrol for bandits, and the band for hunters, whenever they come across marks. Nobles who collect only look for a band that they were chasing and lost.
- **The search:** to where the others were last seen, then to the freshest mark in sight, and to the next one that's fresher still. Where the marks end they look around twice, and then go on with what they were doing. A search goes on for as long as they can still be home in time, like a chase (`notes/bandits.md`).
- **At a place where enemies were seen,** a patrol looks for marks first.
- **Once they see the others** and those are stronger, they let them go, or run if they're bandits.
- **Cheap:** marks are kept by hexagon, and a party that searches only looks at the 19 in sight. There are about 37 at a time in the whole valley, and 60 at most. A server needs to send a player only those near the cart.
- **Not yet:** players don't see marks, and don't leave any.

## Chance

"we should also probably introduce some randomness in where exactly people are going or patrolling or the route they take".

- **Where:** nobles who collect, nobles on patrol and bandits pick by chance, and a place that's twice as good is twice as likely.
- **The way:** one trip in three goes through a hexagon up to 3 off the quickest way, if that makes it at most a quarter longer.
- All of it comes from the game's own dice (`rng`), so a world with the same seed plays out the same.

## Measured

8 worlds of 9 years: nobles came across the band's marks and followed them 114 times, and caught sight of it 24 times by that. The band did so 14 and 3 times.
