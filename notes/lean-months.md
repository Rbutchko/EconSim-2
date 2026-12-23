# Lean months: making the spring hurt

The question: can the spring before the harvest be made to pinch households, without killing villages off or making everyone
dirt poor? And does storing grain from the harvest to the spring then help the village?

- Script: `tools/lean.js`. Every variant is a set of text replacements made in the loaded copy of `js/`. The files on disk
  are not changed, and `npm test` is unaffected.
- Full tables: `notes/lean-months-tables.txt`.
- The world: `THREE_VILLAGES`, from the start to tick 1800. Years 3–6 are measured, with 6 seeds per variant. A * in the tables
  means past 3 standard errors against the unchanged world.
- The storage rerun uses `tools/storage.js --variant ...`, with the same windows and chance test as `notes/seasonal-storage.md`.

## Hunger in the unchanged world

Two signals were counted at every household upkeep (men at arms and masters included):

- **stock:** less than one upkeep of food left after paying upkeep. Not used: food is what work is made from, so a household
  that turned work down, or had none, looks the same as one that couldn't get food.
- **security under K:** food in stock, plus what its money buys at today's food price, is less than K upkeeps. Used for
  health. A household with savings never counts as hungry.

Share of upkeeps where each fires, across the three villages (6 seeds):

| | all year | spring | fall |
|---|---|---|---|
| stock under 1 upkeep | 6.6–9.2% | 10–15% | 1.3–1.7% |
| security under 2 | 4.4–6.2% | 6.7–10.5% | — |
| **security under 3** | **5.8–8.0%** | **8.8–13.5%** | **2.6–2.8%** |
| security under 5 | 8.6–11.4% | 13–19% | — |
| security under 3, food store 150 / rainy day 15 | 6.9–12.1% | 13.6–24% | 2.4–4.6% |
| security under 3, food store 100 / rainy day 10 | 11.5–14% | 19–27% | 2.6–4.8% |

- **It isn't rare.** Even unchanged, 6–8% of upkeeps find a household with less than 3 upkeeps of food and money. That's a
  household with almost no money: about 300 money units or less.
- **The cushion is mostly gone already.** 80–87% of households hold less money than their rainy-day fund. Median household money
  is about 1,900–3,500, while the fund is about 5,000 or more. Earlier measurements suggested households hold 3,000–7,000, but
  most don't reach that.
- **The lean months already show in the signal:** hunger fires 4–5× as often in spring as in fall. Nothing in the game punishes
  it yet, except death once a household can't pay food upkeep at all.

## The variants, one at a time

### 1. Mines and foresters: half the labor, the rest as tools

- **It does decouple.** Wherever the world survived, lumber, ore, metal and tools stopped following wheat over the year. Their
  correlation fell from 0.1–0.45 to about 0, or slightly negative.
- **But it kills Riverside.** Each change, its result in Riverside, and why:

| Change | Riverside wiped out | What happens |
|---|---|---|
| As asked: mines labor 15 + tools 19, foresters labor 5 + tools 7 | None alone, but one seed fell to 34 households; 1–3 of 6 with other variants | Tools loop jams in the second winter (below) |
| A quarter of the labor instead (mines25) | 1 of 6 | The same jam, less often |
| Half, plus mines and foresters start with 4× the tools (minesStart) | 5 of 6 | The bigger stocks didn't prevent the jam; the cause wasn't found |
| Mines only, foresters unchanged (minesOnly) | 0 of 6 alone, 2 of 6 with smaller cushions | |
| Mines only, the labor's worth in lumber instead of tools (minesLumber) | 0 of 6, also combined (Red Rock fell to 38–47 households in two seeds with cushions and health, then recovered) | Safe, but **decouples nothing**: lumber is made of labor too. Riverside's foresters nearly triple (17 → 46) |

- **The tools loop jams.** Mines need tools to dig ore, foresters need tools to cut lumber, and smiths need metal from that ore
  and that lumber to make tools. Tools were a small share of each recipe, so the loop had slack.
- With tools a third to a half of the mines' inputs, Riverside's second winter goes like this:
  1. Ore runs out, then the smiths' tools, then lumber.
  2. With no tools for sale, the farms can't pay their tools upkeep. All 48 go bankrupt within about 20 ticks, and then the
     village dies.
- Red Rock and Crestwood never failed this way.
- **Not recommended as it stands.** It needs slack in the tools loop first, for example:
  - a firm survives a missed tools upkeep instead of going bankrupt, or
  - smiths keep a reserve of metal and lumber.

### 2. Smaller cushions: food store 150 / rainy day 15, and 100 / 10

- **This is what makes the lean months bite.** Households' food stocks halve: spring food falls from 54–78 to 28–42.
  - The share of spring upkeeps with security under 3 roughly doubles.
  - Spring median money falls 50–80% (Riverside 2,780 → 970 at 150, 570 at 100).
- **Villages keep their size.** Households lost per year rise 1.5–4× (Riverside 31 → 48 at 150, 96 at 100), and births make up
  for it.
- **Firms:** closures rise 2–6× (Riverside 3 → 12–15 a year).
- **Masters' workshops expand,** from 39 to 66–76 in Riverside, but each master has about half the money (6,000 → 2,800–2,900).
- **Year-round median money stays about the same,** because the poor die and are replaced. Nobody becomes dirt poor overall,
  but the spring is much leaner.
- With 150 / 15, Riverside died of the tools jam above in 1 seed of 6. With 100 / 10, none of the 6 died.
- **Coupling:** the cushions don't decouple anything. In Red Rock they make ore, metal and tools follow wheat more: correlation
  goes from about 0.2 to about 0.4. Labor's price follows food more closely when stores are small.

### 3. Hunger as a slow illness (security under K)

Health starts at 1 and has a floor of 0.4. Each hungry upkeep takes off 0.15. Each fed upkeep adds back 0.05, or 0.08 when
the household isn't lacking meat. Health scales the ordinary work, and the meat and book bonuses add on top.

| | Riverside, K = 2 / 3 / 5 | Red Rock | Crestwood |
|---|---|---|---|
| sick (health under 0.8) | 5% / 9% / 15% | 4% / 6% / 8% | 7% / 10% / 14% |
| at the floor of 0.4 | 2% / 3% / 9% | 1% / 2% / 5% | 2% / 4% / 8% |
| households lost per year (unchanged 31 / 12 / 25) | 58 / 68 / 94 | 14 / 16 / 15 | 39 / 37 / 47 |
| households (unchanged 296 / 110 / 170) | 286 / 288 / 291 | 104 / 106 / 98 | 156 / 156 / 166 |

- **Yes, poor households spiral.** Half to three-quarters of the households at the floor are still there one upkeep later.
  - Sick households' usual earnings are negative: −50 to −150, while healthy ones earn +150 to +350. They work at a loss or not
    at all, stay without money, stay hungry and stay sick.
  - Many end in death: households lost per year roughly double in Riverside and rise about half in Crestwood. Crestwood ends 8%
    smaller.
  - The survivors are richer: median money rises 15–40%.
- **It isn't seasonal.** Spring health is about the same as the year's average (0.959 against 0.956 in Riverside). Food security
  is mostly money, and the poor are poor all year. The illness follows poverty, not the lean months.
- **Cost:** a few sums per household upkeep. Timed one run after another, 1,800 ticks took 27–41 s unchanged and 29–37 s with
  health. The difference is within this machine's noise.

### 4. Masters doing more of their own work

The hired labor in each lot was cut: cobbler 8 → 0, tailor 15 → 8, armorer 12 → 6, bookmaker 25 → 15.

- **Plain guild floor** (a quarter over inputs):
  - Households −1 to +6% (Riverside +6%, past chance).
  - Masters are as rich as before.
  - Ordinary households' median money falls 20–26%, because there are fewer wages.
  - Cobblers' shops close where labor was most of their cost: Red Rock 9.7 → 7.1, Crestwood 11.9 → 6.3.
- **With a living in the floor** (the removed labor's value added to the lowest price, the `living` variant):
  - The workshops roughly double: Riverside cobblers 16 → 36 and tailors 10 → 24; masters 39 → 81.
  - Households +5–11%, and money is about as before.
  - Masters' money falls a little (−11% in Riverside).
  - Deaths are unchanged.
- No version left masters poor. A full living looks too generous, since it doubles the trades. Half the removed labor's
  value may be about right. That wasn't tried.

## Two bad winters

A blight was forced in Riverside in the summer of year 3, and again the next summer: 40% of the harvest, and 60% of the
stored grain rots. Effect on households in the fall, winter and spring after:

| | after the first blight | after the second (two blights against one) |
|---|---|---|
| unchanged | −35% | −33% |
| health | −38% | −34% |
| cushions 150 | −36% | −44% (one of its 6 seeds had already died) |
| cushions 150 + health | −47% | −32% |
| minesLumber + cushions 150 + health | −46% | −28% |

- **The second bad winter does not hurt more than the first,** in any variant.
- **Death is the only outlet.** The famine kills the poorest households quickly, so the survivors' median money is 2–4× higher.
  Births then refill the village within about a year. By the end, villages are as big as without the blights, or bigger.
- **Health hardly moves during a famine:** −0.01 to −0.03. Households die of an empty larder before the slow illness can build.
- **For a second winter to hurt more, the first has to leave something behind.** Candidates:
  - **Illness before death:** a household that can't pay food upkeep drops to the floor of health instead of dying, and dies only
    when hungry at the floor.
  - **Slower families:** households grow only when healthy, so the village can't refill quickly.
  - **Lasting debt or lost savings.**

  None of these were tried.

## The storage trade, on cushions 150 + health

The same trade as `notes/seasonal-storage.md`: buy wheat at the harvest and sell it in the spring. Effect on households:

- **Profit barely changes** compared with the unchanged world. One cart earns 33–56 gold a year. Per unit halves at about one
  day's volume per market day: 525 carts and 11,000 gold a year in Riverside.
- **It still doesn't help households. At large sizes it moves the deaths to the fall and winter:**

| Riverside, at 100% of a day's volume | fall | winter | spring | summer |
|---|---|---|---|---|
| households against no trader | −18% | −19% | −20% | +30% |
| hungry upkeeps in winter | | 9–16% (unchanged 2–4%) | | |

  - Riverside at 25% and Crestwood at 25–100% show the same pattern, smaller.
  - Red Rock at 100% ends up 22–29% smaller in years 4–5.
  - Over a whole year Riverside and Crestwood even out to about ±5%.
- **Why:** with small stores, the harvest isn't a surplus. It's what the village eats through the winter, so buying it out
  takes the winter's food. Selling it back in spring lowers the spring price, but the deaths have already happened.
- One cart is noise, as before.
- A storage trade that helps would have to buy only what the village can spare. Two ways to try:
  - buy only in the few weeks after the harvest peak, and only a small share, or
  - only in good harvest years.

  Neither was tried.

## What I'd recommend

1. **Use smaller cushions:** a food store of 150 and a rainy-day fund of 15. It's the one change that makes the spring visibly
   leaner (spring hunger rises 1.5–3× in Crestwood and Red Rock, a little in Riverside; spring money falls by half or more) while villages keep their size.
   - First make the tools loop survive a shortage: a firm that misses a tools upkeep shouldn't go bankrupt at once. This
     setting hit the Riverside tools jam once in 6 seeds, and the unchanged world never did.
2. **Health, if it's wanted, with K = 2 or 3.** It works and costs nothing to run. But it's an illness of poverty, not of
   the spring, and it does make poor households spiral: say so in the game, or soften it with a fixed recovery for anyone fed.
   - K = 3 doubles deaths in Riverside.
   - K = 2 is milder.
   - K = 5 is too harsh: three-quarters of those at the floor stay there.
3. **Masters doing more of their own work,** with part of a living in the floor. The plain version closes cobblers' shops in
   two villages. A full living doubles the workshop trades.
4. **Not the mines change yet.** It does what it's meant to (the industry stops following wheat), but it starves the tools
   loop and kills Riverside. Fix the loop's slack first and try it again. The lumber version is safe but decouples nothing.
5. **Make the second bad winter worse with memory:** illness before death, or slower families after a famine. With death as
   the only outlet, every famine resets the village with richer survivors.

## Caveats

- Six seeds per variant. Masters' and firms' counts move a lot from seed to seed, so only the starred differences in the
  tables are reliable.
- The recipe swaps use Riverside's usual prices in year 2 (labor about 13, tools about 14, lumber about 5). In Red Rock,
  where labor costs about twice as much, the swap made mines cheaper.
- Blights were forced only in Riverside. Random disasters still happen in every run, the same way across variants with the
  same seed until the worlds drift apart.
- The storage rerun used 3 seeds, as in the first storage study.
