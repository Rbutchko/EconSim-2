// Trip reports: what a cargo cost, what the player hoped to get for it, what they got, and what made the difference.
// A trip is one visit to a village where something from elsewhere was sold. Goods that were bought and sold in the same village
// were held, not brought there, so each cargo of those gets a report of its own. No DOM in here; player-ui.js shows the reports.

const ABOUT_THE_SAME = 0.05; // prices this close together count as equal

function newVisit(village) {
	return {village, tick: ticks, prices: Object.assign({}, village.marketPrices), sales: {}, timesSold: 0, held: false};
}

// the report a sale belongs in
function reportFor(player, cargo) {
	let stay = player.visit;
	if(cargo.from != stay.village) return stay;
	if(!cargo.report || cargo.report.stay != stay)
		cargo.report = Object.assign(newVisit(stay.village), {held: true, stay});
	return cargo.report;
}

// is it about the stay the player is on now?
const isFromThisStay = (player, report)=> report == player.visit || report.stay == player.visit;

// ---- bookkeeping, called by the player when an order fills ----
function loadCargo(player, good, amount, money) {
	let cargo = player.cargo[good] = player.cargo[good] || {amount: 0, cost: 0, from: player.village};
	cargo.amount += amount;
	cargo.cost += money;
	cargo.from = player.village; // if it came from several places, the last one
}

// goods from the cart that are used instead of sold. What they cost isn't counted as a loss on the rest
function useCargo(player, good, amount) {
	let cargo = player.cargo[good];
	player.inventory[good] -= amount;
	if(!cargo) return;
	cargo.cost -= cargo.cost * amount / cargo.amount;
	cargo.amount -= amount;
	if(cargo.amount <= 0)
		delete player.cargo[good];
}

function recordSale(player, good, amount, money) {
	let cargo = player.cargo[good], visit = reportFor(player, cargo);
	if(!visit.sales[good]) {
		visit.sales[good] = {
			amount: 0, cost: 0, revenue: 0,
			from: cargo.from,
			hopedFor: cargo.from == visit.village ? undefined : cargo.hopedFor, // sold where it was bought: no trip, no hopes
			newsAge: visit.tick - cargo.heardAt,
			onArrival: visit.prices[good],
			quick: !!player.orders[good].startPrice, // sold with the one-click button
			elsewhere: {}, // village -> what it went for there on the day they arrived here, once they've been there since (hearElsewhere)
			why: whyPrice(visit.village, good)[0]
		};
	}
	// the one with the latest sale comes first
	player.trips = [visit].concat(player.trips.filter(other => other != visit) );

	visit.timesSold++;

	let cost = cargo.cost * amount / cargo.amount; // its share of what the whole cargo cost
	let sale = visit.sales[good];
	sale.amount += amount;
	sale.cost += cost;
	sale.revenue += money;
	if(player.marks) { // what it changed here, and what that meant (mark.js)
		sale.mark = addMark(sale.mark, player.marks[good]);
		visit.meant = addMeaning(visit.meant, player.meant);
	}
	// the same cargo sold over several market days in one village is one trade
	let trade = cargo.trade;
	if(!trade || trade.village != visit.village) {
		trade = cargo.trade = {good, from: cargo.from, village: visit.village, tick: ticks, amount: 0, cost: 0, revenue: 0};
		player.trades.push(trade);
	}
	trade.amount += amount;
	trade.cost += cost;
	trade.revenue += money;
	cargo.amount -= amount;
	cargo.cost -= cost;
	if(cargo.amount <= 0)
		delete player.cargo[good];
}

// In a village, they see what its prices have been, as on the chart: so also what it would have paid for what they sold elsewhere. What a good
// goes for in the other town at the time says how well they chose. Whether waiting would have paid more doesn't: that's mostly luck
// (tests of 2026-12-29: over 10 trips the first tells a trader who picks the best looking deal from one who picks any good one 77% of the time,
// the second 49%)
function hearElsewhere(player, village) {
	for(let trip of player.trips) {
		if(trip.held || trip.village == village || village.priceLog.length == 0 || trip.tick < village.priceLog[0].tick) continue;
		let day = village.priceLog.filter(entry => entry.tick <= trip.tick).pop();
		for(let good in trip.sales) {
			let {from, elsewhere} = trip.sales[good];
			if(from != village && good in day.prices && !notSoldLately(day, good) )
				elsewhere[village.name] = day.prices[good];
		}
	}
}

// ---- records ----
const RECORDS_SHOWN = 10;
const tradeProfit = (trade)=> trade.revenue - trade.cost;

function recordsOf(player) {
	let byProfit = player.trades.slice().sort( (a, b)=> tradeProfit(b) - tradeProfit(a));
	let gains = byProfit.filter(trade => tradeProfit(trade) > 0);
	let losses = byProfit.filter(trade => tradeProfit(trade) < 0).reverse();
	let byGood = {};
	for(let trade of player.trades)
		byGood[trade.good] = (byGood[trade.good] || 0) + tradeProfit(trade);
	let bestGood = Object.keys(byGood).sort( (a, b)=> byGood[b] - byGood[a])[0];
	return {
		recent: player.trades.slice(-RECORDS_SHOWN).reverse(),
		best: gains.slice(0, RECORDS_SHOWN),
		worst: losses.slice(0, RECORDS_SHOWN),
		trades: player.trades.length,
		gains: gains.length,
		profit: player.trades.reduce( (sum, trade)=> sum + tradeProfit(trade), 0),
		bestGood: byGood[bestGood] > 0 ? {good: bestGood, profit: byGood[bestGood]} : null
	};
}

// ---- reports ----
function tripProfit(visit) {
	return Object.values(visit.sales).reduce( (sum, sale)=> sum + sale.revenue - sale.cost, 0);
}

// trips are compared with trips, and held goods with held goods
const sameKind = (trips, visit)=> trips.filter(other => other.held == visit.held);
const isBestTrip = (trips, visit)=> sameKind(trips, visit).length > 1 && tripProfit(visit) > 0
	&& sameKind(trips, visit).every(other => other == visit || tripProfit(other) < tripProfit(visit) );

const percent = (ratio)=> Math.round(Math.abs(ratio - 1) * 100) + '%';

// what happened to the price, as short sentences: since the last visit, and while selling. Says nothing about what the player expected
function whatHappened(visit, good) {
	let sale = visit.sales[good], got = sale.revenue / sale.amount;
	if(!sale.onArrival || sale.from == visit.village) return [];

	let story = [];
	if(sale.hopedFor) {
		let moved = sale.onArrival / sale.hopedFor;
		if(Math.abs(moved - 1) <= ABOUT_THE_SAME)
			story.push('The price was about the same as on your last visit, ' + sale.newsAge + ' ticks before.');
		else {
			story.push('Since your last visit, ' + sale.newsAge + ' ticks before, the price had ' + (moved > 1 ? 'gone up ' : 'fallen ') + percent(moved) + '.');
			// only give the reason if it's one that moves the price that way
			if(moved > 1 ? sale.why.includes('running low') || sale.why.includes('None was') : sale.why.includes('more than they want') )
				story.push(sale.why);
		}
	}
	let kept = got / sale.onArrival;
	if(kept < 1 - ABOUT_THE_SAME)
		story.push('You sold for ' + percent(kept) + ' less than the price when you arrived' + (kept >= EASY_SELL*(1 - ABOUT_THE_SAME) && sale.quick ? ', because a quick sale asks a little under the market.'
			: ': there were not enough buyers at the higher price.') );
	else if(kept > 1 + ABOUT_THE_SAME)
		story.push('You got ' + percent(kept) + ' more than the price when you arrived.');
	return story;
}
