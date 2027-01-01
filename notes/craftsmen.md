# Craftsmen: every shop belongs to a family

The author, 2026-12-30 and 31: every firm but the land belongs to a family, and firms are about twice as big and half as many. "The systems should resemble closely artisans.
Craftsmen should be poorer, and less likely to have armor etc. than artisans." The goal is a middle class that shows a merchant how well off a town is. The rules are in `js/masters.js`.

- **Artisans** are the guild members, as before: tailors, cobblers, bookmakers, armorers, brewers and steelsmiths.
- **Craftsmen** own the other shops: mills, bakeries, refineries, smithies, tanneries, fletchers and colliers. Their shops are twice the old recipe (`CRAFT_SIZE`).
- **The land stays with the nobles:** farms, mines, ranches, hunters, mints, and now foresters, with at most 20 in Riverside, 10 in Crestwood and 8 in Red Rock ("a thing to try"). The towns have about 17, 7 and 4, so the limit
  is seldom reached.

A craftsman works in the shop first for the going wage and gets what it has left over, like an artisan. What's different comes from having no guild:

- They sell for 5% over their costs, as these trades always did, and not 25%. All of the family's own work counts as a cost. With half of it, as for artisans, they sold at a loss.
- The shop opens others by itself when the trade pays, as it did before. The richest family without a shop gets the new one, and pays for it as far as its savings go.
- The family only gets what the shop doesn't need to open another (`savedToExpand`), at usual prices.
- They never close a shop because it earns little, and their children didn't serve as men at arms at first. Since 2027-01-01 they do, see the end.

## What it does

8 worlds of 20 years, the average of years 5 to 20, Riverside / Crestwood / Red Rock. Before is with only artisans' sons serving.

| | before | after |
|---|---|---|
| Families | 581 / 423 / 260 | 611 / 432 / 258 |
| of them craftsmen | none | 79 / 49 / 34 |
| artisans | 77 / 31 / 22 | 77 / 33 / 25 |
| men at arms | 49 / 32 / 31 | 42 / 31 / 30 |
| Savings of the middle worker, in thousands of copper | 2.3 / 2.7 / 3.5 | 1.9 / 2.1 / 3.3 |
| craftsman | | 3.1 / 11.8 / 5.6 |
| artisan | 12.9 / 35.3 / 30.3 | 14.7 / 29.7 / 18.7 |
| Craftsmen with a full set of arms | | 22 / 42 / 22% |
| Artisans with a full set of arms | 46 / 59 / 67% | 48 / 54 / 61% |
| Workers with clothes and shoes | 24 / 30 / 13% | 13 / 23 / 10% |
| Steelsmith there, share of the time | 8 / 22 / 9% | 14 / 9 / 9% |
| the same with a merchant in Crestwood | 7 / 39 / 12% | 7 / 49 / 14% |

- **Craftsmen are poorer than artisans and less often armed, in all three towns.** They're closest in Crestwood. Workers almost never own arms.
- **Riverside's army is about a seventh smaller**, the others stay. Well off families used to join. Now they own shops and stay in them.
- **Workers look poorer, mostly because the best off of them became craftsmen.** Of all families but the men at arms, those with clothes and shoes went from 33 to 27% in Riverside, stayed at 35% in Crestwood and went from 20 to 23% in
  Red Rock. So only Riverside really has less. Probably because owners do part of the work that was hired before, for more families, and then save what the shop earns.
- Bread, labor and tools cost about the same (within a tenth, bread in Riverside a little over).
- **Riverside starves a little more often.** Famines that cost a town a third of its families within three years: 2 in 39 games for Riverside, 1 in 52 before, and it recovers from them. The other towns: 1 in 32, as before.

## What was tried

Riverside is the town to watch: workers there save almost nothing, and the first versions starved it in a quarter to half of the games. The money piled up with the families who own shops, wages sank, and a bad spring
did the rest. Twice as big and half as many shops alone did no harm.

- **Shops that keep more, and pay the family less** (the author's idea, in place of families paying money back in). This is what worked, when the shop keeps enough at usual prices. Keeping it at the day's prices, a cheap season emptied
  the shops, and they couldn't pay when things were dear again.
- Paying the family only 1 or 5% of it each market day didn't help.
- Craftsmen who close a shop that earns less than wages, as artisans do: 8 of 12 games starved. In a glut too many closed at once, and then bread was short.
- Any family opening a shop from its own savings, beside the shops' own: too many shops, and more famines. If only a family that can pay all of it may get one, there are a third fewer craftsmen, far richer, and half own arms.
- Craftsmen with the artisans' rule for a child's shop as well: no safer, and they're hardly better off than workers.

## Their sons serve too

The author, 2026-12-31, on sons who come forward when no noble is hiring: they could keep their arms, or "perhaps they check if a noble is hiring before coming forward", and the craftsmen's sons "will likely work
the same way". Before, only artisans' sons served, and one who found no place went home as an ordinary household, while the arms stayed with his family.

Both were tried, with the craftsmen's sons serving as well. 22 games of 20 years each, the average of years 5 to 20, Riverside / Crestwood / Red Rock:

| | before | the family checks first | the son keeps the arms and waits |
|---|---|---|---|
| Men at arms | 44 / 28 / 30 | 56 / 35 / 33 | **68 / 34 / 34** |
| for every 100 families | 7 / 7 / 12 | 9 / 8 / 13 | 10 / 8 / 13 |
| Families | 605 / 419 / 257 | 620 / 433 / 261 | 655 / 428 / 264 |
| Workers with clothes and shoes | 15 / 22 / 11% | 20 / 21 / 13% | 19 / 23 / 13% |
| Famines that cost 30% of the families or more | 2 / 2 / 0 | 3 / 4 / 0 | 2 / 3 / 0 |

- **They keep the arms and wait** (the author's choice, 2027-01-01). It's also the simpler one. A family that checks first has to check again as the son sets out: several see the same free place on one day, and only one gets it.
- A son waits most of a year, until a piece of his armor wears out. In that time about 70% of them get a place in Riverside, 25% in Crestwood and 40% in Red Rock. The others stay ordinary households, and the family has paid for the arms.
- The differences in famines are no more than chance.
- **Red Rock doesn't have the most men yet,** only the most for its size. The author wants it to lead. Armor's wear and the metal in it come next for that.
