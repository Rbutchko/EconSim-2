// The player's mark on a village: what a day's market was like with their goods, against the same day without them (the author,
// 2026-12-29: "How did *you* impact the world?"). On a market day when a player sells, the market is held twice: first with that player
// left out, and then everything is put back as it was and it's held for real. Both draw the same random numbers, so what differs is what
// the player did, and the game goes on exactly as it would have without this. Only that day: what it leads to later isn't known.
// The trip report shows it (trips.js, player-ui.js). No DOM in here. The headless tools that don't load this file just hold the market.

const POOREST = 1/3; // the share of the households counted as the poorest, by the food and money they have

// one market day, with what each player who sells there changes. In place of doTrades
function holdMarket(village) {
	let sellers = village.visitors.filter(visitor => visitor instanceof Player && Object.keys(visitor.sell).some(good => visitor.forSale(good) > 0) );
	for(let player of village.visitors)
		if(player instanceof Player) player.marks = {};
	if(!sellers.length) return doTrades(village);

	let poor = poorestIn(village), drawn = [], real = rng, without = [];
	let replay = ()=> { let next = 0; rng = ()=> { if(next == drawn.length) drawn.push(real() ); return drawn[next++]; }; };
	try {
		for(let player of sellers) {
			let putBack = rememberAll(village, player);
			replay();
			try { without.push(countTrades(poor, ()=> doTrades(village, player) ) ); }
			finally { putBack(); }
		}
		replay();
		let day = countTrades(poor, ()=> doTrades(village) );
		sellers.forEach( (player, i)=> { player.marks = marksOf(player, day, without[i]); });
	}
	finally { rng = real; }
}

// the households with the least food and money, as for giving food away (disasters.js)
function poorestIn(village) {
	let price = village.priceOf('food') || 1, means = (pop)=> pop.stock('food') + pop.inventory.money / price;
	let homes = village.firms().filter(firm => firm.type() == 'pop' && !firm.isSoldier).map(pop => [means(pop), pop]).sort( (a, b)=> a[0] - b[0]);
	return new Set(homes.slice(0, Math.round(homes.length * POOREST) ).map( ([, pop])=> pop) );
}

// ---- counting ----
// good -> {bought: {who: {units, cost}}, sold: a Map of who sold (a trade, or a player) -> {units, cost}}
function countTrades(poor, hold) {
	let day = {};
	let add = (tally, units, cost)=> { tally.units += units; tally.cost += cost; };
	onTrade = (seller, buyer, good, units, price)=> {
		let {bought, sold} = day[good] = day[good] || {bought: {}, sold: new Map()};
		let who = sideOf(buyer), from = sideOf(seller);
		if(who instanceof Player) who = 'player';
		if(!sold.has(from) ) sold.set(from, {units: 0, cost: 0});
		add(sold.get(from), units, units * price);
		for(let group of poor.has(buyer) ? [who, 'poor'] : [who])
			add(bought[group] = bought[group] || {units: 0, cost: 0}, units, units * price);
	};
	try { hold(); }
	finally { onTrade = null; }
	return day;
}
// a player, for their cart, their warehouses and their firms, or else the trade
const sideOf = (firm)=> firm.owner || (firm instanceof Player ? firm : firm.isSoldier ? 'soldier' : firm.type() );

// good -> {sold: by the player, all: that was bought, buyers, lost}, for the goods they sold
// buyers: {who: {units, more: than without them, saved: money, for as much as they bought}}. 'poor' is part of 'pop'
// lost: {trade: money it took in less}. rivals: [{player, lost}], other players, for when there are some
function marksOf(player, day, without) {
	let marks = {}, none = {units: 0, cost: 0};
	for(let good in day) {
		let yours = day[good].sold.get(player), before = without[good] || {bought: {}, sold: new Map()};
		if(!yours || !player.sold[good]) continue; // sold by their warehouse, not from the cart
		let mark = marks[good] = {sold: player.sold[good], all: 0, buyers: {}, lost: {}, rivals: []};
		for(let {units} of day[good].sold.values() ) mark.all += units;
		for(let who in Object.assign({}, before.bought, day[good].bought) ) {
			let now = day[good].bought[who] || none, then = before.bought[who] || none;
			mark.buyers[who] = {units: now.units, more: now.units - then.units, saved: then.units && now.units ? then.cost / then.units * now.units - now.cost : 0};
		}
		for(let who of new Set([...before.sold.keys(), ...day[good].sold.keys()]) ) {
			let lost = (before.sold.get(who) || none).cost - (day[good].sold.get(who) || none).cost;
			if(who == player) continue;
			if(who instanceof Player) mark.rivals.push({player: who, lost});
			else mark.lost[who] = lost;
		}
	}
	return marks;
}

// a sale over several market days adds up. into: what's there so far, or undefined
function addMark(into, mark) {
	if(!mark) return into;
	into = into || {sold: 0, all: 0, buyers: {}, lost: {}, rivals: []};
	into.sold += mark.sold;
	into.all += mark.all;
	for(let who in mark.buyers) {
		let sum = into.buyers[who] = into.buyers[who] || {units: 0, more: 0, saved: 0};
		for(let what in sum) sum[what] += mark.buyers[who][what];
	}
	for(let who in mark.lost) into.lost[who] = (into.lost[who] || 0) + mark.lost[who];
	for(let {player, lost} of mark.rivals) {
		let rival = into.rivals.find(other => other.player == player);
		rival ? rival.lost += lost : into.rivals.push({player, lost});
	}
	return into;
}

// ---- putting it all back ----
// Remembers everything a market day can change in a village, and returns what puts it back: its firms and holdings, the other players there,
// and all they hold. Not the player left out, who neither buys nor sells then, except what the market itself writes on them
function rememberAll(village, leftOut) {
	let seen = new Set([leftOut, village]), found = [], waiting = [...village.firms(), ...village.visitors, ...village.holdings];
	let visit = (thing)=> { if(thing !== null && typeof thing == 'object' && !seen.has(thing) && !(thing instanceof Village) ) { seen.add(thing); waiting.push(thing); } };
	waiting = [...new Set(waiting)].filter(thing => thing != leftOut);
	waiting.forEach(thing => seen.add(thing) );
	while(waiting.length) {
		let thing = waiting.pop();
		if(thing instanceof Set || thing instanceof Map) {
			let entries = [...thing];
			found.push( ()=> { thing.clear(); for(let entry of entries) thing instanceof Map ? thing.set(...entry) : thing.add(entry); });
			entries.forEach(entry => thing instanceof Map ? entry.forEach(visit) : visit(entry) );
			continue;
		}
		found.push(remember(thing) );
		for(let key in thing) visit(thing[key]);
	}
	found.push(remember(leftOut), remember(village) );
	return ()=> found.forEach(putBack => putBack() );
}
// one object or list, and not what's inside the ones it holds. Money that's really a holding's (a getter) is left to the holding
function remember(thing) {
	if(Array.isArray(thing) ) {
		let items = thing.slice();
		return ()=> { thing.length = items.length; items.forEach( (item, i)=> { if(thing[i] !== item) thing[i] = item; }); };
	}
	let keys = Object.keys(thing), values = keys.map(key => thing[key]), shared = keys.indexOf('money');
	if(shared >= 0 && !Object.getOwnPropertyDescriptor(thing, 'money').get) shared = -1;
	return ()=> {
		let now = Object.keys(thing);
		// in the same order too, since goods are gone through in it
		if(now.length != keys.length || now.some( (key, i)=> key != keys[i]) )
			for(let key of now) if(key != 'money' || shared < 0) delete thing[key];
		keys.forEach( (key, i)=> { if(i != shared && thing[key] !== values[i]) thing[key] = values[i]; });
	};
}
