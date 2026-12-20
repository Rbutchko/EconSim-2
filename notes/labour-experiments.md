# Labour experiments (December 2026)

Tried in the simulation only, with `tools/contracts.js`. Nothing in `js/` has changed. Each run is six seeds, three years
after the player arrives, with and without two bad harvests in Riverside.

The goal: prices should be influenced by wheat, not locked to it. Every recipe uses labour, and a household wouldn't sell
its work for less than the bread the work took, so a lasting change in wheat passed into every cost.

How we measure the lock: across seasons, how far each price moves when wheat moves. 1 means all the way, 0 not at all.

## What definitely worked

Neither of these changes how firms work, and neither needs special cases.

### Labour that perishes

Work doesn't last beyond the next market. A household offers the work it's able to do before the next market, and
spends bread only on the work someone hired. A day nobody hired is lost. Firms hire only what they'll use before the
market after next.

- **Realistic.** Before, households made work ahead and stored it, about two weeks of it.
- **Hard times hurt.** As it is, two bad harvests changed nothing (Riverside 1.57× growth over three years, against
  1.59×). With labour that perishes, they cut growth by a third or more.
- **Faster and steadier.** Worlds run in about two-thirds of the time, with half the closures.
- **Wheat's hold on the wage halves** in Riverside and Woodside.
- **The labour price rule.** A household hired for everything it offered asks more next time. One with work unhired asks
  less, in proportion to the share unhired. The first rule tried, holding a fixed amount unsold, could only push wages up.
- **One limit.** On its own, it lets Red Ridge die in most worlds. The early inflation in its first year, which the game
  has as it is too, leaves households unable to earn their bread.
- Expiring goods may later be extended beyond labour.

### Subsistence plots (or gathering)

Time nobody hired goes into the household's own strip. A household that spent all its time there would grow half of
what it eats, in wheat, so it can never live on its strip alone. Its share of that is the share of its time nobody
hired. The strip follows the seasons, and the blight should hit it too (noted in `todo2.txt`). It costs time, not
extra bread. The grain is sold at the village's wheat price.

| With labour that perishes | Without plots | With plots | As it is |
|---|---|---|---|
| Red Ridge growth over 3 years | 0.57× | **2.28×** | 1.45× |
| Closures per world | 114 | **56** | 200 |

Lock in Riverside / Woodside, as it is → perishes + plots:

| | Riverside | Woodside |
|---|---|---|
| Day wage | 0.30 → 0.11 | 0.32 → 0.16 |
| Clothes | 0.29 → 0.15 | 0.33 → 0.03 |
| Books | 0.23 → −0.03 | 0.22 → 0.11 |

Bread still follows wheat, as it should. Red Ridge's wage still follows wheat closely (0.71).

**It helps for the right reasons** (the author): plots add realism, and prices float in ways that make sense, not
independently. The cheaper the bread, the more working for pay is worth it.

## Still to solve

- **Households boom.** They grow to more than twice their size in three years, against 1.2 to 1.6 as it is. They no
  longer burn bread making work nobody hires. This probably needs starting numbers or caps.
- **Red Ridge's first year** inflates in every version, the game as it is included: bread, wages and wheat roughly triple
  in three months. A loop of price floors runs through it: bread sets the wage, the wage sets wheat, wheat sets flour,
  flour sets bread. Starting numbers may fix it.

## The big blocker: streaky firms

Firms work at full speed until their stock is full, then stand idle while they sell it off. A year in Riverside, as it is:

| Employer | Market days with no work at all |
|---|---|
| Cobblers | 87% |
| Bookmakers | 82% |
| Smiths | 69% |
| Mills | 66% |
| Refineries | 65% |
| Mines | 39% |

Underneath this: most firms' goods sell at 1 to 20% of what the firm could make. Every firm is far bigger than its market.

### What was tried, and failed

1. **Pacing:** work at the pace goods usually sell, faster with low stock, slower with high. A firm then makes one whole
   lot every ten ticks or so, so employers were idle even more often (93%), and every village died.
2. **Fractional lots, sized by sales** (the author's idea: make less, from fewer inputs, every tick), with an efficiency
   curve where small is less efficient: output × pace^0.1. Firms really sit at 0.01 to 0.2 of a lot a tick, where the
   curve makes everything 20 to 35% dearer. Villages died within half a year; without the curve, within about two years.
3. **Fractional lots with plots:** every world died within the first year.

The failures share one cause: **a downward spiral.** Firms make only what has lately sold. When sales dip, they hire
less, households earn less and buy less, and sales dip again. Full speed then stop, oddly, protects against this:
restocking in bursts keeps hiring going whatever sold.

The author's guess for why smaller lots haven't helped: markets this size, with prices changing this fast, make it hard
to pace anything.

## Labour contracts: not working yet

Contracts are realistic and worth keeping as a goal. What was tried:

- **The terms:** about a season long, starting whenever made, so renewals are spread out.
- **The wage:** what day work really earned in the same season last year.
- **The amount:** what the household usually sells.
- **The employer's share:** its base load, from its slowest season.
- **A deal is a deal:** the household works, the employer pays. An employer that can't pay closes.

Findings:

- **With labour that keeps, there was no reason to sign.** Unsold work was sold later, so day work lost nothing. "What a
  day's work really earns" only means something when work perishes.
- **With labour that perishes,** only 12% of those trades' labour ended up under contract, and closures rose. The base
  load firms can safely promise is close to nothing, because firms are streaky.
- **Probable cause: streaky production.** Steady employers would come first.
- **On perishes + plots, contracts still fail.** Six seeds:

| | Perishes + plots | With contracts |
|---|---|---|
| Closures per world | 56 | 283 (58 of them employers that couldn't pay) |
| Riverside growth over 3 years | 2.65× | 1.87× |
| Riverside wage following wheat | 0.11 | 0.23 |
| Riverside books following wheat | −0.03 | 0.40 |

  Contracts covered 19% of those trades' labour, at about 2 units per market day each. Each contract holds a
  household's whole usual amount, but an employer's base load leaves room for only about 2 units. The closures are
  employers promising wages through a term while their own sales come in bursts. That fits the link to streaky production,
  without proving it.

## Next idea (the author)

Replace the rule that a household refuses work that can't pay for its bread. In the real world some work is better than
none, because the expenses are the same either way. In the game that rule keeps breaking things. Instead, a household
weighs a wage against what its strip would give it for that time, at no extra bread.

- The cheaper wheat is, the more work is on offer to employers, which gives them a boost.
- **Settled (the author): a hired day keeps its bread.** The bread a day's work takes is how a household tells
  whether a job is worth taking, so it can't be separated from work. Upkeep and bankruptcy exist only to remove firms
  that really don't perform. That's why firms can survive doing almost no business.
- So the comparison becomes: take the job if the wage covers the bread the work takes, plus what the strip would have
  grown in that time (which costs no bread). With the strip as it is, that second part is about 2% of the wage, so for now
  the household's lowest wage is still about the bread.

## Making firms fewer and busier (2026-12-20)

Firms can survive on almost no business, because upkeep is small and only meant to weed out firms that truly don't
perform (the author). So every village fills with firms sharing small markets.

**Shop rent** (money to the noble each upkeep period, a share of what a lot's inputs cost) is too fragile:
- A quarter of a lot empties Riverside within a year.
- A twentieth halves the firms, but the survivors are no busier (58% of market days idle, against 50%). Across six
  seeds, villages mostly die. Dropped.

**Heavier upkeep** (the author's lever: more of the tools and lumber firms already pay). Six seeds, six years after the
player arrives, the final year:

| On perishes + plots | Employers idle | Households, all villages | Red Ridge growth |
|---|---|---|---|
| As it is | 67% | 713 | 2.09× |
| Upkeep ×2 | 62% | 526 | dies in every seed |
| Upkeep ×3 | 60% | 481 | dies in every seed |
| Upkeep ×5 | 54% | 461 | 1.15× |

- **Fewer firms, and the survivors are busier,** most of all in the trades upstream of tools. Idle shares:
  - foresters 67% → 26%;
  - mines 64% → 30%;
  - refineries 73% → 39%;
  - smiths 73% → 46%.
- **Mills and bakers barely change** (74% → 66%, 61% → 55%).
- **It also reins in the household boom.**
- **Red Ridge dies at ×2 and ×3 in every seed, but not at ×5.** That isn't explained yet.
- **Contracts on upkeep ×3 failed worst of all:** 657 closures a world, and every village died. Across every version
  tried, contracts have made things worse.
- **The author's reading, which fits:** the trades that got busier are exactly the ones that make the upkeep goods:
  foresters (lumber), and mines, refineries and smiths (tools). Mills and bakers barely changed. So the extra business
  came from extra demand for tools and lumber, not from fewer firms sharing the same work. Heavier upkeep isn't the
  answer to streaky firms. What causes the streakiness is still open.

## Built into the game (2026-12-20)

Labour that perishes and household strips are now in the game itself (the author: "I can't imagine going back on them"):
Firm.toMarket in js/main.js, Pop.toMarket / fromMarket and growsOnStrip in js/firms.js, the household wage rule in
adjustPrice (js/pricing.js). Six seeds matched the prototype: 55 closures a world, growth 3.15× / 2.31× / 2.08×.
tools/contracts.js now runs on top of that, so its "as it is" is the new game, and its perishing variants apply twice.
