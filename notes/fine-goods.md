# The nobles' fine goods, in a ratio (2026-12-26)

The author: "Could we utilize the new 'ideal ratio' system (which we used for ale vs. Meat for treats for pops) for desired goods to make books
highly desirable but not do desirable as to destroy everything?", and "lets however add ale, or 'treats', to the things nobles want as well".

**Why.** A noble's household asked for five books, twenty sets of clothes and eight pairs of shoes every upkeep period, whatever they cost. With books
made only in Riverside (`notes/books-only-in-riverside.md`), a cart could ask six times Riverside's price in Crestwood, and carrying nothing but
books earned 181 gold in three years.

**What changed.** Clothes, shoes, books and ale are now one need, `finery`, with a mix (`js/needs.js`), and the nobles want so much finery. Its goods
count for about what they cost next to each other: ale a half, clothes 1, shoes 2, a book 10. When each costs what it's worth, they take ten ale, ten sets of clothes, five
pairs of shoes and two books. At twice the price they take about half as much of it, and more of the rest. The luxuries are finery too, so the
library isn't a step of its own any more.

- **Ale, but not meat.** A mix inside a mix would have meant changing how a need is bought, so ale is listed itself, in place of the 30 treats the household
  asked for. Meat is food too, so it was left out.
- **Books are prized where nobody makes them:** `likes: {'books': 6}` in Crestwood and Red Rock. Clothes are cheap in Crestwood, so without
  it books looked too dear next to them, and a cart of books earned about 13 gold.

## Measured

A cart that only carries books from Riverside, three years, starting with 20 gold, middle of 8 worlds, in gold:

| asks | Crestwood, before | Crestwood | Red Rock, before | Red Rock |
| --- | --- | --- | --- | --- |
| 3 times Riverside's price | 96 | 44 | 34 | 38 |
| 6 times | 181 | 63 | 32 | 48 |
| 12 times | 112 | 68 | 0 | 24 |

How much the two towns like books, and the best a cart of books earned: not more than others 15 and 15 gold, 3 times 53 and 23, 6 times 68 and 48.
A cart that carries whatever pays best earns about 50, against 62 before (middle of 32 worlds, from the story's few silver).

16 worlds of 31 years, nobody playing, so no books at all in Crestwood and Red Rock. Middle prices in copper from year 4 on:

| | Riverside, before | Riverside | Crestwood, before | Crestwood | Red Rock, before | Red Rock |
| --- | --- | --- | --- | --- | --- | --- |
| clothes | 734 | 632 | 291 | 294 | 668 | 671 |
| shoes | 2,463 | 2,013 | 574 | 599 | 1,073 | 1,104 |
| meat | 99 | 106 | 180 | 177 | 202 | 200 |
| wheat | 52 | 63 | 123 | 124 | 141 | 141 |
| bread | 87 | 100 | 170 | 172 | 198 | 198 |
| skins | 2,015 | 1,480 | 186 | 199 | 145 | 158 |
| books | 8,229 | 7,100 | | | | |
| ale | 188 | 213 | 324 | 330 | 393 | 396 |
| brewers | 5.7 | 11.7 | 1.1 | 2.3 | 2.4 | 4.0 |
| households | 456 | 476 | 285 | 278 | 170 | 163 |

- **Without books, clothes and shoes stay as cheap** in the two towns: at most 4% dearer. The nobles take more of them, and the shops keep up.
- **Riverside's grain gets dearer:** wheat by a fifth and bread by a seventh. Its three houses drink a lot of ale, and twice as many brewers use wheat.
  With twice as much ale in the mix there were 18 brewers and bread at 111, so it was halved.
- **Skins and books get cheaper** in Riverside, most likely because its nobles buy fewer shoes and books than when they paid any price.
- **No town was lost.** Red Rock fell to 44 households once and got back to 158.
