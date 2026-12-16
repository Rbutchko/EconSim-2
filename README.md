# Econ-Sim

*Simulating Economies*

[Live Demo](https://Rbutchko.github.io/EconSim-2/)

## Running it headless

The simulation core (`js/main.js`, `villages.js`, `needs.js`, `nobles.js`, `events.js`, `firms.js`, `pricing.js`, `trade.js`, `buy.js`) has no browser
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

## How firms decide

Every firm, households included, follows the same few rules. A *batch* is one production run: `produceCost` in,
`producedGoods` out. The numbers are all named at the top of the file mentioned.

**Every tick: produce** (`Firm` in `js/main.js`)

1. Every 14 ticks, pay upkeep. A firm that can't is bankrupt.
2. Make a batch if it has the inputs, without touching the goods set aside for its next upkeep.
3. Stop while 8 batches sit unsold.

**Every 3 ticks: buy**, from the cheapest seller first, in this order (`js/buy.js`)

1. Upkeep goods, up to 2 payments' worth.
2. Inputs, up to 6 batches' worth, as long as a batch should earn 5% more than it costs.
3. Comforts (households only), after keeping enough money to eat for a while.
4. The goods needed to start a new firm, if it is expanding.

**Then set prices** (`js/pricing.js`)

1. Aim for 4 batches of unsold stock: less than that raises the price, more lowers it, by up to 30%.
2. Never raise the price of something nobody bought.
3. Never go below what the inputs cost. A firm with a glut stops producing instead of selling at a loss.
4. Except when it is too broke for its upkeep: then it cuts the price until something sells.

**Then decide whether to expand:** start another firm of the same type if a batch earns at least 20% and the firm has
twice what the new one costs. It pays for the new firm's goods and starting cash.

Rules 2 to 4 of pricing look fussy, but each one prevents a collapse. Without rule 3, for example, wages fall to
zero and everyone starves.

Nothing depends on a fixed number of coins. Costs are measured at today's prices, so the rules work the same whatever
money is worth.

## Substitute goods

A recipe can ask for a *need* instead of a good. Pops eat `food`, which is bread or meat, whichever is cheaper that
day. Needs are listed in `js/needs.js`, along with how much of the need each good covers:

```js
const NEEDS = {
	'food': {'bread': 1, 'meat': 1}
};
```

To give another firm a choice, add a line there and use its name in the recipe. Nothing else has to change.

## The noble and the men at arms

Farms, mints and hunters are capped, so they can't put their profits into more of their kind. What they would have spent
on a new firm is *rent* (`js/nobles.js`). Half goes to the king and leaves the village for good. That is the money
sink: whatever the noble spends goes back to the people selling, and without the king's share prices keep rising.

The rest goes to the village's one noble, who spends it on a household (food, meat, clothes, shoes and armor) and on men
at arms.

**Who can serve.** Armor takes a lot of metal and is expensive. A pop buys a full set (5 armor and 20 arrows) once it has the
money for two. At home it loses one piece a year, so a family that owns a set stays armed for a long time. As a rough guide,
at the English musters of 1539 there was armor for about a quarter of the able men, varying a lot from place to place.

**What they're paid.** Men at arms stop working and live on the noble's pay: the gear they wear out (1 armor and 10 arrows every
14 ticks), plus twice what a typical working pop earns. That expectation matters. There is only one employer and there are
usually volunteers waiting, so without it the pay sinks until soldiers are worse off than peasants.

**How many there are.** There is no limit. Every 14 ticks the noble takes on one more, the richest volunteer, if there is pay
in reserve for 10 periods. When the money runs low, or a soldier can't replace worn-out gear, they go back to work. So the army
depends on the noble's rents and on how many households can afford arms.

## Villages

Every firm belongs to a village and trades only with firms in the same one. A village (`js/villages.js`) has its own
prices, rents, and limits on farms and mints, and it can make some firms more or less productive than normal. For now
`VILLAGE_SETUP` holds just one, with normal land. `THREE_VILLAGES` has three different ones that can't trade with
each other yet, each with its own noble; run them with `node tools/sim.js --villages`.

## Who feeds whom

Land is the limit: a village can have at most 40 farms. Mints are limited to 60 by royal licence
(`FIRM_CAPS` in `js/villages.js`). Their excess profits go to the noble as rent. Farms are small and many,
mills are big and few, and bakers sit in between. Wood is fuel for refineries and an input for smiths and bakers.

Pops are households, and they work like any other firm: food in, labor out.
They eat a little even without work, grow when wages buy plenty of food, and die out when they can't afford any.
Every other firm hires labor, and only pays for it when it produces, so an idle firm has no wages to pay.
There is no cap on pops; the food supply limits them.

Ranches turn wheat and labor into wool and skins. Tanners turn skins into leather with a little lumber, cobblers
make shoes from the leather, and tailors make clothes from the wool and some leather. Clothes and shoes are
comforts, not needs: pops buy them once they have some cash set aside for food. A pop without clothes does 20%
less work, and one without shoes 10% less. So sheep compete with people for wheat.

Ranches and hunters also sell meat. Besides being food, it's a comfort: a pop that has some does 5% more work. Hunters need no feed,
but there is only enough game for 5 of them in a village. Fletchers make arrows from lumber and a little
metal, for hunters and soldiers. Armorers turn metal and some leather into armor.

A firm can sell several products, as the ranch does. It judges its profit on all of them together, prices each one
separately, and only stops producing when it is overstocked on all of them. If one product pays for the inputs, the
other can get very cheap. Anything it has no room for is thrown out.

Keep labor out of `upkeepCost`. Upkeep is due even when a firm is idle, and one missed payment closes it, so wages
there bankrupt firms that are only waiting for a glut to clear. If that takes out a trade others need, like the
smiths, the whole economy goes with it.

The mint turns labor and metal into a fixed amount of money, which is what anchors the price level.

In the browser, `js/ui.js` drives the same core: it calls `step()` every second and then `display()`.
