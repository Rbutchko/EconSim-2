# Econ-Sim

*Simulating Economies*

[Live Demo](https://Rbutchko.github.io/EconSim-2/)

## Running it headless

The simulation core (`js/main.js`, `events.js`, `firms.js`, `pricing.js`, `trade.js`, `buy.js`) has no browser
code in it, so it also runs in Node (no install needed):

```
node tools/sim.js                         # 2000 ticks, seed 1, a row every 250 ticks
node tools/sim.js --ticks 5000 --every 500
node tools/sim.js --runs 5 --seed 10      # seeds 10..14, one summary line each
node tools/sim.js --json                  # final stats as JSON
npm test                                  # 5 seeds x 3000 ticks, fails if something breaks or dies out
```

The same seed always gives the same run, so you can change a number in `firms.js` and compare.
`--check` (used by `npm test`) exits with an error if a whole firm type dies out, if any firm ends up with a NaN/infinite price,
a negative or NaN inventory, or if a trade fails. The game files are loaded in strict mode, so an
undeclared variable throws instead of quietly becoming a global.

## How prices work

The rules and their tuning numbers are in `js/pricing.js`. Each trading round (3 ticks):

- A seller short of stock raises its price (up to 30%), one with too much lowers it just as fast.
- A price never goes below what the inputs cost. A firm with a glut stops producing instead of selling at a loss.
- Firms buy inputs only if the output should sell for more than they cost.
- A firm starts a new one of its own type when its product earns a good margin and it is either busy
  and can afford it, or very wealthy. It pays for the goods and for the new firm's starting cash.

Wealth is never a fixed number of coins. It is measured by what it buys: the goods a new firm needs at
today's prices, plus cash for its first 20 lots of inputs. So the rules work the same whatever money is worth.

## Who feeds whom

Land is the limit: there can be at most 40 farms. Mints are limited to 60 by royal licence (`FIRM_CAPS` in
`js/main.js`). When a capped firm has the money to start another one but isn't allowed to, that money goes into
a separate purse of rents (`rentPurse` in `js/pricing.js`). Nobody spends it yet. Farms are small and many,
mills are big and few, and bakers sit in between. Wood is fuel for refineries and an input for smiths and bakers.

Pops are households, and they work like any other firm: bread in, labor out. They are the only ones who eat bread.
They eat a little even without work, grow when wages buy plenty of bread, and die out when they can't afford any.
Every other firm hires labor, and only pays for it when it produces, so an idle firm has no wages to pay.
There is no cap on pops; the food supply limits them.

Ranches turn wheat and labor into wool and skins. Tanners turn skins into leather with a little lumber, cobblers
make shoes from the leather, and tailors make clothes from the wool and some leather. Clothes and shoes are
comforts, not needs: pops buy them once they have some cash set aside for food. A pop without clothes does 20%
less work, and one without shoes 10% less. So sheep compete with people for wheat.

A firm can sell several products, as the ranch does. It judges its profit on all of them together, prices each one
separately, and only stops producing when it is overstocked on all of them. If one product pays for the inputs, the
other can get very cheap. Anything it has no room for is thrown out.

Keep labor out of `upkeepCost`. Upkeep is due even when a firm is idle, and one missed payment closes it, so wages
there bankrupt firms that are only waiting for a glut to clear. If that takes out a trade others need, like the
smiths, the whole economy goes with it.

The mint turns labor and metal into a fixed amount of money, which is what anchors the price level.

In the browser, `js/ui.js` drives the same core: it calls `step()` every second and then `display()`.
