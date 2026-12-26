# The author's digits for ten and eleven

![Ten and eleven](digits.svg)

Drawn by the author on 2026-12-26, for counting in twelves. Not used in the game now. Perhaps they turn up in the story one day.

- **Ten** is a 9 turned the other way, with a round top, a stem leaning the other way too, and a flat line across its foot.
- **Eleven** is ten turned upside down: a d leaning opposite a 6, with a flat line over it that touches the stem.

`digits-normal.woff2` and `digits-bold.woff2` are a font with only these two, at the places Unicode has for them (U+218A and U+218B).
`draw.py` draws all of it.

## Counting in twelves

For an afternoon the whole game could count in twelves, with a testing button. The author chose ordinary numbers instead, and kept twelves for the
coins: 144 copper a silver, 144 silver a gold (`COIN_KINDS` in `js/trade.js`). The code is in commit `d72ba80` (`js/twelves.js`). If it ever comes
back: it made the price chart slow, mostly because it also turned the chart's hidden table of all its prices, every tick.

Real history that fits: Cistercian monks in the 1200s wrote whole numbers as marks on one line, and Roman small change was counted in twelfths.
