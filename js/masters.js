// Masters: an artisan's workshop belongs to a household, its master, the way a man at arms belongs to a noble (nobles.js).
// The master's household works in the shop first, for nothing (the author, 2026-12-28). The shop hires what more it needs, and the
// household hires out the time that's left, like any other.
// Whatever the workshop doesn't need to keep running goes home to the master's family, so artisans are really richer:
// they buy books and arms, and save.
// A workshop doesn't open new ones on its own. A new one opens when a master's family grows: the son or daughter sets up
// their own shop, if the trade is doing well. And a master's family only grows once it's truly wealthy: its savings, the
// cost of a new workshop, and a full set of arms, the mark of a family that has made it.
// Masters sell for at least a quarter more than their inputs cost, a living set by their guild (GUILD_MARGIN, pricing.js).
// A master may serve the noble as a man at arms, if it pays better than the shop does. Then, or when a master dies, the
// workshop goes to the richest household that's free to take it on: a relatively well off family, an heir or an apprentice.
// A master who earns less than a typical worker gives the shop up and works for wages (the author, 2026-12-28), unless it's the last
// of its trade in the village. Before, a shop closed only when it couldn't pay its upkeep, so too many of them shared too few buyers.

const MASTER_TRADES = ['tailor', 'cobbler', 'bookmaker', 'armorer', 'brewer', 'steelsmith'];

const hasMaster = (firm)=> MASTER_TRADES.includes(firm.type() );

function appoint(pop, workshop) {
	pop.workshop = workshop;
	pop.masterSince = pop.upkeepsPaid;
	workshop.master = pop;
}

// the richest household that isn't serving the noble and has no workshop of its own. At the start they're all the same
function findMaster(workshop) {
	let free = workshop.village.firms().filter(firm => firm.type() == 'pop' && !firm.bankrupt && !firm.isSoldier && !firm.workshop);
	if(free.length == 0) return;
	free.sort( (a, b)=> b.inventory.money - a.inventory.money);
	appoint(free[0], workshop);
}

// after each trading round: the workshop keeps enough to buy its inputs for a while (what a new one starts with),
// and the rest goes home
function payMaster(workshop) {
	if(!workshop.master || workshop.master.bankrupt)
		findMaster(workshop);
	if(!workshop.master || workshop.lastLotCost === null) return; // it doesn't know yet what it needs to keep
	let surplus = roundMoney(workshop.inventory.money - startupMoney(workshop) );
	if(surplus > 0) {
		workshop.give(workshop.master, 'money', surplus);
		workshop.master.earned += surplus; // what the shop pays its master, so it can weigh up serving the noble
	}
}

// Their own work costs the shop nothing, but the guild's lowest price counts this share of the going wage for it. With none of it, shops
// undercut each other until they couldn't pay for tools, and closed nearly all at once. With all of it, twice as many shops
// opened and half stood idle. See notes/artisan-rules.md
const MASTER_LIVING = 0.5;
// the work in each lot that's the master's own: a day of theirs goes into a day's lot
const ownWork = (shop)=> shop.master ? Math.min(shop.produceCost.labor, Math.round(expectedOutput(shop.master, 'labor') ) ) : 0;

// what the lowest price counts for it, though nobody is paid
const unpaidWork = (shop)=> MASTER_LIVING * ownWork(shop) * shop.village.priceOf('labor');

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
}

// Does the shop pay its master less than wages would? Both are usual earnings, so a bad season doesn't close it, and a new master waits
// until most of theirs come from the shop. A typical worker's are worked out once an upkeep period, for the men at arms' pay (nobles.js)
function earnsTooLittle(pop) {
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

// will a master leave the shop to serve the noble? For the right price: a living, past the gear it wears out, that's
// better than what the shop pays
function leavesShopFor(pop, pay) {
	return (pop.usualEarnings || 0) < pay - pop.village.costOf(SOLDIER_UPKEEP);
}

// the master leaves to serve, and the shop finds a new master
function leaveShop(pop) {
	let workshop = pop.workshop;
	pop.workshop = null;
	workshop.master = null;
	findMaster(workshop);
}

// can the master's family grow? Only once it's truly wealthy
function isWealthyMaster(pop) {
	return pop.hasAll(SOLDIER_KIT)
		&& pop.inventory.money - pop.rainyDay() >= expansionCost(pop) + expansionCost(pop.workshop);
}

// the master's family has grown: the new household opens a workshop of its own, if the trade pays and there's room
// for one. Its parents pay what it starts with. Otherwise it's an ordinary household
function foundWorkshop(parent, child) {
	let workshop = parent.workshop, money = startupMoney(workshop);
	if(workshop.village.isAtCap(workshop.type() ) || !isProfitable(workshop, workshop.lotCost, marginOf(workshop) )
		|| !parent.has('money', money) ) return;
	let shop = newFirm(workshop.type(), workshop.village);
	Object.assign(shop.sell, workshop.sell); // at the parent's prices
	shop.parent = workshop;
	parent.give(shop, 'money', money);
	appoint(child, shop);
}
