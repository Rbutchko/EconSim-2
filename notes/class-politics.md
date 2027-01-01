# Politics by class, the first stage (2027-01-01)

The author: "start calculating and displaying political power, and having the political power make a decision". So the towns now work out what they'd decide, and the Village tab shows it. Nothing is carried
out yet, and the towns play out exactly as before (5 worlds of 12 to 15 years, every price and every firm's goods the same). It takes a few percent more CPU at most. The rules are in `js/politics.js`, and the tests are
`node tools/politics.js` (`--event all` for the events).

## How it works

- **Power** is the luxuries a class used in the last year: clothes, shoes, treats, books and the nobles' finery, each by its worth (`NEEDS.finery`) and not its price.
- **What a class wants** is fixed (the author: "we can hardcode what a class wants"). How much it wants it is the share of its living at stake, 0 to 1, and moves by itself with prices here and in the other towns, with what the class
  really bought and sold, and with hunger.
- **The vote** is power times want, for and against, every two years (`VOTE_EVERY`), as the year ends. A town keeps what it chose, or nothing, until something else beats it by 3% (`MOMENTUM`). See "How often they vote" below.

| Policy | For | Against |
|---|---|---|
| Bring in food | workers, if it's cheaper elsewhere | nobles, whose farms would get less |
| Give food to the hungry | workers, by how many can't pay for a season's food | nobles, by what it takes of their money |
| Bring in raw materials | craftsmen, if they're cheaper elsewhere | nobles, as with food |
| Sell the craftsmen's goods abroad | craftsmen, if they're dearer elsewhere | workers (bread), artisans (metal and leather) |
| Put tolls on finished goods | artisans, if theirs are cheaper elsewhere | workers, who buy clothes and shoes |
| Sell grain and raw materials abroad | nobles, if they're dearer elsewhere | whoever buys them: workers, craftsmen, artisans |

Who's for what is the author's list. Who's against it is Claude's for now: whoever pays. The author will come back to it.

Picked by Claude, and easy to change:

- **Luxuries count in total, not by family** (the author: "Sounds good for now"). It looked as if a few noble houses would drown out everyone else, but in total every class has a real share (below). If each family's first few counted most (a square root), the nobles would have
  11 to 18%, men at arms included, and workers nearly half.
- **Men at arms count with the nobles**, who pay for them.
- **Hunger counts as it was in the year's worst season.** A town decides as the year ends, with the harvest just in. Going by the whole year or by that day, a hungry spring hardly showed.
- **Nobles don't mind tolls**, though their finery gets dearer: the tolls are theirs. With them against, tolls never won anywhere.
- **Left out: war, peace, holdings, tribute and monopolies.** There's nothing in the game yet to measure them by. The tool has a try at a vote on war, below.

## The towns today

6 worlds, years 5 to 13 (54 years in each town).

| | Workers | Craftsmen | Artisans | Nobles | Years under each choice |
|---|---|---|---|---|---|
| Riverside | 35% | 12% | 18% | 35% | handouts 25, nothing 17, tolls 10, bring in raw materials 2 |
| Crestwood | 40% | 19% | 17% | 24% | handouts 30, bring in food 14, tolls 6, grain and raw materials abroad 4 |
| Red Rock | 30% | 12% | 22% | 36% | handouts 16, tolls 14, bring in food 12, grain and raw materials abroad 12 |

- **Riverside** has the valley's cheapest bread and dearest clothes. Artisans want tolls badly (45% of their sales' worth), and workers don't (25% of what they spend), so neither wins for long. Once a hungry year has brought in handouts, they stay until something clearly beats them.
- **Crestwood** is where workers win: half of them can't pay for a season's food at its worst, and bread is cheaper in Riverside.
- **Red Rock** is a contest. Workers want cheap food, and its nobles, with the dearest grain in the valley, stop that.
- **Craftsmen hardly ever get their way.** They have the least power nearly everywhere, and their goods cost about the same in all three towns, so there's little to gain abroad.

## How often they vote

The author: "a momentum effect stopping immediate changes sounds good. Once every year is probably too much for an election in the real game- but calibrating that will be hard." Voting every year with no momentum, towns changed their
minds in 40 to 70% of years, though power moves slowly, because the best policies are close. 6 worlds of 20 years, Riverside / Crestwood / Red Rock:

| Vote every | Momentum | Votes that change something | Years between changes | Years with nothing chosen |
|---|---|---|---|---|
| year | 3% | 22 / 22 / 21% | 5 / 5 / 5 | 23 / 1 / 4% |
| year | 5% | 11 / 21 / 15% | 9 / 5 / 7 | 33 / 4 / 6% |
| **2 years** | **3%** | 33 / 38 / 25% | 6 / 6 / 9 | 29 / 2 / 8% |
| 2 years | 5% | 17 / 35 / 21% | 13 / 6 / 10 | 66 / 6 / 10% |
| 3 years | 3% | 33 / 38 / 33% | 11 / 10 / 11 | 43 / 0 / 10% |
| 4 years | 3% | 42 / 50 / 38% | 10 / 9 / 11 | 47 / 4 / 16% |

In the draft it's every 2 years and 3%: a third of votes change something, and a policy lasts 6 to 9 years. With more momentum than that, Riverside mostly has no policy at all. Waiting longer between votes makes policies last longer
too, but a hungry year can pass without a vote. Carrying policies out will change all this, as a policy that works takes away the reason for it, so it's worth measuring again then.

## When something happens to a town

The same 6 worlds with and without an event in one town at the start of year 9, and the five years after it: 30 years in each town. This was measured with a vote every year and no momentum, which shows sooner what changes. Two worlds drift apart after any change, so only large differences mean something.

| Event | What happened | As hoped? |
|---|---|---|
| **A holding of 15 farms** | Selling grain abroad wins 23 of 90 years, 11 without. The nobles' power goes up 3 to 4 points in Riverside and Crestwood. In Red Rock bread gets a third cheaper, and it's the workers who gain: 27 to 37%. Wanting food from abroad halves | Yes |
| **Dear bread** (a blight) | Riverside gives food to the hungry in 9 years of 30, 4 without. But in Crestwood the workers' power drops from 37 to 28%, and handouts from 19 years to 6 | Half. The hungry want more, but they can't buy luxuries, so they have less say, and dear food makes handouts cost the nobles more |
| **Most men at arms fall** | In the try at war, going to war loses support in Crestwood and Red Rock, and not in Riverside. But the nobles' power goes *up* in those two (25 to 31%, 37 to 42%): without an army to pay, they buy luxuries | Half |
| **Cheaper clothes and shoes** (a third off in Riverside, a tenth in Crestwood, a quarter in Red Rock) | The workers' power doesn't go up (30 to 26%, 37 to 32%, 27 to 28%). Artisans and nobles gain a little | No. A poor family saves until it has 50 upkeeps' worth of food (`RAINY_DAY_UPKEEPS`) before it buys any clothes. So cheap **bread** is what gives workers power, as in Red Rock with its holding |
| **A trading town**: merchants sell its artisans' goods abroad, and bring grain and raw materials for them | Artisans' power goes from 19 to 27% in Riverside and 17 to 21% in Crestwood. Tolls win 55 of 90 years, 25 without | Yes, as far as it goes. Nothing in five years turns back against the artisans |

**Can a trading town fall by its own politics?** Not in these tests. Its army did shrink (42 to 5 in Riverside, 32 to 18, 29 to 21), partly because its armor was sold abroad too. In the try at war, artisans want peace more as they get
richer, but workers want paid militia work and craftsmen want raw materials more, so the town as a whole isn't more peaceful. Whether it falls can only show once decisions are carried out and there are wars to lose.

The try at war (`tryWar` in the tool): workers want it by the share of their time nobody hires, craftsmen by what raw materials would save them, nobles by the land 15 farms would add. Artisans and craftsmen are against it by the share of them
who are rich, and by the men lost lately.

## Merchants' money

`politicsOf` can count a merchant's money for a class, as the luxuries it would buy there in a year. Nobody can give any yet, as there'd be nothing to get for it. A whole class uses a lot of luxuries, and a town keeps what it has, so only a close
vote can be turned: in the year before a vote, 20 gold is enough to get a class its way 3 to 20% of the time, and 50 gold 7 to 37%, most often in Red Rock. If a merchant should matter more, money has to count for more than it buys.

## Should families buy more luxuries as they get richer?

Tested, and not in the game. Every upkeep period a household buys more sets of its clothes, shoes and treats, for 2% or 10% of its spare money. 6 worlds, years 4 to 14, Riverside / Crestwood / Red Rock.

| | today | 2% | 10% |
|---|---|---|---|
| Artisans' savings, all together, in gold | 3310 / 1717 / 895 | 998 / 1150 / 397 | 397 / 470 / 161 |
| Craftsmen's | 539 / 643 / 144 | 212 / 313 / 130 | 116 / 161 / 77 |
| Artisans' power | 18 / 16 / 21% | 24 / 40 / 29% | 31 / 41 / 28% |
| Families | 521 / 392 / 231 | 465 / 336 / 218 | 296 / 241 / 188 |
| Men at arms | 35 / 26 / 25 | 34 / 16 / 23 | 10 / 3 / 17 |
| Years tolls win, of 66 | 11 / 5 / 21 | 5 / 34 / 38 | 23 / 25 / 19 |

- **Politics doesn't need it.** Every class has a say without it, and with it, at 2%, artisans' tolls win more than half the years in Crestwood and Red Rock.
- **It does empty the piles of money**, by a third to over two thirds even at 2%. But the towns are 6 to 14% smaller, and Crestwood loses over a third of its army: clothes and shoes get dearer, and savings are what pay for children and arms.
- So leave it out for now. If the piles of money are still a problem once policies cost money, try 2% again then.
