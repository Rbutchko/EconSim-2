# What a town likes: Red Rock and its ale (2026-12-26)

The author: "would there be a way to increase the desire for certain goods in some places? For example, I think red rock pops would want
more ale", "using that luxury architecture we made". It uses the mix from `notes/meat-and-ale.md` and `notes/home-spun-wool.md`.

**What changed.** A village can have `likes` in its entry in `js/villages.js`: goods its people want more of than others do, and how many times
the usual share. `likes: {'ale': 3}` turns Red Rock's six meat, two ale and one wool into six, six and one. How many treats people want, and
what treats are good for, stay the same, and when ale gets dear they still go back to meat. It works for any good in a mix (`MIXES` in
`js/needs.js`). The nobles and men at arms of the town share the taste.

## Measured

Worlds of 31 years, from year 4 on, with nobody playing. Red Rock, middle prices in copper. 16 worlds, but 8 for five times.

| | no taste | ale 3 times | ale 5 times |
| --- | --- | --- | --- |
| ale sold a year | 846 | 1,820 | 2,580 |
| ale sells, share of market days | 93% | 95% | 96% |
| ale | 387 | 387 | 392 |
| brewers | 1.9 | 2.5 | 2.7 |
| wheat | 138 | 136 | 140 |
| bread | 195 | 194 | 196 |
| households | 166 | 162 | 167 |

- **Wheat and bread don't get dearer.** The extra ale takes about 1,500 wheat a year, and Red Rock uses about 240,000: not even 1 in 100.
  Nearly all the rest is milled for bread.
- **Ale doesn't get dearer either,** since more brewers open.
- **A cart that only carries ale** from wherever it's cheap earns about 1 gold in three years, against nothing without the taste (middle of 16
  worlds). Red Rock brews what it drinks, and ale is heavy for what it's worth.
- **A cart that carries anything** earns about 70 gold in three years, against 57 without the taste (middle of 32 worlds). Worlds differ so
  much, from 23 to 115, that this is likely chance.
- **Bad years.** In 3 of the 47 worlds with the mix, with or without a taste, a town fell under 50 households: Riverside twice, and got over
  it, and Crestwood once, and died. Without any of these changes Red Rock did so in 1 of 23. Red Rock's taste can't reach the other towns while
  nobody trades, and so few cases don't tell the mix from chance.
