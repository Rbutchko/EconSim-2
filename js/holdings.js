// A player's holding: the warehouses they own in a village, and the money kept there for them (the author's design, 2026-12-24).
// The first steps of running firms of their own. Still to come: the firms, and the lines that carry goods between them and the warehouses.
// No DOM in here, so it also runs in Node (tools/holdings.js); the page is in holdings-ui.js.
//
// A warehouse is small on purpose: buying and selling through one mustn't beat making things. It holds one good at a time, like a cart,
// and trades by itself on market days, also while the player is away. The player sets the most it pays and the least it takes, on the
// Market tab. All of a holding's warehouses spend from the holding's money and put what they earn back in it. When that runs out, they
// stop buying: nobody goes into debt, and what the player travels with is never touched.

const WAREHOUSE_SIZE = 50;     // what one holds, in weight. A cart holds 200 (CART_SIZE in player.js)
const WAREHOUSES_AT_START = 4;
const BOARD_ROWS = 5;          // the board on the Holdings tab, in boxes down. How many across goes by the screen, see fitBoard
const BOARD_PLACES = 24;       // at least, so a narrow one gets more rows
const boardOf = (cols)=> ({cols, rows: Math.max(BOARD_ROWS, Math.ceil(BOARD_PLACES / cols) )});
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
		this.board = boardOf(8);
		this.boxes().forEach( (box, i)=> this.moveBox(box, i, 0) ); // side by side, along the top
		village.holdings.push(this);
	}
	// ---- the board ----
	// Everything on it: only the warehouses so far. Where a box is, at: {col, row}, is just for the player to see, so it can be moved from anywhere
	boxes() {
		return this.warehouses;
	}
	// The free place nearest to this one, which can be between two, so no box ever covers another. mover: the box it's for, whose own
	// place is free too. Between two as near, the one in the same row
	freePlace(col, row, mover) {
		let best = null, least = Infinity;
		for(let r = 0; r < this.board.rows; r++)
			for(let c = 0; c < this.board.cols; c++) {
				let far = (c - col) ** 2 + (r - row) ** 2 * 1.01;
				if(far >= least || this.boxes().some(box => box != mover && box.at && box.at.col == c && box.at.row == r) ) continue;
				best = {col: c, row: r};
				least = far;
			}
		return best;
	}
	// home: where the player put it, for when the board gets smaller and then bigger again
	moveBox(box, col, row) {
		box.at = box.home = this.freePlace(col, row, box) || box.at;
	}
	// The whole board is always in view, so it has as many places across as the screen has room for. The boxes that are off it now
	// go to the nearest free place, and back home once there's room
	fitBoard(cols) {
		if(cols == this.board.cols) return;
		this.board = boardOf(cols);
		let boxes = this.boxes(), fits = (box)=> box.home.col < cols && box.home.row < this.board.rows;
		for(let box of boxes) box.at = null;
		for(let box of boxes.filter(fits).concat(boxes.filter(box => !fits(box) ) ) )
			box.at = this.freePlace(box.home.col, box.home.row, box);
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
		this.at = this.home = null; // its place on the board, see moveBox
		this.good = null;      // what it holds, or what its orders are for. null: it's free for any good
		this.cost = 0;         // what's been paid for what's in it
		this.from = holding.village; // where that was bought, for the trip reports. Goods brought in by hand may be from elsewhere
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
	// all of them, so an empty one is free for another good
	callOff() {
		if(!this.holding.isHere() ) return;
		this.orders = {};
		this.repeat = false;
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
		if(side == 'buy') {
			this.cost += money;
			this.from = this.village; // if they're from several places, the last one, as in the carts
		}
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

// ---- moving goods by hand (the author, 2026-12-24) ----
// On the Character tab, goods can be dragged between what the player has on them, their carts and their warehouses, anywhere they fit, while
// they're where the warehouses are. What was paid for them goes along. Without a holding here, things can only
// go between the places on them and the horses' feed, and from those onto an empty cart (putOnCart in player.js).
// A place is {slot}, {cart} or {warehouse}, each by its number, or {feed: true}, the horses' wheat: a slot like any other, but only for wheat
const canMoveGoods = (player)=> !!player.village && !!holdingIn(player, player.village);
const warehouseAt = (player, place)=> holdingIn(player, player.village).warehouses[place.warehouse];
const samePlace = (a, b)=> a.slot === b.slot && a.cart === b.cart && a.warehouse === b.warehouse && a.feed === b.feed;
// is a trade going on for this cart? Then its goods stay where they are until that's done or called off
const cartTrading = (player, i)=> Object.values(player.orders).some(order => (order.carts || []).includes(i) );

// what's there to pick up: {good, amount, cost, from}, or null
function goodsAt(player, place) {
	if(place.slot !== undefined) return player.own[place.slot] && Object.assign({}, player.own[place.slot]);
	if(place.feed) return player.feed > 0 ? {good: 'wheat', amount: player.feed, cost: player.feedCost, from: player.feedFrom} : null;
	if(!canMoveGoods(player) ) return null;
	if(place.warehouse !== undefined) {
		let warehouse = warehouseAt(player, place), {good, cost, from} = warehouse;
		return warehouse.amount() > 0 ? {good, amount: warehouse.amount(), cost, from} : null;
	}
	let {good, amount} = player.carts[place.cart], cargo = player.cargo[good];
	amount = Math.floor(amount);
	return amount > 0 ? {good, amount, cost: cargo ? cargo.cost * amount / cargo.amount : 0, from: cargo ? cargo.from : player.village} : null;
}
function roomAt(player, place, good) {
	if(place.slot !== undefined) return player.slotRoom(place.slot, good);
	if(place.feed) return good == 'wheat' ? player.feedRoom() : 0;
	if(place.cart !== undefined) return player.cartRoom(place.cart, good);
	let warehouse = warehouseAt(player, place);
	return warehouse.good && warehouse.good != good ? 0 : warehouse.room(good);
}
// why goods can't go from one place to another, or nothing: 'none' (nothing to move), 'trading' (a cart that's in the middle of a trade),
// 'closed' (no market would take it from them yet), 'set' (the warehouse is empty, but has orders for another good: see callOff), 'room'
function whyNotMove(player, from, to) {
	let goods = goodsAt(player, from);
	if(!goods || samePlace(from, to) ) return 'none';
	if(from.slot !== undefined && to.slot !== undefined) return player.canMoveOwn(from.slot, to.slot) ? '' : 'room';
	if(to.cart !== undefined && !isOpen(player, 'goods', goods.good) ) return 'closed';
	if(!canMoveGoods(player) && to.cart !== undefined) return player.cartOpen(to.cart) ? '' : 'room';
	if([from, to].some(place => place.cart !== undefined && cartTrading(player, place.cart) ) ) return 'trading';
	if(to.warehouse !== undefined && !warehouseAt(player, to).amount() && warehouseAt(player, to).whyNot(goods.good) == 'set') return 'set';
	return roomAt(player, to, goods.good) > 0 ? '' : 'room';
}
// as much as fits. Returns how much went
function moveGoods(player, from, to) {
	if(whyNotMove(player, from, to) ) return 0;
	let {good, amount, cost, from: bought} = goodsAt(player, from);
	if(from.slot !== undefined && to.slot !== undefined) {
		player.moveOwn(from.slot, to.slot); // or the two change places
		let left = player.own[from.slot];
		return left && left.good == good ? amount - left.amount : amount;
	}
	if(!canMoveGoods(player) && from.slot !== undefined && to.cart !== undefined) return player.putOnCart(from.slot, to.cart) ? amount : 0;
	let moved = Math.min(amount, roomAt(player, to, good) ), paid = cost * moved / amount;
	if(from.cart !== undefined && to.cart !== undefined) { // still the same cargo, in another cart
		player.carts[from.cart].amount -= moved;
		Object.assign(player.carts[to.cart], {good, amount: player.carts[to.cart].amount + moved});
		player.settleCarts();
		return moved;
	}
	// out of the one
	if(from.slot !== undefined) {
		let thing = player.own[from.slot];
		Object.assign(thing, {amount: thing.amount - moved, cost: thing.cost - paid});
		if(thing.amount <= 0) player.own[from.slot] = null;
	}
	else if(from.feed) player.useFeed(moved);
	else if(from.cart !== undefined) {
		player.carts[from.cart].amount -= moved;
		useCargo(player, good, moved);
	}
	else {
		let warehouse = warehouseAt(player, from);
		warehouse.inventory[good] -= moved;
		warehouse.cost -= paid;
		warehouse.settle();
	}
	// and into the other
	if(to.slot !== undefined) {
		player.takeAlong(good, moved, paid, [to.slot]);
		player.own[to.slot].from = bought;
	}
	else if(to.feed) player.addFeed(moved, paid, bought);
	else if(to.cart !== undefined) player.loadCart(to.cart, {good, amount: moved, cost: paid, from: bought});
	else {
		let warehouse = warehouseAt(player, to);
		warehouse.good = good;
		warehouse.inventory[good] += moved;
		warehouse.cost += paid;
		warehouse.from = bought;
		warehouse.settle();
	}
	player.settleCarts();
	return moved;
}

// for now only the button for testing opens one, in Riverside (the author, 2026-12-24). Later the story does
function openHolding(player, village=villages[0]) {
	if(holdingIn(player, village) ) return;
	player.holdings.push(new Holding(player, village) );
	if(player.open) openUp(player, {tabs: ['holdings', 'character']}); // the Character tab is where goods go in and out by hand. Without the story it's all open
}
