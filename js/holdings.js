// A player's holding: the warehouses they own in a village, and the money kept there for them (the author's design, 2026-12-24).
// The first step of running firms of their own. Still to come: warehouses on the Character tab, a board to lay it all out on, and the firms.
// No DOM in here, so it also runs in Node (tools/holdings.js); the page is in holdings-ui.js.
//
// A warehouse is small on purpose: buying and selling through one mustn't beat making things. It holds one good at a time, like a cart,
// and trades by itself on market days, also while the player is away. The player sets the most it pays and the least it takes, on the
// Market tab. All of a holding's warehouses spend from the holding's money and put what they earn back in it. When that runs out, they
// stop buying: nobody goes into debt, and what the player travels with is never touched.

const WAREHOUSE_SIZE = 50;     // what one holds, in weight. A cart holds 200 (CART_SIZE in player.js)
const WAREHOUSES_AT_START = 4;
const HOLDING_LOG = 60;        // how many of its latest trades a holding remembers

class Holding {
	constructor(owner, village, warehouses=WAREHOUSES_AT_START) {
		this.owner = owner;
		this.village = village;
		this.money = 0;
		this.earned = 0;       // what its warehouses' sales have made so far, over what the goods cost
		this.log = [];         // latest first: {tick, warehouse (its number), side, good, amount, money}
		this.warehouses = [];
		for(let i = 1; i <= warehouses; i++)
			this.warehouses.push(new Warehouse(this, i) );
		village.holdings.push(this);
	}
	isHere() { // is the player here? They have to be, to put money in, take it out, or change an order
		return this.owner.village == this.village;
	}
	// from what the player has on them, as much as they have. Returns how much
	putIn(amount) {
		return this.moveMoney(Math.min(amount, this.owner.inventory.money) );
	}
	takeOut(amount) {
		return -this.moveMoney(-Math.min(amount, this.money) );
	}
	moveMoney(amount) {
		if(!this.isHere() || !amount) return 0;
		this.owner.inventory.money = roundMoney(this.owner.inventory.money - amount);
		this.money = roundMoney(this.money + amount);
		return amount;
	}
	// the ones with something to do on a market day
	traders() {
		return this.warehouses.filter(warehouse => warehouse.hasOrders() );
	}
	afterMarket() {
		for(let warehouse of this.warehouses)
			warehouse.afterMarket();
	}
	// a warehouse that buys a little on every market day is one line in the log, not many
	note(warehouse, side, good, amount, money) {
		let last = this.log.find(entry => entry.warehouse == warehouse.number);
		if(last && last.side == side && last.good == good && ticks - last.tick <= TRADE_INTERVAL)
			Object.assign(last, {tick: ticks, amount: last.amount + amount, money: last.money + money});
		else
			this.log.unshift({tick: ticks, warehouse: warehouse.number, side, good, amount, money});
		this.log.sort( (a, b)=> b.tick - a.tick);
		this.log.length = Math.min(this.log.length, HOLDING_LOG);
	}
}

// A buyer and a seller like any firm, but one that makes nothing and has no upkeep. It isn't one of the village's firms (newFirm in main.js)
class Warehouse extends Firm {
	constructor(holding, number) {
		super({});
		this.holding = holding;
		this.owner = holding.owner; // so it never trades with them, see buyFromOthers in buy.js
		this.village = holding.village;
		this.number = number;
		this.good = null;      // what it holds, or what its orders are for. null: it's free for any good
		this.cost = 0;         // what's been paid for what's in it
		this.orders = {};      // 'buy' and 'sell' -> {price, amount, money}: the most to pay or the least to take, and what it's done so far
		this.repeat = false;   // go on with the orders for good, instead of filling up once and selling out once?
		this.sell = {};        // for the market: good -> price
		// its money is the holding's
		Object.defineProperty(this.inventory, 'money', {get: ()=> holding.money, set: (money)=> holding.money = money, enumerable: true});
	}
	name() {
		return 'Warehouse ' + this.number;
	}
	amount() {
		return this.good ? this.inventory[this.good] : 0;
	}
	// how much of a good fits in an empty one
	size(good=this.good) {
		return Math.floor(WAREHOUSE_SIZE / weightOf(good) );
	}
	room(good=this.good) {
		return this.good && this.good != good && this.amount() > 0 ? 0 : Math.max(0, this.size(good) - (this.good == good ? this.amount() : 0) );
	}
	hasOrders() {
		return !!(this.orders.buy || this.orders.sell);
	}

	// ---- orders ----
	// why an order can't be set, or nothing: 'holds' (another good), 'set' (for another good), 'prices' (it would sell for no more than it pays)
	whyNot(good, side, price) {
		if(this.good && this.good != good) return this.amount() > 0 ? 'holds' : 'set';
		let other = this.orders[side == 'buy' ? 'sell' : 'buy'];
		if(other && (side == 'buy' ? price >= other.price : price <= other.price) ) return 'prices';
		return '';
	}
	setOrder(good, side, price) {
		if(!this.holding.isHere() || !(price > 0) || CANT_CARRY.includes(good) || !isOpen(this.owner, 'goods', good) || this.whyNot(good, side, price) ) return false;
		this.good = good;
		this.orders[side] = {price, amount: 0, money: 0};
		this.settle();
		return true;
	}
	clearOrder(side) {
		if(!this.holding.isHere() ) return;
		delete this.orders[side];
		this.settle();
	}
	setRepeat(repeat) {
		if(this.holding.isHere() ) this.repeat = repeat;
	}
	settle() {
		this.sell = this.orders.sell ? {[this.good]: this.orders.sell.price} : {};
		if(this.amount() > 0) return;
		this.cost = 0;
		if(!this.hasOrders() ) this.good = null;
	}

	// ---- a market day (trade.js) ----
	forSale(good) {
		return this.orders.sell && good == this.good ? this.amount() : 0;
	}
	buy(purchaseCosts) {
		let order = this.orders.buy;
		if(!order || this.room() == 0) return;
		let had = this.amount(), money = this.holding.money;
		buyFromOthers(this, purchaseCosts, this.good, this.room(), order.price);
		this.traded('buy', this.amount() - had, money - this.holding.money);
	}
	afterMarket() {
		let sold = this.sold[this.good] || 0;
		this.sold = {}; // counted
		if(sold > 0) this.traded('sell', sold, sold * this.orders.sell.price);
		if(!this.repeat) {
			// one round: it buys until it's full, and sells until it's empty. With both, it doesn't stop selling before it's been full
			let {buy, sell} = this.orders;
			if(buy && buy.amount > 0 && this.room() == 0) this.finish('buy');
			if(sell && sell.amount > 0 && this.amount() == 0 && (!buy || sell.amount >= this.size() ) ) this.finish('sell');
		}
		this.settle();
	}
	traded(side, amount, money) {
		if(amount <= 0) return;
		let order = this.orders[side];
		order.amount += amount;
		order.money += money;
		if(side == 'buy')
			this.cost += money;
		else {
			let had = this.amount() + amount, cost = this.cost * amount / had; // its share of what's been paid for all of it
			this.cost -= cost;
			this.holding.earned += money - cost;
		}
		this.holding.note(this, side, this.good, amount, money);
	}
	finish(side) {
		let {amount, money} = this.orders[side];
		delete this.orders[side];
		if(this.holding.isHere() && amount > 0) // while they're away it's only in the holding's log
			this.owner.finished.push({side, good: this.good, amount, money, warehouse: this.name()});
	}
}

const holdingIn = (player, village)=> player.holdings.find(holding => holding.village == village) || null;

// for now only the button for testing opens one, in Riverside (the author, 2026-12-24). Later the story does
function openHolding(player, village=villages[0]) {
	if(holdingIn(player, village) ) return;
	player.holdings.push(new Holding(player, village) );
	if(player.open) openUp(player, {tabs: ['holdings']}); // without the story it's all open
}
