# Riverside's famine (2027-01-01)

In 1 of 15 test games Riverside starved in year 7, and kept about 100 of its 467 families. The author: "see if it is caused by some bug or oversight or lack of realism on our part. Dramatic swings in themselves are not inherently bad."

## What happened

A wet fall ruined the grain (54 thousand, where other years had 140 to 190), and a mill accident came the same winter. That's as it should be. What made it a collapse was ours:

1. **Families sold the grain they were about to eat.** When bread is cheaper than baking at home, they sold everything their strip had grown, and meant to buy bread. Then the bread ran out, and they starved with money in hand.
2. **Without food they couldn't work.** A family keeps food for two meals before it works on any. One that had no money left sat on those two meals, earned nothing, and starved, while farms were short of hands.

## What changed (`js/firms.js`)

- **A family sells at most half of its grain on a market day** (`GRAIN_SOLD_A_DAY`). The author's idea: "Maybe a limit on how many you can sell at once".
- **A family that can't pay for its next two meals works on them** (`keptToEat`), and keeps only a meal that comes before the next market.

## Measured

The same winter, six times with other luck from tick 1770 on, in Riverside (467 families before):

| | Families at the lowest | In year 8 | Starved with money for a meal | Starved without |
|---|---|---|---|---|
| Before | 120 | 174 | 196 | 160 |
| Now | 229 | 334 | 97 | 150 |

It varies a lot with luck: 19 to 182 families at the lowest before, and 137 to 321 now.

15 ordinary games of 9 years, averages from year 4 on, in Riverside, Crestwood and Red Rock:

| | Families | Men at arms | Bread | Workers' families who can't pay for a season's food, of all families |
|---|---|---|---|---|
| Before | 487 / 342 / 225 | 50 / 24 / 30 | 4.5 / 9.2 / 10.2 | 2 / 14 / 4% |
| Now | 478 / 355 / 225 | 45 / 26 / 31 | 4.5 / 9.5 / 10.0 | 2 / 18 / 2% |

The differences are no bigger than chance makes them.

**Tried:** a limit of a quarter helps in a famine about as much, but in ordinary games Red Rock had 210 families and 26 men at arms, where it had 230 and 34 before (8 games). Letting everyone buy their next meals before anyone buys food to work on helps a little more, but it changes the order everyone buys in.
Working on part of a day's food made no clear difference.

**Left as it is:** a family that works all day eats 14 times as much as one without work, so most of a town's food goes into work, and a busy town empties its stores fast.
