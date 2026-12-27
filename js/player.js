// The player: a trader with a cart. No DOM in here, so it also runs in Node; the page is in player-ui.js.
// A player can look at any village, but only buys and sells in the one the cart is in.

// what a cart can hold, in weight: one load. Money weighs nothing
const CART_SIZE = 200;
// Each cart carries one good at a time, and a good can fill several carts (the author, 2026-12-21: "one good, called one load,
// per cart"). The carts travel together, as a caravan. More come from the story: the carter in Crestwood (people.js)
// goods not listed weigh 1. The more work has gone into a good, the more of its worth fits in a cart, so carrying finished goods pays
// better than raw ones, like in history. Metal is the exception: it's dense, and the metal quest in letters.js counts on 100 a cart.
// Fine goods go up slowly, because villages buy only a few of them (see todo2.txt)
const WEIGHT = {'metal': 2, 'meat': 2, 'ale': 2, 'wool': 2, 'skins': 2, 'leather': 2, 'arrows': 0.5, 'tools': 1, 'clothes': 3, 'shoes': 4, 'books': 10, 'armor': 30};
const weightOf = (good)=> WEIGHT[good] || 1;

// What the player has on them, apart from the carts (the author's design, 2026-12-23): a bag, a backpack and a hand, each with one kind of thing up to
// BAG_WEIGHT (or the slot's own weight), and the armor they wear. Armor is too heavy for a bag, so there are no spares ("that's perfect"). It starts empty.
// The Character tab shows it (character-ui.js), and letter 6 opens that. Until then nobody can have anything on them.
// only: the one good a slot takes, and pieces: how many of it. weight: what it holds, if not BAG_WEIGHT
const BAG_WEIGHT = 10;
const SLOTS = [
	{name: 'Bag'},
	{name: 'Backpack'}, // his names, so there aren't two bags
	{name: 'Hand', weight: 5, first: 'tools'}, // first: a good that goes here before the bags. What else the hand is for comes later (the author)
	{name: 'Armor', only: 'armor', pieces: 5}
];
// how much of a good a slot can hold when it's empty
const slotSize = (slot, good)=> slot.only ? (slot.only == good ? slot.pieces : 0) : Math.floor(slotWeight(slot) / weightOf(good) );
const slotWeight = (slot)=> slot.weight || BAG_WEIGHT;
// what the people the player visits sell them (sells in people.js). enough: how many they need on them at most. perBuy: how many at a time.
// Food has no such limit: it fills the place they pick for it. Jones's wheat for the horses isn't here, since it has its own place (feedOffer in people.js)
const SUPPLIES = {
	food:  {good: 'bread'}, // eaten on the road, see roadNeeds
	tools: {good: 'tools', enough: 1},
	armor: {good: 'armor', enough: 5, perBuy: 1} // see the hideout in road.js
};
// a place on the road (see SPOTS in villages.js) says so mid-sentence: "on the road to the hideout"
const placeName = (place)=> place.name.replace(/^The /, 'the ');

// On the road the player eats, and so do the horses, one to a cart (the author, 2026-12-24). It goes by the length of the road (villages.js)
const BREAD_EVERY = 10;      // ticks of road for each bread
const FEED_EVERY = 5;        // and for each wheat, for every cart
const FEED_SIZE = 30;        // the wheat they can keep for the horses, for every cart. Only wheat: see feed
const LOW_ROAD = 30;          // ticks of road: with food or feed for less than this, they're running low (the author, 2026-12-27)
const HUNGRY_DELAY = 3;      // ticks longer for every BREAD_EVERY of road without food. The same again without feed
const EASY_BUY = 1.15;        // an easy order pays up to this much of the market price,
const EASY_SELL = 0.9;        // or asks this much of it, so it goes through quickly
const EASY_LIMIT = 1.5;       // it follows the market, but is called off past this many times the price it started at (or that much below)
const STARTING_MONEY = 1250; // without the story. With it, see STORY_START in letters.js
const PLAYER_ARRIVES = 2 * YEAR_LENGTH - SEASON_LENGTH - 15;  // late summer of year 2 (the author, 2026-12-23; it was late fall), so Jones and the miller are both still at the merchant hall for a while (TIME_TO_DECIDE in hall.js). The page runs until then on its own: the first year is unsettled while the start shakes out, and the rest gives usual prices to compare with, and a fair price for the letters
                             // Winter starts at 200, when wheat gets dearer: time to buy some first
const CANT_CARRY = ['money', 'labor']; // not for sale to players

class Player extends Firm {
	constructor(village) {
		super({'money': STARTING_MONEY});
		this.firms = [];        // none yet
		this.holdings = [];     // their warehouses and the money kept for them, one holding to a village, see holdings.js
		this.sell = {};         // good -> asking price, kept up to date by setOrder()
		this.orders = {};       // good -> {side: 'buy' or 'sell', amount, price}: the most to pay, or the least to take.
		                        // An easy order also has a startPrice
		this.cargo = {};        // good -> {amount, cost, from, hopedFor, heardAt}: what's in the cart, what it cost, the village it
		                        // came from, the price the player expects where they're taking it, and when they heard that. See trips.js
		this.carts = [{good: null, amount: 0}]; // the caravan: each cart's good (null for an empty one) and how much of it
		this.picked = [0];      // the carts the Market's buttons and new plans are for, by their place in carts, left to right
		this.own = SLOTS.map( ()=> null); // what they have on them, by its place in SLOTS: {good, amount, cost, from}, from the village it was bought in
		this.feed = 0;          // wheat for the horses. Not in own, and carried() doesn't count it: everyone would have wheat on them all the time,
		                        // and that would give away the mysterious sheep (people.js), where having some is the point.
		                        // It can be moved like anything in a slot, though (the author, 2026-12-24): see moveGoods in holdings.js
		this.feedCost = 0;      // what was paid for it,
		this.feedFrom = village; // and where it was bought
		this.visit = null;      // the stay in this village, with what was sold there
		this.trips = [];        // reports of what was sold, the latest sale first. See trips.js
		this.notice = '';       // something the player should know about an order
		this.soldAll = {};      // good -> {amount, money, tick}: a sell order that's just been filled, to show it went through
		this.leaveAfter = null; // a place to set off for once no trade is going on or planned here
		this.reading = false;   // the page has a letter, scene or talk open: a trip set for once the trades are done waits until it's closed
		this.finished = [];     // trades that have just gone through, {side, good, amount, money}, for the page to tell of wherever the player is
		// Each set of carts has its own plans (the author, 2026-12-21: two carts can each have their own wheat plans). planSets: the
		// carts, joined like '0,1' -> {carts, plans, laterPlans}. this.plans and this.laterPlans are the set for the carts picked:
		//   plans: good -> {buy, sell}: trades planned on the chart, each {at: a tick} or {price}, waiting their turn
		//   laterPlans: good -> [{side, at}], soonest first: times planned on the chart's later years (later-years.js), waiting to become plans
		this.planSets = {};
		this.trades = [];       // every cargo sold, oldest first: {good, from, village, tick, amount, cost, revenue}. See trips.js
		this.journeys = 0;      // times on the road
		this.sentHome = 0;      // money sent with letters
		this.reputation = {};   // village name -> their reputation there, from 0 up, with no top. Nothing earns it yet (the author: ways to come later)
		this.log = [];          // latest first: {tick, side, good, amount, price}
		this.news = {};         // village name -> {tick, prices, households, soldiers}: what the player last saw there
		this.heard = [];        // disasters they know of, see disasters.js, and weather and other events Jones told them of, see events.js
		this.seen = [];         // of those, the ones they've been to while they went on
		this.reliefs = [];      // the ones they said they'd help with: {disaster, given, since}
		this.reliefsOver = [];  // of those, the ones that are over that Jones hasn't talked about yet
		this.debt = null;       // what they owe the bank: {to, loan, owed, since}, see bank.js
		this.spotted = {};      // person's name -> the tick they last helped out with goods, see people.js
		this.visitScenes = [];  // the scenes and stories seen on visits, like 'Mysterious sheep: runs', see people.js
		this.innTurns = {met: {}, random: null}; // the inn's stories: name -> the tick they heard it, and the one waiting now, see innLater in people.js

		this.name = '';         // signs their letters
		this.unlocked = false;  // everything opened by the button for testing, see village-ui.js
		this.visited = new Set(); // names of the villages they've been to
		this.roadsTaken = [];     // [{from, to}]: every road they've come to the end of, once each way, by the places' names. The map shows the land along them (land.js)
		this.arrivals = {};     // village name -> the tick they last arrived there
		this.plansDone = [];    // trades planned on the chart that went through, at least in part: {tick, village (its name), side, good}. For the letters
		this.setOffAfter = {};  // village name -> the tick they last set off for it once their trades were done, as they asked on the Map
		this.left = {};         // and the tick they last left it

		this.momentsSeen = [];  // names of what happened on the road, see road.js
		this.happening = null;  // the one waiting for the player's answer
		this.nextMoment = null; // {name, at: tick}
		this.stuck = false;     // is the cart standing still on the road?
		this.roadStory = null;  // the onRoad of the letter that started it

		this.village = null;    // where the cart is, null on the road
		this.destination = null;
		this.at = null;         // a place that isn't a village, where the cart stands (SPOTS in villages.js). There's no market there
		this.from = null;       // the place they last set out from, a village or one of those
		this.slowedBy = 0;      // ticks the next trip takes longer, with the cart in a bad way, until they reach a village
		this.arrivesAt = 0;
		this.tripTime = 0;
		this.rations = null;    // on the road, what it takes out of them and how much of that is gone, see travelTo and eatOnRoad
		travelers.push(this);
		this.arrive(village);
	}

	// ---- carts ----
	// inventory says what the player has, and the carts say where it rides. Orders are per good, as before, and each remembers
	// the carts it's for (order.carts): a buy fills them left to right, a sale empties them. Anything that comes or goes another
	// way (the road, a gift, the hall) is put right by settleCarts
	load() { // all the carts together, in weight
		let total = 0;
		for(let good of this.goods() )
			total += this.inventory[good] * weightOf(good);
		return total;
	}
	capacity() {
		return this.carts.length * CART_SIZE;
	}
	allCarts() {
		return this.carts.map( (cart, i)=> i);
	}
	// what's left of a load of this good in one cart: none in a cart that holds something else
	cartRoom(i, good) {
		let cart = this.carts[i];
		if(!cart || (cart.good && cart.good != good) ) return 0;
		return Math.max(0, Math.floor(CART_SIZE / weightOf(good) ) - (cart.good == good ? Math.ceil(cart.amount) : 0) );
	}
	roomFor(good, carts=this.picked) {
		return carts.reduce( (room, i)=> room + this.cartRoom(i, good), 0);
	}
	// of these carts, the ones with some of this good in them
	holding(good, carts=this.allCarts() ) {
		return carts.filter(i => this.carts[i] && this.carts[i].good == good && this.carts[i].amount > 0);
	}
	inCarts(good, carts=this.allCarts() ) {
		return this.holding(good, carts).reduce( (total, i)=> total + this.carts[i].amount, 0);
	}
	// the carts a trade of this good would use, out of these: for a buy, the ones with room for it; for a sale, the ones holding
	// it, or if none of them do, every cart that does
	cartsFor(good, side, from=this.picked) {
		from = from.filter(i => i < this.carts.length).sort( (a, b)=> a - b);
		if(side == 'buy') return from.filter(i => this.cartRoom(i, good) > 0);
		let mine = this.holding(good, from);
		return mine.length ? mine : this.holding(good);
	}
	// sell if these carts hold some of it, otherwise buy: the Market's button for the carts picked
	sideFor(good, from=this.picked) {
		return this.holding(good, from).length > 0 ? 'sell' : 'buy';
	}
	// the carts the plans being looked at are for: the ones picked, or while runPlans works through them, that set's
	planCarts() {
		return (this.activeSet ? this.activeSet.carts : this.picked).filter(i => i < this.carts.length);
	}
	planSet(carts) {
		if(!carts && this.activeSet) return this.activeSet;
		carts = (carts || this.picked).slice().sort( (a, b)=> a - b);
		let key = carts.join(',');
		return this.planSets[key] = this.planSets[key] || {carts, plans: {}, laterPlans: {}};
	}
	get plans() { return this.planSet().plans; }
	set plans(plans) { this.planSet().plans = plans; }
	get laterPlans() { return this.planSet().laterPlans; }
	set laterPlans(plans) { this.planSet().laterPlans = plans; }
	// does this cart have plans of its own, or a trade going on? Then it's on its own schedule (the cart picker in map-ui.js)
	cartBusy(i) {
		return Object.values(this.planSets).some(set => set.carts.includes(i) && (Object.keys(set.plans).length > 0 || Object.keys(set.laterPlans).length > 0) )
			|| Object.values(this.orders).some(order => (order.carts || []).includes(i) );
	}
	// an order of this good for other carts than these: plans for these wait their turn until it's done, since the market
	// takes one order of a good at a time from a player
	othersTrading(good, carts) {
		let order = this.orders[good];
		return !!order && !(order.carts || []).some(i => carts.includes(i) );
	}
	// into these carts, left to right. Returns what didn't fit
	addToCarts(good, amount, carts) {
		for(let i of carts.slice().sort( (a, b)=> a - b) ) {
			if(amount <= 0) break;
			let cart = this.carts[i], put = Math.min(amount, CART_SIZE / weightOf(good) - (cart.good == good ? cart.amount : 0) );
			if( (cart.good && cart.good != good) || put <= 0) continue;
			cart.good = good;
			cart.amount += put;
			amount -= put;
		}
		return amount;
	}
	// out of these carts first, right to left, then out of any other that has it
	takeFromCarts(good, amount, carts=[]) {
		let order = carts.slice().sort( (a, b)=> b - a).concat(this.allCarts().reverse().filter(i => !carts.includes(i) ) );
		for(let i of order) {
			let cart = this.carts[i];
			if(amount <= 0) break;
			if(cart.good != good) continue;
			let take = Math.min(amount, cart.amount);
			cart.amount -= take;
			amount -= take;
		}
	}
	// the carts made to match what the player has. An empty cart is free again, unless a buy going on is about to fill it
	settleCarts() {
		let goods = new Set(this.goods().concat(this.carts.map(cart => cart.good).filter(good => good) ) );
		for(let good of goods) {
			let have = Math.max(0, this.inventory[good] || 0), carried = this.inCarts(good);
			if(carried > have + 1e-9) this.takeFromCarts(good, carried - have);
			else if(have > carried + 1e-9) this.addToCarts(good, have - carried, this.allCarts() );
		}
		this.carts.forEach( (cart, i)=> {
			if(cart.amount < 1e-9) cart.amount = 0;
			let order = cart.good && this.orders[cart.good];
			if(cart.good && cart.amount == 0 && !(order && order.side == 'buy' && (order.carts || []).includes(i) ) )
				cart.good = null;
		});
	}
	// one more cart in the caravan, empty
	addCart() {
		this.carts.push({good: null, amount: 0});
	}

	// ---- what they have on them (SLOTS) ----
	// Not in the inventory, which is what's in the carts
	carried(good) {
		return this.own.reduce( (total, thing)=> total + (thing && thing.good == good ? thing.amount : 0), 0);
	}
	slotRoom(i, good) {
		let thing = this.own[i];
		return thing && thing.good != good ? 0 : slotSize(SLOTS[i], good) - (thing ? thing.amount : 0);
	}
	// the slots with room for more of a good, in the order it fills them: where there's some of it already, then the empty ones
	slotsFor(good) {
		let rank = (i)=> this.own[i] ? 0 : SLOTS[i].first == good ? 1 : SLOTS[i].first ? 3 : 2;
		return SLOTS.map( (slot, i)=> i).filter(i => this.slotRoom(i, good) > 0).sort( (a, b)=> rank(a) - rank(b) || a - b);
	}
	ownRoom(good) {
		return this.slotsFor(good).reduce( (room, i)=> room + this.slotRoom(i, good), 0);
	}
	// puts it on them, as much as fits. Returns how much did. cost: what was paid for all of it. slots: only in these, by their place
	takeAlong(good, amount, cost=0, slots=this.slotsFor(good) ) {
		let left = amount, from = [this.village, this.from].find(place => place && !place.spot) || villages[0];
		for(let i of slots) {
			let put = Math.min(left, this.slotRoom(i, good) );
			if(put <= 0) break;
			let thing = this.own[i] = this.own[i] || {good, amount: 0, cost: 0};
			thing.amount += put;
			thing.cost += cost * put / amount;
			thing.from = from;
			left -= put;
		}
		return amount - left;
	}
	// takes it from what they have on them, the smallest lot first. Returns how much there was
	useOwn(good, amount) {
		let left = amount, lots = this.own.map( (thing, i)=> i).filter(i => this.own[i] && this.own[i].good == good)
			.sort( (a, b)=> this.own[a].amount - this.own[b].amount);
		for(let i of lots) {
			let thing = this.own[i], take = Math.min(left, thing.amount);
			thing.cost -= thing.cost * take / thing.amount;
			thing.amount -= take;
			left -= take;
			if(thing.amount <= 0) this.own[i] = null;
		}
		return amount - left;
	}
	// ---- wheat for the horses ----
	feedSize() {
		return this.carts.length * FEED_SIZE;
	}
	feedRoom() {
		return Math.max(0, this.feedSize() - this.feed);
	}
	// as much as fits. Returns how much did. cost: what was paid for all of it, and from: where
	addFeed(amount, cost=0, from=this.village) {
		let put = Math.min(amount, this.feedRoom() );
		if(put <= 0) return 0;
		this.feed += put;
		this.feedCost += cost * put / amount;
		this.feedFrom = from || this.feedFrom;
		return put;
	}
	// eaten, or taken out. Returns how much there was
	useFeed(amount) {
		let take = Math.min(amount, this.feed);
		if(take <= 0) return 0;
		this.feedCost -= this.feedCost * take / this.feed;
		this.feed -= take;
		return take;
	}
	// from one slot to another: into an empty one or onto more of the same, as much as fits, or the two change places if both fit
	canMoveOwn(i, j) {
		let thing = this.own[i], other = this.own[j], size = thing && slotSize(SLOTS[j], thing.good);
		if(i == j || !thing || !size) return false;
		if(!other || other.good == thing.good) return this.slotRoom(j, thing.good) > 0;
		return thing.amount <= size && other.amount <= slotSize(SLOTS[i], other.good);
	}
	moveOwn(i, j) {
		if(!this.canMoveOwn(i, j) ) return false;
		let thing = this.own[i], other = this.own[j];
		if(!other && thing.amount > slotSize(SLOTS[j], thing.good) )
			other = this.own[j] = {good: thing.good, amount: 0, cost: 0, from: thing.from};
		if(other && other.good == thing.good) {
			let put = Math.min(thing.amount, this.slotRoom(j, thing.good) ), cost = thing.cost * put / thing.amount;
			Object.assign(other, {amount: other.amount + put, cost: other.cost + cost});
			Object.assign(thing, {amount: thing.amount - put, cost: thing.cost - cost});
			if(thing.amount <= 0) this.own[i] = null;
			return true;
		}
		this.own[i] = other;
		this.own[j] = thing;
		return true;
	}
	// To sell something of their own they put it on an open cart, and it takes up the whole cart, however little it is: one load
	// fills a cart (the author). From then on it's goods like any other, and it doesn't go back (no moving goods from a cart to what they carry)
	cartOpen(i) {
		return !!this.carts[i] && !this.carts[i].good;
	}
	canSellOwn(i) {
		return !!this.own[i] && isOpen(this, 'goods', this.own[i].good); // not what no market would take from them yet, like armor
	}
	putOnCart(i, cart) {
		let thing = this.own[i];
		if(!this.canSellOwn(i) || !this.cartOpen(cart) ) return false;
		this.own[i] = null;
		this.loadCart(cart, thing);
		return true;
	}
	// goods that weren't bought on the market, into a cart with room for them. cost: what was paid for all of them, and from: where
	loadCart(i, {good, amount, cost, from}) {
		let cart = this.carts[i], had = this.cargo[good]; // in another cart: it keeps where it came from
		Object.assign(cart, {good, amount: cart.amount + amount});
		this.inventory[good] = (this.inventory[good] || 0) + amount;
		from = had ? had.from : from;
		loadCargo(this, good, amount, cost);
		this.cargo[good].from = from;
	}
	goods() {
		return Object.keys(this.inventory).filter(good => !CANT_CARRY.includes(good) );
	}

	// ---- travel ----
	// heard: {tick, prices}, what the player knows of the prices there. Normally from their last visit
	// place: a village, or a place that isn't one (SPOTS in villages.js), like the hideout
	travelTo(place, heard=this.news[place.name] || {tick: ticks, prices: {}}) {
		let here = this.village || this.at;
		if(!here || !canGo(this, here, place) ) return false;
		for(let good in this.cargo)
			Object.assign(this.cargo[good], {hopedFor: heard.prices[good], heardAt: heard.tick});
		if(this.village) {
			this.village.visitors = this.village.visitors.filter(visitor => visitor != this);
			this.left[this.village.name] = ticks;
		}
		this.from = here;
		this.leaveAfter = null;
		this.village = this.at = null;
		this.journeys++;
		this.destination = place;
		this.tripTime = this.timeToTravel(place);
		this.arrivesAt = ticks + this.tripTime;
		this.rations = Object.assign(this.roadNeeds(place), {eaten: 0, fed: 0, noFed: 0});
		this.clearOrders();
		setOut(this, place);
		return true;
	}
	// only once the story has told them about it, after the broken wheel. The horses' feed starts with it. The baker is there a little
	// before that, so it goes by the smith, who the same moments open
	needsFood() {
		return isOpen(this, 'people', 'The smith');
	}
	// what the road to a place takes: {length, bread, feed}, how much of that they're short of (noBread, noFeed), and how many ticks longer
	// that makes it (slow)
	roadNeeds(place) {
		let from = this.village || this.at || this.from, length = roadLength(from, place), hungry = this.needsFood(), carts = this.carts.length;
		let bread = hungry ? Math.floor(length / BREAD_EVERY) : 0, feed = hungry ? Math.floor(length / FEED_EVERY) * carts : 0;
		let noBread = Math.max(0, bread - this.carried('bread') ), noFeed = Math.max(0, feed - this.feed);
		return {length, bread, feed, noBread, noFeed, slow: noBread * HUNGRY_DELAY + this.feedDelay(noFeed)};
	}
	timeToTravel(place) {
		let road = this.roadNeeds(place);
		return road.length + road.slow + this.slowedBy;
	}
	// how their food and feed stand, for a trip to this place, or for the rest of the road they're on: {food, feed}, each {have, need, level}.
	// level: 'short' when it isn't enough for that road or there's none, 'low' when it's less than LOW_ROAD of any road takes, or ''
	suppliesFor(place) {
		let road = this.destination ? this.rations : place ? this.roadNeeds(place) : null, carts = this.carts.length;
		let stand = (have, need, low)=> ({have, need, level: !this.needsFood() ? '' : !have || have < need ? 'short' : have < low ? 'low' : ''});
		return {
			food: stand(this.carried('bread'), road ? road.bread - (road.eaten || 0) : 0, LOW_ROAD / BREAD_EVERY),
			feed: stand(this.feed, road ? road.feed - (road.fed || 0) : 0, LOW_ROAD / FEED_EVERY * carts)
		};
	}
	// ticks longer on the road for this much wheat the horses didn't get
	feedDelay(short) {
		return Math.ceil(short / this.carts.length * FEED_EVERY / BREAD_EVERY * HUNGRY_DELAY);
	}
	// every tick the cart rolls: bread and feed go as the road goes by, not all at once when they set out
	eatOnRoad() {
		let road = this.rations;
		if(!road || !road.bread) return;
		let done = Math.min(road.length, road.length * (1 - (this.arrivesAt - ticks) / this.tripTime) + 1e-9);
		let bread = Math.min(road.bread, Math.floor(done / BREAD_EVERY) ), feed = Math.min(road.feed, Math.floor(done / FEED_EVERY) * this.carts.length);
		for(; road.eaten < bread; road.eaten++) {
			if(this.useOwn('bread', 1) ) continue;
			if(road.noBread > 0) road.noBread--; // the trip's time already counts on that
			else { // they had it when they set out, and put it on a cart since
				this.arrivesAt += HUNGRY_DELAY;
				this.tripTime += HUNGRY_DELAY;
			}
		}
		let need = Math.max(0, feed - road.fed), short = need - this.useFeed(need), known = Math.min(short, road.noFeed);
		road.noFeed -= known; // the same here
		if(short > known) { // taken out of the feed since they set out
			let late = this.feedDelay(road.noFed + short - known) - this.feedDelay(road.noFed);
			road.noFed += short - known;
			this.arrivesAt += late;
			this.tripTime += late;
		}
		road.fed += need; // never less than before: a trip that gets longer puts the cart further back along the road
	}
	tookRoad(to) {
		let from = this.from && this.from.name;
		if(from && !this.roadsTaken.some(road => road.from == from && road.to == to.name) ) this.roadsTaken.push({from, to: to.name});
	}
	arrive(village) {
		this.tookRoad(village);
		this.village = village;
		this.destination = this.at = null;
		this.slowedBy = 0;
		village.visitors.push(this);
		this.visited.add(village.name);
		this.arrivals[village.name] = ticks;
		if(this.from && this.setOffAfter[village.name] === this.left[this.from.name]) // they set off by themselves, once the trades were done
			this.finished.push({note: '<i class="fas fa-map-marker-alt"></i> You\'ve arrived in ' + village.name + ', as planned.'});
		this.visit = newVisit(village);
		this.hearNews(village);
		seeDisaster(this, village);
		arriveAfterStory(this);
	}
	// at a place that isn't a village, its moment (road.js) happens at once
	arriveAt(spot) {
		this.tookRoad(spot);
		this.at = spot;
		this.destination = null;
		if(!this.momentsSeen.includes(spot.moment) )
			this.happening = spot.moment;
	}
	tick() {
		if(this.destination && waitOnRoad(this) )
			this.arrivesAt++;
		else if(this.destination) {
			this.eatOnRoad();
			if(ticks >= this.arrivesAt)
				this.destination.spot ? this.arriveAt(this.destination) : this.arrive(this.destination);
		}
		if(typeof tickHall == 'function') tickHall(this); // the merchant hall's deals (hall.js), which the headless tools don't load
		if(typeof tickBank == 'function') tickBank(this); // the interest on a loan (bank.js), the same
		this.settleCarts();
		if(this.village) {
			this.hearNews(this.village);
			this.runPlans();
			this.leaveWhenDone();
		}
	}
	// set off once the trades here are done, as the player asked. Not in the middle of a letter, a scene or a talk: the trip waits
	// until it's closed, rather than being called off, and the road and the leaving scene don't change things behind it
	leaveWhenDone() {
		if(!this.leaveAfter || this.busy() || this.reading) return;
		let place = this.leaveAfter;
		this.leaveAfter = null;
		if(this.travelTo(place) ) {
			this.setOffAfter[place.name] = ticks;
			this.finished.push({note: 'Your trades are done: setting off for ' + placeName(place) + '.'});
		}
	}
	// the player called off a trade or a plan themselves: a trip set for once the trades are done is called off with it, since it was meant to follow them
	calledOff() {
		if(!this.leaveAfter) return;
		this.finished.push({note: 'Your trip to ' + placeName(this.leaveAfter) + ' is called off too, since the trades it was waiting for are. You can set it again on the Map tab.'});
		this.leaveAfter = null;
	}
	busy() { // a trade going on or planned
		return Object.keys(this.orders).length > 0 || Object.values(this.planSets).some(set => Object.keys(set.plans).length > 0 || Object.keys(set.laterPlans).length > 0);
	}
	// plans for later years wait in laterPlans until their time is within the coming year and their side is free, since a good
	// has one buy plan and one sell plan at a time. One whose time comes while the one before it on that side is still waiting
	// (a price not met yet, or a time moved to next year) is dropped
	moveUpLaterPlans() {
		for(let good in this.laterPlans) {
			let blocked = {};
			for(let plan of this.laterPlans[good].slice() ) {
				if(plan.at > ticks + YEAR_LENGTH) break; // soonest first
				let taken = blocked[plan.side] || (this.plans[good] && this.plans[good][plan.side]);
				if(taken && plan.at > ticks) { blocked[plan.side] = true; continue; }
				this.laterPlans[good] = this.laterPlans[good].filter(other => other != plan);
				if(taken)
					this.finished.push({note: 'The time you planned to ' + plan.side + ' ' + good + ' (' + timeOfYear(plan.at) + ') came while the plan to ' + plan.side + ' it before that was still waiting, so it\'s dropped.'});
				else {
					this.plans[good] = this.plans[good] || {};
					this.plans[good][plan.side] = {at: plan.at};
				}
			}
			if(!this.laterPlans[good].length) delete this.laterPlans[good];
		}
	}
	// trades planned on the chart take their turn when no other trade of that good is going on: buying with none in the cart,
	// selling with some. A price becomes an order right away; a time, a one-click order once it comes. Each plan is used once.
	// A time that comes when it isn't that side's turn waits for the same time next year: selling wheat in spring, with none bought yet
	// Each set of carts' plans in turn
	runPlans() {
		for(let key in this.planSets) {
			let set = this.planSets[key];
			this.activeSet = set;
			try { this.runPlansOf(set.carts); }
			finally { this.activeSet = null; }
			if(!Object.keys(set.plans).length && !Object.keys(set.laterPlans).length) delete this.planSets[key];
		}
	}
	runPlansOf(carts) {
		this.moveUpLaterPlans();
		for(let good in this.plans) {
			if(this.othersTrading(good, carts) ) continue; // another cart's turn: these plans wait, even past their time
			let side = this.sideFor(good, carts), plan = this.plans[good][side];
			for(let missed of ['buy', 'sell']) {
				let waiting = this.plans[good][missed];
				if(!waiting || !waiting.at || waiting.at > ticks || (missed == side && !this.orders[good]) ) continue;
				// a plan for a later year on that side takes its place, rather than two on one side in the coming year
				if( (this.laterPlans[good] || []).some(later => later.side == missed && later.at <= ticks + YEAR_LENGTH) ) {
					delete this.plans[good][missed];
					this.finished.push({note: 'The time you planned to ' + missed + ' ' + good + ' came while ' + (this.orders[good] ? 'you were still ' + this.orders[good].side + 'ing it'
						: missed == 'sell' ? 'there was none in the cart' : 'there was still some in the cart') + '. You\'ve planned to ' + missed + ' it again within the year, so this one is dropped.'});
					continue;
				}
				while(waiting.at <= ticks) waiting.at += YEAR_LENGTH;
				this.finished.push({note: 'The time you planned to ' + missed + ' ' + good + ' came while ' + (this.orders[good] ? 'you were still ' + this.orders[good].side + 'ing it'
					: missed == 'sell' ? 'there was none in the cart' : 'there was still some in the cart') + ', so it waits for the same time next year.', plan: {good, side: missed, at: waiting.at, moved: true} });
			}
			if(!this.plans[good].buy && !this.plans[good].sell) { delete this.plans[good]; continue; } // both dropped just above
			plan = this.plans[good][side];
			if(this.orders[good] || !plan || ticks < (plan.at || 0) ) continue;
			delete this.plans[good][side];
			let using = this.cartsFor(good, side, carts);
			if(plan.at) {
				let started = this.easyOrder(good, side, using);
				if(started) this.orders[good].fromPlan = {at: plan.at};
				this.finished.push({note: started ? 'The time you planned has come: ' + (side == 'sell' ? 'selling' : 'buying') + ' ' + good + ' at the market price.'
					: 'The time you planned to ' + side + ' ' + good + ' has come, but there\'s ' + (side == 'sell' ? 'none to sell.' : this.roomFor(good, carts) == 0 ? (carts.length > 1 ? 'no room for it in those carts.' : 'no room for it in the cart.') : 'no money for any.'),
					plan: {good, side, at: plan.at, started} });
			}
			else if(this.setOrder(good, side, side == 'sell' ? this.inCarts(good, using) : this.canBuy(good, plan.price, using), plan.price, using) )
				this.orders[good].planned = true;
			else
				this.finished.push({note: 'You couldn\'t buy any ' + good + ' at ' + plan.price.toFixed(2) + ': no money or no room.'});
			if(!this.plans[good].buy && !this.plans[good].sell)
				delete this.plans[good];
		}
	}
	hearNews(village) {
		if(Object.keys(village.marketPrices).length > 0)
			this.news[village.name] = {tick: ticks, prices: Object.assign({}, village.marketPrices), households: village.count('pop'), soldiers: village.menAtArms()};
	}

	// ---- trading ----
	// stays open until it's filled, changed, or the player leaves. An amount of 0 cancels it
	// carts: the ones it's for, see cartsFor. An empty cart a buy is for is kept for that good until the buy is done
	setOrder(good, side, amount, price, carts) {
		amount = Math.floor(amount);
		delete this.orders[good];
		delete this.sell[good];
		this.settleCarts();
		carts = carts ? carts.filter(i => i < this.carts.length) : this.cartsFor(good, side);
		if(!this.village || !(amount > 0) || !(price > 0) || CANT_CARRY.includes(good) || !isOpen(this, 'goods', good) || !carts.length) return false;
		this.orders[good] = {side, amount, price, carts};
		if(side == 'sell')
			this.sell[good] = price;
		else
			for(let i of carts)
				if(!this.carts[i].good) this.carts[i].good = good;
		return true;
	}
	// One click: buy a cartful, or sell all of it, at about the market price. Follows the market until it's filled
	// carts: the ones it's for, the carts picked unless it's said
	easyOrder(good, side, carts=this.cartsFor(good, side) ) {
		let price = this.village && this.village.marketPrices[good];
		if(!price) return false;
		price = Math.max(price, MIN_PRICE);
		if(!this.setOrder(good, side, side == 'sell' ? this.inCarts(good, carts) : this.canBuy(good, price, carts), price, carts) ) return false;
		this.orders[good].startPrice = price;
		this.notice = '';
		this.followMarket(good);
		return true;
	}
	canBuy(good, price, carts=this.picked) {
		return Math.max(0, Math.min(this.roomFor(good, carts), Math.floor(this.inventory.money / price) ) );
	}
	followMarket(good) {
		let order = this.orders[good];
		let market = Math.max(this.village.marketPrices[good], MIN_PRICE);
		if(order.side == 'buy')
			order.price = Math.min(market * EASY_BUY, order.startPrice * EASY_LIMIT);
		else
			order.price = this.sell[good] = Math.max(market * EASY_SELL, order.startPrice / EASY_LIMIT);
	}
	// has the price moved so far against an easy order that the player should think again?
	ranAway(good) {
		let order = this.orders[good], change = this.village.marketPrices[good] / order.startPrice;
		return order.side == 'buy' ? change > EASY_LIMIT : change < 1 / EASY_LIMIT;
	}
	clearOrders() {
		this.orders = {};
		this.sell = {};
		this.soldAll = {};
		this.planSets = {};
	}
	forSale(good) {
		return Math.min(this.orders[good].amount, this.inventory[good]);
	}
	buy(purchaseCosts) {
		for(let good in this.orders) {
			let order = this.orders[good];
			if(order.side != 'buy') continue;
			let had = this.inventory[good], money = this.inventory.money;
			buyFromOthers(this, purchaseCosts, good, Math.min(order.amount, this.roomFor(good, order.carts) ), order.price);
			this.filled(good, this.inventory[good] - had, money - this.inventory.money);
		}
	}
	afterMarket() {
		for(let good in this.sold)
			this.filled(good, this.sold[good], this.sold[good] * this.sell[good]);
		for(let good in this.orders) {
			let order = this.orders[good];
			if(!order.startPrice) continue;
			// with no money or room left to buy more, it's done
			if(order.side == 'buy' && this.canBuy(good, order.price, order.carts) == 0) {
				if(order.sold > 0) this.finished.push({side: 'buy', good, amount: order.sold, money: order.got, plan: planBehind(good, order)});
				this.setOrder(good, 'buy', 0);
			}
			else if(this.ranAway(good) ) {
				this.notice = 'You stopped ' + order.side + 'ing ' + good + ': the price has ' + (order.side == 'buy' ? 'gone up' : 'fallen') + ' a lot since you asked.';
				this.setOrder(good, order.side, 0);
			}
			else
				this.followMarket(good);
		}
	}
	filled(good, amount, money) {
		let order = this.orders[good];
		if(amount <= 0) return;
		this.log.unshift({tick: ticks, side: order.side, good, amount, price: money / amount});
		if(order.planned || order.fromPlan)
			this.plansDone.push({tick: ticks, village: this.village.name, side: order.side, good});
		if(order.side == 'buy') {
			loadCargo(this, good, amount, money);
			let left = this.addToCarts(good, amount, order.carts);
			if(left > 0) this.addToCarts(good, left, this.allCarts() ); // shouldn't happen: the buy was only as much as fits
		}
		else {
			recordSale(this, good, amount, money);
			this.takeFromCarts(good, amount, order.carts);
		}
		let sold = {amount: (order.sold || 0) + amount, money: (order.got || 0) + money}; // all of this order so far (bought, for a buy)
		if(this.setOrder(good, order.side, order.amount - amount, order.price, order.carts) ) {
			if(order.startPrice) this.orders[good].startPrice = order.startPrice;
			if(order.planned) this.orders[good].planned = true; // set on the chart
			if(order.fromPlan) this.orders[good].fromPlan = order.fromPlan;
			Object.assign(this.orders[good], {sold: sold.amount, got: sold.money});
		}
		else {
			this.finished.push({side: order.side, good, amount: sold.amount, money: sold.money, plan: planBehind(good, order),
				trip: order.side == 'sell' ? this.trips[0] : undefined}); // the trip this sale belongs to, for its result in the note (trips.js)
			if(order.side == 'sell')
				this.soldAll[good] = {amount: sold.amount, money: sold.money, tick: ticks};
		}
	}

	// what everything is worth at the prices last seen in a village
	worth(village) {
		let prices = (this.news[village.name] || {prices: {}}).prices;
		return this.goods().reduce( (total, good)=> total + this.inventory[good] * (prices[good] || 0), this.inventory.money);
	}
}

// Villages all have roads between them. A place that isn't a village has roads only to the ones it lists, and is there only
// while the story has opened it
// the plan on the chart an order came from, for the chart to show it done: {good, side, at or price, done}, or nothing
function planBehind(good, order) {
	if(order.planned) return {good, side: order.side, price: order.price, done: true};
	if(order.fromPlan) return {good, side: order.side, at: order.fromPlan.at, done: true};
}

function canGo(player, from, to) {
	if(to == from) return false;
	if(to.spot) return isOpen(player, 'places', to.name) && !player.momentsSeen.includes(to.moment) && !!to.roads[from.name];
	return isOpen(player, 'villages', to.name) && (!from.spot || !!from.roads[to.name]);
}

const FIRMS = 'mine smith forester farm mill baker refinery mint ranch tailor tanner cobbler hunter fletcher armorer bookmaker brewer'.split(' ');

let player;

function setupPlayer() {
	player = new Player(villages[0]);
}

function getCountOfPlayerFirms(firmType) {
	return player.firms.filter(firm => firm.type()==firmType).length;
}
