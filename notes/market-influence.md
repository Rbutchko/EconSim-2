# How much does it take to move a village?

An experiment for the player-influence features. An outside trader, standing in for a player, sells a good into one
village's market or buys it out. The run is then compared with the same world without the trader.

- Script: `tools/influence.js`. It changes nothing in the simulation: the trader is a visitor like the player and trades on market day.
- Full tables: `notes/market-influence-tables.txt`, from `node tools/influence.js --report <results>`.
- The sweep was 1215 runs: 3 seeds, 3 villages, 8 goods, sell or buy, 5 flow sizes and 3 pulse sizes, plus baselines and null runs.
  It took about 3 hours on this machine.

## Setup

- `THREE_VILLAGES`, 100 firms each. The world runs on its own to tick 600, the end of year 2. The year before that is the
  "normal" the sizes are measured against.
- At tick 600 the trader arrives in one village. The runs end at tick 1500, three years later.
- **Flow:** every market day for a year (100 market days), the trader sells or buys a share of that good's normal daily volume
  (units traded per market day the year before): 1%, 5%, 25%, 100% or 300%. Then it stops, and the village has two years to recover.
- **Pulse:** once, the trader offers (or bids for) 25%, 100% or 300% of the stock of that good held in the village,
  and keeps offering until it's gone.
- **Prices the trader takes:** when selling, it asks 0.9 × the last market price, but never less than half the usual price.
  When buying, it bids 1.15 × the market price, but never more than twice the usual price. These are a player's easy orders with a
  hard limit. So past a point the market won't take more: 100% and 300% often move about the same amount (see the "units" column).
- **Baselines and chance:** every run, the baseline included, has the trader present from tick 600, so the random numbers stay in
  step for as long as they can.
- **Null runs:** one unit traded once, 18 per village. They show how far a world drifts by chance alone.
- **Measures:** yearly averages against the same seed's baseline, averaged over the 3 seeds. The measures are the good's price,
  households, money in the village, firm counts by trade, and the other goods' prices. A difference counts only if it is past 3×
  the chance drift for an average of 3 runs (|z| > 3), and only if it is large enough to matter: households 7–10%, a trade ±3 firms
  and 15%, prices 10%.

**What the classes mean:**

| | |
|---|---|
| noise | nothing past chance |
| shock | the price moves, then recovers |
| restructure | trades open or close past chance |
| harm | households fall 7% or more |
| collapse | households fall 15% or more, or a trade dies out |
| boom | households rise 10% or more |

A change marked *lasting* is still there in year 3, two years after a flow stopped.

## Normal size of each market (year 2, average of 3 seeds)

Daily volume is units traded per market day; there are 100 market days a year. Money is in coins: 1 gold = 100, and the player
starts with 300.

| | Riverside | Woodside | Red Ridge |
|---|---|---|---|
| wheat | 5982/day, stock 42k (7 days), 5.3 | 2501/day, 27k (11 days), 7.7 | 1451/day, 19k (13 days), 9.9 |
| flour | 4253, 54k (13 d), 7.7 | 2093, 50k (24 d), 10.8 | 1232, 42k (34 d), 14.3 |
| bread | 4579, 70k (15 d), 9.2 | 2409, 59k (24 d), 12.2 | 1468, 49k (33 d), 15.8 |
| meat | 97, 1.5k (15 d), 12.4 | 52, 640 (12 d), 17.9 | 40, 780 (20 d), 21.7 |
| lumber | 384, 4.5k (12 d), 5.4 | 198, 8.9k (45 d), 3.7 | 119, 5.6k (47 d), 7.6 |
| ore | 1134, 9.3k (8 d), 6.5 | 523, 12k (23 d), 6.4 | 330, 23k (70 d), 4.1 |
| metal | 1007, 7.3k (7 d), 13.6 | 481, 9.9k (21 d), 13.8 | 309, 10k (34 d), 12.5 |
| tools | 276, 4.2k (15 d), 13.3 | 148, 4.0k (27 d), 14.0 | 97, 5.8k (60 d), 10.4 |

"Days" is how many market days of trade the stock would cover. It turns out to predict how robust a market is better than anything else.

## Thresholds

Each cell lists the first flow size that reaches each class, in the order noise → shock → restructure / harm → collapse or boom.
Sizes are a share of daily volume. In brackets are units per market day actually moved, and their worth at the usual price. A
year is 100 times that. A cell reads "noise ≤ x" when nothing happened up to that size.

### Selling in (a flow for a year)

| | Riverside | Woodside | Red Ridge |
|---|---|---|---|
| wheat | noise ≤1%; shock 5% (250/d, 13g); **boom 25%** (1250/d, 66g) | noise ≤1%; shock 5%; **boom 25%** (500/d, 38g) | noise ≤5%; **boom 25%** (290/d, 29g), lasting |
| flour | noise ≤5%; **boom 25%** (900/d, 70g) | shock 5%; boom 25–100% (400/d, 43g) | shock 5%; **boom 25%** (210/d, 30g), lasting |
| bread | noise ≤5%; restructure 25% (980/d, 90g), lasting; boom 100% | restructure 25%; **boom 100%** (1110/d, 136g) | shock 5%; **boom 25%** (260/d, 42g), lasting |
| meat | noise ≤25%; shock 100% (76/d, 9g); restructure 300% | shock 100–300% only | shock 100%; lasting price 300% |
| lumber | shock 25% (96/d, 5g); restructure 100% (370/d, 20g), lasting: foresters −8 | shock 100–300% only | shock 100–300% only |
| ore | shock 25% (280/d, 18g); restructure 100% (1060/d, 69g), lasting; harm 300% | shock 100–300% only | shock 25–300% only |
| metal | shock 25% (250/d, 34g); **harm 100%** (880/d, 119g), lasting: refineries −9, foresters −10, households −10% | shock 25–300% only | shock 25–300% only |
| tools | noise ≤25%; restructure 100% (260/d, 35g), lasting: foresters −9 | shock 100–300% only | shock 100–300% only |

### Buying out (a flow for a year)

| | Riverside | Woodside | Red Ridge |
|---|---|---|---|
| wheat | noise ≤5%; **harm 25%** (1030/d, 54g), lasting; **collapse 100%** (2230/d, 118g) | shock 25%; **collapse 100%** (1030/d, 80g) | shock 25%; harm 100% (590/d, 57g), lasting |
| flour | noise ≤5%; harm 25% (800/d, 62g); **collapse 100%** (1550/d, 119g) | noise ≤5%; **collapse 25%** (400/d, 43g) | harm 25%; **collapse 100%** (435/d, 62g) |
| bread | noise ≤5%; **collapse 25%** (910/d, 84g) | noise ≤5%; **collapse 25%** (460/d, 56g) | harm 25% (295/d, 46g), lasting; **collapse 100%** (590/d, 92g) |
| meat | shock 100% (price +91%); harm 300% | shock 100–300% (price doubles) | shock 100–300% |
| lumber | **restructure 25%** (79/d, 4g): foresters +7 to +16, lasting, no harm | noise even at 300% (585/d) | noise ≤100%; harm 300% |
| ore | restructure 100% (1090/d, 71g); **collapse 300%** (refineries −11) | shock 100–300% | noise ≤100%; shock 300% |
| metal | restructure 100% (980/d, 133g): foresters +16, refineries +12, smiths +9, lasting; harm 300% | shock 100%; restructure 300% | shock 100–300% |
| tools | restructure 25% (68/d, 9g): smiths +7, foresters +9, lasting; harm 300% | shock 100%; restructure 300% (smiths +17) | shock 300% only |

### One pulse (a share of the village's stock, once)

- **25% of the stock is noise nearly everywhere.** Exceptions: a few price shocks, and food in Red Ridge and Woodside.
- **A whole stock of food bought out at once collapses the village.** This held for bread in all three villages (in Riverside 70k
  units, about 6,500 gold) and for flour in Red Ridge. A whole stock sold in booms bread in Woodside and flour and bread in Red Ridge,
  and restructures Riverside.
- **Three stocks of flour or bread sold in** make a boom everywhere. Bought out, they collapse everything except wheat. Wheat only
  harms, because the trader can't buy more than the farms offer at twice the price.
- **Metal and tools pulses of 100–300% restructure Riverside** (refineries −8 when metal is sold in; refineries +9 to +11 and foresters
  +8 when it is bought). In Red Ridge and Woodside they only move the price.

## What surprised me

1. **Food is the lever; everything else is mostly price.** Taking away about 25% of a village's daily bread or flour, every market
   day for a year, starves 15–25% of its households. Adding as much grows it 10–30%. Outside Riverside, industrial goods hardly ever
   change anything but their own price, even at 3× the daily volume.
2. **Booms are boom-and-bust where the land is good.** Cheap food grows Riverside and Woodside fast. When the flow stops, they shrink
   back to the baseline or below (Riverside flour 100%: +28% in year 2, −11% in year 3). Food prices then overshoot above normal in
   year 3: this happened in 19 of the 27 food-selling flows. The village came to depend on the deliveries, so their end is a small
   famine of its own. **Red Ridge, which has poor farmland, keeps the growth**: in most of these runs households are still +12–28% two years later. It
   is limited by food, and the extra families find work.
3. **Cheap food restructures the whole economy, not the farms.** Farms are at their cap, so they never change. Instead cheap food
   means cheap labor and spare money, and the workshops expand. Two years after Riverside's wheat flow (100%) stopped, it had +22
   foresters, +12 refineries, +12 tanners, +15 cobblers and +7 tailors.
4. **Dumping metal into Riverside costs it jobs.** At its daily volume for a year, refineries (−9) and the foresters that feed them
   (−10) close, and households fall 10%. Red Ridge, which makes metal itself, only sees the price drop.
5. **Buying industrial goods in Riverside creates firms without harm.** Buying lumber, tools or metal makes foresters and smiths
   expand and stay (+26 foresters and +26 smiths at 300% tools). Demand from outside is good for Riverside, as long as it isn't for food.
6. **Robustness follows the days of stock.** Riverside keeps about a week of ore, metal and wheat. Red Ridge keeps 1–2 months of ore
   and tools, and Woodside 45 days of lumber. Woodside's foresters (output 1.5×) supplied a buyer taking 3× the normal lumber with no
   effect at all.
7. **Meat is a small market that can be cornered harmlessly.** Buying 3× the daily meat volume doubles or triples its price, but
   households just eat bread, so almost nothing else happens.
8. **The money matters as much as the goods.** A buyer pays coins in. While Riverside's bread was being bought out, money in the
   village rose 23%, and every other price rose with bread (+90–140%). Selling takes coins out, and everything gets cheaper.
   Many of the "other goods" moves in the tables are this change in what money is worth, not shortages.
9. **Neighbors never feel it**, because villages don't trade with each other. Their only change is the random numbers drifting
   apart, which is noise (z ≈ 2–4 at most, in a handful of the ~400 groups).
10. **One unit changes the future.** A single unit sold shifts the random stream for the whole world. After that, a given season
    can differ by ±18% in households and ±25% in prices, and yearly means by ±2–6% (Woodside ±12% in year 2). Each village's
    economy is chaotic in its details and stable in its averages. For multiplayer, a world can only be repeated tick for tick
    if every action is repeated with it.

## What it means for player influence

- **One player is noise for the staples.** A cart holds 200 and a round trip takes about 20 ticks, so a single shuttling player
  moves about 30 units per market day. That's 0.5% of Riverside's wheat and 2% of Red Ridge's bread. A player only makes a
  visible price shock (20–40%, recovered within a year) in the small markets: meat, tools and lumber in Woodside and Red Ridge,
  where 30 units is 15–35% of the day's trade. That's a good place to *show* a player their footprint early on.
- **Restructuring takes about a quarter of the daily volume, kept up for a season or more.** For Red Ridge food that's about 300
  units per market day, about 10 carts in rotation, worth 30–50 gold per market day. For Riverside it's 4× that. This is the
  scale of a freehold of several firms, a guild of players, or a delivery contract, not a single trader. It's a good natural
  threshold for "you now matter to this village".
- **Helping is easy to overdo.** Food at 5–25% of the daily volume grows a village. Stopping suddenly undoes it with interest in
  Riverside and Woodside. Delivery contracts (see the note in `todo2.txt`) might taper off, give notice, or come with a penalty,
  and Jones could warn about the dependency. Red Ridge is where food aid really helps.
- **Harm is the multiplayer risk.** Starving a village means buying out 25% of its bread or flour every market day for a year,
  or one whole village stock at once. In Woodside or Red Ridge that costs about 4,000–9,000 gold over a year at up to twice the
  price, and the coins paid in make everything dearer for the village too. That's far beyond an early player, but within reach
  of a rich group. Possible guards, all historical: an export ban or a noble's grain reserve when bread goes past some level,
  a price ceiling in dearth, or the noble buying back.
- **Industrial dumping is real competition.** A player-run smithy or refinery selling into Riverside at its daily volume would
  close local refineries. That's good gameplay, and Jones or the steward's records could tell of it. Red Ridge's smiths are safe.
- **Buying for industry is a positive lever.** Demand for lumber, tools or metal in Riverside builds firms that stay. A quest like
  "the mine lodge wants tools" could grow a village's trades without harming anyone.
- **The trader's price limits bound the damage.** Selling never under half price and buying never over twice caps what a single
  order can do, at about 60–80% of the daily volume. The game's `EASY_LIMIT` (1.5×) is a little tighter still. Any automatic
  trading for players should keep such limits.

## Caveats

- Three seeds per cell. Single cells at 1–5% that show change (a few "lasting" marks for firms like cobblers and tanners, whose
  counts swing a lot) are probably chance. Trust the pattern across sizes more than any one cell.
- The economy is still growing in years 3–5, so everything is relative to a moving baseline.
- No disasters: none happen before year 12. A blight on top of a buy-out would be far worse.
- The trader removes what it buys and leaves with what it earns, as a player would when carrying goods to another village.
  The other village's side of that trade isn't modeled.
- The sweep ran on the working copy, which includes uncommitted changes to `js/letters.js`, `js/player.js` and other files that the
  simulation loads. They don't affect the economy without a player: a baseline rerun afterwards gave exactly the same households
  season by season, and `npm test` passes.
