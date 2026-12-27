# None sold lately

A village keeps the price a good was last sold for, and the graph drew it on as a flat line when nobody bought any more. Mostly that was ale. Now a price
nobody has paid for 25 ticks (`SOLD_LATELY` in `js/market.js`, a third of a season) counts as old: the line stops and says "none sold lately", and the
price is grey wherever the Market shows it. In 31-year games (with 28 ranches allowed, see `more-ranches.md`) that's ale 53% of the time, books, armor and wool 7 or 8%, and bread never.

About two thirds of the time there was ale for sale and nobody wanted it at that price, and otherwise there was none. The words under the good's
name say which.

It only changes what's shown. The simulation still goes by the last price paid, as before: what the price of food, upkeep and new firms is reckoned at, the
player's one-click orders, warehouses, break-even lines, the merchant hall and the letters' prices. With the same limits, games come out identical.
