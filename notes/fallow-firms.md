# Fallow firms: are lots too big? (December 2026)

Tried in the simulation only, with `tools/capacity.js`. Nothing in `js/` has changed. Six seeds, six years after the
player arrives, measured over the final year. The game as it is now (labour that perishes, household strips).

**Busy** here means the share of ticks on which a firm made a lot. That's stricter than "market days with no work at all"
in `labour-experiments.md`, so the numbers aren't directly comparable. Idle ticks are split by why: shelves full (the firm
holds all the stock it wants), or short of inputs (it didn't buy them, mostly because the lot wasn't worth making at
today's prices).

## The idea (the author)

Farms are usually running; some trades are idle most of the time. Maybe a firm in those trades can make too much too
easily. Make a lot smaller (inputs cut in proportion, upkeep kept as it is, so upkeep weighs more), and each firm should
have to work more of the time to supply its market. Target: busy 50–80% of the time, more for things in great demand like
farming outside winter.

## Where things stand

| Trade | Busy | Capped? |
|---|---|---|
| Hunters | 89% | yes (5) |
| Farms | 74% (winter 59, spring 89, summer 60, fall 90) | yes, by land |
| Ranches | 56% | yes |
| Cobblers | 41% | no |
| Tanners | 40% | no |
| Bakers | 38% | no |
| Mines | 37% | yes, but the caps are rarely reached |
| Fletchers | 36% | no |
| Tailors | 34% | no |
| Foresters | 33% | no |
| Bookmakers | 29% | no |
| Refineries, mints | 27% | mints yes |
| Smiths | 26% | no |
| Mills | 24% | no |
| Armorers | 20% | no |

The author's sense that farms run about 80% of the time is right. The trades that are busy are the ones whose numbers are
capped.

## Smaller lots: more firms, not busier ones

Cobblers, every input and output cut in proportion:

| Cobbler lot | Busy | Cobblers (Riverside / Woodside / Red Ridge) | Shoes, Riverside |
|---|---|---|---|
| As it is (3 shoes) | 41% | 18 / 5 / 4 | 70 |
| Half (1.5) | 39% | 32 / 17 / 3 | 132 |
| A third (1) | 40% | 49 / 16 / 15 | 149 |

The trade's total capacity hardly changed: Riverside could make 54 shoes a tick, then 48, then 49. More, smaller shops
opened to fill exactly the same space, and shoes got dearer (each shop pays the same upkeep for less output).

**Why:** a workshop with a master opens a new one when the trade is profitable at the guild margin (`foundWorkshop`,
`masters.js`). But a guild workshop never sells below that margin (`GUILD_MARGIN`, 25%, `pricing.js`), so the test always
passes. New workshops are limited only by masters' wealth, and a smaller lot makes a new workshop cheaper to start
(its starting cash is `STARTUP_LOTS` lots of inputs).

**Without masters** (mills, smiths, refineries and foresters halved): partly more firms, partly busier ones.

| | Busy, as it is → halved | Firms in Riverside |
|---|---|---|
| Mills | 24% → 32% | 15 → 29 |
| Foresters | 33% → 55% | 6 → 14 |
| Refineries | 27% → 51% | 15 → 20 |
| Smiths | 26% → 41% | 8 → 15 |

Red Ridge went badly in some seeds (tools at 500, clothes at 800 in the final year).

**Holding the number down works:** cobblers a third the size, with no more than twice as many as usually open
(36 / 10 / 8): busy 64%, shoes 91 in Riverside. Nothing else got worse.

## So far

How busy a trade is depends on how many firms it has, and that's set by how easily firms open and how rarely they close,
not by the size of a lot. Smaller lots only help where something also holds the numbers down.

## Expansion by savings and demand, no margin check (the author)

A firm (not a household) opens another once it has the savings, as now, and it has been busy at least a set share of the
time lately. Busy already says the lot is worth making, since a firm only buys inputs when it is. A master's family opens
a workshop on the same test of the parent workshop, in place of the guild margin. Households keep their own rule. It's
about fifteen lines: one running number per firm, and two functions (`wantsToExpand`, `foundWorkshop`).

**Judged over a season, it changes nothing**, even at 80%. A sprint lasts weeks, so a firm looks busy during one and opens
another then.

**Judged over a year:**

| | As it is | Busy 70% over a year |
|---|---|---|
| Cobblers, Riverside | 18, busy 41% | 6, busy 48% |
| Tailors, Riverside | 16, busy 34% | 5, busy 42% |
| Riverside growth | 3.71× | 2.78× |
| Closures a world | 192 | 153 |

Guild trades stop multiplying, and get a little busier. Nothing else changes much. Few firms are ever busy 70% of a year,
so almost nothing expands, and the trades that were idle (refineries, smiths, mills, mints) are still at their starting
numbers: they never grew, and they never close.

## Fewer firms at the start

Starting numbers per village cut to about what Riverside keeps busy (mills 10 → 6, bakers 22 → 16, foresters 9 → 5,
mines 7 → 4, refineries 16 → 7, smiths 8 → 4, fletchers 3 → 2, armorers and bookmakers 5 → 2). Expansion as it is:

- **Closures fall from 192 to 76 a world.** Growth is about the same (3.84× / 2.86× / 2.48×).
- Refineries 27% → 45% busy, smiths 26% → 43%, fletchers 36% → 50%.
- Mills, bakers and cobblers grow back to about their old numbers, so they're as idle as before.

With the busy rule as well, guild trades are held so low that shoes get dear (234 in Riverside, against 70).

## Still open

In most trades without a cap, about a third of the time is "short of inputs": the firm doesn't buy them because, at
today's prices, the lot isn't worth making. Every firm in a trade sees the same price, so they may all stop and start
together. That's not tested yet.

## Why idle firms don't buy inputs (the game as it is)

Correction to the above (the author): each firm has its own asking price, and buyers take the cheapest first. A firm judges
a lot by its own price against what the inputs would cost it now. Only the input side is shared.

When a firm is idle with room on its shelves, the reason it didn't buy a lot at the last market:

| Trade | Not worth making | Can't afford | Not for sale |
|---|---|---|---|
| Farms | 47% | 52% | 0% |
| Mills | 40% | 56% | 2% |
| Bakers | 29% | 71% | 1% |
| Foresters | 29% | 70% | 0% |
| Mines | 37% | 60% | 3% |
| Refineries | 19% | 60% | 21% |
| Smiths | 38% | 34% | 28% |
| Ranches | 31% | 69% | 0% |
| Tanners | 29% | 68% | 3% |
| Tailors | 52% | 14% | 34% |
| Cobblers | 58% | 15% | 26% |
| Hunters | 28% | 13% | 59% |
| Fletchers | 43% | 31% | 26% |
| Armorers | 39% | 20% | 40% |
| Bookmakers | 55% | 38% | 6% |
| Mints | 88% | 0% | 12% |

- **Can't afford** (most of the trades without masters): the firm's money is in its unsold stock. A firm buys up to six
  lots' inputs at once (`INPUT_STOCK_LOTS`) and makes them as fast as it can, so its cash turns into stock, and comes back
  only as the stock sells. That's the sprint and the wait seen from the cash side.
- **Not worth making:** a firm's price never falls below what its last lot cost plus its margin. A firm sitting at that
  floor fails the test whenever its inputs get even slightly dearer, until it next sets its price. Probably a one-market
  lag that adds up to a lot of idle time.

## Buying less at once (the author)

Smaller lots don't free up cash: what a firm holds in inputs (6 lots), on its shelves (8 to 16) and in starting cash (20) is
all counted in lots, so it all shrinks in proportion.

| Variant | Busy, most trades | Villages |
|---|---|---|
| Inputs for 3 lots, not 6 | about as it is | fine |
| Inputs for 2 lots | 12–30% | Red Ridge dies in every seed |
| At most 2 lots' inputs a market | lower almost everywhere (farms 74% → 55%) | growth down |
| At most 1 lot a market | 5–30% | 10 of 18 villages die |

Buying in big batches isn't the cause. Holding it back starves the firms.

## Judging lots by a running average of costs (the author)

A firm judges whether a lot is worth making by a running average of what its inputs cost (its lowest price follows the
same average). Busy fell nearly everywhere, and the smaller villages shrank: Woodside 2.71× → 0.98×, Red Ridge 1.90× →
0.65× with a memory of about 20 markets. "Not worth making" stayed at about a third of idle time, so the one-market lag
explained above isn't what causes it. Why firms so often find a lot not worth making is still unknown. Two candidates:
expected output changes with the seasons (`expectedOutput`), and a firm too broke for its upkeep sells below cost
(`isBroke`).

Note on the check itself: "worth making" already uses today's input prices. The firm's lowest price uses the quote from
the last market, because prices are set after trading and inputs are bought during it. It's the order of things, not a
choice recorded anywhere. Passing costs on at once might feed the loop of price floors in Red Ridge's first year
(`labour-experiments.md`).

## Capital (the author, 2026-12-20)

Built in `tools/capacity.js` (`addCapital`). A firm doing well buys capital in levels (0 to 3), each trade from two goods of
its own, never its own product:

| Trade | Capital | Trade | Capital |
|---|---|---|---|
| Farm | tools, lumber | Tanner | lumber, tools |
| Mill, baker | lumber, metal | Tailor | lumber, wool |
| Forester | tools, metal | Cobbler | leather, tools |
| Mine | lumber, tools | Hunter | arrows, tools |
| Refinery, smith | metal, lumber | Fletcher | tools, lumber |
| Ranch | lumber, wheat | Armorer | metal, tools |
| | | Bookmaker | lumber, tools |

- **Cost:** a level is worth what the firm pays in upkeep over 30 upkeep periods, at the starting prices, half in each good.
- **Bought** only when all of it is for sale at once, from money beyond 10 lots of input costs.
- **Benefit:** each level makes a lot take 5% less labour.
- **Wear:** each level adds 1/30 of its goods to the firm's upkeep, about its base upkeep again.
- **Buffer:** a firm that can't pay its upkeep loses a level instead of closing.
- **Expansion:** needs all three levels, and the new firm takes one of them. Same for a master's family opening a workshop.
- Firms start with none. Households, nobles and mints have none.

Mistakes along the way, each fixed:
- **Sized by lots:** a mill level came to 3,200 lumber.
- **Fractions of a unit of wear:** goods are bought whole, so tailors and cobblers never had a full lot and stopped.
- **A free first level for every firm at the start:** the demand for tools and lumber doubled overnight.
- **Buying one good of a level without the other:** a tailor with no wool for sale held 430 lumber.
- **Tanners' own leather and bookmakers' own books as capital:** leather ran out, tanners died out, and the clothing
  trades with them.

Six seeds, six years, final year:

| | As it is | Capital | Capital, levels last 60 periods |
|---|---|---|---|
| Closures a world | 192 | 248 | 237 |
| Growth, Riverside / Woodside / Red Ridge | 3.71× / 2.71× / 1.90× | 1.80× / 1.76× / 2.03× | 1.98× / 1.78× / 2.64× |
| Levels lost a world | — | 811 | 726 |
| Cobblers in Riverside, busy | 18, 41% | 6, 34% | 18, 42% |
| Foresters busy | 33% | 49% | 59% |
| Refineries busy | 27% | 42% | 39% |
| Mills busy | 24% | 21% | 21% |

- **Firms aren't fewer.** By the end most hold two or three levels. Full capital is easy to reach, so it hardly limits
  expansion.
- **The busier trades are the ones that make capital goods** (foresters, refineries, smiths): more demand, as with heavier
  upkeep. Mills, bakers and the guild trades are as idle as before.
- **Levels are lost all the time,** 700–800 a world. The buffer is in constant use, and closures still rise.
- **Households grow much less in Riverside,** about 2× in six years against 3.7×. That's the household boom reined in,
  which `labour-experiments.md` wanted, but it isn't what capital was for.
- **Red Ridge does better** with levels that last 60 periods (2.64× against 1.90×).

## Capital, version 2 (the author)

Changes from version 1:
- **Wear is lighter, and paid as it builds up.** It accrues in fractions and is paid in whole units once a whole unit is
  owed. Version 1 rounded each level's wear up to whole units, which for small trades came to about four times what was
  meant, so the protection a level gave was eaten by its upkeep.
- **Losing a level is the protection.** A firm that can't pay its upkeep loses a level and carries on. Nothing comes back
  for it. Salvage (half the level's worth paid by the noble house) was tried and dropped: nobles aren't a magic buyer.
- **A full set is a real achievement.** Bigger or more levels, and a firm must hold every level for a season (75 ticks)
  before it may expand. A new firm still takes one level from its parent.
- **Labour saved:** 15% with a full set, in equal steps, however many levels there are.

Six seeds, six years, final year. In the last three rows a full set costs about the same (900 upkeep periods' worth),
and wears about one base upkeep again per period when full:

| | Closures | Growth R / W / RR | Cobblers in Riverside, busy | Tailors, busy | Mills / bakers busy |
|---|---|---|---|---|---|
| As it is | 192 | 3.71 / 2.71 / 1.90 | 18, 41% | 34% | 24% / 38% |
| 3 levels, small (30 periods), dearer each | 194* | 3.31 / 2.82 / 1.88 | 17, 46% | 39% | 22% / 32% |
| 3 levels, 150 periods, dearer each | 175 | 2.83 / 2.40 / 2.29 | 8, 44% | 26% | 24% / 33% |
| 6 levels, equal | 123 | 2.94 / 2.38 / 2.94 | 12, 49% | 38% | 23% / 32% |
| 10 levels, equal | 121 | 2.41 / 2.37 / 2.51 | 8, 39% | 38% | 24% / 33% |
| 6 levels, dearer each | 144 | 3.53 / 3.19 / 2.16 | 2, 15% | 40% | 26% / 35% |

\* with salvage.

- **It makes villages sturdier.** Closures fall by up to a third, no village dies, and Red Ridge grows more than it does
  now (up to 2.94× against 1.90×). Six levels at equal cost does best on closures; six that get dearer keeps growth closest
  to now.
- **It doesn't make firms busier,** apart from the guild trades a little, and the trades that make capital goods (with
  six dearer levels: foresters 33% → 52%, mines 37% → 44%, refineries 27% → 36%) because more is bought from them.
- **Mills and bakers are about as idle in every version,** with about as many firms. Much of their idle time is winter
  (mills 8–10% busy, bakers 14%), when wheat grows at half the rate. That part is the seasons, not too many firms.

## Capital with heavier upkeep (the author)

The idea: heavier base upkeep should close unproductive firms through the forces already there, with capital carrying the
good ones through bad patches. No special rule to close idle firms. Six equal levels, six seeds, six years:

| Base upkeep | Closures | Growth R / W / RR | Villages under 20 households | Mines / refineries / foresters busy | Mills / bakers busy | Cobblers in Riverside |
|---|---|---|---|---|---|---|
| ×1 | 123 | 2.94 / 2.38 / 2.94 | 0 of 18 | 32% / 28% / 33% | 23% / 32% | 12 |
| ×1.5 | 237 | 1.88 / 2.10 / 1.52 | 2 | 46% / 51% / 56% | 25% / 40% | 2 |
| ×2 | 190 | 1.63 / 2.51 / 1.45 | 2 | 51% / 52% / 56% | 25% / 33% | 1 |
| ×3 | 171 | 1.71 / 2.21 / 1.56 | 2 | 55% / 55% / 55% | 26% / 37% | 0.3 |
| ×2, levels dearer each | 210 | 1.27 / 2.49 / 1.79 | 1 | 39% / 47% / 42% | 23% / 31% | 0.7 |

- **The trades that make upkeep goods get busier** (mines, refineries, foresters, about 55%), as in the earlier upkeep tests:
  more is bought from them.
- **Mills and bakers don't change.** Their idle time is mostly the off season, which is fine (the author).
- **The guild trades nearly vanish** in Riverside, and Riverside loses farms (34–46 of its 48 at ×1.5 and ×2).
- **Growth falls by about a third or more, and some villages die.** Heavier upkeep costs more sturdiness than capital gives.

## Firms' cash (the game as it is, seed 1, six years in)

| | Cash, in lots of inputs (median) | Cash, in upkeep payments (median) |
|---|---|---|
| Mills, foresters, refineries, smiths, tanners, bookmakers | about 1 | 10–65 (under 3 years) |
| Bakers, cobblers, tailors, fletchers, armorers | 3–4 | 64–344 (3–16 years) |
| Farms, ranches, hunters (capped) | about 30 | 284–498 (13–23 years) |
| Mints | 51 | 1,704 (80 years) |

Most firms are poor next to their inputs and rich next to their upkeep. A firm at full speed uses three lots between
markets, but holds one to four lots' worth of cash, so it buys a few lots, makes them, and has to wait for them to sell
before it can buy again. And it holds years of upkeep, so upkeep can't tell a good firm from a bad one (the author).
Expanding needs about 40 lots of cash (two firms' starting money), so few of these firms ever expand: they're simply
working on thin margins, near the lowest price that covers their inputs.

## Artisan goods as capital, and capital that has to be replaced (the author)

- **Artisan goods:** work clothes for farms and hunters, boots for foresters and mines, account books for mills and
  bakers. Each is one of a trade's two capital goods.
- **Replacement:** a level lasts 100 to 300 upkeep periods (about 200 on average; 50 to 150 with "faster"), then wears out
  and is gone. The firm buys it again if it can, so a poor firm just lets its capital lapse. No other wear.

Six equal levels (each 150 upkeep periods' worth), six seeds, six years:

| | Closures | Growth R / W / RR | Farms R / W / RR | Tailors / cobblers busy |
|---|---|---|---|---|
| As it is | 192 | 3.71 / 2.71 / 1.90 | 48 / 37 / 9 | 34% / 41% |
| Wear (before) | 123 | 2.94 / 2.38 / 2.94 | 48 / 37 / 23 | 38% / 49% |
| Artisan goods, wear | 139 | 2.04 / 1.93 / 2.75 | 43 / 30 / 21 | 19% / 46% |
| Replacement | 132 | 2.72 / 2.64 / 2.21 | 48 / 37 / 27 | 42% / 47% |
| Artisan goods, replacement | 144 | 3.00 / 2.25 / 1.92 | 43 / 32 / 20 | 22% / 55% |
| Same, faster replacement | 172 | 2.94 / 2.14 / 2.08 | 43 / 30 / 20 | 20% / 52% |

- **Replacement works well.** Few closures, growth close to the game as it is, and no village lost.
- **Artisan goods as capital cost the farms.** Riverside and Woodside lose farms, and tailors get less busy, not more
  (Woodside's are nearly idle). Farms' work clothes take clothes households need, and a household short of clothes works
  a fifth less. The risk noted beforehand. Books for mills and bakers didn't make bookmakers busier.

## Why firms close (six seeds, six years; "year −1" and "0" are before the player arrives)

**The game as it is:**
- **The clothing chain collapses before the player arrives.** About 17 ranches, 21 tanners, 11 tailors and 17 cobblers
  close per world in the first year, nearly all for want of money. At the end, **45% / 77% / 81% of households go without
  clothes** (Riverside / Woodside / Red Ridge), and about as many without shoes. The game already runs short of clothes.
- **Farms close for want of money,** 29 a world (22 for money), spread across the years. In Red Ridge farms fall from 26 to
  9; in Riverside new ones fill up to the cap of 48. Wheat that sells for little against wages leaves the poorer farms
  unable to keep going.

**With capital (six equal levels, replaced when worn out):** farms close 11 times a world, and Red Ridge keeps all 27.
Capital protects farms well.

**With artisan goods as capital:** farms close 16 times a world, and the ones that close aren't replaced (Riverside stops
at 43, Woodside drifts down to 32). A farm opens another only with every level held for a season, and work clothes are
seldom for sale. Extra demand for clothes "ruins things" because the clothing chain is already broken: more clothes
can't be made, so the farms' clothes come out of households' backs.

**Why heavier upkeep collapses everything, if upkeep is so small:** with upkeep ×3 (no capital), Woodside's farms close
from tick 83, money in hand, with no tools for sale. Every firm suddenly needs three times the tools, and the smiths can't
make that many. Firms close because the goods aren't for sale, not because they can't afford them. It's knife-edge: in
one run Riverside and Woodside scraped through, in another every village died before the player arrived. Upkeep is small
next to a firm's money, but not next to what the village can make of the upkeep goods.

**Upkeep in a lump:** firms already buy their upkeep goods ahead, two payments' worth, so a payment never falls on them
all at once. A firm closes only when it can't get even one payment's worth.

## How a market day's sales spread over firms (the author: is it how prices are set?)

On a market day in the final year, of the firms offering a trade's main good: the share that sold any of it, and the share
of the trade's sales the top seller took. The game as it is (with capital and replacement it's about the same):

| Trade | Firms that sold any | Top seller's share |
|---|---|---|
| Farms | 22% | 29% |
| Mills | 13% | 92% |
| Bakers | 13% | 66% |
| Foresters | 19% | 96% |
| Mines | 21% | 96% |
| Refineries | 11% | 84% |
| Smiths | 13% | 99% |
| Ranches (wool) | 18% | 83% |
| Tanners | 18% | 82% |
| Tailors | 15% | 89% |
| Cobblers | 16% | 83% |
| Hunters (meat) | 35% | 84% |
| Fletchers | 38% | 100% |
| Armorers | 28% | 99% |
| Bookmakers | 36% | 98% |

**This is the sprint and the wait.** On a typical market day one firm takes nearly all of a trade's sales, and most firms
sell nothing. Buyers take the cheapest offer first, everyone sees the same prices, and a firm sets its price only from its
own stock: the cheapest sells out and raises its price, and the next cheapest takes over. Demand comes to each firm in
bursts even when the trade's total demand is steady. Only farms, with many firms and a lot of wheat, share their market.

## Prices spread over a range (the author's idea)

A firm decides its price x, then before the market day offers its stock in five even batches priced from x − 5% up to
x + 10% (or x + 20%). Nothing changes during the day. Compared with a gradient (each lot 3% or 6% dearer, so a big stock
reaches far above x) and with prices that fall slowly (at most 5% a market day instead of 15%). Six seeds, six years.

| Variant | Closures | Households at the end R / W / RR | Villages under 20 | Red Ridge farms (start → end) |
|---|---|---|---|---|
| The game as it is | 192 | 336 / 216 / 98 | 0 of 18 | 26 → 9 |
| Range x − 5% to x + 10% | 150 | 367 / 271 / 152 | 0 | 25 → 27 |
| **Range x − 5% to x + 20%** | **112** | **398 / 242 / 150** | **0** | **26 → 27** |
| Range −5/+10 with capital (replace6) | 156 | 364 / 224 / 132 | 0 | 27 → 27 |
| Gradient 3% a lot | 203 | 330 / 216 / 5 | 5 | 17 → 0 |
| Gradient 6% a lot | 133 | 306 / 176 / 0 | 6 | 10 → 0 |
| Prices fall slowly (5%) | 227 | 213 / 53 / 4 | 6 | 14 → 0 |
| Gradient 3% and slow falls | 227 | 307 / 28 / 1 | 7 | 18 → 0 |

(The "growth ×" figure the tool prints is against households when the player arrives, which is higher with the range,
so it reads lower; households at the end are higher in every village.)

**Sales spread out:** with the range −5/+20, 33–50% of offering firms sell something on a market day (was 11–21%), and
the top seller takes 41–61% (was 82–99%).

**Firms are hardly busier:** mills 26%, bakers 38%, smiths 30%, tailors 35%, cobblers 35%, farms 83%. What changed is
why they're idle: fewer have full shelves, more are short of inputs. Spreading sales changes which firms are idle, not
how much of a trade's capacity is idle. A trade busy 30% of the time has about three times the firms its demand needs,
however the sales are shared. That's now the question: why there are so many firms, and what should keep their number
near what the village needs.

**Prices that fall slowly are ruinous:** firms keep prices up while stock piles up, nothing sells, and the clothing and
metal chains die.

## Where each trade's firms come from (with the price range −5/+20)

New firms a world over 7½ years, by where they came from, and how busy the firm that paid for one had been lately:

| Trade | Firm expanding | Master's child | Noble | Parent busy (median) |
|---|---|---|---|---|
| Farms | 18 | – | 0.2 | 80% |
| Mills | 8 | – | 0 | 74% |
| Bakers | 21.5 | – | 0 | 83% |
| Foresters, smiths, refineries | 0–0.2 | – | 0 | – |
| Mines | 1.8 | – | 0.2 | 52% |
| Ranches | 25 | – | 7 | 49% |
| Tanners | 28 | – | 19.5 | 37% |
| Tailors | – | 15 | 0 | 76% |
| Cobblers | – | 32 | 1 | 75% |
| Mints | 13 | – | 0 | 75% |

Firm counts in seed 1 (start / when the player arrives / six years later), Riverside, Woodside, Red Ridge:
foresters 9/9/9 in every village, refineries 16/16/16 (Red Ridge 16/16/14), smiths 8/8/8 (Red Ridge 8/8/6), mines 7/7/7.

**Three kinds of trade:**
1. **Frozen (foresters, mines, refineries, smiths, fletchers):** the firms the village starts with, unchanged for 7½
   years. None open, almost none close. They're about 30% busy because the starting mix gives them about three times
   the capacity the villages use, and nothing ever corrects it: an idle firm sells at a little over cost and holds years
   of upkeep in cash. Each village starts with 16 refineries for 7 mines and 8 smiths, whatever its size.
2. **Grown on a busy season (mills, bakers, cobblers, tailors):** firms open when the parent has been busy, 74–83% of the
   time lately, but busy over about a season: mills and bakers expand after a good summer and sit idle in winter.
   Cobblers in Riverside go 7 → 27 through masters' children, and end up 32% busy.
3. **Churning (ranches, tanners):** firms open at 37–49% busy, and close again, many refounded by the noble.

So the low busy share is mostly too many firms to begin with in the upstream trades, and nothing that makes an idle
firm give up.

## Rent to the noble, and a smaller upstream start (both with the price range −5/+20)

Rent: every firm but a mint pays the noble, with each upkeep, a share of what a lot's inputs last cost. It's kept back
from what the firm spends on inputs. Unpaid rent becomes arrears, and a firm owing four payments loses a level of
capital, or is evicted if it has none. Smaller start: 6 mills, 16 bakers, 5 foresters, 4 mines, 7 refineries, 4 smiths
per 100 (was 10, 22, 9, 7, 16, 8).

| Variant | Closures | Households R / W / RR | Villages under 20 | Upstream busy (forester / mine / refinery / smith) |
|---|---|---|---|---|
| Range only | 112 | 398 / 242 / 150 | 0 | 30 / 39 / 33 / 30% |
| Range, smaller start | 138 | 337 / 286 / 114 | 1 | 40 / 44 / 48 / 43% |
| + rent 5% of a lot | 201 | 267 / 237 / 43 | 3 | 48 / 44 / 49 / 54% |
| + rent 10% | 274 | 272 / 220 / 15 | 5 | 49 / 48 / 52 / 44% |
| + rent 20% | 306 | 330 / 141 / 0 | 7 | 58 / 52 / 51 / 51% |
| + rent 10%, capital | 184 | 204 / 197 / 67 | 4 | 39 / 47 / 57 / 36% |
| + rent 50%, 40% to the king | everything dies | | 18 | |

**Rent makes the upstream trades busier, but it kills the poor villages.** Red Ridge's farms go from 26 to 0–14.
Rent is a share of a lot's cost, so it takes most from trades with thin margins: farms in poor villages pay the same
share of their costs as a rich bakery and can't. Real land rent is the other way around: it's what the land yields
above the cost of working it, so poor land pays little.

**At half a lot, rent drains the money.** With the king's 40% share, 467,000 left Woodside in 400 ticks, against about
740,000 in circulation. Households couldn't pay wages or buy food. Rent has to stay in the village, and be small.

**The smaller start alone** makes the upstream trades 40–48% busy, without rent.

**Cost of the price range:** two worlds over two years took 26.2 s with the range against 18.1 s without, about 45%
slower in this tool.

## Tripled upkeep, phased in (the author: did the tool chain just need time?)

Every firm's upkeep goes from 1× to 3× over two years, starting a year in; each new amount is set a period ahead so
firms can buy for it. Households' upkeep is unchanged.

| Variant | Closures | Households R / W / RR | Villages under 20 | Busy forester / mine / refinery / smith | New refineries / smiths |
|---|---|---|---|---|---|
| Upkeep ×3 at once (no range) | everything dies | | 18 | | |
| Phased in, no range | 416 | 370 / 211 / 49 | 3 | 40 / 51 / 53 / 40% | 6 / 2 |
| Phased in, range | 254 | 410 / 219 / 131 | 0 | 50 / 47 / 43 / 41% | 5 / 3 |
| Phased in, range, smaller start | 215 | 347 / 248 / 111 | 1 | 54 / 42 / 47 / 40% | 12 / 12 |
| Range only, for comparison | 112 | 398 / 242 / 150 | 0 | 30 / 39 / 33 / 30% | 0.2 / 0.2 |

**The author was right:** given time, the chain answers. Tripled upkeep phased in doesn't collapse anything, and
with the range every village survives. The upstream trades get busier, and from a smaller start new refineries and
smiths open (12 of each a world), from parents 90% busy. The earlier collapse was a shock: all at once, firms
closed at their first missed payment, weeks before more metal could be made. More closures (refineries churn in the
later years), which is upkeep doing its job.

## Rent like upkeep, no grace (with capital, range, smaller start)

A firm that can't pay the rent loses a level of capital, and with none left it closes.

| Rent per period | Closures | Households R / W / RR | Villages under 20 | Closed for rent / levels lost a world |
|---|---|---|---|---|
| 5% of a lot | 135 | 315 / 145 / 75 | 1 | 178 / 161 |
| 10% | 196 | 122 / 173 / 7 | 5 | 252 / 255 |

Most of the rent closures come before the player arrives (Riverside has 22 farms at arrival against 46 without rent).
Still the same problem as before: rent as a share of costs is hardest on thin margins and poor villages.

## Putting it together: the price range with upkeep tripled, phased in

| Variant | Closures | Households R / W / RR | Villages under 20 | Busy forester / mine / refinery / smith | Tanner / tailor / cobbler |
|---|---|---|---|---|---|
| Game as it is | 192 | 336 / 216 / 98 | 0 | 33 / 37 / 27 / 26% | 40 / 34 / 41% |
| Range (5 batches) | 112 | 398 / 242 / 150 | 0 | 30 / 39 / 33 / 30% | 36 / 35 / 35% |
| Range (5), upkeep phased in | 254 | 410 / 219 / 131 | 0 | 50 / 47 / 43 / 41% | 34 / 27 / 24% |
| **Range (3 batches), upkeep phased in** | 247 | **416 / 257 / 148** | **0** | **49 / 46 / 49 / 45%** | **45 / 34 / 48%** |
| Range (5), phased, capital | 312 | 359 / 212 / 113 | 1 | 37 / 53 / 51 / 37% | 33 / 39 / 51% |
| Range (5), phased, capital, smaller start | 177 | 307 / 173 / 100 | 1 | 35 / 46 / 50 / 39% | 39 / 33 / 53% |

Three batches (x − 5%, x + 7.5%, x + 20%) do at least as well as five. With upkeep phased in, the smaller start
isn't needed: the upstream trades get to 45–49% busy anyway. Capital didn't add anything on top: smaller villages
and more closures.

**What the range costs to run:** the same code with one batch at one price runs exactly like the game (18.5 s against
18.2 s, same results). With three batches: 28.1 s, but the villages are 29% bigger (898 firms and households on
average against 695). Per firm or household it's about 20% slower; the rest is a bigger economy.

## How much progress? Sprint and wait measured directly

How long a firm's runs of work and of idleness last, in ticks (weighted by ticks, final year, six seeds):

| Trade | As it is | Range (3) | Upkeep phased in | Range (3) + upkeep phased in | + capital |
|---|---|---|---|---|---|
| Mills | 15 / 87 | 17 / 68 | 15 / 66 | 17 / 62 | 17 / 54 |
| Bakers | 21 / 73 | 26 / 56 | 21 / 69 | 26 / 56 | 20 / 46 |
| Foresters | 24 / 58 | 23 / 76 | 18 / 31 | 34 / 31 | 27 / 33 |
| Refineries | 27 / 90 | 33 / 79 | 30 / 51 | 34 / 31 | 30 / 32 |
| Smiths | 18 / 91 | 22 / 55 | 23 / 68 | 32 / 53 | 15 / 43 |
| Tanners | 20 / 45 | 25 / 40 | 21 / 48 | 31 / 25 | 17 / 24 |
| Tailors | 16 / 61 | 12 / 56 | 12 / 64 | 14 / 41 | 15 / 44 |
| Cobblers | 19 / 50 | 21 / 47 | 20 / 41 | 20 / 29 | 27 / 28 |
| Farms | 42 / 25 | 59 / 16 | 43 / 20 | 53 / 15 | 73 / 12 |

Idle spells are about halved in the upstream trades and the leather chain, but firms still work in runs of weeks and
then wait for weeks. The run lengths are set by how much a firm stocks: up to 6 lots of inputs, 8 to 16 lots of
output. The stock targets are the remaining lever on the pattern itself.

**What the range costs:** a market (two-thirds of a run) costs 2.19 ms per 100 firms and households as it is, 2.56 with
three batches (+17%), 2.88 with five (+31%). About 12% more a firm overall.

**Capital's supply curve is weak:** in Riverside, firms with 5–6 levels have lot costs 0–10% below firms with 0–3, and
prices 1–5% lower (foresters up to 21%). A full set saves 15% of the labour, and labour is only part of a lot's cost.
And capital creates its own demand upstream: Riverside has about 28 foresters with capital against 8–12 without.

## Smaller stocks (with the range of 3 batches and upkeep phased in)

Output a firm is comfortable holding / most it holds before stopping / lots of inputs bought ahead; as it is 8 / 16 / 6.

| Stocks | Closures | Households R / W / RR | Villages under 20 |
|---|---|---|---|
| 8 / 16 / 6 (as it is) | 247 | 416 / 257 / 148 | 0 |
| 4 / 8 / 6 | 249 | 377 / 230 / 89 | 2 |
| 8 / 16 / 3 | 203 | 348 / 250 / 147 | 0 |
| **4 / 8 / 3** | **207** | **364 / 255 / 154** | **0** |
| 2 / 4 / 2 | 672 | 97 / 116 / 24 | 8 |

Runs of work / idleness in ticks, and busy share:

| Trade | 8 / 16 / 6 | 4 / 8 / 3 | Busy, 8 / 16 / 6 → 4 / 8 / 3 |
|---|---|---|---|
| Farms | 53 / 15 | 25 / 9 | 83 → 74% |
| Mills | 17 / 62 | 9 / 43 | 27 → 28% |
| Bakers | 26 / 56 | 16 / 34 | 37 → 38% |
| Foresters | 34 / 31 | 15 / 8 | 49 → 61% |
| Mines | 37 / 36 | 22 / 15 | 46 → 47% |
| Refineries | 34 / 31 | 18 / 24 | 49 → 45% |
| Smiths | 32 / 53 | 9 / 22 | 45 → 46% |
| Tanners | 31 / 25 | 10 / 15 | 45 → 46% |
| Tailors | 14 / 41 | 5 / 20 | 34 → 31% |
| Cobblers | 20 / 29 | 6 / 16 | 48 → 38% |

**Halving both breaks up the sprint and the wait**: runs of work and idleness are a half to a third as long, a few
markets each instead of weeks. Busy shares hardly change. Against the game as it is (smiths 18 / 91, refineries
27 / 90, tailors 16 / 61), firms now work a few days and rest a few days. Too small (2 / 4 / 2) and firms can't
buy enough inputs a market to keep going: runs of two ticks, and villages die.

## In the game (2026-12-20)

The price range (3 batches), upkeep rising to 3× between ticks 300 and 900, and stocks of 4 / 8 / 3 are now in js/.
Checked: tools/capacity.js gives exactly the same households, closures and firms with the game as it now is as it
did for the variant `rr_out4_8_in3` on the old code (seeds 1 and 2, two years). From here on the tool's `base` is the
new game, and the variants that edit the text these changes replaced (`range`, `gradient`, `stocks`, `sticky`) no
longer apply. The player arrives at tick 585, with upkeep at about 2×; it reaches 3× about a year later.

## Why mills and bakers expand on a good season, and lords' mills (Claude, 2026-12-21)

The game as it is (the 12-20 economy). **New mills and bakeries open in the good season:** in six worlds, 38 of 42 new
mills opened in summer and 115 of 117 new bakeries in summer or fall, when wheat and flour are cheap after the harvest.
A firm expands when a lot is worth making at EXPAND_MARGIN today and it has savings for two new firms. Savings build up
all year (a mill holds about 15,000), so the money part almost always passes, and the margin part is checked on one
market day, which every mill and bakery passes after the harvest. Capital didn't change this for the same reason: it's
another stock, and these firms are rich next to it, so it doesn't show when or how steadily the money was earned. And
idle mills almost never close: their upkeep is tiny next to their savings.

Tried with `tools/capacity.js` (12 worlds, six years, the final year; variants in `tools/expansion-variants.json`):

| Variant | Mills busy | Bakers busy | Closures | Households R / W / RR | Villages under 20 |
|---|---|---|---|---|---|
| As it is | 28% | 38% | 250 | 336 / 258 / 152 | 1 of 36 |
| Fewer at the start (4 mills, 10 bakers) | 36% | 46% | 261 | 291 / 133 / 0 | 17 (Red Ridge in every world) |
| Expand only if the trade is busy 50% over a year | 29% | 40% | 356 | 242 / 209 / 132 | 3 |
| Fewer at the start, and that | 37% | 45% | 221 | 221 / 85 / 0 | 16 |
| Meet the test on half the market days of a year (the author's idea) | 30% | 41% | 544 | 117 / 197 / 135 | 9 |
| Fewer at the start, and that | 46% | 54% | 286 | 145 / 74 / 0 | 17 |
| **Lords' mills: 5 at the start, at most 6 / 5 / 5** | **50%** | 40% | 221 | 326 / 220 / 133 | **0** |
| Lords' mills, and the trade test for bakers only | 49% | 41% | 212 | 323 / 220 / 135 | 0 |
| **Lords' mills, and the half-the-year test for bakers only** | **51%** | **45%** | **211** | 325 / 230 / 137 | **0** |

- **Fewer at the start:** mills and bakers grow back (Riverside's mills 4 → 10.5), and Red Ridge starves in its first
  year in every world. The early villages need their mills and bakers before there's anyone to expand.
- **A new expansion rule for every trade** stops the trades that have to grow back after the clothing chain falls apart
  in the first year: closures rise and villages shrink.
- **Lords' mills** (the author's idea: lords built mills for their income): mills work half the time (winter 14%, spring
  53%, summer 74%, fall 57%), almost never open or close, and no village dies. Flour is about 10% dearer in Riverside;
  bread isn't.
- **Bakers:** the half-the-year test for bakers alone stops nearly all new bakeries (0.9 a world, was 10.8), and Riverside's
  20 bakers work 62% of the time. Most of what's left is winter (12% busy), when flour is short and households eat from
  their stores.

## Capital on the 12-20 game, bought slowly or worn faster (Claude, 2026-12-21)

The author asked whether capital failed because a firm could buy every level at once, or because its upkeep was too
small. Six equal levels (each 150 upkeep periods' worth, `followRise` so the base upkeep still rises to 3×), 12 worlds,
six years; variants in `tools/capital-variants.json`:

| Variant | Closures | Households R / W / RR | Villages under 20 | Mills / bakers busy | First level to a full set |
|---|---|---|---|---|---|
| No capital (as it is) | 250 | 336 / 258 / 152 | 1 of 36 | 28% / 38% | |
| Capital | 429 | 233 / 130 / 95 | 4 | 23% / 31% | 639 ticks (4% within a season) |
| One level a season at most | 406 | 256 / 118 / 105 | 3 | 24% / 32% | 903 ticks |
| Wear 5× (a full set wears five base upkeeps a period) | 367 | 199 / 125 / 82 | 4 | 23% / 31% | 654 ticks |
| Both | 498 | 242 / 98 / 81 | 4 | 23% / 31% | 915 ticks |

- **Not bought all at once:** one level a market day at most, and only from money beyond 10 lots of inputs, so a full
  set takes about two years. Few mills ever get one (2.2 to 2.5 levels on average at the end), yet mills still open 4 to
  6 a world, from the ones that do.
- **The wear is small:** a mill's full set wears about 5 lumber and 2 metal an upkeep period, about 0.5% of what it
  sells. Five times that is still a few percent. It never makes a mill that does well only in summer worse off than a
  steady one, and heavier wear made no trade busier.
- **On the 12-20 game it hurts:** capital adds demand for lumber, tools and metal on top of upkeep rising to 3×, the same
  goods every firm's upkeep takes, and closures nearly double.
- So the trouble isn't how capital is bought or kept: it's a hurdle on the firm's own wealth, and the firms that expand
  are rich. Nothing in it says whether the trade already has room.

**Sharing the wear code:** households' armor and books already wear out the same way (one used up every ARMOR_LASTS or
BOOK_LASTS upkeep periods, in `Pop.payUpkeep`). Capital wear is the same idea in fractions: a durable good that lasts so
many upkeep periods. One helper on `Firm.payUpkeep` (durables: good → periods it lasts; wear builds up in fractions and
whole units are used) could serve both. Clothes and shoes are different: they're used up every period, as comforts.

## Capital as a test of steady business (Claude, 2026-12-21, the author's idea)

The author: a full set of capital should take a certain level of business to reach, cost more to keep, and mills might
need more levels before they expand. 12 worlds, six years (`tools/capital-variants2.json`, `capital-variants3.json`):

| Variant | Mills busy | Bakers busy | New mills / bakeries a world | Closures | Households R / W / RR |
|---|---|---|---|---|---|
| As it is | 28% | 38% | 7 / 17 | 250 | 336 / 258 / 152 |
| Capital for mills and bakers only | 28% | 33% | 14 / 46 | 348 | 536 / 225 / 148 |
| Same, the last level only for a firm busy half the past year, a full set wearing 5× | 29% | 34% | 9 / 33 | 448 | 487 / 226 / 154 |
| Same, mills needing 8 levels | 30% | 36% | 11 / 36 | 336 | 477 / 239 / 136 |
| Same for every trade | 24% | 30% | 2 / 11 | 312 | 223 / 92 / 91 |
| No capital: mills and bakers expand only if their trade in the village is busy half the year | 29% | 40% | 5 / 11 | 226 | 356 / 253 / 147 |
| Lords' mills (5 at the start, at most 6 / 5 / 5) | 50% | 40% | 1 / 10 | 221 | 326 / 220 / 133 |

- **Capital makes mills and bakers expand more, not less:** its labour saving makes them more profitable, and Riverside
  ends with about 20 mills and 56 bakeries.
- **The steady-business test doesn't hold them back:** within a trade a few firms are busy most of the time (the cheapest
  sellers, taking the market from the rest), and those are the ones that pass it. One firm's steady success doesn't say the
  village needs another mill; often it's at the other mills' expense.
- **A test on the whole trade** stops most new mills and bakeries and keeps villages healthy, but the starting mills
  never close, so mills stay about as idle. Lords' mills deal with both: fewer to begin with, and no more after.

**Clothes and shoes through the same wear code:** they could be durables that last one upkeep period, used up whole each
period, which is what they do now. One period doesn't matter in itself; it's just today's number. With one wear rule,
clothes that last longer (a coat for four periods) would be a one-number change, so households would buy them less often.
The clothing trades, already the weakest chain, would sell less, so that change would want its own test.
