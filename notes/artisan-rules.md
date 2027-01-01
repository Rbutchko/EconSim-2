# Two rules for artisans

Since work stopped keeping between markets (2026-12-20), artisans were poorer than ordinary workers. Wages went up, and masters earned none. A shop
closed only when it couldn't pay its upkeep, so too many of them shared too few buyers. Two rules (the author, 2026-12-28: "both those changes make
sense, improve realism, and make for interesting gameplay"), in `js/masters.js`:

1. **An artisan who earns less than a typical worker closes the shop and works for wages,** unless it's the last shop of its trade in town. Both are usual
   earnings (a running average), so one bad season doesn't do it, and a new master gets 10 upkeep periods first. The money goes home with them.
2. **An artisan works in their own shop first, for free, and hires out only the time that's left.** (Since 2026-12-31 the shop pays them the going wage for it, see `artisans-and-steel.md`.)

## What they do

12 worlds, the average of years 3 to 9, before → after.

| | Riverside | Crestwood | Red Rock |
|---|---|---|---|
| Artisans' savings, next to workers' | 0.6 → 2.3 | 1.2 → 3.3 | 0.5 → 2.7 |
| Men at arms | 13 → 23 | 14 → 20 | 7 → 16 |
| Households | 441 → 458 | 243 → 249 | 149 → 160 |
| Workers' savings, in bread | 529 → 367 | 381 → 316 | 544 → 370 |
| Tailors | 26 → 18 | 8 → 12 | 9 → 6 |
| Cobblers | 29 → 22 | 7 → 10 | 8 → 8 |

- **The cost is the trade in clothes and shoes.** Riverside makes them cheaper, so what a merchant can gain on each one carried there from
  Crestwood falls from 2.8 silver to 1.4 for clothes (half) and from 11.8 to 7.6 for shoes (a third). To Red Rock it's 2.9 to 2.3, and 4.7 to 3.1.
- Wheat, ore, tools and armor still pay: Red Rock's wheat costs 1.8 times Riverside's (it was 2.2), and the others are within a tenth of what they were.
- **A merchant earns less at first.** A simple test trader with only the early goods (wheat, flour, bread, ore, metal and tools; the `towns` one in
  `tools/trader.js`, without letters, the middle of 20 worlds) has 1.6 gold after a year where it had 2.9, 4.3 after two where it had 5.7, and 7.0 after
  three where it had 8.1. Riverside has more mouths and dearer wheat and bread, so they pay less in Red Rock.
- The prices of clothes and shoes swing more, most in Crestwood.
- No village died or lost most of its firms in 24 worlds of 5,000 ticks (nearly 17 years), the same as before.
- It costs about 1% more to run, with 4% more households.

## Three things that had to go with them

- **The lowest price counts half a wage for the artisan's own work** (`MASTER_LIVING`), though nobody is paid it. With nothing counted, shops undercut each
  other until they couldn't pay for tools, a town's cobblers or tailors closed nearly all at once, and prices went up to ten times as high until
  they were back. With a whole wage counted, about twice as many shops opened, and half of them stood idle.
- **A workshop with plenty unsold hires nobody.** It isn't going to make anything, so that work was lost. Every other trade still does this.
- **What a shop keeps for hard times counts a whole wage,** as it did before. Otherwise it was left with too little for its upkeep.

## A test that can trip

`npm run holdings` fails in 2 of its 4 worlds. In world 1 two lines carried 100 wheat where the test wants over 100, as the test's holding was nearly out of
money. In world 2 a warehouse told to buy wheat at a time of year got none, as its price was climbing fast. Before these rules it failed in world 7,
over a plan like that. No goods or money went missing in any of them.

## Not done

Winning back the trade in clothes and shoes is a choice of its own, for example by making Riverside worse at them (`output` in `js/villages.js`).
