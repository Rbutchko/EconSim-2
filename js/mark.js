// The player's mark on a village: what they changed there on the days they sold something, and what that meant for the people (the author,
// 2026-12-29: "How did *you* impact the world?", and then "we need a little bit more of the so what").
//
// An estimate, and a cheap one, since there will be many players on one server (the author). The market is held once, as always, and watched:
// who asked for the goods the player sells, how much they wanted, what they could pay, and what was on offer. Then only those buyers go
// through the offers again, without the player's. Holding the whole market a second time says nearly the same (tools/mark.js compares them)
// and costs more than ten times as much. Watching draws no random numbers and changes nothing, so the game goes on exactly as without it.
// Only that day: what it leads to later isn't known, like sellers who run low after the player bought a lot. The trip report shows it (trips.js, player-ui.js). No DOM in here. The headless tools
// that don't load this file just hold the market.

const POOREST = 1/3; // the share of the households counted as the poorest, by the food and money they have

// one market day, with what each player who sells there changes. In place of doTrades
function holdMarket(village) {
	let traders = village.visitors.filter(visitor => visitor instanceof Player && tradedBy(visitor).length);
	for(let player of village.visitors)
		if(player instanceof Player) player.marks = player.meant = null;
	if(!traders.length) return doTrades(village);

	let poor = poorestIn(village), prices = Object.assign({}, village.marketPrices), day = watchMarket(village, traders);
	for(let player of traders) {
		let without = dayWithout(day, player);
		player.marks = marksOf(player, day, without, poor);
		player.meant = whatItMeant(village, player, without, prices, poor, player.marks);
		player.impact[village.name] = addMeaning(player.impact[village.name], player.meant); // all they've changed here, for the Character tab
	}
}
// the goods they have on sale today, and the ones they're out to buy
const tradedBy = (player)=> Object.keys(player.orders).filter(good => player.orders[good].side == 'buy' || player.forSale(good) > 0);

// the households with the least food and money, as for giving food away (disasters.js)
function poorestIn(village) {
	let price = village.priceOf('food') || 1, means = (pop)=> pop.stock('food') + pop.inventory.money / price;
	let homes = village.firms().filter(firm => firm.type() == 'pop' && !firm.isSoldier).map(pop => [means(pop), pop]).sort( (a, b)=> a[0] - b[0]);
	return new Set(homes.slice(0, Math.round(homes.length * POOREST) ).map( ([, pop])=> pop) );
}

// ---- watching the day ----
// Holds the market, and returns {offers, asks}: what was on offer as it opened, and every time someone went to buy one of the goods these players
// trade, or another that will do instead (needs.js)
// an ask: {firm, resource, amount, maxPrice, money: that it could spend, trades, lot: what a lot's inputs cost, for a firm that buys them by the lot}
function watchMarket(village, players) {
	let goods = new Set(players.flatMap(tradedBy) ), offers = {}, asks = [], ask = null;
	let near = withSubstitutes(goods), all = withSubstitutes(near);
	watcher = {
		opens(opening) {
			for(let good of all) if(opening[good]) offers[good] = opening[good].map(offer => offer.slice() );
		},
		asks(firm, resource, amount, maxPrice) {
			ask = null;
			if(!waysToGet(resource).some( ([good])=> near.has(good) ) ) return;
			// inputs, and not upkeep or an expansion? Then it only buys what a whole lot takes, when that pays (buyInputs in buy.js)
			let each = (firm.produceCost || {})[resource], kept = each ? firm.reserve(resource) : 0, upTo = amount + firm.stock(resource); // a cart or a warehouse makes nothing
			let byTheLot = each > 0 && maxPrice == Infinity && upTo > kept && upTo <= kept + INPUT_STOCK_LOTS * each && !fromStore(firm, resource, each);
			ask = {firm, resource, amount, maxPrice, money: spendableMoney(firm), trades: [], lot: byTheLot ? firm.lotCost : null};
			asks.push(ask);
		},
		trades(seller, buyer, good, units, price) {
			if(ask) ask.trades.push({seller, buyer, good, units, price});
		}
	};
	try { doTrades(village); }
	finally { watcher = null; }
	return {offers, asks};
}
// these goods, and the others that cover the same needs
function withSubstitutes(goods) {
	let all = new Set(goods);
	for(let need in NEEDS)
		if(Object.keys(NEEDS[need]).some(good => goods.has(good) ) )
			for(let good in NEEDS[need]) all.add(good);
	return all;
}

// The same buyers in the same order, without this player: neither what they had on offer nor what they bought. What someone went without at one ask, they want at the next, and
// what they paid more, they can't spend again
// {trades, more: firm -> {good: how much more of it they have with the player there}, saved: firm -> money, that they have more of now}
function dayWithout({offers, asks}, player) {
	let left = {}, trades = [], more = new Map(), saved = new Map(), others = new Map();
	let pays = (firm, money)=> saved.set(firm, (saved.get(firm) || 0) + money);
	for(let good in offers)
		left[good] = offers[good].filter(offer => offer[SELLER] != player).map(offer => offer.slice() );
	for(let {firm, resource, amount, maxPrice, money, trades: real, lot} of asks) {
		if(firm == player) {
			for(let {seller, units, price} of real) pays(seller, units * price);
			continue;
		}
		let extra = more.get(firm), paid = 0, bought = 0, spent = 0, offer;
		if(!extra) more.set(firm, extra = {});
		for(let [good, worth] of waysToGet(resource) ) amount += (extra[good] || 0) * worth;
		money -= saved.get(firm) || 0;
		for(let {seller, good, units, price} of real) {
			extra[good] = (extra[good] || 0) + units;
			bought += units;
			paid += units * price;
			pays(seller, units * price);
		}
		if(lot !== null && bought > 0) {
			let each = firm.produceCost[resource], cost = quote(left, resource, each), first = resource == Object.keys(firm.produceCost)[0];
			if(!others.has(firm) ) others.set(firm, lot - paid / bought * each); // its other inputs, by the first lot it buys: the quote is from then
			let lotThen = others.get(firm) + cost;
			if(cost === null || (first ? lotThen : cost) > money || !isProfitable(firm, lotThen, marginOf(firm) ) ) amount = 0;
		}
		while(amount > 0 && (offer = bestOffer(left, resource) ) ) { // as in buyFromSellers
			let {good, worth, seller} = offer, price = seller[PRICE];
			let units = price > maxPrice ? 0 : Math.min(Math.ceil(amount / worth), seller[AVAILABLE], Math.floor( (money - spent) / price) );
			if(units <= 0) break;
			trades.push({seller: seller[SELLER], buyer: firm, good, units, price});
			pays(seller[SELLER], -units * price);
			spent += units * price;
			amount -= units * worth;
			extra[good] = (extra[good] || 0) - units;
			seller[AVAILABLE] -= units;
			if(seller[AVAILABLE] == 0) left[good].shift();
		}
		pays(firm, spent - paid);
	}
	return {trades, more, saved};
}

// ---- who got more, who paid less, who sold less ----
// good -> {bought: {who: {units, cost}}, sold: a Map of who sold (a trade, or a player) -> {units, cost}}
function countTrades(trades, poor) {
	let day = {};
	for(let {seller, buyer, good, units, price} of trades) {
		let {bought, sold} = day[good] = day[good] || {bought: {}, sold: new Map()};
		let who = sideOf(buyer), from = sideOf(seller);
		if(who instanceof Player) who = 'player';
		if(!sold.has(from) ) sold.set(from, {units: 0, cost: 0});
		let tallies = [sold.get(from), bought[who] = bought[who] || {units: 0, cost: 0}];
		if(poor.has(buyer) ) tallies.push(bought.poor = bought.poor || {units: 0, cost: 0});
		for(let tally of tallies) {
			tally.units += units;
			tally.cost += units * price;
		}
	}
	return day;
}
// a player, for their cart, their warehouses and their firms, or else the trade
const sideOf = (firm)=> firm.owner || (firm instanceof Player ? firm : firm.isSoldier ? 'soldier' : firm.type() );

// good -> {sold: by the player, all: that was bought, buyers, lost, usual, rivals}, for the goods they sold
// buyers: {who: {units, paid, more: than without them, saved: money, for as much as they bought}}. 'poor' is part of 'pop'
// lost: {trade: money it took in less}, usual: {trade: what it would have taken in}. rivals: [{player, lost}], other players, for when there are some
function marksOf(player, {asks}, without, poor) {
	let marks = {}, none = {units: 0, cost: 0};
	let day = countTrades(asks.flatMap(ask => ask.trades), poor), then = countTrades(without.trades, poor);
	for(let good in day) {
		let yours = day[good].sold.get(player), before = then[good] || {bought: {}, sold: new Map()};
		if(!yours || !player.sold[good]) continue; // sold by their warehouse, not from the cart
		let mark = marks[good] = {sold: player.sold[good], all: 0, buyers: {}, lost: {}, usual: {}, rivals: []};
		for(let {units} of day[good].sold.values() ) mark.all += units;
		for(let who in Object.assign({}, before.bought, day[good].bought) ) {
			let now = day[good].bought[who] || none, had = before.bought[who] || none;
			mark.buyers[who] = {units: now.units, paid: now.cost, more: now.units - had.units, saved: had.units && now.units ? had.cost / had.units * now.units - now.cost : 0};
		}
		for(let who of new Set([...before.sold.keys(), ...day[good].sold.keys()]) ) {
			let lost = (before.sold.get(who) || none).cost - (day[good].sold.get(who) || none).cost;
			if(who == player) continue;
			if(who instanceof Player) mark.rivals.push({player: who, lost});
			else {
				mark.lost[who] = lost;
				mark.usual[who] = (before.sold.get(who) || none).cost;
			}
		}
	}
	return marks;
}

// a sale over several market days adds up. into: what's there so far, or undefined
function addMark(into, mark) {
	if(!mark) return into;
	into = into || {sold: 0, all: 0, buyers: {}, lost: {}, usual: {}, rivals: []};
	into.sold += mark.sold;
	into.all += mark.all;
	for(let who in mark.buyers) {
		let sum = into.buyers[who] = into.buyers[who] || {units: 0, paid: 0, more: 0, saved: 0};
		for(let what in sum) sum[what] += mark.buyers[who][what];
	}
	for(let what of ['lost', 'usual'])
		for(let who in mark[what]) into[what][who] = (into[what][who] || 0) + mark[what][who];
	for(let {player, lost} of mark.rivals) {
		let rival = into.rivals.find(other => other.player == player);
		rival ? rival.lost += lost : into.rivals.push({player, lost});
	}
	return into;
}

// what part of a village's gdp the player brought there in the past year, 0 to 1 (gdpOf in market.js)
function shareOfGdp(player, village) {
	let brought = player.trades.reduce( (sum, trade)=> sum + (trade.village == village && trade.from != village && trade.tick > ticks - YEAR_LENGTH && FINISHED_GOODS.includes(trade.good)
		? trade.amount * village.usualPrices[trade.good] : 0), 0);
	return brought && brought / gdpOf(village);
}

// ---- so what ----
// What it meant for the people, by the rules they live by (Pop in firms.js, Noble in nobles.js): each household as it is now, next to how it
// would have been without the player that day. All that they sold there together. prices: as the market opened
// adds: these add up over the days of a sale. most: these are how things stood on a day, so the best day counts. The rest is how it was last
//   adds: {poorSaved: money the poorest paid less for as much as they bought, clothes, shoes: households that have enough of it now, working: that
//     have the food to work more, kits: that own a full set of arms now, fit: men at arms who have what they need to go on serving, born: families
//     that start a new one, as they can afford it now, spared: that would have starved}
//   most: {spenders: households that now have enough put by to spend on comforts, armable: and on arms}
//   homes, poor: how many. poorHeld: the money the poorest have.
//   men: men at arms. ready: households with a full set of arms that don't serve. canPay: could a noble pay for one more?
function whatItMeant(village, player, {trades, more, saved}, prices, poor, marks) {
	let adds = {poorSaved: 0, clothes: 0, shoes: 0, working: 0, kits: 0, fit: 0, born: 0, spared: 0}, most = {spenders: 0, armable: 0};
	let homes = 0, poorHeld = 0, ready = 0, pricesThen = Object.assign({}, village.marketPrices), sums = {};
	for(let {good, units, price} of trades) {
		sums[good] = sums[good] || {units: 0, cost: 0};
		sums[good].units += units;
		sums[good].cost += units * price;
	}
	for(let good of new Set([...Object.keys(player.sold), ...Object.keys(player.orders)]) ) // what they'd have gone for
		pricesThen[good] = sums[good] ? sums[good].cost / sums[good].units : prices[good];
	// what a household wants to have put by before it buys comforts, and before it buys arms
	let kitCost = (at)=> Object.keys(SOLDIER_KIT).reduce( (sum, good)=> sum + SOLDIER_KIT[good] * (at[good] || 0), 0);
	let safe = (at)=> RAINY_DAY_UPKEEPS * cheapestIn(at, 'food'), arming = (at)=> kitCost(at) > 0 ? ARMING_SAVINGS * kitCost(at) : Infinity;
	let now = village.marketPrices, safeNow = safe(now), safeThen = safe(pricesThen), armingNow = arming(now), armingThen = arming(pricesThen);

	// would it start a new family now, with this much money and food, at this price of food? As in wantsToExpand and tick
	let grows = (pop, money, food, foodCost)=> pop.mayGrow() && isProfitable(pop, pop.lotCost, EXPAND_MARGIN) && food >= pop.expandReady.food
		&& money - RAINY_DAY_UPKEEPS * pop.upkeepCost.food * foodCost >= EXPAND_SAVINGS * (startupMoney(pop) + pop.expandCost.food * foodCost);
	let foodNow = cheapestIn(now, 'food'), foodThen = cheapestIn(pricesThen, 'food');

	for(let pop of village.firms() ) {
		if(pop.type() != 'pop') continue;
		let {money} = pop.inventory, extra = more.get(pop) || {}, gain = saved.get(pop) || 0;
		let had = (resource)=> waysToGet(resource).reduce( (sum, [good, worth])=> sum - (extra[good] || 0) * worth, pop.stock(resource) );
		// does it have all of these now, and didn't it before?
		let turned = (needed)=> pop.hasAll(needed) && Object.keys(needed).some(resource => had(resource) < needed[resource]);
		if(pop.isSoldier) {
			if(turned(SOLDIER_UPKEEP) ) adds.fit++;
			continue;
		}
		homes++;
		if(poor.has(pop) ) poorHeld += money;
		adds.born += grows(pop, money, pop.stock('food'), foodNow) - grows(pop, money - gain, had('food'), foodThen);
		// it dies when it hasn't enough to eat on the day of its upkeep
		let due = ( (pop.upkeepInterval - pop.ticks) % UPKEEP_PERIOD + UPKEEP_PERIOD) % UPKEEP_PERIOD || UPKEEP_PERIOD;
		if(due <= TRADE_INTERVAL && pop.stock('food') >= pop.upkeepCost.food && had('food') < pop.upkeepCost.food) adds.spared++;
		let keeps = pop.upkeepCost.food;
		most.spenders += (money >= safeNow * keeps) - (money - gain >= safeThen * keeps);
		most.armable += (money - safeNow * keeps >= armingNow) - (money - gain - safeThen * keeps >= armingThen);
		if(pop.hasAll(SOLDIER_KIT) && !pop.workshop) ready++;
		if(!more.has(pop) ) continue;
		for(let good of ['clothes', 'shoes'])
			if(turned({[good]: COMFORTS[good]}) ) adds[good]++;
		if(turned(SOLDIER_KIT) ) adds.kits++;
		// as in Pop.toMarket: a run of work a tick until the next market, as far as the food goes
		let runs = (food)=> Math.max(0, Math.min(TRADE_INTERVAL, Math.floor( (food - pop.reserve('food') ) / pop.produceCost.food) ) );
		if(pop.works() && runs(pop.stock('food') ) > runs(had('food') ) ) adds.working++;
	}
	for(let {buyers} of Object.values(marks) ) if(buyers.poor) adds.poorSaved += buyers.poor.saved;
	let pay = village.nobles.length ? village.nobles[0].soldierPay() : Infinity;
	return {adds, most, homes, poor: poor.size, poorHeld, men: village.menAtArms(), ready,
		canPay: village.nobles.some(noble => noble.has('money', pay * PAY_IN_RESERVE * (noble.soldiers.length + 1) ) )};
}

// over the days of a sale. A day on which several goods were sold counts once
function addMeaning(into, meant) {
	if(!meant || (into && into.last == meant) ) return into;
	let sum = Object.assign({}, meant, {last: meant});
	if(into) {
		sum.adds = Object.assign({}, meant.adds);
		sum.most = Object.assign({}, meant.most);
		for(let what in sum.adds) sum.adds[what] += into.adds[what];
		for(let what in sum.most) sum.most[what] = Math.max(sum.most[what], into.most[what]);
	}
	return sum;
}
