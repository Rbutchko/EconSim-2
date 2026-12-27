# More ranches (December 2026)

The author (2026-12-26): "Skins and wool often behaving strangely might be a result of the decision to restrict ranches. If ranches, which
depend on wheat anyway, were left open, they wouldn't be an infinite source of food, but would be able to react somewhat to wool and skin
needs." Some towns with too many skins and others with too much wool are fine, "even to a large degree".

So the limits are twice what they were: 16 ranches a village, and 28 in Riverside and Crestwood (`FIRM_CAPS` and `PLACES` in `js/villages.js`).
With no limit at all, prices came out about the same, but Riverside's ranches rushed to about 46 and fell back, and brewers nearly vanished.

## Long games

25 games of 31 years each way, the same seeds, nobody trading. The usual price (median) from year 3 on, in copper:

| | Riverside before | Riverside now | Crestwood before | Crestwood now |
|---|---|---|---|---|
| Skins | 2,287 | 429 | 252 | 251 |
| Leather | 2,132 | 521 | 359 | 364 |
| Shoes | 2,766 | 1,000 | 645 | 647 |
| Clothes | 710 | 393 | 280 | 282 |
| Wool | 0 | 26 | 34 | 37 |
| Wool under 10 copper | 79% of the time | 26% | 23% | 19% |
| Meat | 137 | 161 | 207 | 213 |
| Wheat | 47 | 90 | 118 | 118 |
| Bread | 81 | 132 | 165 | 167 |
| Households | 432 | 571 | 278 | 278 |

- Why it's all in Riverside: it filled its 14 ranches by about year 3. Tailors need leather as well, so with skins that dear, wool piled up.
  Crestwood and Red Rock seldom need the room: about 5 and 7 ranches in most years, and the most at once was usually 15.
- The sheep eat Riverside's wheat, so wheat there costs nearly twice as much, and bread 1.6 times.
- No town was lost in either set. The smallest Red Rock got was 25 households before and 19 now, and both times it came back.
- Riverside has no brewer 24% of the time (3% before). In Red Rock it's 72% (64% before).
- `npm run check`: the same six lines are out of range as before.

## What it does to the player

**Trading.** The gaps between towns are smaller (`npm run check`, dearest over cheapest): wheat from Riverside to Red Rock 1.6 times (2.9 before), bread
1.5 (2.5), shoes from Crestwood to Riverside 1.5 (4.8). Ore and tools to Riverside pay a little more. In `tools/trader.js`, 12 worlds:

- With the first letters' goods, a cart does as well as before: about 3 gold after 3 years, and the letters go out on about the same days.
- With every good open, about 16 gold after 3 years, 34 before. Skins, leather and shoes into Riverside were a gold mine.

**Own firms in Riverside.** Gold a year, before rent, prices set once a year and never under what the good costs. 6 games of 7 years, the first year left out:

| | Before | Now | Rent a year |
|---|---|---|---|
| Ranch alone | 23 | loses about 2 | 1.2 |
| Ranch, tanner, tailor and cobbler | 35 | 0.8 | 1.4 |
| Farm alone (5 years, all counted) | 0.7 | 1.5 | 0.5 |

The sheep make wheat dearer, so a farm does better, and Jones's in letter 8 should too (not tested with the letter itself). A cobbler buying its leather made 2.1 a year before and 0.8 now, and a tanner about 0.3 both times (5 games of 8 years). So the ranch's rent (`RENTS` in
`js/holdings.js`), set when skins were very dear, is now more than a ranch makes. It's unchanged: the author's to decide.

# None sold lately

A village keeps the price a good was last sold for, and the graph drew it on as a flat line when nobody bought any more. Mostly that was ale. Now a price
nobody has paid for 25 ticks (`SOLD_LATELY` in `js/market.js`, a third of a season) counts as old: the line stops and says "none sold lately", and the
price is grey wherever the Market shows it. In the long games that's ale 53% of the time, books, armor and wool 7 or 8%, and bread never.

About two thirds of the time there was ale for sale and nobody wanted it at that price, and otherwise there was none. The words under the good's
name say which.

It only changes what's shown. The simulation still goes by the last price paid, as before: what the price of food, upkeep and new firms is reckoned at, the
player's one-click orders, warehouses, break-even lines, the merchant hall and the letters' prices. With the same limits, games come out identical.
