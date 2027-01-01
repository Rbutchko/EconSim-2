# The Village tab, laid out like the Market (2027-01-01)

The author: "we are already trusting the player likes to look at data like market data, why not have that be the way the player primarily interacts with information about the state of the village?", with what was said in text "above the
graphs" and "related to the specific highlighted subject". A mockup with real numbers came first, and this is what was picked from it. Only the page changes: the towns play out exactly as before (5 worlds of 10 years, `npm test`).

## How it works

- **A list of subjects** in four groups that fold: the town (families, food, GDP, savings, industry), how each class lives (workers, craftsmen, artisans, nobles), power and arms (political power, the town's choice, men at arms), and the trades.
  Each row has its number, a small graph of the last year, and a tag in a word or two.
- **The one that's picked** is above the list: its words, then its graph over three years, then what each color stands for. A finger on the graph tells of that time.
- **A subject made of parts shows them piled up, for this town only** (the author's pick). A single number, like food or men at arms, has a line for each town whose records the player has seen, up to their last visit, as on the Market.
- In the code: `writeUp` (village-report.js) gathers everything the page shows, as plain numbers, so a server can send it to a player's page one day. `village-subjects.js` has what each subject says, `village-graphs.js` the graphs,
  and `village-ui.js` the page. A new subject is one entry in `SUBJECTS`.

## What went where

| Before | Now |
|---|---|
| How the village is doing, a list of signs | each sign is a row with its own tag |
| Poor, getting by, rich | each class's own graph: short of food, only food, a few comforts, clothes and shoes, their own arms |
| Who lives here | Families, and a row for each class |
| The bars for what the town would decide | The town's choice, a line for each policy |
| The trade web | the graph of Every trade. A tap on a card opens that trade |

## The town's choice as a graph

The author: "the politics section looks very different from the others- I understand why, but are sure a graph isnt the bedt way to deliver political information?", and after trying both: "Graph". A line for each policy is the power for it less the
power against, in points: 100 would be a whole town wanting it more than anything. What they chose, and the one that's tapped, stand out, and the strongest rival a little. Policies that never had more for than against are only drawn once they're tapped. A
dot is a vote, and the strip under the graph is what the town kept to, because something else only wins with 3 points more (`MOMENTUM`): the top line isn't always the choice.

## How a trade is doing

The author asked for the number of firms, and for uptime "(which might be too variable to display) or some other indicator of the health of the firms", maybe stockpiles. Tested in 4 worlds, years 4 to 9:

| | How far it moves in 15 ticks, of its whole range | Does it go with more shops a year later? |
|---|---|---|
| Share of the days worked in the last **season** | 7% | yes, 0.4 to 0.65 in most trades |
| The same over 15 ticks | 16% | |
| What they have left to sell | 17% | hardly |

So a shop is busy if it worked half the days or more (the guilds' own `GUILD_BUSY`), idle under a tenth, and slow in between. What's left to sell, and what holds them back, are lines under the graph.

## What the game keeps for it

Every 15 ticks, for three years (`livesOf` in market.js): what the families of each class have and how much money, food in store, GDP, busy, slow and idle shops for each trade, steel, and each policy's support. About 2 KB a count for each town.
It takes about 1% of the CPU, and no more than what the old page kept: that's gone.

Two things are new in the simulation, and nothing decides by them: each firm counts the days it worked (`lotsEver`), and a family notes a good it had the money for and couldn't find (`couldntFind`).
