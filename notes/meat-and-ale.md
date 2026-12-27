# Meat and ale: a mix, not whichever is cheaper (2026-12-26)

The author asked for more buyers for ale, which mostly stood unsold, and then why it was all meat or all ale: "I dont think that meat and
ale should be perfect substitutes, I think a rich peasent would like both", "really, you want a ratio of meat to ale. Its okay to depart
from it if you dont have enough or it isnt worth it".

**Why nobody bought it.** A treat was ale or meat, and every buyer took the cheapest on the day. Ale can't cost less than its wheat and
work, so that was nearly always meat. Ale was the cheaper one on only 2 to 8% of days.

**What changed.** `MIXES` in `js/needs.js` gives the ratio people like: three meat to one ale. `buyMix` in `js/buy.js` divides each good's
share by its price today, and buys in that ratio, so they take less of whichever is dear. When there's none of one for sale, or it runs out,
they take the other. How many treats a household or a noble wants, and what treats are good for, stay the same. A household wants only
four treats, so it takes an ale every few upkeep periods, each household in its own turn.

## Measured

16 worlds of 31 years, from year 3 on, with nobody playing. Middle prices in copper, each
the last one paid, so in a town without a brewer the price of ale is an old one.

| | ale sells, share of market days | ale sold a year | town without a brewer | ale | meat | bread | leather | households |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Riverside, before | 55% | 4,720 | 3% of the time | 154 | 138 | 80 | 2,140 | 432 |
| Riverside, now | 98% | 4,990 | 0% | 177 | 120 | 81 | 2,268 | 426 |
| Crestwood, before | 16% | 510 | 36% | 203 | 207 | 165 | 356 | 279 |
| Crestwood, now | 98% | 1,360 | 0% | 316 | 189 | 165 | 381 | 278 |
| Red Rock, before | 3% | 50 | 67% | 199 | 214 | 195 | 403 | 167 |
| Red Rock, now | 91% | 1,040 | 0% | 387 | 211 | 194 | 366 | 166 |

- **No town was lost** in either. Red Rock fell to 27 households once, and recovered.
- **With 21 ranches in Riverside** (the ranch draft) ale sells on 96, 99 and 89% of market days.
- **The game's own checks** pass: `npm test`, `npm run story` and `npm run holdings`.
- **Tanners.** In the first year tools run short, and nearly all the tanners outside Riverside close. When leather was cheap just then, its last
  price stays low for good, so no noble ever finds a new tanner worth founding. That was there before, in 2 of these 16 worlds in
  Crestwood, and with the mix it's 3 in Crestwood and 3 in Red Rock.

## Also tried

Eight worlds of 12 years each.

- **Half meat, half ale** (the same rule): more ale is sold, but in Riverside meat falls by a third and bread rises by about 10%.
- **Tanners use ale,** two for each run: it sells nearly every day, but leather gets 15 to 45% dearer outside Riverside. If a tanner can use nothing else, a town without
  a brewer has no leather. Together with the mix it adds little.
- **The nobles' houses, or an inn, buy a steady amount:** more is sold, but on half the days there's still ale that nobody buys.
- **Every household wants ale as a comfort of its own:** it sells every day, but nobody can do without it, however dear.
