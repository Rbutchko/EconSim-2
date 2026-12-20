# Storing wheat from the harvest to the spring

The question: what happens to a village if someone keeps buying a lot of wheat when it's cheap and selling it back in the lean
months? And how much can be traded that way before the market is saturated and each unit earns less?

- Script: `tools/storage.js`. It changes nothing in the simulation. The trader is a visitor like the player and trades on market day.
- Full tables: `notes/seasonal-storage-tables.txt`, from `node tools/storage.js --report <results>`.
- The normal year: `node tools/storage.js --curve`.
- The sweep was 171 runs: 3 seeds × 3 villages × 12 sizes, plus a baseline and 6 null runs (one unit traded once) per seed and village.
- It uses the same world, start and chance test as `notes/market-influence.md`. Money is in gold (100 money units).

## The normal year

Wheat is far from steady over the year. The same shape shows up in all three villages, every year:

| | Riverside | Red Ridge | Woodside |
|---|---|---|---|
| Mean price (money units) | 8.9 | 12.9 | 10.9 |
| Winter (ticks 0–75), share of the year's mean | 0.89 | 1.11 | 1.03 |
| Spring (75–150): the lean months, before the harvest | **1.93** | **1.77** | **1.82** |
| Summer (150–225): the harvest | 0.65 | 0.59 | 0.59 |
| Fall (225–300) | 0.53 | 0.53 | 0.57 |
| Dearest 15 ticks ÷ cheapest 15 ticks (median year; range) | **8.6×** (6.5–11.7) | **7.9×** (6.0–10.9) | **7.6×** (6.3–10.2) |

- **Cheapest:** ticks 195–225 of the year, just after the harvest, at about 0.3 × the mean.
- **Dearest:** ticks 90–120, the middle of spring, at about 2.1–2.3 × the mean.
- The seasons' averages differ by about 3.5×. A good day against a good day differs by about 8×.

## What was tried

The trader trades for three years, then stops. It buys with an easy order (1.15 × the market, never above 2 × usual). It sells with an
easy order too (0.9 × the market, never below 0.5 × usual).

- **Carts:** 1, 5, 25 or 100 carts of 200 wheat, all at once. Buying starts on the first market day from tick 210, the harvest low.
  Selling starts on the first market day from tick 90, near the spring peak. Many players doing the same trade on the same day look
  like this.
- **Spread:** a share of the normal daily volume (1% up to 400%) bid for on every market day of ticks 180–255, which is 25 market days.
  The stock is then sold off evenly over ticks 75–150 the next spring.
- **Profit:** sales less what the sold wheat cost. The trader pays no tolls, upkeep or travel. Unsold wheat is left out of the profit.

## Answer 1: saturation

Profit per unit against the size. "vs 1 cart" is the profit per unit as a share of one well-timed cart's.

| Riverside (6,000 wheat a market day) | carts a year | buys at | sells at | per unit | vs 1 cart | **profit a year (gold)** |
|---|---|---|---|---|---|---|
| 1 cart | 1 | 2.7 | 20.7 | 18.0 | 1.00 | 36 |
| 25 carts, all at once | 25 | 2.7 | 19.8 | 17.2 | 0.95 | 860 |
| 100 carts, all at once | 100 | 2.4 | 20.5 | 18.0 | 1.00 | 3,600 |
| 1% a day | 7 | 3.5 | 19.2 | 15.7 | 0.87 | 210 |
| 10% a day | 70 | 3.4 | 18.4 | 15.0 | 0.83 | 2,100 |
| 25% a day | 170 | 3.1 | 16.8 | 13.6 | 0.76 | 4,600 |
| 50% a day | 320 | 3.0 | 14.5 | 11.5 | 0.64 | 7,400 |
| 100% a day | 620 | 3.0 | 12.6 | 9.6 | **0.53** | **11,800 (the most)** |
| 200% a day | 1,030 | 3.8 | 9.3 | 5.5 | 0.30 | 11,000 (and 14k wheat left unsold) |
| 400% a day | 1,440 | 5.8 | 9.2 | 3.4 | 0.19 | 6,100 (and 320k left unsold) |

| | carts a year where per unit falls to half | total profit stops growing |
|---|---|---|
| Riverside | about 620 (100% of a day's volume, every market day of the harvest) | 620–1,000 carts: about **12,000 gold a year** |
| Red Ridge (1,450 a day) | about 170 (100%) | 170–300 carts: about **3,800–4,100 gold a year** |
| Woodside (2,500 a day) | about 280 (100%) | about 280 carts: about **5,000 gold a year** |

- **One cart earns 36–46 gold a year,** if bought at the harvest low and sold at the spring peak. Wheat costs 2.7–3.9 and sells for
  20.7–27. A cart costs only 5–8 gold to fill.
- **Being on the right day is worth more than being small.** Spreading the same trade over the whole harvest and the whole spring
  earns 13–23% less per unit than one well-timed cart, even at 1% of the volume.
- **Up to about 100 carts on one day barely saturates.** At the harvest low and the spring peak, the village takes 20,000 wheat in a
  day at nearly the one-cart price in all three villages. Red Ridge is the exception: per unit falls to 0.80.
- **The real limit is how much of the year's swing one market can hold.** Per unit falls slowly up to about a quarter of daily volume,
  then quickly. At the size that earns the most, about one day's volume a market day, each unit earns half of what one cart does.
- **Past that, more is worse.** The buying itself makes the harvest dear: at 4× daily volume, fall wheat costs 3× normal. The spring
  can't take all the stock back: it sells at under 10, with hundreds of thousands left unsold.
- **For a shared world:** if players share these windows, the limits above are for all of them together. In Riverside about 600 carts
  a year, or roughly 12,000 gold, can be made this way before the trade stops paying more. In Red Ridge it's about 170–300 carts, or
  4,000 gold. In Woodside it's about 280 carts, or 5,000 gold. Per unit falls to half at the same point.

## Answer 2: the effect on the village

Season-average wheat price in Riverside, the second year of trading, against the baseline:

| | winter | spring | summer (harvest) | fall |
|---|---|---|---|---|
| no trader | 8.8 | 19.7 | 7.0 | 4.8 |
| 25% a day (170 carts) | 10.5 | 16.8 | 4.4 | 4.9 |
| 100% a day (620 carts) | 11.9 | 11.7 | 2.4 | 6.8 |
| 400% a day (1,440 carts) | 11.7 | 6.7 | 4.2 | 16.0 |

- **The spring peak comes down a lot.** At 100% a day it falls by 40% in all three villages: Red Ridge 26 → 16.5, Woodside 19 → 12.
- **The peak doesn't go away, it moves.** Winter and fall get dearer, because the trader's buying has taken the harvest's surplus off
  the market. Sales in spring leave the village full of wheat, so the next harvest comes into a glut. The summer price falls by
  half or more.
- **The swing doesn't get smaller.** Measured as the dearest season over the cheapest, it grows: +26–60% in year 2 at 100% a day,
  past chance. The year gets flatter from winter to spring and deeper at the harvest. The difference between the trader's two
  windows does narrow, and that is the saturation above.
- **At 4× daily volume the pattern turns around.** Fall becomes the dearest season and spring among the cheapest. The trader then
  holds wheat it can't sell.
- **Households: no effect past chance up to about 100% a day** (620 carts in Riverside), in any village. This is unlike buying out
  food for a whole year in `market-influence.md`, which starved villages from 25%. Here the wheat comes back within months, and
  nobody goes hungry in the meantime.
- **At 200% a day**, Riverside loses 7–8% of households while it trades and Red Ridge 14% in year 2. Once the trading stops,
  Riverside grows: +15% in year 4 and +39% in year 5, with more mills, bakers, refineries and cobblers. That is cheap food after a
  big final sale, as in the market-influence booms.
- **At 400% a day all three villages lose about a quarter of their households** in years 2–4. The trader is then buying out the
  harvest. Mills and bakers close (Red Ridge mills −8, Woodside −8 mills and −8 bakers).
- **Firms:** below 50% a day, nothing past chance. At 50–100% in Riverside, about +8–10 refineries, from cheap food at the end.
- **After it stops:** wheat in Riverside is still about 33% cheaper the year after (100% a day). Red Ridge and Woodside are back
  within chance.
- **Bread follows wheat,** at about two-thirds of its moves.
- **Neighbors:** not measured separately. In `market-influence.md` they never moved past chance, since villages don't trade with each other.

## What it means for the game

- **Letter 1's trade works and pays about 7× per unit.** One cart is noise to the village, so a player can do it every year without
  wearing it out.
- **The village is robust to storage trading:** the wheat comes back, so the trade evens out food rather than taking it away. It can
  be far bigger than one player before anyone is hurt.
- **Two places where many players would notice each other:**
  1. The windows are narrow. Everyone wants the same few market days around tick 210 and tick 100.
  2. Past about a quarter of a day's volume a market day, everyone's profit per unit falls together. That's about 40 carts in Red
     Ridge, 70 in Woodside and 170 in Riverside, each market day of the harvest.
- **A natural cap.** Total profit stops growing at about one day's volume a market day. Beyond that the trade starts to starve the
  village and then loses money. Grain merchants who overreach get punished without any rule for it.
- **Nobody in the village does this yet.** Households lay in only about a season's eating (see `buyStore` in `js/firms.js`), and no
  firm stores from harvest to spring. That's why the swing is 8× and the profit so big.
  - A granary firm, or the noble's grain reserve, would be a rival in the same trade. It would also be a lever to shrink the swing
    if the game is meant to get harder later.

## Caveats

- Three seeds per size. Season-level prices drift by ±10–25% by chance in years 3–5, so small differences in the price columns mean
  little; per-unit profits are steadier.
- The trader has unlimited money, no cart limit, and no tolls or travel. A real player would be limited by carts and trips,
  and would have to wait in the village or come back for the spring.
- The windows were chosen from the no-trader curve. A bigger trader shifts the curve: at 100% a day, buying in fall and selling in
  winter might do better. That was not tried.
- The wheat stays with the trader, so the disasters that spoil stored wheat (`js/disasters.js`) never hit it. A player's stock in
  a village barn might need the same risk.
