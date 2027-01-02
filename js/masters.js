// Masters: an artisan's workshop belongs to a household, its master, the way a man at arms belongs to a noble (nobles.js).
// The master's household works in the shop first, and the shop pays it the going wage for that work (the author, 2026-12-31: "pops that own firms
// get paid a wage as well as getting the dividend from the shop"). Before, it worked for nothing until the shop had something left over, and a
// good shop in a slow half year looked worse than wages. The shop hires what more it needs, and the household hires out the time that's left, like any other.
// Whatever the workshop doesn't need to keep running goes home to the master's family, so artisans are really richer:
// they buy books and arms, and save.
// A workshop doesn't open new ones on its own. A new one opens when a master's family grows: the son or daughter sets up
// their own shop, if the parents' shop is busy (GUILD_BUSY). Before that, the family buys steel tools if they'd pay (wantsSteel). And a master's family only grows once it's truly wealthy: its savings, the
// cost of a new workshop, and a full set of arms, the mark of a family that has made it.
// When the trade isn't, the child takes up those arms to serve a noble (the author, 2026-12-31), and keeps them and waits when none has a place. So a town
// with many artisans and little room for more shops has a strong army. While a noble has a place, such a family needs a new set of arms put by, and not the price of a workshop.
// Masters sell for at least a quarter more than their inputs cost, a living set by their guild (GUILD_MARGIN, pricing.js).
// A master never serves the noble himself, only his sons do (the author, 2026-12-31). When a master dies, the
// workshop goes to the richest household that's free to take it on: a relatively well off family, an heir or an apprentice.
// An artisan who earns less than a typical worker gives the shop up and works for wages (the author, 2026-12-28), unless it's the last
// of its trade in the village. Before, a shop closed only when it couldn't pay its upkeep, so too many of them shared too few buyers.

// Craftsmen are the other shop owners: the millers, bakers, refiners, smiths, tanners, fletchers and colliers. Only the land belongs to nobody in town: farms,
// mines, ranches, hunters, foresters and mints pay rent to the nobles instead (the author, 2026-12-30 and 31: the systems "should resemble closely artisans",
// but craftsmen "should be poorer, and less likely to have armor"). The same rules as above, except that no guild looks after them:
//   they sell for 5% over their costs like before (MIN_MARGIN), which makes them poorer than artisans
//   the shop opens others by itself, when the trade pays, as it did before. It saves up for that first, and only then does the family get the rest
//     (savedToExpand. The author: "why dont we slow or decrease the amount families get from the firm?"). The richest free family gets the new one, and pays for it
//   they don't close a shop that earns little
//   their families grow without owning arms. A child of one that does own a set takes it up to serve, like an artisan's (the author, 2027-01-01)
//   their shops are twice as big as they were, and half as many (CRAFT_SIZE in firms.js)
// What was tried, and what it does to the towns, is in notes/craftsmen.md

const GUILD_TRADES = ['tailor', 'cobbler', 'bookmaker', 'armorer', 'brewer', 'steelsmith'];
const CRAFT_TRADES = ['mill', 'baker', 'refinery', 'smith', 'tanner', 'fletcher', 'collier'];

const inGuild = (firm)=> GUILD_TRADES.includes(firm.type() );
const hasMaster = (firm)=> inGuild(firm) || CRAFT_TRADES.includes(firm.type() );

function appoint(pop, workshop) {
	pop.workshop = workshop;
	pop.masterSince = pop.upkeepsPaid;
	workshop.master = pop;
}

// The richest household that isn't serving the noble and has no workshop of its own. At the start they're all the same.
// founder: the craftsman's shop that opened this one. The family pays it back what that cost, as far as its savings go
function findMaster(workshop, founder=null) {
	let free = workshop.village.firms().filter(firm => firm.type() == 'pop' && !firm.bankrupt && !firm.isSoldier && !firm.workshop);
	if(free.length == 0) return;
	free.sort( (a, b)=> b.inventory.money - a.inventory.money);
	let price = founder ? roundMoney(Math.min(free[0].inventory.money - free[0].rainyDay(), expansionCost(founder) ) ) : 0;
	if(price > 0) free[0].give(founder, 'money', price);
	appoint(free[0], workshop);
}

// after each trading round: the workshop keeps enough to buy its inputs for a while (what a new one starts with), or a craftsman's enough to open another,
// and the rest goes home
function payMaster(workshop) {
	if(!workshop.master || workshop.master.bankrupt)
		findMaster(workshop);
	if(!workshop.master || workshop.lastLotCost === null) return; // it doesn't know yet what it needs to keep
	let surplus = roundMoney(workshop.inventory.money - (inGuild(workshop) ? startupMoney(workshop) : savedToExpand(workshop) ) );
	if(surplus > 0) {
		workshop.give(workshop.master, 'money', surplus);
		workshop.master.earned += surplus; // what the shop pays its master, to weigh up against wages, see earnsTooLittle
	}
}

// The guild's lowest price counts this share of the going wage for their own work, though the shop pays all of it. With none of it, shops
// undercut each other until they couldn't pay for tools, and closed nearly all at once. With all of it, twice as many shops
// opened and half stood idle. See notes/artisan-rules.md
const MASTER_LIVING = 0.5;
// A craftsman's price counts all of it: with so little over its costs (MIN_MARGIN) a shop that counted half sold at a loss
const livingOf = (shop)=> inGuild(shop) ? MASTER_LIVING : 1;
// the work in each lot that's the master's own: a day of theirs goes into a day's lot
const ownWork = (shop)=> shop.master ? Math.min(shop.produceCost.labor, Math.round(expectedOutput(shop.master, 'labor') ) ) : 0;

// what the lowest price counts for it
const unpaidWork = (shop)=> livingOf(shop) * ownWork(shop) * shop.village.priceOf('labor');

// the work a master keeps back for the shop at the next market, for as many lots as the shop buys inputs for. Nothing while it has plenty
// unsold: then the master may as well work for someone else
function workForShop(pop) {
	let shop = pop.workshop;
	if(!shop || shop.bankrupt || isOverstocked(shop) ) return 0;
	return Math.min(pop.able, INPUT_STOCK_LOTS * ownWork(shop) );
}

// the workshop's turn at the market: it has its master's work first, buys what else it needs, and hands back what it can't use without
// the other inputs
function buyWithMaster(shop, purchaseCosts) {
	let {master} = shop, each = shop.produceCost.labor;
	let work = master && !master.bankrupt ? Math.min(master.forShop, Math.max(0, INPUT_STOCK_LOTS * each - shop.inventory.labor) ) : 0;
	if(work) master.give(shop, 'labor', work);
	doBuy(shop, purchaseCosts);
	if(!work) return;
	let lots = INPUT_STOCK_LOTS;
	for(let input in shop.produceCost)
		if(input != 'labor') lots = Math.min(lots, Math.floor( (shop.stock(input) - shop.reserve(input) ) / shop.produceCost[input]) );
	let unused = Math.min(work, Math.max(0, shop.inventory.labor - Math.max(0, lots) * each) );
	shop.inventory.labor -= unused;
	master.inventory.labor += unused;
	payWage(shop, work - unused);
}

// the going wage for the master's own work, as far as the shop has the money. What's left over still goes home too, see payMaster
function payWage(shop, work) {
	let wage = roundMoney(Math.min(work * shop.village.priceOf('labor'), shop.inventory.money) );
	if(!(wage > 0) ) return;
	shop.give(shop.master, 'money', wage);
	shop.master.earned += wage;
}

// Does the shop pay its master less than wages would? Both are usual earnings, so a bad season doesn't close it, and a new master waits
// until most of theirs come from the shop. A typical worker's are worked out once an upkeep period, for the men at arms' pay (nobles.js)
function earnsTooLittle(pop) {
	if(!inGuild(pop.workshop) ) return false;
	return pop.upkeepsPaid - pop.masterSince >= 1 / EARNINGS_MEMORY && pop.usualEarnings < pop.village.typicalEarnings
		&& pop.village.firmList.some(firm => firm != pop.workshop && firm.type() == pop.workshop.type() && !firm.bankrupt);
}
// the master closes the shop, and takes its money home. Its goods go where any closed firm's do, see liquidate in main.js
function giveUpShop(pop) {
	let shop = pop.workshop;
	shop.give(pop, 'money', shop.inventory.money);
	pop.inventory.money = roundMoney(pop.inventory.money);
	shop.bankrupt = true;
	numBankrupt++;
	shop.master = pop.workshop = null;
}

// What a craftsman's shop keeps: enough to open another (hasMoneyToInvest in pricing.js). At what things usually cost, if that's more: otherwise a cheap season
// empties the shop, and it can't pay when they're dear again
function savedToExpand(shop) {
	let {village} = shop, now = 0, usual = 0;
	for(let input in shop.produceCost) {
		now += shop.produceCost[input] * village.priceOf(input);
		usual += shop.produceCost[input] * village.usualPriceOf(input);
	}
	return EXPAND_SAVINGS * expansionCost(shop) * Math.max(1, now > 0 ? usual / now : 1);
}

// How much a workshop worked in the last year, noted once an upkeep period. Not its profit on the day (the author, 2026-12-31: "the trade profit on the
// day deciding is a problem", and "consistent uptime seems a better measure"): so a price that jumps for a week opens no shop, and a season's rest
// doesn't count much. Days when something it needs wasn't for sale are left out: those aren't for want of customers
const YEAR_OF_UPKEEPS = 21;
const GUILD_BUSY = 0.5; // it has to have worked this share of the year before the family opens another
function noteWork(shop) {
	shop.year.push([shop.lots, shop.shortDays]);
	if(shop.year.length > YEAR_OF_UPKEEPS) shop.year.shift();
	shop.usualLots = shop.year.length < YEAR_OF_UPKEEPS / 2 ? null : shop.year.reduce( (sum, [lots])=> sum + lots, 0) / shop.year.length;
}
// the share of the year's days that it worked
function daysWorked(shop) {
	let days = 0, worked = 0;
	for(let [lots, short] of shop.year) {
		days += UPKEEP_PERIOD - short;
		worked += lots;
	}
	return shop.year.length < YEAR_OF_UPKEEPS / 2 ? 0 : worked / Math.max(1, days);
}
// does the trade have the work for another workshop, and is there room for one?
function hasRoomForAnother(shop) {
	return !shop.village.isAtCap(shop.type() ) && daysWorked(shop) >= GUILD_BUSY && (shop.type() != 'steelsmith' || steelsmithWouldLive(shop.village) );
}

// What a set of steel tools would bring a shop before it's worn out. Most shops have days to spare, and no buyers for more: a set makes the same goods in
// fewer lots, and saves the work and a little material. Only a shop that works over half the days (GUILD_BUSY) also sells more with one, the more so the
// busier it is. Counting more sales for every shop, Riverside's all bought steel that earned them nothing
function steelWorth(shop) {
	let {village} = shop, cost = shop.plainCost, wage = village.priceOf('labor'), sales = 0, materials = 0;
	for(let good in shop.plainGoods)
		sales += expectedOutput(shop, good) * shop.sell[good] * keptFrom(village, good);
	for(let good in cost)
		if(good != 'labor') materials += cost[good] * village.priceOf(good);
	let busy = Math.max(0, (Math.min(1, shop.usualLots / UPKEEP_PERIOD) - GUILD_BUSY) / (1 - GUILD_BUSY) );
	let extra = Math.max(0, STEEL_MORE * sales - STEEL_USES * materials), saved = (STEEL_MORE * cost.labor * wage + (STEEL_MORE - STEEL_USES) * materials) / (1 + STEEL_MORE);
	return shop.usualLots * STEEL_LASTS * (busy * extra + (1 - busy) * saved);
}
// what it's offered for, and not the last price paid: steel is seldom bought, so that can be from long ago. Judged by that, shops went without for years while
// the steelsmith had come down to a third of it and sat on full shelves
function steelPrice(village) {
	let asked = village.firms().filter(firm => firm.type() == 'steelsmith' && firm.inventory.steel >= 1).map(firm => firm.sell.steel);
	return asked.length ? Math.min(...asked) : village.priceOf('steel');
}
function wantsSteel(shop, price = steelPrice(shop.village) ) {
	if(!STEEL_SHOPS[shop.type()] || !shop.plainCost || shop.usualLots === null || (shop.hasSteel && shop.inventory.steel > STEEL_SET - 1) ) return false;
	return price > 0 && steelWorth(shop) >= STEEL_PAYS * STEEL_SET * price;
}

// What a master's family does with its money (the author, 2026-12-31: "a craftsman and artisan have four modes"):
//   getting by: it has nothing to spare
//   investing: it saves for steel tools, as the shop has the work for them
//   expanding: the trade has the work for one more shop (hasRoomForAnother), and steel tools aren't worth it or it has them
//   arming: it has savings, but the shop has too little work for either. So it sets up a son as a man at arms
function modeOf(pop) {
	let {workshop, village} = pop;
	if(pop.inventory.money - pop.rainyDay() < village.costOf(SOLDIER_KIT) ) return 'getting by';
	if(village.count('steelsmith') > 0 && !workshop.hasSteel && wantsSteel(workshop) ) return 'investing';
	return hasRoomForAnother(workshop) ? 'expanding' : 'arming';
}

// What it has beyond all of that it lives in style on, like a noble (the author, 2027-01-01: "increase luxury consumption for craftsmen and artisans as they make more and dont
// have anything to spend on"). Every upkeep period it spends LUXURY_SHARE of its money beyond what it keeps for hard times, a child, the child's shop and a set of arms on
// finery: clothes, shoes, ale and books in the ratio nobles like (MIXES in needs.js), used up right away. Before, that money piled up, and artisans came to hold a third or more
// of all a town had. See notes/family-luxuries.md
const LUXURY_SHARE = 0.01; // about a fifth in a year
const putBy = (pop)=> pop.rainyDay() + expansionCost(pop) + expansionCost(pop.workshop) + pop.village.costOf(SOLDIER_KIT);
function buyFinery(pop, purchaseCosts) {
	let keep = putBy(pop), spend = LUXURY_SHARE * (pop.inventory.money - keep) * TRADE_INTERVAL / UPKEEP_PERIOD;
	if(!(spend > 0) ) return;
	let {likes} = pop.village, mix = MIXES.finery, offers = Object.keys(mix).map(good => ({good, part: mix[good] * (likes[good] || 1), offer: bestOffer(purchaseCosts, good)}) ).filter(({offer})=> offer);
	let parts = offers.reduce( (sum, {part})=> sum + part, 0);
	pop.moneyToSave = keep;
	for(let {good, part, offer} of offers) {
		// a day's money is seldom enough for a whole book, so what it's due is carried over. Not without end, when there's none to buy
		let due = Math.min(FINERY_DUE, (pop.fineryDue[good] || 0) + spend * part / parts / offer.seller[PRICE]), had = pop.inventory[good];
		if(due >= 1) buyFromSellers(pop, purchaseCosts, good, Math.floor(due) );
		let bought = pop.inventory[good] - had;
		pop.inventory[good] = had;
		pop.fineryDue[good] = due - bought;
		pop.fineryBought += bought * NEEDS.finery[good];
	}
	pop.moneyToSave = 0;
}
const FINERY_DUE = 50; // of each good

// can the family of a shop's owner grow? Only once it's wealthy: with the price of a new household and a workshop over, and an artisan's with arms too.
// When the child can't have a workshop but a noble has a place, a new set of arms is enough: the child takes the family's
function isWealthyMaster(pop) {
	let {workshop, village} = pop, guild = inGuild(workshop), armed = pop.hasAll(SOLDIER_KIT);
	if(guild && (!armed || modeOf(pop) == 'investing') ) return false;
	let spare = pop.inventory.money - pop.rainyDay() - expansionCost(pop);
	if(spare >= expansionCost(workshop) ) return true;
	return armed && spare >= village.costOf(SOLDIER_KIT) && !(guild && hasRoomForAnother(workshop) ) && !!nobleWithPlace(village);
}

// the master's family has grown: the new household opens a workshop of its own, if the trade pays and there's room
// for one. Its parents pay what it starts with. Did it?
function foundWorkshop(parent, child) {
	let workshop = parent.workshop, money = startupMoney(workshop);
	if(!hasRoomForAnother(workshop) || !parent.has('money', money) ) return false;
	let shop = newFirm(workshop.type(), workshop.village);
	Object.assign(shop.sell, workshop.sell); // at the parent's prices
	shop.parent = workshop;
	parent.give(shop, 'money', money);
	appoint(child, shop);
	return true;
}
// or it takes up its family's arms, if it has any, and serves a noble. When none has a place, it works for wages and keeps the arms, and joins later like any
// household that owns a set (sizeArmy in nobles.js). That's for most of a year: then a piece wears out, and few can afford another
function sendToServe(parent, child) {
	if(!parent.hasAll(SOLDIER_KIT) ) return;
	for(let good in SOLDIER_KIT)
		parent.give(child, good, SOLDIER_KIT[good]);
	let noble = nobleWithPlace(parent.village);
	if(noble) noble.recruit(child);
}
