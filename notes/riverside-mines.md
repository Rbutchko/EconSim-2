# Fewer mines in Riverside (December 2026)

The author (2026-12-28): "I think we should also try riverside with 10 mines. Have its limitation bite. Maybe increase farms by another 2.
Make some real opportunities for trade."

**In the game:** Riverside has room for 10 mines and 50 farms. It was 16 and 48 (`PLACES` in `js/villages.js`).

## Does it bite?

**Not yet, with the rules as they are.** Riverside only ever used 10 or 11 of its 16 mines, so with 10 it's nearly the same town. What limits it is
food. It bites at about 7, and hard at 6.

8 worlds of 13 years each, nobody trading, the same seeds. Averages of years 3 to 10. The profit is on a full cart (200) of ore bought in
Red Rock and sold in Riverside, at the prices of the day:

| Riverside's limits | Households | Men at arms | Mines | Profit on a cart of ore |
|---|---|---|---|---|
| 48 farms, 16 mines (before) | 436 | 15 | 10.6 | 30 silver |
| **50 farms, 10 mines** | 431 | 16 | 9.5 | 30 silver |
| 50 farms, 7 mines | 425 | 13 | 7 | 69 silver |
| 50 farms, 6 mines | 421 | 10 | 6 | 106 silver |

- **Safe:** a mine collapse in year 11 ended no town in any of them, with 10, 7 or 6 mines.
- **The others:** Crestwood and Red Rock hardly notice.
- `npm run check`: the same values are out of range with and without it. Men at arms in Riverside, just under before, are in range now.

`npm run holdings` needed one number changed. Two lines from a farm should carry about the same, and that was only checked once each had carried
over 100. In world 3 the farm made less than that in the time, and each carried 72. The game as it was fails the same way in world 12.
