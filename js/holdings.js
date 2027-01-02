// A player's holding: the firms and warehouses they own in a village, the lines that carry goods between those, and the money kept
// there for them (the author's design, 2026-12-24). Any trade that isn't a mine, a refinery, a mint or an armorer (OWN_TRADES). The third letter
// opens two warehouses, so players learn trading with those well before they have firms (the author, 2026-12-25). The first firm is Jones's farm, which
// they run while he's away, after the eighth letter (the author, 2026-12-26).
// No DOM in here, so it also runs in Node (tools/holdings.js); the page is in holdings-ui.js.
//
// A warehouse is small on purpose: buying and selling through one mustn't beat making things. It holds one good at a time, like a cart,
// and trades by itself on market days, also while the player is away. It either buys or sells, never both (the author,
// 2026-12-24). The player sets the most it pays or the least it takes, or the time of year for it, on the Market tab. All of a holding's warehouses spend from the holding's money and put what they earn back in it. When that runs out, they
// stop buying: nobody goes into debt, and what the player travels with is never touched.
//
// Every tick the lines carry goods, and then the firms work. On a market day the warehouses trade and the firms hire.

const WAREHOUSE_SIZE = 50;     // what one holds, in weight. A cart holds 200 (CART_SIZE in player.js)
const WAREHOUSE_HANDS = 2;     // labor: the workers it takes to carry a full one's goods in from the market (the author, 2026-12-24: warehouses use
                               // labor as well). Whoever buys from it carries those off: with workers for that too, a farm's chain lost
                               // more by it than warehouses that only trade, and making things has to be worth more than trading them
const HANDS_CARRY = WAREHOUSE_SIZE / WAREHOUSE_HANDS; // weight, for one of them
const WAREHOUSES_AT_START = 4;
const BOARD_ROWS = 5;          // the board on the Holdings tab, in boxes down. How many across goes by the screen, see fitBoard
const BOARD_PLACES = 24;       // at least, so a narrow one gets more rows
const BOARD_ROOM = 8;          // and this many more places than there are boxes, so they can still be moved around
const boardOf = (cols, boxes=0)=> ({cols, rows: Math.max(BOARD_ROWS, Math.ceil(Math.max(BOARD_PLACES, boxes + BOARD_ROOM) / cols) )});
const ORDER_LASTS = SEASON_LENGTH / 3; // ticks: how long an order for a time goes on at most, once it has come. As long as "early spring"
const LINE_TICKS = 5;          // how long goods are on the way along a line, however long it is (the author, 2026-12-24)
const HOLDING_LOG = 60;        // how many of its latest trades a holding remembers
const PRIORITIES = ['low', 'medium', 'high']; // a box's priority is its place in here
const PRIORITY_AT_START = 1;

// ---- the rent (the author, 2026-12-25) ----
// The land is the Howards'. The first years are free, and then the player pays for some years at a time, up front, so a holding can lose money:
// without rent it never does, since its boxes only work when their prices allow it. Once the rent runs out everything stands still until
// it's paid again. Nothing is taken away
const FREE_YEARS = 3;
const RENT_YEARS = 5;
const RENT_OPENS = YEAR_LENGTH; // ticks before it runs out that the next years can be paid, and no sooner: it goes by what's on the land then
// money, for all of those years: by how much land each takes. About half of what a farm or a ranch earns, and little for a workshop
const RENTS = {warehouse: 20 * SILVER, farm: 2.5 * GOLD, ranch: 6 * GOLD, hunter: 5 * GOLD};
const RENT_WORKSHOP = 40 * SILVER;
const rentOf = (type)=> RENTS[type] || RENT_WORKSHOP;
const paysRent = (box)=> !box.lent; // not on land that's someone else's

// ---- a firm that's lent (the author, 2026-12-26) ----
// Jones lets the player run his farm for a small price while he visits his family (lends in people.js). It's like any firm of theirs, but it takes
// none of their land, and it goes back to him when he's home. What time there is always shows, and they hear of it a season before
const LENT_FOR = YEAR_LENGTH;
const LENT_WARNS = SEASON_LENGTH;

class Holding {
	constructor(owner, village, warehouses=WAREHOUSES_AT_START) {
		this.owner = owner;
		this.village = village;
		this.money = 0;
		this.earned = 0;       // what its warehouses' sales have made so far, over what the goods cost
		this.log = [];         // latest first: {tick, who (a box's name), side, good, amount, money}
		this.firms = [];
		this.lines = [];       // {from, to (boxes), good, carried (so far), moving, ending}. moving: what's on the way, the first to arrive
		                       // first: {amount, cost, from (where it was bought), at (the tick it arrives)}. ending: removed, once those are there
		this.hiring = new Hiring(this);
		this.paidTo = ticks + FREE_YEARS * YEAR_LENGTH; // the tick the land is theirs to use until
		this.rentPaid = 0;     // in all. 0: these are still the free years
		this.setUps = {};      // good -> the tick a warehouse first sold what another had bought and sent it, see tradeSetUp
		this.warehouses = [];
		for(let i = 1; i <= warehouses; i++)
			this.warehouses.push(new Warehouse(this, i) );
		this.board = boardOf(8);
		this.boxes().forEach( (box, i)=> this.moveBox(box, i, 0) ); // side by side, along the top
		village.holdings.push(this);
	}
	// ---- the board ----
	// Everything on it, the warehouses first. Where a box is, at: {col, row}, is just for the player to see, so it can be moved from anywhere
	boxes() {
		return this.warehouses.concat(this.firms);
	}
	// without a place, it goes under the warehouses, with room around it for its lines. Its goods are open to them from now on
	addFirm(type, col, row) {
		let across = Math.floor(this.board.cols / 2), {length} = this.firms;
		if(col === undefined) [col, row] = [1 + 2 * (length % across), 2 + 2 * ( (length % across + Math.floor(length / across) ) % 2)]; // one up and one down, so a line past the next one shows
		let firm = newOwnFirm(this, type);
		this.board = boardOf(this.board.cols, this.boxes().length + 1);
		if(this.owner.open) openUp(this.owner, {goods: firm.inputs().concat(firm.products() )}); // without the story it's all open
		this.firms.push(firm);
		this.moveBox(firm, col, row);
		return firm;
	}
	addWarehouse() {
		let {length} = this.warehouses, warehouse = new Warehouse(this, length + 1);
		this.board = boardOf(this.board.cols, this.boxes().length + 1);
		this.warehouses.push(warehouse);
		this.moveBox(warehouse, length % this.board.cols, 0);
		return warehouse;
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
		this.board = boardOf(cols, this.boxes().length);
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
	// ---- the rent ----
	// for the next years, with what's there now
	rent() {
		return this.boxes().filter(paysRent).reduce( (sum, box)=> sum + rentOf(box instanceof Warehouse ? 'warehouse' : box.type() ), 0);
	}
	ranOut() {
		return ticks >= this.paidTo;
	}
	rentOpen() {
		return ticks >= this.paidTo - RENT_OPENS;
	}
	// what's missing to pay it, with the holding's money and what the player has on them
	rentShort() {
		return Math.max(0, roundMoney(this.rent() - this.money - this.owner.inventory.money) );
	}
	// The player's own money goes first, since the holding needs some of its own to go on with. Returns whether it's paid now
	payRent() {
		let rent = this.rent();
		if(!this.isHere() || !this.rentOpen() || this.rentShort() > 0) return false;
		this.putIn(rent);
		this.money = roundMoney(this.money - rent);
		this.rentPaid += rent;
		this.paidTo = Math.max(this.paidTo, ticks) + RENT_YEARS * YEAR_LENGTH;
		return true;
	}
	// the player hears of it a year before, and when it's over
	tellRent() {
		let over = ticks == this.paidTo;
		if(!over && ticks != this.paidTo - RENT_OPENS) return;
		this.owner.finished.push({holdings: true, note: '<i class="fas fa-home"></i> ' + (over ? 'The time on your land in ' + this.village.name + ' has run out. Your holding stands still until you pay the rent. (WIP)'
			: 'A year is left on your land in ' + this.village.name + '. You can pay the rent for the next ' + RENT_YEARS + ' years now. (WIP)')});
		if(this.owner.newTabs && !this.owner.newTabs.includes('holdings') ) this.owner.newTabs.push('holdings');
	}
	// ---- a firm that's lent ----
	lendFirm(type, name) {
		let firm = this.addFirm(type);
		firm.lent = {by: name, until: ticks + LENT_FOR};
		return firm;
	}
	tellLent() {
		for(let firm of this.firms.filter(firm => firm.lent) ) {
			let {by, until} = firm.lent, note = '';
			if(ticks == until - LENT_WARNS) note = by + ' is back in ' + LENT_WARNS + ' ticks. Until then, you can still run ' + firm.name() + '. (WIP)';
			if(ticks >= until) {
				let {kept, sold} = this.giveBack(firm);
				note = by + ' is back, and runs the ' + firm.type() + ' again. Thank you for looking after it.' + (kept.length ? ' Your ' + kept.join(' and ') + ' went back to your warehouses.' : '') +
					(sold.length ? ' ' + by + ' bought the ' + sold.join(' and ') + ' you had left there.' : '') + ' (WIP)';
			}
			if(!note) continue;
			this.owner.finished.push({holdings: true, note: '<i class="fas fa-home"></i> ' + note});
			if(this.owner.newTabs && !this.owner.newTabs.includes('holdings') ) this.owner.newTabs.push('holdings');
		}
	}
	// It leaves the board, with its lines. What it made and has sent already arrives now, as there's room kept for it. The rest that's still the
	// player's goes to their warehouses, as far as those have room for it. The village's richest farm (its owner's others) buys what's left then,
	// at today's price, as far as it can pay. Returns the goods of both: {kept, sold}
	giveBack(firm) {
		let left = {}, kept = [], sold = [], add = (good, amount, cost)=> { left[good] = {amount: (left[good] || {amount: 0}).amount + amount, cost: (left[good] || {cost: 0}).cost + cost}; };
		this.firms = this.firms.filter(other => other != firm);
		for(let line of this.lines.filter(line => line.from == firm || line.to == firm) ) {
			for(let {amount, cost, from} of line.moving.splice(0) )
				if(line.from == firm) line.to.load(line.good, amount, cost, from);
				else add(line.good, amount, cost);
			this.dropLine(line);
		}
		for(let good of firm.inputs().concat(firm.products() ) )
			if(firm.inventory[good] > 0) add(good, firm.inventory[good], firm.costs[good] || 0);
		for(let good in left) {
			let {amount, cost} = left[good], each = cost / amount;
			for(let warehouse of this.warehouses.filter(warehouse => warehouse.good == good) ) {
				let fits = Math.min(Math.floor(amount), warehouse.room() );
				if(fits <= 0) continue;
				warehouse.load(good, fits, fits * each, this.village);
				amount -= fits;
				if(!kept.includes(good) ) kept.push(good);
			}
			if(amount <= 0) continue;
			let buyer = this.village.firms().filter(other => other.type() == firm.type() ).sort( (a, b)=> b.inventory.money - a.inventory.money)[0];
			let price = this.village.priceOf(good), paid = buyer ? roundMoney(Math.max(0, Math.min(amount * price, buyer.inventory.money) ) ) : 0;
			if(buyer) {
				buyer.inventory[good] = (buyer.inventory[good] || 0) + amount;
				buyer.inventory.money -= paid;
			}
			this.money = roundMoney(this.money + paid);
			this.earned += paid - amount * each;
			if(paid <= 0) continue;
			this.note(firm, 'sell', good, amount, paid);
			sold.push(good);
		}
		return {kept, sold};
	}
	// ---- the lines ----
	// why a good can't be carried from one box to another, or nothing: 'same' (box), 'sends' (it has none to send), 'takes' (the other has no use for it), 'holds' or 'coming' (a warehouse with another good, see Warehouse.whyNot), 'already'
	whyNotLine(from, to, good) {
		if(from == to) return 'same';
		if(!from.sends(good) ) return 'sends';
		if(to instanceof Warehouse ? to.whyNot(good) : !to.takes(good) ) return to instanceof Warehouse ? to.whyNot(good) : 'takes';
		return this.openLines().some(line => line.from == from && line.to == to && line.good == good) ? 'already' : '';
	}
	addLine(from, to, good) {
		if(!this.isHere() || this.whyNotLine(from, to, good) ) return false;
		for(let box of [from, to])
			if(box instanceof Warehouse) box.changeTo(good); // it's for that good now, also while it's empty
		let ending = this.lines.find(line => line.from == from && line.to == to && line.good == good);
		if(ending) ending.ending = false;
		else this.lines.push({from, to, good, carried: 0, moving: [], ending: false});
		return true;
	}
	// what's still on the way arrives first, and until then the line is there
	removeLine(line) {
		if(!this.isHere() ) return;
		line.ending = true;
		if(!line.moving.length) this.dropLine(line);
	}
	dropLine(line) {
		this.lines = this.lines.filter(other => other != line);
		for(let box of [line.from, line.to])
			if(box instanceof Warehouse) box.settle();
	}
	openLines() {
		return this.lines.filter(line => !line.ending);
	}
	// what's on the way to a box, of one good, that gets there by this tick. A box keeps room for it (roomFor), so it always fits
	coming(box, good, by=Infinity) {
		return this.lines.filter(line => line.to == box && line.good == good).reduce( (sum, line)=> sum + line.moving.reduce( (all, load)=> all + (load.at <= by ? load.amount : 0), 0), 0);
	}
	// First, what has been on the way long enough arrives. Then everything a box has of a good goes, as far as there's room where it's
	// going. Of two lines from the same box, the one to the box with the higher priority gets all it has room for first (the author,
	// 2026-12-25). With the same priority they share it evenly, one and one, and what one can't take goes to the other
	carry() {
		for(let line of this.lines.slice() ) {
			while(line.moving.length && line.moving[0].at <= ticks) {
				let {amount, cost, from} = line.moving.shift();
				line.to.load(line.good, amount, cost, from);
				line.carried += amount;
			}
			if(line.ending && !line.moving.length) this.dropLine(line);
		}
		let moves = [], room = new Map(); // room: box -> good -> what still fits
		for(let from of new Set(this.openLines().map(line => line.from) ) )
			for(let good of new Set(this.openLines().filter(line => line.from == from).map(line => line.good) ) ) {
				let all = this.openLines().filter(line => line.from == from && line.good == good), left = from.amountOf(good);
				for(let priority = PRIORITIES.length - 1; priority >= 0; priority--) {
					let open = all.filter(line => line.to.priority == priority);
					open = open.slice(ticks % open.length).concat(open.slice(0, ticks % open.length) ); // so an odd one isn't always the same line's
					while(left > 0 && open.length > 0) {
						let each = Math.max(1, Math.floor(left / open.length) );
						open = open.filter(line => {
							let rooms = room.get(line.to) || {}, fits = good in rooms ? rooms[good] : line.to.roomFor(good), amount = Math.min(each, left, fits);
							if(amount > 0) moves.push({line, amount});
							left -= amount;
							rooms[good] = fits - amount;
							room.set(line.to, rooms);
							return rooms[good] > 0;
						});
					}
				}
			}
		for(let {line, amount} of moves) {
			let {cost, from} = line.from.unload(line.good, amount);
			line.moving.push({amount, cost, from, at: ticks + LINE_TICKS});
		}
	}
	tick() {
		this.tellRent();
		this.tellLent();
		for(let type of new Set(this.firms.map(firm => firm.type() ) ) )
			for(let [side, done] of Object.entries(firmSetUp(this, type) ) )
				if(done && !( (type + ' ' + side) in this.setUps) ) this.setUps[type + ' ' + side] = ticks;
		if(this.ranOut() ) return; // what's on the way waits too
		this.carry();
		for(let firm of this.firms)
			firm.work();
	}

	// ---- a market day ----
	// the ones with something to do then
	traders() {
		return this.ranOut() ? [] : this.warehouses.filter(warehouse => warehouse.on && warehouse.hasOrders() ).concat(this.firms.filter(firm => firm.on && firm.hiring.price() ) );
	}
	// The village's buyers come to the market in a random order. The holding's own boxes keep the places they drew between them, but the
	// ones with a higher priority go first, so they get the cheapest workers, and the holding's money while it lasts. buyers: all of them, changed in place
	inTurn(buyers) {
		let places = [];
		buyers.forEach( (buyer, i)=> { if(buyer.holding == this) places.push(i); });
		places.map(i => buyers[i]).sort( (a, b)=> b.priority - a.priority).forEach( (buyer, i)=> { buyers[places[i]] = buyer; });
	}
	toMarket() {
		for(let box of this.boxes() )
			box.toMarket();
	}
	afterMarket() {
		for(let warehouse of this.warehouses)
			warehouse.afterMarket();
		for(let firm of this.firms)
			firm.countDay();
		let ends = this.warehouses.map(warehouse => ({warehouse, firms: outlookOf(warehouse) ? firmsBehind(warehouse) : []}) ).filter(end => end.firms.length > 0);
		for(let warehouse of this.warehouses)
			warehouse.countYear( (ends.find(end => end.warehouse == warehouse) || {firms: []}).firms, (firm)=> ends.filter(end => end.firms.includes(firm) ).length);
		for(let firm of this.firms)
			firm.lost = 0;
	}
	// a warehouse that buys a little on every market day is one line in the log, not many
	note(box, side, good, amount, money) {
		let last = this.log.find(entry => entry.who == box.name() );
		if(last && last.side == side && last.good == good && ticks - last.tick <= TRADE_INTERVAL)
			Object.assign(last, {tick: ticks, amount: last.amount + amount, money: last.money + money});
		else
			this.log.unshift({tick: ticks, who: box.name(), side, good, amount, money});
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
		this.kept = false;     // did the player say what it's for (keepFor)? Then it stays for that, also while it's empty and has nothing to do
		this.way = null;       // 'buy' or 'sell', once the player has turned it (turn). Otherwise see usualSide
		this.orders = {};      // 'buy' or 'sell', never both -> {price, amount, money}: the most to pay or the least to take, and what it's done so far.
		                       // Or for times of year {times: [ticks, the next one first], amount, money}, as many as they like (the author,
		                       // 2026-12-24). Once one has come also {until, price}: a little over or under the market's, see toMarket
		this.on = true;        // it goes on with its order for good. Off, it neither buys nor sells, and keeps the order (the author, 2026-12-25). Its lines still carry
		this.priority = PRIORITY_AT_START;
		this.sell = {};        // for the market: good -> price
		this.hiring = new Hiring(holding, this);
		this.work = 0;         // the weight that workers who've been paid can still carry. It keeps, unlike a firm's
		this.workCost = 0;     // what was paid for that
		this.bought = 0;       // on this market day
		this.hasBought = null; // the good it last bought any of on the market
		this.year = null;      // at the end of a chain: the year that's going on, see countYear
		this.years = [];       // and the full ones before it, the latest first
		// its money is the holding's
		Object.defineProperty(this.inventory, 'money', {get: ()=> holding.money, set: (money)=> holding.money = money, enumerable: true});
	}
	name() {
		return 'Warehouse ' + this.number;
	}
	amount() {
		return this.good ? this.inventory[this.good] : 0;
	}
	// What an order is most likely for, when nothing says so yet: what a line brings in is to be sold, and what a line takes away has to be
	// bought. With both or neither, it goes by whether it holds any
	usualSide() {
		let lines = this.holding.openLines(), comes = lines.some(line => line.to == this), goes = lines.some(line => line.from == this);
		return comes != goes ? (comes ? 'sell' : 'buy') : this.amount() > 0 ? 'sell' : 'buy';
	}
	// does it buy or sell? An empty one with no order can still go either way
	side() {
		return Object.keys(this.orders)[0] || this.way || this.usualSide();
	}
	// from buying to selling, or back. The order it had was for the other, so that goes
	turn() {
		if(!this.holding.isHere() ) return;
		let way = this.side() == 'buy' ? 'sell' : 'buy';
		this.orders = {};
		this.settle();
		this.way = way;
	}
	// how much of a good fits in an empty one
	size(good=this.good) {
		return Math.floor(WAREHOUSE_SIZE / weightOf(good) );
	}
	// not counting the room for what's on its way here
	room(good=this.good) {
		return this.good && this.good != good && this.amount() > 0 ? 0 : Math.max(0, this.size(good) - (this.good == good ? this.amount() + this.holding.coming(this, good) : 0) );
	}
	hasOrders() {
		return !!(this.orders.buy || this.orders.sell);
	}

	// ---- orders ----
	// why it can't be for this good, or nothing: 'holds' (another good), or 'coming' (another one is on its way, and can't go back to where it came
	// from, since there's no room for it there anymore)
	whyNot(good) {
		if(!this.good || this.good == good) return '';
		return this.amount() > 0 ? 'holds' : this.linesNotFor(good).every(line => line.to != this || this.canGoBack(line) ) ? '' : 'coming';
	}
	linesNotFor(good) {
		return this.holding.lines.filter(line => (line.from == this || line.to == this) && line.good != good);
	}
	canGoBack(line) {
		let amount = line.moving.reduce( (sum, load)=> sum + load.amount, 0);
		return !amount || !(line.from instanceof Warehouse) || (line.from.good == line.good && line.from.amount() + amount <= line.from.size() );
	}
	// From now on it's for this good, if it's empty. Its price goes, since the price was for the other one, and so do the lines with
	// anything else (the author, 2026-12-25). What was on its way here goes back where it came from. Returns whether it's for that good now
	changeTo(good) {
		if(!this.holding.isHere() || this.whyNot(good) ) return false;
		if(this.good != good) {
			this.orders = {};
			this.way = null;
			for(let line of this.linesNotFor(good) ) {
				if(line.to == this)
					for(let {amount, cost, from} of line.moving.splice(0) ) line.from.load(line.good, amount, cost, from);
				this.holding.removeLine(line);
			}
			this.good = good;
		}
		return true;
	}
	// the player says so on the Holdings tab
	keepFor(good) {
		this.kept = this.changeTo(good);
	}
	// has it anything to do for its good? Then changing it takes that away
	inUse() {
		return this.hasOrders() || this.joined();
	}
	// at a price, or at a time instead: a tick. In place of the order it had, on whichever side. But a time goes beside the times it has
	setOrder(good, side, price, at) {
		if(!this.holding.isHere() || !(at ? at > ticks : price > 0) || CANT_CARRY.includes(good) || !isOpen(this.owner, 'goods', good) || !this.changeTo(good) ) return false;
		let had = this.orders[side];
		if(at && had && had.times) had.times = [...new Set(had.times.concat(at) )].sort( (a, b)=> had.until && a == had.times[0] ? -1 : had.until && b == had.times[0] ? 1 : a - b); // the one going on stays first
		else this.orders = {[side]: Object.assign(at ? {times: [at]} : {price}, {amount: 0, money: 0})};
		this.way = null;
		this.settle();
		return true;
	}
	// at: only that one of its times
	clearOrder(side, at) {
		let order = this.orders[side];
		if(!this.holding.isHere() || !order) return;
		if(at && order.times && order.times.length > 1) {
			if(at == order.times[0]) this.ended(order);
			order.times = order.times.filter(time => time != at);
		}
		else delete this.orders[side];
		this.settle();
	}
	// and nothing else is left of it, so an empty one without lines is free again
	callOff() {
		if(!this.holding.isHere() ) return;
		this.orders = {};
		this.kept = false;
		this.way = null;
		this.settle();
	}
	setOn(on) {
		if(!this.holding.isHere() ) return;
		this.on = on;
		this.settle();
	}
	setPriority(priority) {
		if(this.holding.isHere() ) this.priority = priority;
	}
	settle() {
		this.sell = this.isOpen('sell') ? {[this.good]: this.orders.sell.price} : {};
		if(this.amount() > 0) return;
		this.cost = 0;
		if(!this.inUse() && !this.kept) this.good = null;
	}
	// ---- on the board's lines ----
	joined() {
		return this.holding.lines.some(line => line.from == this || line.to == this);
	}
	sends(good) { // a free one too: it can be told what it's for by drawing the line
		return !this.good || this.good == good;
	}
	takes(good) {
		return !this.good || this.good == good;
	}
	amountOf(good) {
		return this.good == good ? this.amount() : 0;
	}
	roomFor(good) {
		return this.takes(good) ? this.room(good) : 0;
	}
	// goods in and out, other than on the market, with what was paid for them and where
	load(good, amount, cost, from) {
		this.good = good;
		this.inventory[good] += amount;
		this.cost += cost;
		this.from = from;
	}
	unload(good, amount) {
		let cost = this.cost * amount / this.amount();
		this.inventory[good] -= amount;
		this.cost -= cost;
		this.settle();
		return {cost, from: this.from};
	}

	// ---- a market day (trade.js) ----
	runs() {
		return this.on && !this.holding.ranOut();
	}
	// does it have an order for this side that counts now? One for a time only does once that has come
	isOpen(side) {
		let order = this.orders[side];
		return this.runs() && !!order && (!order.times || !!order.until);
	}
	// nothing left to do? With a line, goods may still come or go
	isDone(side) {
		return !this.joined() && (side == 'buy' ? this.room() == 0 : this.amount() == 0);
	}
	// An order whose time has come goes at the market's price, like the carts' one-click orders (EASY_BUY in player.js)
	toMarket() {
		for(let side in this.orders) {
			let order = this.orders[side];
			if(!order.times) continue;
			if(!this.runs() && ticks >= order.times[0]) this.nextYear(order); // it was off when this one came
			if(!order.until && ticks >= order.times[0]) {
				if(this.isDone(side) ) this.nextYear(order); // full, or empty: nothing to do this time
				else order.until = ticks + ORDER_LASTS;
			}
			if(order.until) order.price = Math.max(MIN_PRICE, this.village.priceOf(this.good) * (side == 'buy' ? EASY_BUY : EASY_SELL) );
		}
		this.settle();
	}
	// this time comes again a year later
	nextYear(order) {
		let [at] = order.times;
		while(at <= ticks) at += YEAR_LENGTH;
		order.times = [...new Set(order.times.slice(1).concat(at) )].sort( (a, b)=> a - b);
		this.ended(order);
	}
	ended(order) {
		delete order.until;
		delete order.price;
		Object.assign(order, {amount: 0, money: 0}); // counted for each time
	}
	forSale(good) {
		return this.isOpen('sell') && good == this.good ? this.amount() : 0;
	}
	// Workers carry in what it buys, at the holding's one price for work. Nothing's needed for what comes by the lines or by hand.
	// How many of its good they can carry now:
	canCarry() {
		return Math.floor( (this.work + this.inventory.labor * HANDS_CARRY) / weightOf(this.good) + 1e-6);
	}
	// as many as it takes to fill it, once anyone sells for as little as it pays
	hire(purchaseCosts) {
		let {buy} = this.orders, most = this.hiring.price(), offers = purchaseCosts[this.good] || [];
		if(!most || !offers.some(offer => offer[PRICE] <= buy.price && ownerOf(offer[SELLER]) != this.owner) ) return;
		let want = Math.ceil( (this.room() * weightOf(this.good) - this.work) / HANDS_CARRY - 1e-6);
		if(want <= 0) return;
		let money = this.holding.money;
		buyFromOthers(this, purchaseCosts, 'labor', want, most);
		this.workCost += money - this.holding.money;
		if(this.inventory.labor > 0) this.holding.note(this, 'hire', 'labor', this.inventory.labor, money - this.holding.money);
	}
	// this many of its good carried in: what that cost
	carried(amount) {
		let load = amount * weightOf(this.good), cost = this.workCost * Math.min(1, load / this.work);
		this.work = Math.max(0, this.work - load);
		this.workCost -= cost;
		return cost;
	}
	// is it waiting for workers? 'price' (none set), 'money' (the holding can't pay one), 'hands' (nobody works for that) or ''
	waitsFor() {
		let price = this.hiring.price();
		return !this.isOpen('buy') || this.room() == 0 || this.canCarry() > 0 ? '' : !price ? 'price' : this.holding.money < Math.min(price, this.village.priceOf('labor') ) ? 'money' : 'hands';
	}
	buy(purchaseCosts) {
		let order = this.orders.buy;
		if(!this.isOpen('buy') || this.room() == 0) return;
		this.hire(purchaseCosts);
		let had = this.amount(), money = this.holding.money, most = Math.min(this.room(), this.canCarry() );
		if(most <= 0) return;
		buyFromOthers(this, purchaseCosts, this.good, most, order.price);
		this.bought = this.amount() - had;
		this.traded('buy', this.bought, money - this.holding.money);
	}
	afterMarket() {
		let sold = this.sold[this.good] || 0;
		this.sold = {}; // counted
		this.work += this.inventory.labor * HANDS_CARRY;
		this.inventory.labor = 0;
		if(this.bought > 0) this.cost += this.carried(this.bought); // part of what those cost now
		this.bought = 0;
		if(sold > 0) this.traded('sell', sold, sold * this.orders.sell.price * keptFrom(this.village, this.good) );
		for(let side in this.orders) { // one for a time is over once it's done, or after a while, and comes again next year
			let order = this.orders[side];
			if(order.until && (this.isDone(side) || ticks >= order.until) ) this.nextYear(order);
		}
		this.settle();
	}
	// ---- the records of a chain's years (the author, 2026-12-25) ----
	// For the warehouse at its end: how a whole year went, so plans can be held next to each other. A year starts on the first market day after a
	// firm of the chain worked, and again when the chain itself changes: other boxes, lines or goods. That year isn't kept, it wasn't
	// a full one. With only another price it goes on, and counts the change. firms: the chain's, ends(firm): how many chains share it
	countYear(firms, ends) {
		let chain = firms.length ? chainKey(this) : null;
		if(this.year && this.year.chain != chain) this.year = null;
		if(!chain) return;
		if(!this.year) {
			if(!firms.some(firm => firm.days[firm.days.length - 1]) ) return;
			this.year = {chain, good: this.good, trades: firms.map(firm => firm.type() ), start: ticks, sold: 0, money: 0, cost: 0, lost: 0, days: 0, worked: 0, changes: 0, plan: chainPlan(this)};
		}
		let {year} = this, plan = chainPlan(this);
		if(JSON.stringify(plan) != JSON.stringify(year.plan) && this.holding.isHere() ) year.changes++;
		year.plan = plan;
		year.days++;
		if(firms.some(firm => firm.days[firm.days.length - 1]) ) year.worked++;
		year.lost += firms.reduce( (sum, firm)=> sum + firm.lost / ends(firm), 0);
		if(ticks - year.start < YEAR_LENGTH) return;
		this.years.unshift(Object.assign(year, {end: ticks}) );
		this.year = null; // the next one starts once a firm works again
	}
	traded(side, amount, money) {
		if(amount <= 0) return;
		let order = this.orders[side];
		order.amount += amount;
		order.money += money;
		if(side == 'buy') {
			this.cost += money;
			this.from = this.village; // if they're from several places, the last one, as in the carts
			this.hasBought = this.good;
		}
		else {
			let had = this.amount() + amount, cost = this.cost * amount / had; // its share of what's been paid for all of it
			this.cost -= cost;
			this.holding.earned += money - cost;
			let {setUps, lines} = this.holding; // did any of it come from a warehouse that bought it?
			if(!(this.good in setUps) && lines.some(line => line.to == this && line.good == this.good && line.carried > 0 && line.from.hasBought == this.good) ) setUps[this.good] = ticks;
			if(this.year) {
				this.year.sold += amount;
				this.year.money += money;
				this.year.cost += cost;
			}
		}
		this.holding.note(this, side, this.good, amount, money);
	}
}

// The most all of a holding's firms and warehouses pay for work, one price for all of them (the author, 2026-12-24), set on the Market tab like a
// warehouse's price to buy. Without one, nobody is hired. Any box can have a price of its own instead, so a farm can wait for the cheapest
// weeks while a warehouse always gets its workers (the author, 2026-12-25)
class Hiring {
	constructor(holding, box=null) { // box: the one it's for, or null for the holding's price
		this.holding = holding;
		this.box = box;
		this.good = 'labor';
		this.orders = {}; // 'buy' -> {price}, so the Market's chart can treat it like a warehouse
	}
	own() {
		return this.orders.buy ? this.orders.buy.price : 0;
	}
	price() {
		return this.own() || (this.box ? this.holding.hiring.price() : 0);
	}
	setPrice(price) {
		if(!this.holding.isHere() || !(price > 0) ) return false;
		this.orders = {buy: {price}};
		return true;
	}
	stop() {
		if(this.holding.isHere() ) this.orders = {};
	}
	// as for a warehouse
	setOrder(good, side, price) {
		return this.setPrice(price);
	}
	clearOrder() {
		this.stop();
	}
	whyNot() {
		return '';
	}
}

// ---- a firm of the player's own ----
// It works like the village's firms of its trade: the same recipe and the same production (Firm in main.js). But it doesn't trade by
// itself: its goods come and go by the lines, and on market days it only hires. It has no upkeep for now, starts no firms of its own, and
// isn't one of the village's firms (newFirm in main.js), so it never closes and doesn't count in the village's records.
const RUNS_KEPT = 3; // it stops when this many runs' worth of what it makes is still there, and takes in as much as this many runs use,
                     // and more for the ticks that goods are on the way, so it needn't wait for each load

const DAYS_KEPT = YEAR_LENGTH / TRADE_INTERVAL; // market days: how far back a firm remembers when it worked

// How big a player's firm is next to the village's, where it's smaller: fewer goods and hands for a run, and less made by it (the author's
// idea, 2026-12-24, for small warehouses). A village's mill grinds 400 wheat in a run, and a warehouse holds 50. This one keeps up with one farm
const OWN_SIZE = {mill: 0.1, baker: 0.5, smith: 0.4}; // a village's smith would use 90 weight of metal between two markets

// the ones a player can have (the author, 2026-12-25), roughly in the order goods go through them
const OWN_TRADES = ['farm', 'mill', 'baker', 'brewer', 'ranch', 'tanner', 'tailor', 'cobbler', 'bookmaker', 'forester', 'smith', 'fletcher', 'hunter'];

const OWN_CLASSES = {}; // trade -> its class for a player
function newOwnFirm(holding, type) {
	OWN_CLASSES[type] = OWN_CLASSES[type] || ownFirmOf(FIRM_CLASSES[type]);
	return new OWN_CLASSES[type](holding, type);
}
const ownFirmOf = (Trade)=> class extends Trade {
	constructor(holding, type) {
		super(0);
		this.typeName = type;
		this.holding = holding;
		this.owner = holding.owner;
		this.village = holding.village;
		this.efficiency = 0.5;
		let {produceCost} = this.village.recipes[type] || {}; // as they do it there, if that's another way
		if(produceCost) this.produceCost = Object.assign({}, produceCost);
		if('fuel' in this.produceCost) { // the lines carry goods and not needs, so theirs burn lumber only, for now
			this.produceCost.lumber = this.produceCost.fuel;
			delete this.produceCost.fuel;
		}
		let size = OWN_SIZE[type] || 1, sized = (goods)=> { for(let good in goods) goods[good] *= size; return goods; };
		sized(this.produceCost);
		sized(this.producedGoods);
		this.variance *= size;
		this.upkeepCost = {};
		this.sell = {};
		this.store = null;
		this.on = true;
		this.priority = PRIORITY_AT_START;
		this.hiring = new Hiring(holding, this);
		this.lastMade = -Infinity;
		this.days = [];   // for each market day of the last year, the latest last: did it make anything since the one before? From the first time it did
		this.ran = false; // since the last one
		this.lost = 0;    // paid since then for work that nothing came of
		this.at = this.home = null; // its place on the board
		this.lent = null; // or {by: whose it is, until: the tick they're back}
		this.costs = {};  // good -> what's been paid for what it has of it: goods, work, and for what it made, what went into that
		this.made = {};   // good -> how much so far
		for(let good in this.inventory)
			this.inventory[good] = 0;
		Object.defineProperty(this.inventory, 'money', {get: ()=> holding.money, set: (money)=> holding.money = money, enumerable: true});
	}
	name() {
		if(this.lent) return this.lent.by + '\'s ' + this.type();
		let alike = this.holding.firms.filter(firm => firm.type() == this.type() && !firm.lent);
		return capitalizeFirst(this.type() ) + (alike.length > 1 ? ' ' + (alike.indexOf(this) + 1) : '');
	}
	setOn(on) {
		if(this.holding.isHere() ) this.on = on;
	}
	setPriority(priority) {
		if(this.holding.isHere() ) this.priority = priority;
	}
	// ---- on the board's lines ----
	inputs() {
		return Object.keys(this.produceCost).filter(good => good != 'labor');
	}
	products() {
		return Object.keys(this.producedGoods);
	}
	sends(good) {
		return good in this.producedGoods;
	}
	takes(good) {
		return good != 'labor' && good in this.produceCost;
	}
	amountOf(good) {
		return this.inventory[good];
	}
	roomFor(good) {
		return this.takes(good) ? Math.max(0, (RUNS_KEPT + LINE_TICKS) * this.produceCost[good] - this.inventory[good] - this.holding.coming(this, good) ) : 0;
	}
	load(good, amount, cost) {
		this.inventory[good] += amount;
		this.costs[good] = (this.costs[good] || 0) + cost;
	}
	unload(good, amount) {
		return {cost: this.useUp(good, amount, this.inventory[good], ()=> this.inventory[good] -= amount), from: this.village};
	}
	// the share of its cost that goes with some of a good it had
	useUp(good, amount, had, use=()=> {}) {
		let cost = had > 0 ? (this.costs[good] || 0) * Math.min(1, amount / had) : 0;
		use();
		this.costs[good] = (this.costs[good] || 0) - cost;
		return cost;
	}

	// ---- work ----
	shelf(good) { // in an ordinary season, so a field's shelf isn't smaller in winter
		return RUNS_KEPT * (this.producedGoods[good] + this.variance / 2);
	}
	// With several products it goes on as long as there's room for any of them
	isFull() {
		return this.products().every(good => this.inventory[good] >= this.shelf(good) );
	}
	// about what a run uses and makes in a season: {uses, makes}. With the extra hands at harvest, if they're worth this much each
	runIn(season, wage) {
		let was = this.harvesting, uses = Object.assign({}, this.usualCost || this.produceCost), makes = {};
		this.harvesting = false;
		for(let good of this.products() ) makes[good] = expectedOutput(this, good, season);
		if(this.harvest) {
			this.harvesting = true;
			let more = this.products().map(good => harvestExtra(this, good, season) ), {labor=0} = this.harvest.cost;
			if(more.reduce( (sum, amount, i)=> sum + amount * this.village.usualPriceOf(this.products()[i]), 0) > labor * wage) {
				this.products().forEach( (good, i)=> { makes[good] += more[i]; });
				uses.labor += labor;
			}
		}
		this.harvesting = was;
		return {uses, makes};
	}
	// a run, if it's on and has all it needs
	work() {
		if(!this.on || this.isFull() ) return false;
		let had = Object.assign({}, this.inventory), used = this.produceCost;
		if(!this.doProduction() ) return false;
		this.ran = true;
		let cost = 0, worth = 0, prices = {};
		for(let good in used)
			cost += this.useUp(good, used[good], had[good]);
		for(let good of this.products() ) {
			if(had[good] >= this.shelf(good) ) this.inventory[good] = had[good]; // no room for more of this one: it's thrown out, and what does find room carries the cost
			prices[good] = (this.inventory[good] - had[good]) * this.village.priceOf(good);
			worth += prices[good];
			this.made[good] = (this.made[good] || 0) + this.inventory[good] - had[good];
		}
		for(let good of this.products() ) // each carries its share, by what it's worth
			this.costs[good] = (this.costs[good] || 0) + (worth > 0 ? cost * prices[good] / worth : 0);
		if(!(worth > 0) ) this.lose(cost); // nothing came of it
		return true;
	}
	// ---- a market day (trade.js) ----
	// work that was paid for and not used is lost, as with any firm
	toMarket() {
		let had = this.inventory.labor;
		super.toMarket();
		this.lose(this.useUp('labor', had - this.inventory.labor, had) );
	}
	lose(cost) {
		this.holding.earned -= cost;
		this.lost += cost;
	}
	// how many runs it could make before the next market, one a tick: with what it has, what gets here by then, and the room there is for
	// what it makes
	runsAhead() {
		let lines = this.holding.openLines(), runs = 0;
		for(let tick = 1; tick <= TRADE_INTERVAL; tick++)
			if(this.inputs().every(good => this.inventory[good] + this.holding.coming(this, good, ticks + tick) >= (runs + 1) * this.produceCost[good]) ) runs++;
		let room = this.products().map(good => (this.shelf(good) - this.inventory[good] + lines.filter(line => line.from == this && line.good == good).reduce( (sum, line)=> sum + line.to.roomFor(good), 0) )
			/ Math.max(1, expectedOutput(this, good) ) );
		return Math.max(0, Math.min(runs, Math.ceil(Math.max(...room) ) ) );
	}
	// it hires for whole runs only: work that isn't enough for one would be paid for nothing
	buy(purchaseCosts) {
		let most = this.hiring.price(), money = this.holding.money;
		if(this.harvest) { // more hands in summer, if they're worth it, as the village's farms do. That goes by the price of wheat
			for(let good of this.products() ) this.sell[good] = this.village.priceOf(good);
			chooseHarvest(this);
			this.sell = {}; // it sells nothing itself
		}
		let had = this.inventory.labor, each = this.produceCost.labor, hands = 0, left = money;
		for(let offer of purchaseCosts.labor || []) {
			if(offer[PRICE] > most) break;
			let amount = Math.min(offer[AVAILABLE], Math.floor(left / offer[PRICE]) );
			hands += amount;
			left -= amount * offer[PRICE];
		}
		let want = Math.min(this.runsAhead(), Math.floor( (had + hands) / each) ) * each - had;
		if(want <= 0) return;
		buyFromOthers(this, purchaseCosts, 'labor', want, most);
		let hired = this.inventory.labor - had;
		this.costs.labor = (this.costs.labor || 0) + money - this.holding.money;
		if(hired > 0) this.holding.note(this, 'hire', 'labor', hired, money - this.holding.money);
	}
	// is there no line for this one, so it's thrown out once the shelf is full? Only if another one does have one
	throwsOut(good) {
		let taken = this.holding.openLines().filter(line => line.from == this).map(line => line.good);
		return taken.length > 0 && !taken.includes(good);
	}
	countDay() {
		if(this.ran || this.days.length) this.days.push(this.ran); // from the first day it worked
		this.ran = false;
		if(this.days.length > DAYS_KEPT) this.days.shift();
	}
	// what it's waiting for: {why, good}, or null while it works. why: 'rent' (it ran out), 'off', 'full', 'input', 'coming' (that's on its way), 'price' (none set), 'money' or 'hands'
	waitsFor() {
		if(this.holding.ranOut() ) return {why: 'rent'};
		if(!this.on) return {why: 'off'};
		if(ticks - this.lastMade <= TRADE_INTERVAL) return null;
		if(this.isFull() ) return {why: 'full', good: this.products()[0]};
		let missing = this.inputs().find(good => this.inventory[good] < this.produceCost[good]);
		if(missing) return {why: this.holding.coming(this, missing) > 0 ? 'coming' : 'input', good: missing};
		if(this.inventory.labor >= this.produceCost.labor) return null;
		let price = this.hiring.price();
		return {why: !price ? 'price' : this.holding.money < price * this.produceCost.labor ? 'money' : 'hands'};
	}
};

// ---- does a chain pay? (the author, 2026-12-24) ----
// What a box's good should cost, for one of it, followed back along the lines: {good (or labor): money}. By the prices the player has set,
// but no more than those things usually cost here, since a buyer takes the cheapest first. That's when it's made in this season:
// a field gives several times as much in summer as in winter, for the same work, and the player's prices often have a farm work most in winter.
// With several boxes it comes from, it's what's between them
function costParts(box, good, season=currentSeason) {
	let all = {};
	for(let {adds} of costSteps(box, good, season) )
		for(let thing in adds) all[thing] = (all[thing] || 0) + adds[thing];
	return all;
}
// The same, box by box from the start of the chain to this one: [{box, adds: {good (or labor): money}}], each with what it pays for itself.
// seen: the boxes on the way here, so a loop ends
function costSteps(box, good, season=currentSeason, seen=[]) {
	seen = seen.concat(box);
	let {holding, village} = box, usual = (thing)=> village.usualPriceOf(thing), wage = Math.min(box.hiring.price() || Infinity, usual('labor') );
	let brought = (thing)=> holding.openLines().filter(line => line.to == box && line.good == thing && !seen.includes(line.from) ).map(line => costSteps(line.from, thing, season, seen) );
	let steps = [], own = {}; // what comes along the lines, and what this one adds to that
	let bring = (ways, share)=> { for(let {box: from, adds} of [].concat(...ways) ) {
		let step = steps.find(step => step.box == from);
		if(!step) steps.push(step = {box: from, adds: {}});
		for(let thing in adds) step.adds[thing] = (step.adds[thing] || 0) + adds[thing] * share;
	} };
	let pay = (thing, money)=> { own[thing] = (own[thing] || 0) + money; };
	if(box instanceof Warehouse) {
		let {buy} = box.orders, ways = brought(good);
		if(!buy && !ways.length && box.good == good && box.amount() > 0) pay(good, box.cost / box.amount() ); // brought by hand
		else {
			let buys = buy || !ways.length, share = 1 / (ways.length + (buys ? 1 : 0) );
			bring(ways, share);
			if(buys) {
				pay(good, share * (buy && !buy.times ? Math.min(buy.price, usual(good) ) : usual(good) ) );
				pay('labor', share * wage * weightOf(good) / HANDS_CARRY);
			}
		}
	}
	else {
		let {uses, makes} = box.runIn(season, wage), worth = Object.keys(makes).filter(thing => thing == good || !box.throwsOut(thing) ).reduce( (sum, thing)=> sum + makes[thing] * usual(thing), 0), share = usual(good) / worth; // as in work(): each good it makes and keeps carries its share
		for(let thing in uses) {
			let ways = thing == 'labor' ? [] : brought(thing);
			if(ways.length) bring(ways, share * uses[thing] / ways.length);
			else pay(thing, share * uses[thing] * (thing == 'labor' ? wage : usual(thing) ) );
		}
	}
	return steps.concat({box, adds: own});
}
// For a warehouse that lines bring its goods to: what a full one should cost, sell for and leave, or null.
// {amount, parts: {good: money}, cost, price (for one), kept (the part of it that's left after the market tax), sells, gain}. Without a price to sell at, it's the usual one here
function outlookOf(warehouse, season=currentSeason) {
	let {good, holding, orders: {sell}} = warehouse, lines = holding.openLines();
	if(!good || warehouse.side() == 'buy' || !lines.some(line => line.to == warehouse) || (!sell && lines.some(line => line.from == warehouse) ) ) return null;
	let amount = warehouse.size(), parts = costParts(warehouse, good, season), cost = 0, price = sell && !sell.times ? sell.price : warehouse.village.usualPriceOf(good);
	for(let thing in parts) cost += parts[thing] *= amount;
	let kept = keptFrom(warehouse.village, good), sells = price * amount * kept;
	return {amount, parts, cost, price, kept, sells, gain: sells - cost};
}

// ---- does a chain work? (the author, 2026-12-25) ----
// the firms whose goods get to a box along the lines, however many boxes back
function firmsBehind(box, seen=[]) {
	if(seen.includes(box) ) return [];
	seen.push(box);
	return box.holding.openLines().filter(line => line.to == box).reduce( (all, {from})=> all.concat(from instanceof Warehouse || seen.includes(from) ? [] : [from], firmsBehind(from, seen) ), []);
}
// every box behind this one, and itself
function boxesBehind(box, seen=[]) {
	if(seen.includes(box) ) return seen;
	seen.push(box);
	for(let line of box.holding.openLines().filter(line => line.to == box) ) boxesBehind(line.from, seen);
	return seen;
}
// what makes a chain that one: its boxes and what goes where
function chainKey(warehouse) {
	let boxes = boxesBehind(warehouse), number = (box)=> warehouse.holding.boxes().indexOf(box);
	return warehouse.good + ': ' + warehouse.holding.openLines().filter(line => boxes.includes(line.to) ).map(line => number(line.from) + ' ' + line.good + ' ' + number(line.to) ).sort().join(', ');
}
// and the prices it goes by: {sell (a price, or the times of year), buys: {good: the same}, pay (for work), own: {a box's name: its own price for that}, off: [names]}
function chainPlan(warehouse) {
	let boxes = boxesBehind(warehouse), price = (order)=> !order ? null : order.times ? order.times.map(at => at % YEAR_LENGTH).sort( (a, b)=> a - b) : order.price, buys = {}, own = {};
	for(let box of boxes) {
		if(box instanceof Warehouse && box.orders.buy) buys[box.good] = price(box.orders.buy);
		if(box.hiring.own() ) own[box.name()] = box.hiring.own();
	}
	return {sell: price(warehouse.orders.sell), buys, pay: warehouse.holding.hiring.price(), own, off: boxes.filter(box => box.on === false).map(box => box.name() )};
}
// what a year made, over what the goods it sold cost and the work that was wasted
const yearMade = (year)=> year.money - year.cost - year.lost;
// what a good has sold for here in the last year: {average, least, most}, or null
function yearPrices(village, good) {
	let prices = village.priceLog.filter(entry => entry.tick > ticks - YEAR_LENGTH && good in entry.prices).map(entry => entry.prices[good]);
	return prices.length ? {average: prices.reduce( (sum, price)=> sum + price, 0) / prices.length, least: Math.min(...prices), most: Math.max(...prices)} : null;
}
// For the last warehouse of a chain with firms in it: {part, year, last, stop}, or null. part: on how much of the last year's market days any of
// those firms worked, or since the first of them started. year: is that a whole year? last: the tick one last did, stop: why none does now, see stopOf
function uptimeOf(warehouse) {
	let firms = outlookOf(warehouse) ? firmsBehind(warehouse) : [];
	if(!firms.length) return null;
	let days = Math.max(...firms.map(firm => firm.days.length) ), worked = 0, last = Math.max(...firms.map(firm => firm.lastMade) );
	for(let back = 1; back <= days; back++)
		if(firms.some(firm => firm.days[firm.days.length - back]) ) worked++;
	return {part: days ? worked / days : 0, year: days == DAYS_KEPT, last, stop: ticks - last <= TRADE_INTERVAL + LINE_TICKS ? null : stopOf(warehouse)};
}
// Why nothing gets to a box, followed back along the lines to what holds it all up: {box, why, good, calm}. Calm ones are only waiting for a
// better price or the right time, as any firm does, and the others need the player. why is a firm's (waitsFor), or for a warehouse:
// 'order' (it has none), 'time' (its order's hasn't come), 'low' (its price is over the market's, or under it when it buys) or 'buyers' (nobody buys or sells now). Also 'noline' (nothing brings a firm what it needs) and 'loop' (what it needs is made from what it makes).
// null if it's only a matter of goods on their way
function stopOf(box, seen=[]) {
	let {holding, village} = box, lines = holding.openLines().filter(line => line.to == box);
	if(seen.includes(box) ) return null;
	if(holding.ranOut() ) return {box, why: 'rent', good: null, calm: false};
	seen = seen.concat(box);
	if(box instanceof Warehouse) {
		let {good} = box, side = box.side(), order = box.orders[side], sells = side == 'sell', is = (why, calm=false)=> ({box, why, good, calm});
		if(sells ? box.room() > 0 && lines.length > 0 : box.amount() > 0 && holding.openLines().some(line => line.from == box) ) // it's not this one
			return sells ? lines.map(line => stopOf(line.from, seen) ).find(stop => stop) || null : null;
		if(!order) return is('order');
		if(!box.on) return is('off', true);
		if(!box.isOpen(side) ) return is('time', true);
		if(sells ? village.priceOf(good) < order.price : village.priceOf(good) > order.price) // worth the wait, if it was as good as that in the last year
			return is('low', village.priceLog.some( ({tick, prices})=> tick > ticks - YEAR_LENGTH && (sells ? prices[good] >= order.price : prices[good] <= order.price) ) );
		return !sells && box.waitsFor() ? is(box.waitsFor() ) : is('buyers', true);
	}
	let waits = box.waitsFor();
	if(!waits) return null;
	let {why, good} = waits;
	if(why == 'input' || why == 'coming') {
		let bring = lines.filter(line => line.good == good);
		if(!bring.length) return {box, why: 'noline', good, calm: false};
		if(why == 'input' && bring.every(line => seen.includes(line.from) ) ) return {box, why: 'loop', good, calm: false}; // they wait for each other
		return bring.map(line => stopOf(line.from, seen) ).find(stop => stop) || null;
	}
	if(why == 'full') { // it's where that should go that's full, or there's nowhere. Once there's room again, the next tick takes it there
		let all = holding.openLines().filter(line => line.from == box && line.good == good).map(line => line.to), to = all.find(to => !(to.roomFor(good) > 0) );
		return to ? stopOf(to, seen) : all.length ? null : {box, why, good, calm: false};
	}
	return {box, why, good, calm: why == 'hands' || why == 'off'};
}

// what one of a warehouse's good costs in all, with the market tax on it, so selling it for more is a profit: by its chain, or else what was paid for what it
// holds. null if it isn't selling, or nothing is known yet
function breakEven(warehouse, good) {
	if(warehouse.good != good || warehouse.side() != 'sell') return null;
	let outlook = outlookOf(warehouse), each = outlook ? outlook.cost / outlook.amount : warehouse.amount() > 0 ? warehouse.cost / warehouse.amount() : null;
	return each && each / keptFrom(warehouse.village, good);
}

// the same for the season it's cheapest to make in and the one it's dearest in (the author, 2026-12-25): [{cost, seasons}], the cheapest first.
// Only one, without seasons, if they hardly differ or nothing in the chain grows
function breakEvens(warehouse, good) {
	let now = breakEven(warehouse, good);
	if(!now) return [];
	if(!outlookOf(warehouse) ) return [{cost: now}];
	let costs = [WINTER, SPRING, SUMMER, FALL].map(season => { let {cost, amount, kept} = outlookOf(warehouse, season); return {season, cost: cost / amount / kept}; });
	return apart(costs);
}

// The other way around, for what a chain buys (the author, 2026-12-25: as plain as the break-even line): the most it can pay for one before what comes
// out at the end sells at a loss, by the price set there or else the usual one. Something that's a small part of the cost can get far dearer
// than it is, and the dearest part hardly at all, so that's the price to be choosy about.
// trader: a warehouse that buys the good, or for labor the holding's hiring or a box's own. [{cost, seasons}], as from breakEvens. [] if it's not known, or if the chain loses even with that for nothing
function mostToPay(trader, good) {
	let {holding} = trader, hires = trader instanceof Hiring, usual = trader instanceof Warehouse ? trader.village.usualPriceOf(good) : holding.village.usualPriceOf('labor');
	if(!hires && (trader.good != good || trader.side() != 'buy') ) return [];
	let mine = (box)=> !hires ? box == trader : trader.box ? box == trader.box : !box.hiring.own();
	let paid = hires ? Math.min(trader.price() || Infinity, usual) : trader.orders.buy && !trader.orders.buy.times ? Math.min(trader.orders.buy.price, usual) : usual;
	let ends = holding.warehouses.filter(warehouse => outlookOf(warehouse) && boxesBehind(warehouse).some(mine) );
	let most = [WINTER, SPRING, SUMMER, FALL].map(season => ({season, cost: Math.min(...ends.map(end => {
		let {cost, amount, price, kept} = outlookOf(end, season), part = costSteps(end, end.good, season).reduce( (sum, {box, adds})=> sum + (mine(box) && adds[good] || 0), 0);
		return part > 0 ? paid * (part + price * kept - cost / amount) / part : Infinity; // what's left of the price once all the rest is paid
	}) )}) ).filter( ({cost})=> isFinite(cost) && cost > 0);
	return !most.length ? [] : apart(most);
}
// the lowest and the highest of what it is in each season, or only one without seasons if they hardly differ
function apart(costs) {
	let ends = [Math.min, Math.max].map(end => end(...costs.map( ({cost})=> cost) ) );
	if(ends[1] - ends[0] <= 0.02 * ends[1]) return [{cost: (costs.find( ({season})=> season == currentSeason) || costs[0]).cost}];
	return ends.map(cost => ({cost, seasons: costs.filter(other => Math.abs(other.cost - cost) <= 0.01 * cost).map( ({season})=> season)}) );
}
// Does everything a firm makes of a good go to other firms here? Then it stands still whenever those are full, though a warehouse could sell what they
// have no room for (the author, 2026-12-25: a farm by itself did as well as one with a mill and a baker). Returns those firms, or null
function onlyTakers(firm, good) {
	let takers = [...new Set(firm.holding.openLines().filter(line => line.from == firm && line.good == good).map(line => line.to) )];
	return takers.length && takers.every(box => !(box instanceof Warehouse) ) ? takers : null;
}
// Does a firm stand still because it's full (the author, 2026-12-26)? {calm}, or null. Calm if what it makes goes to a warehouse that only waits for a better
// price. It isn't when the player can do something about it: there's no line, or none to a warehouse that could sell what the other firms have no room for
function fullStop(firm) {
	let waits = firm.waitsFor();
	if(!waits || waits.why != 'full' || firm.holding.openLines().some(line => line.from == firm && line.to.roomFor(line.good) > 0) ) return null; // that goes on its way next tick
	let stop = stopOf(firm);
	return {calm: !firm.products().some(good => onlyTakers(firm, good) ) && (!stop || stop.calm)};
}
// What makes up the most of a chain's cost: {box, good (or labor), share}, or null. That's the price that matters most
function dearestPart(warehouse) {
	let outlook = outlookOf(warehouse), best = null;
	if(!outlook) return null;
	for(let {box, adds} of costSteps(warehouse, warehouse.good) )
		for(let good in adds)
			if(!best || adds[good] > best.adds) best = {box, good, adds: adds[good]};
	return best && {box: best.box, good: best.good, share: best.adds * outlook.amount / outlook.cost};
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
	return warehouse.whyNot(good) ? 0 : warehouse.room(good);
}
// why goods can't go from one place to another, or nothing: 'none' (nothing to move), 'trading' (a cart that's in the middle of a trade),
// 'closed' (no market would take it from them yet), 'set' (the warehouse is empty, but has an order or lines for another good: with sure, those go,
// see changeTo), 'room'
function whyNotMove(player, from, to, sure=false) {
	let goods = goodsAt(player, from);
	if(!goods || samePlace(from, to) ) return 'none';
	if(from.slot !== undefined && to.slot !== undefined) return player.canMoveOwn(from.slot, to.slot) ? '' : 'room';
	if(to.cart !== undefined && !isOpen(player, 'goods', goods.good) ) return 'closed';
	if(!canMoveGoods(player) && to.cart !== undefined) return player.cartOpen(to.cart) ? '' : 'room';
	if([from, to].some(place => place.cart !== undefined && cartTrading(player, place.cart) ) ) return 'trading';
	if(!sure && to.warehouse !== undefined && warehouseAt(player, to).good != goods.good && warehouseAt(player, to).inUse() && !warehouseAt(player, to).whyNot(goods.good) )
		return 'set';
	return roomAt(player, to, goods.good) > 0 ? '' : 'room';
}
// as much as fits. Returns how much went
function moveGoods(player, from, to, sure=false) {
	if(whyNotMove(player, from, to, sure) ) return 0;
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
	else warehouseAt(player, from).unload(good, moved);
	// and into the other
	if(to.slot !== undefined) {
		player.takeAlong(good, moved, paid, [to.slot]);
		player.own[to.slot].from = bought;
	}
	else if(to.feed) player.addFeed(moved, paid, bought);
	else if(to.cart !== undefined) player.loadCart(to.cart, {good, amount: moved, cost: paid, from: bought});
	else {
		warehouseAt(player, to).changeTo(good);
		warehouseAt(player, to).load(good, moved, paid, bought);
	}
	player.settleCarts();
	return moved;
}

// How far the player is with a trade between two warehouses: {buy, line, sell}, each true once it's there. One buys the good, a line goes from it
// to another, and that one has really sold some of what came along it, so there was money for it too (the author, 2026-12-26: a holding
// without any passed when only the orders counted). It's what the third letter asks
function tradeSetUp(holding, good) {
	let far = {buy: false, line: false, sell: false}, does = (box, side)=> box instanceof Warehouse && box.good == good && box.on && !!box.orders[side]; // sell: see traded
	if(!holding) return far;
	if(good in holding.setUps) return {buy: true, line: true, sell: true}; // done is done, also if they change it later
	far.buy = holding.warehouses.some(warehouse => does(warehouse, 'buy') );
	let lines = holding.openLines().filter(line => line.good == good && line.to instanceof Warehouse && does(line.from, 'buy') );
	far.line = lines.length > 0;
	return far;
}

// The same for a firm of a trade: {buy, sell}. Everything it uses comes from a warehouse that buys it, and something it makes goes to one that
// sells it. What the eighth letter asks for Jones's farm. Once done, it stays done, also when the farm is his again
function firmSetUp(holding, type) {
	let done = {buy: false, sell: false};
	if(!holding) return done;
	for(let firm of holding.firms.filter(firm => firm.type() == type) ) {
		let lines = holding.openLines(), does = (box, side)=> box instanceof Warehouse && box.on && !!box.orders[side];
		done.buy = done.buy || firm.inputs().every(good => lines.some(line => line.to == firm && line.good == good && does(line.from, 'buy') ) );
		done.sell = done.sell || lines.some(line => line.from == firm && does(line.to, 'sell') );
	}
	for(let side in done) done[side] = done[side] || (type + ' ' + side) in holding.setUps;
	return done;
}

// Some warehouses in Riverside, for the story: with these it has as many as that. They pay workers what those usually get, so there's one thing less to set
function openWarehouses(player, amount, village=villages[0]) {
	let holding = holdingIn(player, village);
	if(!holding) {
		player.holdings.push(holding = new Holding(player, village, 0) );
		holding.hiring.orders = {buy: {price: Math.max(Math.round(village.usualPriceOf('labor') * 10) / 10, MIN_PRICE)}}; // they may be away
	}
	while(holding.warehouses.length < amount) holding.addWarehouse();
	if(amount == 2) holding.moveBox(holding.warehouses[1], 0, 2); // with room for a line between them, and for more warehouses beside the first
	return holding;
}

// the button for testing: four warehouses and a farm. Later the story opens those too
function openHolding(player, village=villages[0]) {
	let holding = holdingIn(player, village);
	if(holding && holding.firms.length) return;
	if(!holding) player.holdings.push(holding = new Holding(player, village) );
	while(holding.warehouses.length < WAREHOUSES_AT_START) holding.addWarehouse();
	holding.addFirm('farm');
	if(player.open) openUp(player, {tabs: ['holdings', 'character']}); // the Character tab is where goods go in and out by hand
}
