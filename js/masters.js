// Masters: an artisan's workshop belongs to a household, its master, the way a man at arms belongs to a noble (nobles.js).
// The workshop still hires labor for the work, and the master's household works in the shop instead of for wages.
// Whatever the workshop doesn't need to keep running goes home to the master's family, so artisans are really richer:
// they buy books and arms, and save.
// A workshop doesn't open new ones on its own. A new one opens when a master's family grows: the son or daughter sets up
// their own shop, if the trade is doing well. And a master's family only grows once it's truly wealthy: its savings, the
// cost of a new workshop, and a full set of arms, the mark of a family that has made it.
// Masters sell for at least a quarter more than their inputs cost, a living set by their guild (GUILD_MARGIN, pricing.js).
// A master may serve the noble as a man at arms, if it pays better than the shop does. Then, or when a master dies, the
// workshop goes to the richest household that's free to take it on: a relatively well off family, an heir or an apprentice.

const MASTER_TRADES = ['tailor', 'cobbler', 'bookmaker', 'armorer'];

const hasMaster = (firm)=> MASTER_TRADES.includes(firm.type() );

function appoint(pop, workshop) {
	pop.workshop = workshop;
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
