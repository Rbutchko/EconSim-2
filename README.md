# Econ-Sim

*Simulating Economies*

[Live Demo](https://Rbutchko.github.io/EconSim-2/)

## Roadmap

Smaller notes and ideas are in `todo2.txt`.

**Now: the story so far**
- [ ] Write the introductions to the places, and the other vignettes, to replace the (WIP) ones in `story/scenes.txt`
- [x] Watching the Ants: the steward's records, which open the Village tab
- [ ] Write the next letter (`story/letters.txt`)

**Next: more to see and trade**
- [ ] Let the story open more information (the Village tab is open for Riverside, not yet for the other two). Every new page gets an introduction that doubles as a gentle tutorial
- [ ] Let the story open the remaining goods, a few at a time
- [ ] Measure starting money and letter prices in cartloads of wheat, so they fit any economy

**Next: decisions and events** (details under "RPG" in `todo2.txt`)
- [x] Messages with choices that have consequences, where what you own and carry opens up options. First one: a broken wagon wheel
- [ ] More trouble and chances on the road: robbers, wolves, bribes
- [ ] Events in the villages, like a famine, that move the real economy and bring quests
- [x] People to visit in a village: Jones, the baker and the smith
- [ ] Stay with Jones to rest
- [ ] Arriving somewhere shows the place and the season

**Then: your own firms**
- [ ] A letter that gives the player permission to own a few firms
- [ ] A decent interface for running them
- [ ] Automatic trading that's easy to use (Advanced Orders, simplified)

**Later: power.** Only once the player can see all the information they need, buying and selling work well, and firms and automatic
trading are comfortable to use
- [ ] Men at arms for the player
- [ ] Perhaps: AI nobles who fight among themselves

## Running it headless

The simulation core (`js/main.js`, `villages.js`, `ways.js`, `parties.js`, `needs.js`, `nobles.js`, `events.js`, `firms.js`, `pricing.js`, `trade.js`, `buy.js`, `market.js`, `village-report.js`, `politics.js`, `trips.js`, `mark.js`, `happenings.js`, `scenes.js`, `disasters.js`, `letters.js`, `road.js`, `people.js`, `bank.js`, `player.js`) has no browser
code in it, so it also runs in Node (no install needed):

```
node tools/sim.js                         # 2000 ticks, seed 1, a row every 250 ticks
node tools/sim.js --ticks 5000 --every 500
node tools/sim.js --runs 5 --seed 10      # seeds 10..14, one summary line each
node tools/sim.js --json                  # final stats as JSON
npm test                                  # 5 seeds x 3000 ticks, fails if something breaks or dies out
npm run check                             # 4 worlds to year 11, compared with the ranges a healthy game should be in
node tools/check.js --worlds 10 --seed 7  # more worlds, from another seed
```

The same seed always gives the same run, so you can change a number in `firms.js` and compare.
`--check` (used by `npm test`) exits with an error if a whole firm type dies out (except steelsmiths, which few towns can keep), if a firm closes because it used up its own upkeep, if any firm ends up with a NaN/infinite price,
a negative or NaN inventory, or if a trade fails. The game files are loaded in strict mode, so an
undeclared variable throws instead of quietly becoming a global.

**Two rules for changing the core:**
- A change meant only to make it faster must not change a single number: `npm test` gives exactly the same output before
  and after.
- Keep villages separate. No code reaches from one village into another, except through travelers and the news they
  carry. Later, for persistent multiplayer, each village can then run on its own core or server (see ARCHITECTURE in
  `todo2.txt`).

## How firms decide

Every firm, households included, follows the same few rules. A *batch* is one production run: `produceCost` in,
`producedGoods` out. The numbers are all named at the top of the file mentioned.

**Every tick: produce** (`Firm` in `js/main.js`)

1. Every 14 ticks, pay upkeep. A firm that can't is bankrupt.
2. Make a batch if it has the inputs, without touching the goods set aside for its next upkeep.
3. Stop while 16 batches sit unsold.

**Every 3 ticks, on the village's market day: buy**, from the cheapest seller first, in this order (`js/buy.js`)

1. Upkeep goods, up to 2 payments' worth. Then the clothes or leather a workshop wears out (`WEAR` in `js/main.js`), at up to 1.5 times
   the usual price. Going without those never closes it.
2. Inputs, up to 6 batches' worth, as long as a batch should earn 5% more than it costs.
3. Comforts (households only), after keeping enough money to eat for a while.
4. The goods needed to start a new firm, if it is expanding.

**Then set prices** (`js/pricing.js`)

1. Aim for 8 batches of unsold stock: less than that raises the price, more lowers it, by up to 15%.
   Slow prices and big stocks go together. The stock covers a shortage until the price has caught up; with small stocks,
   slow prices cost a village about a sixth of its households.
2. Never raise the price of something nobody bought.
3. Never go below what the inputs cost. A firm with a glut stops producing instead of selling at a loss.
4. Except when it is too broke for its upkeep: then it cuts the price until something sells.

**Then decide whether to expand:** start another firm of the same type if a batch earns at least 20% and the firm has
twice what the new one costs. It pays for the new firm's goods and starting cash. Households also have to have lived well enough for a while,
so they grow more slowly than firms (`FAMILY_POINTS` in `js/firms.js`, and `notes/slow-families.md`).

Rules 2 to 4 of pricing look fussy, but each one prevents a collapse. Without rule 3, for example, wages fall to
zero and everyone starves.

Nothing depends on a fixed number of coins. Costs are measured at today's prices, so the rules work the same whatever
money is worth.

**When a firm closes,** its money and goods go to the firm that started it, if that is still open, or else to the village's
noble (`liquidate()` in `js/main.js`). The noble keeps what it can't use in its stores.

**At the start** every firm gets the price and stock its goods normally settle at, and each village gets about the mix of firms it
settles at (`STARTING_PRICES` and `START_MIX` in `js/main.js`). Otherwise the first year is a famine.

## Substitute goods

A recipe can ask for a *need* instead of a good. Pops eat `food`, which is bread, meat, or flour and wheat that they mill and bake at home, whichever is cheapest that
day. Pops buy a `treat`, a mix of meat, ale and wool to spin at home, and nobles buy `finery`, a mix of books, shoes, clothes and ale. Needs are listed in `js/needs.js`, along with how much of the need each good covers:

```js
const NEEDS = {
	'food': {'bread': 1, 'meat': 1, 'flour': 0.8, 'wheat': 0.6},
	'treat': {'ale': 1, 'meat': 1, 'wool': 1},
	'finery': {'ale': 0.5, 'clothes': 1, 'shoes': 2, 'books': 10}
};
```

Milling and baking at home wastes some of the grain, and takes work the household can't sell (`HOME_WORK`). It reckons that work at the day's wage when it
chooses, so in a town with bakers nearly everyone buys bread. See `notes/home-baking.md`.

To give another firm a choice, add a line there and use its name in the recipe. Nothing else has to change.

By itself, a need goes to whichever good is cheaper, all of it. For one that people like a mix of, `MIXES` in the same file says in what ratio
(the author, 2026-12-26). It's what they'd buy if all cost the same, and they buy less of whichever is dear: for treats it's six meat, two ale and one wool, and with ale at twice
the price of meat, six meat to one ale. A pop only wants four treats, so it takes an ale every few upkeep periods. When there's none of one for sale, or it runs out, they take the others.

```js
const MIXES = {
	'treat': {'ale': 2, 'meat': 6, 'wool': 1},
	'finery': {'ale': 1, 'clothes': 2, 'shoes': 2, 'books': 4}
};
```

A village can like one of them more than others do: `likes` in its entry in `js/villages.js` says how many times its usual share it gets there. Red Rock
likes its ale (`{'ale': 3}`), and the nobles and men at arms there share the taste. Books are prized in Red Rock and Crestwood, where nobody makes them (`{'books': 6}`).

Before that everyone took the cheaper one, nearly always meat, and in Red Rock nobody bought ale on 19 days of 20. See `notes/meat-and-ale.md`, and `notes/home-spun-wool.md` for the wool.

## The nobles and the men at arms

Farms, mints, hunters, mines and ranches are capped, so they can't put their profits into more of their kind. What they
would have spent on a new firm is *rent* (`js/nobles.js`). 40% goes to the king and leaves the village for good. That is the money
sink: whatever the noble spends goes back to the people selling, and without the king's share prices keep rising.

Each village has one noble house (`NOBLE_HOUSES`), Riverside three: the smaller villages can't support two and still keep
men at arms. In Riverside each capped firm pays the rest of its rent to one of them, so some houses are richer than others,
and they compete for the same fine goods. A noble spends on a household (food, armor and `finery`) and on men
at arms. Finery is a mix, like the pops' treats: ten ale and ten sets of clothes to five pairs of shoes and two books, when each costs what it's
worth, and less of whichever is dear (the author, 2026-12-26). See `notes/fine-goods.md`.

**Living in style.** A noble with money to spare beyond the soldiers' pay also buys luxuries (`NOBLE_LUXURIES`), more the
richer it is. They come in steps: first more finery, up to a point, and after that show,
with armor. Only fine goods, so the money goes to the craftsmen, never to bread. This keeps the rents moving. When nobles lived the same however rich they were,
the one in the best farming village ended up with three quarters of its money, and prices there collapsed.
Families with a shop do the same with what they have beyond hard times, a child, its shop and a set of arms (`buyFinery` in `js/masters.js`), or the money piles up with
the artisans. See `notes/family-luxuries.md`.

**Who can serve.** Armor takes a lot of metal and is expensive. A pop buys a full set (5 armor and 20 arrows) once it has the
money for two. At home it loses one piece a year, so a family that owns a set stays armed for a long time.
The children of craftsmen, and of artisans whose trade has no room for another shop, serve too, with the family's arms if it owns a set (`sendToServe` in `js/masters.js`): they join at once if a noble
has a place, and otherwise work for wages, keep the arms and wait for one. Artisans and craftsmen themselves stay in their shops (the author, 2026-12-31). As a rough guide,
at the English musters of 1539 there was armor for about a quarter of the able men, varying a lot from place to place.

**What they're paid.** Men at arms stop working and live on the noble's pay: the gear they wear out (1 armor and 10 arrows every
14 ticks), plus twice what a typical working pop earns. That expectation matters. There is only one employer and there are
usually volunteers waiting, so without it the pay sinks until soldiers are worse off than peasants.

**How many there are.** There is no limit. Every 14 ticks the noble takes on one more (`RECRUITS`), the richest volunteer, if there
is pay in reserve for all of them for 10 periods. So an army lost in a disaster takes years to rebuild, even with plenty of armed
households waiting. When the money runs low, or a soldier can't replace worn-out gear, they go back to work. So the army
depends on the noble's rents and on how many households can afford arms.

**Founding a trade that's gone.** Firms only duplicate themselves, so a trade with no firms left in a village would never
come back. When that happens and its goods would sell for at least 25% more than its inputs cost there, the noble founds
a new firm and pays its start, from money beyond its men's pay; at most one a year for each trade (`FOUND_MARGIN`). It
waits three seasons first (`FOUND_WAIT_SEASONS`), so a player who hears of it from Jones has a chance to bring the goods.
If buyers want the goods and nobody has any, the firm is founded whatever they last sold for, and if the noble can't pay, the richest
household does.

The trades that make food, tools and lumber (`VITAL_TRADES`) aren't waited for, because every other trade needs them. They're founded
while there are some left too, when buyers go without more than half of what they want.
See `notes/dying-towns.md`.

## Villages

Every firm belongs to a village and trades only with firms in the same one. A village (`js/villages.js`) has its own
prices, rents, and limits on farms and mints, and it can make some firms more or less productive than normal. The page
runs the three in `PLACES` (`THREE_VILLAGES`): Riverside has good farmland, Crestwood good forests and Red Rock good mines. Each has its own noble
and its own market day. Firms never trade between villages; only the player does. In Node, `tools/sim.js` runs a single
village with normal land (`VILLAGE_SETUP`), or all three with `--villages`.

`PLACES`, at the bottom of `js/villages.js`, has one entry for every place in the game: its name, where the map draws it, its
pictures, and its market if it has one. The note above it says how to add a place.

## The player

You're a trader with a cart (`js/player.js`; the page is in `player-ui.js`). The simulation runs for 510 ticks (to late
summer of year 2) before you arrive: the first year is unsettled while the start shakes out, and the rest gives usual prices to compare with.

**The story** is told in letters you send home, each with some of the money you've earned. The game opens with a short text about
merchants, which isn't a letter (`OPENING` in `js/letters.js`). You start with 7 to 14 silver (money is shown as gold, silver and copper: 144 copper a silver, 144 silver a gold; see `COIN_KINDS` in `js/trade.js` and `coins` in `js/display.js`. Measurements from before 2026-12-26, in `notes/`, `todo2.txt` and the comments, and the test tools still count in the old coins: a gold there is about 7 silver now, a silver there 10 copper), and only wheat in Riverside to trade, 90 ticks
before winter makes it dearer. You sign the first letter with your name before it goes out. Each letter opens up more: the first planned trades,
which you try out in Riverside, the second the roads to the other villages, the third flour and bread, the fourth ore, metal and tools, the fifth the steward's records of Riverside, and the sixth starts
the story of the broken wheel. The sixth can only be sent from Riverside (`sendFrom`), because it tells of the talk there. A
letter can end with quests, like visiting a village or selling goods in one, to be done before the next letter can go out. Each letter has one
amount, all of which goes home, and you can send it as soon as you have that much, even if it leaves you with little. The first two cost a fixed
amount, and from the third on a letter costs a number of good trips: what a full cart earned on the best route between villages at a typical time in the
last year, with the goods you have open (`goodTrip` in `js/letters.js`), except those opened only by making friends with Mr. Sheep. It's worked out when the letter before it goes out, so it doesn't move
while you work towards it, and it keeps up with what money is worth and how much trading pays. `node tools/trader.js` runs simulated traders to see the pace. What the letters need and what they open are in `js/letters.js`. All the words of the story (letters, scenes, the road, people, descriptions
and disasters) are plain text in the `story` folder, made to be edited without touching the code: see `story/README.md`. To play with everything open from the start (and 1250 money), add `?skipstory`
to the page's address.

- **Where you are.** You see and trade only in the village your cart is in. The line at the top says where that is.
- **The Map tab** (`js/map-ui.js`), opened by the second letter, is where you travel, and you can watch the cart on the way. It fills the whole screen, with the clock, the season and your food over it. Its close button, or a phone's back button, goes back to the tab you came from. What a village is like stays unknown until you've been there, and after that the map shows how you left it. When you arrive, it switches to the market.
  The land under it (`js/land.js`) is two painted pictures in `img/map` that match tree for tree: `valley-covered.webp` has only what anyone can see from Riverside,
  `valley.webp` has everything. It starts covered, and the whole one shows through along the ways you've taken and around the places you've been to. The
  buttons, the wheel or two fingers zoom in, and then the hexagons it's laid out in show.
- **Hexagon by hexagon** (`js/ways.js`, with the traveling itself in `js/player.js`). Click a village, or any hexagon, and go there the quickest way you know. From one hexagon to the next takes 3 ticks along a road (`ROAD_TICKS`, for testing), and off
  the road 8 in a forest and 7 on the plains or in the red waste (`ticks` in `LANDS`). So Riverside is 84 ticks from Crestwood and 66 from Red Rock, and those two are 90 apart. Riverside's road meets the one between the other two at a crossroads. Nothing gets over the big river or the mountains.
  On the way you can pick somewhere else at any time, or turn back: the cart goes on from right where it is. You can also stop in the open, and time goes on without you eating anything.
  Everyone can see the land from far away, but roads, fords and towns only from the next hexagon, unless the story has told of them. When you notice a quicker way, the cart takes it.
  `GROUND` has a letter for the land of every hexagon, and the roads are in `WAYS` and `TRACKS`. `npm run travel` checks all of it.
- **News.** The graph compares villages. For the ones you're not in, it shows prices up to when you left, and nothing for places you've
  never been. (When testing, you see today's prices everywhere, and can click any village to look at it.) Where nobody has bought a good for
  25 ticks (`SOLD_LATELY` in `js/market.js`), its line stops and the graph says "none sold lately". Everywhere else the price is grey then: it's only the last one paid.
- **The Market tab** (`js/market.js` works it out, `market-ui.js` draws it) says whether each price is cheap or dear compared
  with the last year's average, and why it costs what it does. Finding out where it sells better is up to the player. The button on each row buys a
  cartful or sells all you have, at about the market price.
- **Orders.** On the Advanced Orders tab (hidden until the story introduces it, so only in `?skipstory` for now), give an amount, and the most you'll pay or the least you'll take. An order stays open
  until it fills or you leave. The Market tab's one-click orders are also called off if the price runs away from them. You buy and sell on market day like any firm, against the same sellers and buyers.
- **Speed.** A tick takes 3 seconds, 1, a half or a quarter, the same on the road as in a village. This only changes how fast the page
  runs, not the simulation. In a shared world there will be one speed for everyone.
- **Trip reports** (`js/trips.js`). On the road the status line says what to expect from the last prices you heard. After
  selling, the sale's note at the bottom says what the trip made, and fades out like the others. Clicking it opens the whole report
  on the Character tab, which keeps them all, in folds: the last ten, the top and bottom five, and every one by year (until it opens, the Letters tab has the latest): what you paid, what you really got, the profit or loss, and how the price changed since your last visit.
  It also says what the other town paid that day, once you've been there since, and **your mark** (`js/mark.js`): what your sale changed for the village that day, and what that
  meant: new families, work, savings, clothes, spending and men at arms, and nothing of what didn't change. The Character tab adds it all up for each town. It's only what shows on the same day, so it misses what buying does later, when sellers run low. It's an estimate, worked out from watching the one market day: only the buyers of
  what you traded go through the offers again, without you. `npm run mark` checks that this changes nothing in the economy, and compares it with holding the whole market day a second time.
- **The Holdings tab** is there from the start, with only the fallow field by the canal in Riverside, which the Howards might lease one day. The third
  letter first notices the field; the steward explains it in the fifth. The third letter also gives two small warehouses there with money of their own (`openWarehouses` in `js/holdings.js`; the page is `holdings-ui.js`), and asks for a trade
  between them: one set to buy wheat, a line to the other, and that one selling some of it (`tradeSetUp`). It has to be a real sale, so the holding needs money too. The first firm is Jones's farm, after the eighth letter: he visits his family for a year, and the player pays him a little to run it (`lends` in `js/people.js`, `lendFirm` in `js/holdings.js`). It takes no rent, the ticks left always show on the Holdings tab, and when he's back it's his again (`giveBack`). Other firms still only come from the testing buttons.
- **Warehouses** hold 50 weight each (`WAREHOUSE_SIZE`), one good at a time, and trade by themselves on market days, also while you travel. On the Holdings tab each is a small box with its good's icon, faded while it's empty, and a shade for how full it is; click it and the panel above the board (`drawPanel` in `js/holdings-ui.js`) shows the rest, always in the same place. The boxes lie on a board and you drag them where you like (`setupBoard` in `js/holdings-ui.js`). They snap to a grid, so none covers another. Tap the cart next to "now" on
  a good's chart to pick a warehouse instead, then set the most it pays or the least it takes by dragging on the chart, or press the button for an order at today's price. A warehouse buys or it sells, never both (the author): "It buys" next to that button turns it around. It goes on
  with its order for good, and switched off it keeps the order but neither buys nor sells (the author; its lines still carry). Instead of a price, an order can also be for a time of year (the author's idea), or for several, dragged in from the bottom of the chart: it buys or sells at the market's price when each one comes, until it's full or empty or for a third of a season, and again every year. They buy with the holding's money, which you can only put in or take out in Riverside. When it runs out they stop buying.
  They never buy from each other or from your carts. The land is free for three years (`FREE_YEARS`), and then you rent it for five at a time, up front, by how much land each box takes (`RENTS`; the author). If that runs out, everything stands still until you pay, and nothing is lost. `npm run holdings` checks that no goods or money get lost on the way.
- **Your own firms** (`newOwnFirm` in `js/holdings.js`): a farm, and with the testing buttons at the bottom of the page any other trade but a mine, a refinery, a mint and an armorer (`OWN_TRADES`), and more warehouses. A firm uses the recipe and the production of the village's firms of its trade, the mill at a tenth of their size, the baker at half and the smith at two fifths (`OWN_SIZE`), so a mill keeps up with one farm and small warehouses can feed them. One that makes several goods goes on while there's room for any of them, and throws out what there's no room for. But it doesn't trade: its goods come and go by lines on the board. Select a box, press "Send wheat to" and
  tap the box it should go to. Goods take 5 ticks to get there, on any line (`LINE_TICKS`), and you see them on their way. Two lines from the same box share evenly, unless one goes to a box with a higher priority: low, medium or high, set in its panel (`PRIORITIES`). That one gets all it has room for first, and at the market it also comes before your other boxes for workers and for the holding's money (`inTurn`). A box keeps room for what's coming. A line you remove ends once what's on it has arrived. Every tick the lines carry what fits, and then the firm works. On market days it hires what it can use, up to one price for all your firms, set on the Market under Workers. Warehouses hire at that price too, to carry in what they buy (`WAREHOUSE_HANDS`). Any box can have a price for work of its own instead, set from its panel (`Hiring`). The warehouse at the end of a chain shows what one of its good costs in all, and in the panel what a full one should make and each cost (`outlookOf`), by the season it's made in, and the price chart marks that cost with a break-even line (`breakEven`), or two when that goes by the season, for the cheapest and the dearest (`breakEvens`): a farm's wheat costs far more to make in winter than in spring. The chart of what the chain buys, or of its work, has a line too: the most that's worth before the end of the chain sells at a loss, with your other prices as they are (`mostToPay`). For a small part of the cost it's far over the price, and for the dearest it's close, and the last warehouse's panel names that one (`dearestPart`).
  With a farm, a mill, a baker and a brewer, four warehouses are just enough: for the farm's tools, the baker's lumber, the bread and the ale.
  An empty warehouse can be for another good at any time: draw a line with that good to it, choose it in the panel, or trade the good on the Market (`changeTo`). Its lines with the old good go, what's on them turns back, and it needs a new price.
  The last warehouse of a chain also shows on how many days its firms worked, and says why when they stand still (`uptimeOf`, `stopOf`): resting, in grey, while they only wait for a better price, as any firm does, and stopped, in red, when they need you. "Step by step" there lists what each box adds to the cost of one (`costSteps`), and under the board each full year of a chain is kept with its plan, the best first (`countYear`): another price is still the same year, another chain starts a new one. A firm is idle most of the time even when it earns the most: in tests a farm, a mill and a baker did best working about a quarter of all days. Firms have no upkeep for now. What went into its goods, tools and wages, goes along with them as what they cost you.
- **Day and night** (`scenes.js`) come with the story, not the clock. Leaving Riverside the first time makes it night, and the music
  starts. It stays night where the player arrives next (Red Rock, usually), and turns to day when they set out from there. While it's
  night, pictures with a night version (`nightArt` in `PLACES`) show it everywhere: the scene, the page behind, the banner and the Map tab.
- **The Village tab** is laid out like the Market (`notes/village-stats.md`): a list of subjects, each with a small graph and a tag, and the one that's picked above it, with its words and then its graph over three years. The town (families, food, GDP, savings, and
  industry once the player knows of steel), how each class lives, political power, what the town would decide (`js/politics.js`, only war is carried out yet), the market tax and bread for the hungry (two votes that are), the men at arms, and every trade with how busy its shops were. The trades together are a web of who supplies
  whom. `js/village-report.js` writes it all up as plain numbers every 15 ticks (`writeUp`, `RECORDS_EVERY`), so there's time to read it, `village-subjects.js` has what each subject says, `village-graphs.js` draws the graphs and `village-ui.js` the page. The story opens it
  for Riverside only, and only while you're there. When testing it also shows where all goods and money are.
- **Testing.** The buttons at the bottom of the page unlock everything and let the story go on, give you 5 gold, and unlock your own firms with four warehouses. `?skipstory` starts without the story.
- **Messages** (`js/messages-ui.js`). Letters you've sent, and scenes (`js/scenes.js`, with their words in `story/scenes.txt`) about what you see the first time you
  arrive somewhere. They wait at the top of the page until you open them, with an arrow to the next one. A scene
  marked `now: true`, like reaching a new village, opens right away. They're all kept on the Letters tab.
  Reading should be a reward, not a chore: only one scene waits at a time, and it's quiet for `QUIET_TICKS` (in `js/scenes.js`) after each message. A scene that
  misses its moment comes the next time it fits.
- **Holding goods.** What you buy and sell in the same village gets a report of its own, apart from what you brought there.
- **The next step.** The card at the top shows one thing at a time: first a new letter waits to be read, then its quest shows, and when that's done the next letter.
- **On the road** (`js/road.js`, with the words in `story/road.txt`). A letter can make something happen on the way to a village. The cart stands still, time goes on,
  and what's in the cart, or on you, decides what you can do. The first is a broken wheel.
- **What happens to you** (`js/happenings.js`) is one system for all of it: when something can happen (`TRIGGERS`), how often, to whom, and what the answer
  does. Scenes, the road, the merchant hall, the inn, what people tell on a visit, the weather and the disasters all use it. What comes to a village or to everyone is in one list (`worldEvents`),
  and still comes by the economy's own dice, so a seed gives the same weather. What a letter
  asks is data as well (`QUESTS` in `js/letters.js`), and `goalsOf` gives what a player is still after, like 80 metal in Riverside, so two players' goals can be compared one day. The game looks for something that fits,
  as the cart gets into a hexagon say, or something in the world starts it (`begin`), for one player or several. Most happen once; `again` lets one come back.
  The first two that aren't part of a letter: somebody in the red waste, once, between Red Rock and Crestwood, and travelers who tell a price from where you're going
  (`line: true`: a note at the bottom of the page, and the cart rolls on). Then three with a choice, at most one a season:
  wolves after the meat in your cart, in the dark forest and only once you've been warned; a merchant who offers a sure price for half your load; and a cart in the ditch,
  whose family remembers if you helped. Everything that has happened is kept as a plain record (`player.happened`), and chance has dice of its own, so it never changes the economy. `npm run happenings` checks it.
- **The Character tab** (`js/character-ui.js`, with the rules under `SLOTS` in `js/player.js`), opened by letter 6, just before the trouble on the Red Rock road. It shows
  what you have on you, what's in each cart, your trip reports, your accolades, and your reputation in each town you've been to (nothing earns it yet).
  You have a bag, a backpack and a hand, each with one kind of thing up to 10 weight (5 in the hand), and up to five pieces of armor on. You start with nothing.
  Horse feed has a place of its own: only wheat, up to 30 for each cart, and it doesn't count as wheat on you. Otherwise it's a slot like the others: the wheat can be moved to another one or sold from an empty cart.
- **Food for the road** (`roadNeeds` in `js/player.js`), once the foreman has told you about the baker. You eat one bread every 10 ticks on the road, and each cart's horse
  one wheat every 5. The Map tab says what a road takes, and the top bar what you have.
  Both numbers are red when it isn't enough for the trip you're on or have picked, and flash dully with less than 30 ticks of road's worth (`suppliesFor`). Without food the road takes 3 ticks longer for every 10, and the same again without feed.
- **Your own things.** Special things, like the glassblower's spectacles, have a row of their own once you have any (`THINGS` in `js/hall.js`): they weigh nothing and can't be sold.
  Things for yourself come from the people you visit on the Village tab, at the market price and out of the village's real stock: the baker, the smith and the armorer. You say what you want first, and then,
  if there's a choice, whether it goes in the bag, the backpack or the hand. Jones sells the wheat for the horses, as much as fits or as you can pay for. In Crestwood
  the inn has bread, and the rancher has wheat once you've made friends with Mr. Sheep. That also opens trading in wool, skins and meat.
  To sell something of yours, drag it onto an empty cart, or tap it and then the cart: it takes up that whole cart, and is sold on the Market tab.
  Where you have warehouses, the Character tab shows those too, and you can drag goods between yourself, your carts and them, as much as fits (`moveGoods` in `js/holdings.js`). What you paid for
  them goes along, so the trip reports stay right. A cart that's in the middle of a trade keeps its goods until that's done.
  An empty warehouse that's in use for another good asks first, since its price and its lines go when it changes.
- **People** (`js/people.js`, with the words in `story/people.txt`). At the top of the Village tab you can visit the people the story has introduced, while you're in their village.
  Jones is there from the start: when he has nothing particular to tell, he says one thing that fits the moment, like what the coming season
  will do to wheat, or something about a good in your cart (`idle` in `js/people.js`).
  What they say about their trade is true, and what they sell comes out of the village's real stock. Jones also helps out:
  visit him when your money and goods together are worth no more than 25 wheat, and he offers 25 wheat from Riverside's farms, once a year at most (`spots`).
  Once the bank is open he only does that for someone who owes it money.
- **The bank** (`js/bank.js`, with the words in `story/people.txt`). It opens in Riverside with the first letter, and lends 72 silver, one loan at a time. Each season it costs
  a sixteenth of a good trip (`goodTrip` in `js/letters.js`), so the interest follows what trading earns. It never grows past twice the loan, and nothing is taken from someone who doesn't pay:
  they just can't borrow again until it's paid back. The money is the noble houses', who get the interest. What's owed shows in the top bar.
- **Disasters** (`js/disasters.js`, with the words in `story/disasters.txt`). Now and then a blight strikes a village in summer, by itself, whatever the story is doing.
  There are two more: a mine collapse in Riverside in spring, which takes three quarters of its mines and some households and leaves
  families in need (bringing food, ore or metal helps, and the foreman at the mine lodge in Red Rock asks you to bring ore), and a
  fire at the tanneries in summer, with no warning, which takes three quarters of them. One at a time in a village.
  The farmers don't see it coming, so they keep hiring, but most of the harvest fails and much of the stored grain, flour and bread rots.
  Jones hears about it at the end of the summer before, and you can say you'll help: then it's a side quest in the Letters tab. While it lasts the village's page
  shows a warning, and the families in need are among the people to visit, where you can give them the food in your cart.
  A player who's there when it strikes, or arrives while it lasts, gets a message about it at once, even in a quiet time;
  elsewhere they only hear of it from Jones. While it lasts, Jones urges a
  player who said they'd help to hurry; afterwards he says once how it went: gave food, sold food there (wheat, flour, bread
  or meat), or neither. When it's over you also get a message, which depends on the same. None strikes before year 12 (`DISASTER_FIRST`), when a player has usually met Jones,
  a village has none for a year after its last. Each kind has a `chance` a year, so that there's about one disaster somewhere every three years. To try it now, type `startDisaster(villages[2], 'blight', 20)`
  in the browser's console: Red Rock, with 20 ticks of warning.
- **Saving.** Households keep money for 50 upkeeps of food (`RAINY_DAY_UPKEEPS` in `js/firms.js`) before they buy luxuries, arms or books, or
  start a new family. It protects them when work runs out, but not when food does.
- **Years.** Next to the tick count at the top is the year. A year is 300 ticks, and the player arrives at the end of year 1.
- **Reading the graph.** It's as tall as the screen has room for, with the good's price and buttons still above it, and on a phone it goes from edge to edge, with only as much room at its side as the prices need. The lines across are
  at steps that divide a silver evenly, 24 copper apart where there's room, and whole silvers are bold with a darker line (`priceTicks` and `drawPriceLines` in `js/charts.js`). Labels on it are kept inside
  (`keepInside` in `js/market-ui.js`): one that sticks out makes the whole page wider than a phone, and everything on it smaller.
- **Seasons.** The box at the top shows the season, when the next one starts, and how far along the year is. The graph marks where each began.
  A season lasts 75 ticks (`js/events.js`), about one round trip between Riverside and Red Rock. It changes not only what grows, but also milling, baking and forging, so
  the gap between wheat and flour moves through the year. `SEASON_STRENGTH` says how strong they are:
  three quarters of the table in `js/events.js`, so that carrying goods between the villages pays better next to waiting for a good season (the author, 2026-12-24). Jones says what to expect when a season comes near.
- **Folding.** A group of goods in the Market tab folds away with a click on its name. What's in the cart still shows.
- **Weather and other events.** About one a year, by chance: a dry summer, heavy snow, a fire at the bakeries (`YEAR_EVENTS` in `js/events.js`, words in `story/events.txt`).
  What's going on is said above the graph. Weather comes everywhere, the rest to one village. Jones sees most of it coming a season ahead, and hears of the other villages'.
  An accident comes without warning, and never touches the player's own firms. To try one now, pick it at the bottom of the page. What each does to prices: `notes/yearly-events.md`.
- **The yearly hunt.** As fall begins, the hunters' lodges of each town send out a party together, and do a little worse every day until it's back. Its return is one of the events above, every year
  (`js/parties.js`, `notes/hunters.md`).
- **Hamlets.** Five places without a market, whose stores fill with grain, ore, or wool and skins. The nobles of the town each belongs to ride out to collect, and sell it at home
  (`PLACES` in `js/villages.js`, `js/parties.js`, `notes/hamlets.md`).
- **Patrols.** Nobles out on the map have their men at arms along. In every house one collects, and a brother rides out where enemies were seen, by what there is to lose there, and twice a year on a quiet round
  (`js/parties.js`, `notes/patrols.md`).
- **Bandits.** Three bands from the charcoal burners' camp, one close and two far, rob hamlets, hunters and nobles with goods, and lose to whoever has more men. They leave players alone for now
  (`js/parties.js`, `notes/bandits.md`).
- **Marks.** Everyone out on the map leaves marks that fade, and whoever looks for enemies follows the freshest. Players don't see them yet (`js/parties.js`, `notes/marks.md`).
- **War.** A town can vote to go to war for another town's hamlet. Its army marches there, and the other one's comes once they hear of it. Whoever holds the hamlet when the war ends keeps it
  (`js/parties.js`, `notes/war.md`).
- **The market tax.** Whoever sells at a market, the player too, pays that town's nobles a share of the price: 2%, or 5% if the town votes for it. Food and work are free of it. Each price's words say so
  (`TAX_RATES` in `js/politics.js`, `notes/market-tax.md`).
- **Bread for the hungry.** If a town votes for it, its nobles give families without food or money enough to buy some, on every market day (`feedHungry` in `js/politics.js`, `notes/market-tax.md`).
- **Placeholder art.** Pictures in `img/places` with WIP in their name are placeholders, and say so on the page. To replace one, add the final
  picture without WIP in its name and change the `art` line in `js/scenes.js`.
- **Where and when.** The top bar shows the village's name on its picture (`drawStatus` in `js/map-ui.js`), and the season. On wider screens the season
  is also next to the graph. On phones the graph goes from edge to edge instead.
- **Land on the road.** Behind the page is the village's picture, and on the road the land of the hexagon the cart is in: open plains, light forest, dark forest or red waste. The top bar has the same one.
  Each has a picture with a road and one without, for a cart that has left the road. The pictures are in `LANDS` in `js/ways.js`.
- **Marks.** A tab the player hasn't looked at yet says "new". Letters carry a wax seal, as can any scene with `important: true`.
- **Records.** The Letters tab also lists your ten latest, ten best and ten worst trades, and totals such as what you've earned and sent home. They last
  as long as the game does: refreshing the page starts over.
- **The cart** holds a weight of 200 (`CART_SIZE`). Most goods weigh 1, arrows half; metal, meat, ale, wool, skins and leather 2,
  clothes 3, shoes 4, a book 10, and a piece of armor 30 (`WEIGHT`). Money weighs nothing. The more work has gone into a good,
  the more of its worth fits in a cart, so finished goods pay better per trip. Metal is the exception: it's dense.

**Planning trades on the chart** (`js/market-ui.js`), opened by the first letter (`abilities: ['plans']`), whose quests are a planned buy and a planned sale in Riverside; the Map comes with the second:
drag in from the side of a good's price chart for a price, or from the bottom for a time of year, or point and click with a mouse. A plan's line can be dragged to move it (a finger rests on it first), and a click on it or a tap on its label takes it away. Each good can have a buy plan and a sell plan, which become orders when their
price or time comes. A calendar view of the chart was tried and set aside: the year from winter to winter, with last year drawn
fainter behind this one and the seasons as colored bands. If it's wanted again, it's in the git history: `chartView` in `js/charts.js`
and the `chart-band` styles, in commit 2459d6f.

## Who feeds whom

Land is the limit: a village can have at most 40 farms, 8 mines, 8 ranches and 10 foresters, with more of each where the land suits it
(Riverside, the best land, 60 farms, 12 mines, 17 ranches, 20 foresters and 20 mints; Crestwood 46 farms and 14 ranches; Red Rock 14 mines, but only 31 farms, 5 ranches and 8 foresters).
Each village also has a specialty: Riverside the best farmland, so it exports grain; Crestwood wood and wool, with sheep that
graze, so a ranch there takes 4 wheat and 10 labor for a run and not 16 and 5 (`recipes` in `js/villages.js`); and Red Rock ore and coal. Its armorers still make half again as much (`SPECIALTY`).
The other bonuses for crafts are gone (the author wants every town to be able to industrialize). Only Riverside has bookmakers: a trade whose cap is 0 never opens in that village. A good that nobody there makes has no price,
shown as a dash, until someone sells some: a player who brings the first books picks the price on the graph. Every shop belongs to a family, its master, and only the land doesn't: farms, mines, ranches, hunters, foresters and mints pay rent to the nobles.

**Artisans**, the guild members, are the tailors, cobblers, bookmakers, armorers, brewers and steelsmiths. An artisan's household
gets what the workshop earns beyond what it needs, and whose family opens a new workshop only once it is truly wealthy
(savings, the cost of a new shop and a full set of arms; `js/masters.js`), and only when its own shop is busy (see below). Their guilds set a living: they sell for at least
25% more than their inputs cost (`GUILD_MARGIN` in `js/pricing.js`), where other firms take 5%. An artisan
works in the shop first, for the going wage, and hires out only the time that's left. One who earns less than a typical worker closes the shop
and works for wages, unless it's the last of its trade in the village (`notes/artisan-rules.md`). When a master dies, the shop passes to the richest free household.
An artisan never serves as a man at arms, only his sons do.

**Craftsmen** are the millers, bakers, refiners, smiths, tanners, fletchers and colliers (`notes/craftsmen.md`). They work in their shop first too, for the going wage, and get what it earns beyond what it keeps. But they have no guild: they sell
for 5% over their costs, and the shop first saves enough to open another (`savedToExpand`), which goes to the richest family without one, for as much of its price as they have saved. So craftsmen are better off than workers and poorer
than artisans, and fewer own arms. A child of one that owns a set takes it up to serve a noble. Their shops are twice the size of the plain recipe (`CRAFT_SIZE` in `js/firms.js`), and the player's own firms aren't.

Mints are limited to 10 by royal licence
(`FIRM_CAPS` in `js/villages.js`). Their excess profits go to the nobles as rent. Farms are small and many,
mills are big and few, and bakers sit in between. Smiths, refineries and bakers burn lumber or coal, whichever
is cheaper: one coal does the work of two lumber (`fuel` in `js/needs.js`). Colliers burn wood into it, 45 lumber for about 32 coal, which hardly ever pays only to keep warm. Red Rock
has no colliers but coal mines (`coalmine`, at most 8), which dig it out of the ground. Refineries can also have a **coal furnace**: 10 coal in place of 5 lumber, for a fifth more metal out of the same ore and work.
They take whichever way pays that day (`COAL_FURNACES` in `js/firms.js`).

**Steel tools** (the author, 2026-12-30: "I want industrialization to really mean something"). An artisan's shop with a set makes two fifths more with the same work
and about a third more material (`STEEL_MORE` and `STEEL_USES` in `js/firms.js`), so each piece takes 29% less work and 4% less material. Only armorers, tailors, cobblers and bookmakers use them. A set is twenty pieces, a big
purchase that the family pays for out of its savings. It wears out in about two years whether the shop works or not, and the family replaces worn pieces as they go. It buys only when its shop works enough days a year to earn
the price back (`wantsSteel` in `js/masters.js`).

A steelsmith's pieces take little (2 tools, 1 coal, 1 leather, 2 clothes and a little work), but the mill burns 250 coal and 300 ore every upkeep period, however little it makes, and each piece has to bring in its share of that (`millShare` in
`js/pricing.js`). So steel is dear where few shops buy it and cheaper where many do. No town starts with a steelsmith. A noble founds one only when half the town's shops that could use steel would and could pay what it would cost
(`steelsmithWouldLive` in `js/nobles.js`), which a town on its own seldom reaches: it takes growing big, or a merchant who brings raw goods in and takes finished goods out (`notes/steel-mills.md`). No shop needs steel to open or
to work, and no town is better or worse at it than another. The Village tab shows how many shops of each trade have a set, and why there's no steelsmith (`steelReport` in `js/village-report.js`).

**What an artisan's family does with its money** (`modeOf` in `js/masters.js`): with nothing to spare it gets by. If steel tools would pay, it buys those first. If the shop worked at least half the days of the last year (`GUILD_BUSY`), it
sets up a child in another one. Otherwise the child takes the family's arms and serves a noble who has a place.

Pops are households, and they work like any other firm: food in, labor out.
They eat a little even without work, grow when wages buy plenty of food, and die out when they can't afford any.
Every other firm hires labor, and only pays for it when it produces, so an idle firm has no wages to pay.
There is no cap on pops; the food supply limits them.

Ranches turn wheat and labor into wool and skins. Tanners turn skins into leather with a little lumber, cobblers
make shoes from the leather, and tailors make clothes from the wool and some leather. Households also spin some wool themselves, as one of their treats. Clothes and shoes are
comforts, not needs: pops buy them once they have some cash set aside for food. A pop without clothes does 20%
less work, and one without shoes 10% less. So sheep compete with people for wheat.

Ranches and hunters also sell meat. Besides being food, it's a treat: a pop that has its meat, ale and wool, or enough of any of them, does 5% more work. Brewers make the ale from wheat (the author,
2026-12-24). Before there was ale, only meat would do, and pops paid anything for it: its price in Riverside went from about 12 silver to 300
or more and back, twice a year. Hunters need no feed,
but there is only enough game for 5 of them in a village. Fletchers make arrows from lumber and a little
metal, for hunters and soldiers. Armorers turn metal and some leather into armor.

Bookmakers turn skins into parchment and write on it. Books go to the noble, and to pops with enough money for 20 of them. One lasts
a pop about a year, and it does 10% more work while it has one. They also give skins a second use: ranches and hunters make
skins whether or not anyone needs them, and with only tanners buying, the price often fell to nothing.

A firm can sell several products, as the ranch does. It judges its profit on all of them together, prices each one
separately, and only stops producing when it is overstocked on all of them. If one product pays for the inputs, the
other can get very cheap. Anything it has no room for is thrown out.

Keep labor out of `upkeepCost`. Upkeep is due even when a firm is idle, and one missed payment closes it, so wages
there bankrupt firms that are only waiting for a glut to clear. If that takes out a trade others need, like the
smiths, the whole economy goes with it.

The mint turns labor and metal into a fixed amount of money, which is what anchors the price level: mints work until a run costs about
as much as it makes. So what a run makes counts for more than how many mints there are (`notes/money-supply.md`).

In the browser, `js/ui.js` drives the same core: it calls `step()` every second and then `display()`.
