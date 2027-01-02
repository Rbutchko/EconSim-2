# A tax on savings, low or high by vote (2027-01-01): tried, and not in the game

(A tax on what's sold at the market, with a vote much like this one, came after it: [market-tax.md](market-tax.md).)

Rich families buy luxuries instead, which drains the same pile without it, see [family-luxuries.md](family-luxuries.md) (the author: "Lets swap in luxuries"). The tax, its vote and its page on the Village tab are finished on the branch `claude/savings-tax-vote`, for when wars
have to be paid for. Below is how it was there.

The author: money piles up with artisans and craftsmen, and "should be taxed, to stop it pooling there". A license was turned down first: a guild that earns too little to open another shop "could just accumulate money forever", and a price
"might be nothing compared to its savings". So it's a share of savings. And: "higher taxes are good for war, our middle class pops oppose them and want them reduced. They can be high or low (switch between two numbers we determine)".

## How it works

- **Once a year, as the year ends**, every family pays the nobles a share of what it has saved beyond the money it keeps for hard times (`rainyDay`, 50 upkeeps of food). A share keeps up with what money is worth by itself, and the safe amount is priced in food already.
- **Low is 10%, high is 30%** (`TAX_RATES` in `js/politics.js`). Every town starts low.
- **All of it goes to the noble houses**, each family's to one house, like rents. The king gets none of it. Men at arms pay nothing: they serve.
- **The town votes on it every year**, just before it's collected, beside the town's choice. It's the first vote that's carried out. It uses the same power and the same `MOMENTUM` of 3 points: to go up it needs 3 points for it, and to go down 3 against.
  - Nobles want it high, by how many more men at arms that would get them, next to those they have: as many as it pays for, but no more than there were families with arms waiting to be asked. Money is no use to an army when nobody with arms is left to hire.
  - Artisans and craftsmen are against, by how much more of their families' earnings it would take.
  - Workers pay it too if they have savings, but don't vote on it: the author named the middle class.
- It's on the Village tab under Power and arms, with who's for and against, and what each class paid.

## What it does

The same 20 worlds with and without it, averages of years 5 to 11. After ± is how far chance alone could easily move the difference (one standard error), so only differences of twice that or more mean something.

| | Riverside | Crestwood | Red Rock |
|---|---|---|---|
| Artisans' savings, gold | 2250 to 1320 (-930 ± 196) | 1768 to 1356 (-413 ± 129) | 825 to 567 (-258 ± 87) |
| Craftsmen's | 250 to 149 (-101 ± 45) | 626 to 417 (-210 ± 49) | 129 to 108 (-21 ± 15) |
| Workers' | 318 to 277 (-41 ± 27) | 462 to 506 (+44 ± 43) | 242 to 237 (-6 ± 8) |
| Nobles' | 559 to 614 (+55 ± 21) | 252 to 271 (+19 ± 13) | 297 to 301 (+4 ± 9) |
| Nobles' share of everyone's savings | 17 to 28% | 8 to 10% | 20 to 24% |
| **Men at arms** | 57 to 59 (+3 ± 2) | 34 to 36 (+2 ± 3) | 36 to 34 (-2 ± 2) |
| Families | 552 to 520 (-32 ± 13) | 408 to 392 (-16 ± 16) | 243 to 238 (-5 ± 4) |
| Workers' families short of food | 7 to 4% | 37 to 28% | 8 to 9% |
| What people buy in a year (GDP) | +10% | +13% | +6% |
| Bread, in coins | 5.3 to 4.9 | 9.5 to 10.7 | 9.8 to 10.7 |
| What it brings in, gold a year (8 worlds) | 223 | 202 | 85 |
| Years it was high (8 worlds) | 41% | 11% | 28% |

- **The pile of money stops growing.** In the 8 worlds that ran to year 12, Riverside's artisans had 3000 gold by then without it, and 1500 with it, about the same as in year 6. Most of what's paid is artisans'.
- **The money moves instead**: people buy 6 to 13% more.
- **Craftsmen** lose about a third of theirs in Riverside and Crestwood, and hardly anything in Red Rock. They had far less to begin with.
- **Riverside grows a little slower**: 6% fewer families, mostly workers'. The other two don't clearly change, and nobody is hungrier.

## Why armies don't grow

The author expected men at arms to skyrocket. They don't change more than chance would.

- **A man at arms costs 17 to 22 gold a year**, about three quarters of it worn-out gear, and the nobles want ten upkeeps' pay in reserve for each. So 200 gold a year keeps ten men at most. Riverside's nobles take in about 1900 gold of rents already, so it's a tenth more.
- **Arms come from the same savings.** Only families that own a set serve, or send a son. With less saved fewer can buy one. In Riverside (20% every year, 4 worlds) 13 a year joined instead of 19, though the nobles could pay for more.
- **What if nobles could buy the arms?** Tried in 8 worlds, years 5 to 12, and not in the game: a noble with the money for another man and no volunteer buys a set and arms a worker. 61, 43 and 41 men, where the tax alone had 59, 42 and 35, and no tax 53, 35 and 36. With a high tax all the time besides,
  62, 43 and 42. So that helps a little, but it's mostly what a man costs.

## What was tried

- **Half the rates for craftsmen** (the author's idea, 20 worlds): they end up with the same savings (192, 432 and 101 gold, and 149, 417 and 108 with full rates), as the towns vote it high more often.
- **10 and 20%** (8 worlds, years 5 to 12): artisans' savings are 1647, 1357 and 816 gold, where 10 and 30% had 1491, 1348 and 610, and no tax 2542, 1988 and 808. Men at arms are about the same. But the tax stayed high in Riverside in 83% of years, so the vote decided little there. Riverside's nobles held over 30% of savings in 18 of 64 years.
- **30% all the time** (6 worlds of 10 years, years 7 to 10): artisans have 700, 890 and 471 gold. Riverside has 10% fewer families, the others 6%, which may be chance.
- **The king takes his 40% of it, as of rents**: at 20%, 52 men at arms in Riverside instead of 56. So he gets nothing.
- **Leaving each family enough for two sets of arms too** (4 worlds): no clear difference, so the simpler rule stays.
- **Nobles wanting it by money alone**, whether or not there's anyone to hire: they won nearly every vote, and the tax was always high.

## Votes

Most towns vote it high as year 1 or 2 ends, when their nobles have hardly any men and volunteers wait. As the army fills up and artisans get richer it goes back to low: usually 2 to 4 years later, though Riverside kept it high in 2 or 3 of the 8 worlds, and in 2 worlds
each Crestwood and Red Rock never raised it at all. It goes up again when men are waiting to be hired. Once there are wars, lost men will push it up by themselves.

## To watch

- **Riverside's nobles.** They hold more than 30% of everyone's savings in 59 of 140 years, and 3 of 140 without the tax. That's where the Village tab calls it too much (`NOBLES_TOO_RICH`). Most of it is that the others have less: their own money only goes up by a tenth. 10 and 20% is gentler.
- **Crestwood** lost over half its families at some point in 2 of 12 worlds with the tax, and in 1 of 12 without. That's no clear difference, as towns there shrink and recover either way.
