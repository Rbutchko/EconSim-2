// What's going on in a village's market, in words a player can use: how a price compares with its usual level,
// which way it's heading, and why. Only reads the simulation, never changes it. No DOM in here.

const PRICE_LOG_TICKS = 400;  // how far back each village's price log goes (two years)
const CHEAP = 0.8;            // this much of the usual price or less is cheap
const DEAR = 1.25;            // and this much or more is dear
const TREND_TICKS = 15;       // a price is rising or falling if it moved over this long
const TREND_SIZE = 0.1;       // by at least this much
const SOLD_LATELY = 25;       // ticks: a good that hasn't been sold for longer than this has no price today, only the last one paid. A third of a
                              // season, as long as "early spring", or 8 market days

// for showing the goods in an order that makes sense
const GOOD_GROUPS = {
	'Food': ['wheat', 'flour', 'bread', 'meat', 'ale'],
	'Wood and metal': ['lumber', 'coal', 'ore', 'metal', 'tools', 'steel'],
	'Clothing': ['wool', 'skins', 'leather', 'clothes', 'shoes'],
	'Arms and books': ['arrows', 'armor', 'books'],
	'Workers': ['labor'] // only for a player with firms of their own here, who can hire (holdings-ui.js)
};

// ---- bookkeeping, called by trade.js and buy.js ----
function openLedger(village) {
	village.ledger = {}; // good -> {offered, short}: put up for sale this market day, and wanted when there was none left
}
function ledgerOf(village, good) {
	return village.ledger[good] = village.ledger[good] || {offered: 0, short: 0};
}
function noteShortage(village, resource, amount) {
	let good = waysToGet(resource)[0][0]; // someone short of food is short of bread
	ledgerOf(village, good).short += amount;
}
function logPrices(village) {
	let days = YEAR_LENGTH / TRADE_INTERVAL; // how far back a usual price looks: about a year of market days
	for(let good in village.marketPrices) {
		let usual = village.usualPrices[good], price = village.marketPrices[good];
		village.usualPrices[good] = usual === undefined ? price : usual + (price - usual) / days;
	}
	village.priceLog.push({tick: ticks, prices: Object.assign({}, village.marketPrices), sold: Object.assign({}, village.lastSold), households: village.count('pop'), gdp: finishedSales(village)}); // sold: when each good last was, the prices are from then. households: how it's grown, see the Village tab. gdp: see gdpOf
	while(village.priceLog[0].tick < ticks - PRICE_LOG_TICKS)
		village.priceLog.shift();
	let last = village.livesLog[village.livesLog.length-1];
	if(!last || ticks - last.tick >= LIVES_EVERY) noteLives(village);
	nextDealings(village);
	voteIfDue(village);
}

// ---- how the town is doing ----
// Counted now and then, and kept for three years, for the graphs on the Village tab (the author, 2027-01-01: "all the cool and relevent things that are going on
// in the village, that may in the future impact prices, or the state of wars"). Only numbers, so a server can send them to a player's page one day
const LIVES_EVERY = 15;       // ticks between two counts: every family is looked at, and their lives change slowly
const LIVES_LOG_TICKS = 900;  // three years of them
// what a family lives by. Another kind of family goes here, in kindOf, and in CLASSES (politics.js) and CLASS_LOOKS (village-subjects.js)
const KINDS = ['worker', 'craftsman', 'artisan', 'soldier'];
const kindOf = (pop)=> pop.isSoldier ? 'soldier' : !pop.workshop ? 'worker' : inGuild(pop.workshop) ? 'artisan' : 'craftsman';
// How well a family lives, from the bottom up. Each is counted once, at the highest it has
//   0: it can't pay for a season's food (foodShort in politics.js)   1: food, and little else   2: some clothes, shoes or treats
//   3: clothes and shoes   4: its own arms too, a full set
const STEPS = 5;
function stepOf(pop, foodPrice) {
	if(foodShort(pop, foodPrice) > 0) return 0;
	if(pop.isSoldier || pop.hasAll(SOLDIER_KIT) ) return 4; // men at arms all have theirs, however worn
	let {lacking} = pop;
	return !lacking.includes('clothes') && !lacking.includes('shoes') ? 3 : lacking.length < Object.keys(pop.comfortCost).length ? 2 : 1;
}

// How many of a trade's shops are busy, slow or idle, by the share of the days they worked in about the last season. Of the ways to tell how a trade is doing that we
// tried, this one is the steadiest, and busy trades more often have more shops a year later. What they have in stock jumps around, and tells little about that.
// See notes/village-stats.md
const WORK_COUNTS = 5; // how many counts back that is: a season
const WORK_IDLE = 0.1; // less than this share of the days is idle, and GUILD_BUSY (masters.js) or more is busy
function shareWorked(firm) {
	let then = firm.lotsLog[0] || {tick: ticks - firm.ticks, lots: 0}; // a new one: since it opened
	return (firm.lotsEver - then.lots) / Math.max(LIVES_EVERY, ticks - then.tick);
}

// All of it: {kinds: {kind: families}, steps: {kind: [families on each step]}, shod: {kind: with shoes}, money: {kind, and noble: all they have}, food: foodLasts,
// gdp: gdpOf, trades: {type: {busy, slow, idle, worked: the average share of the days}}, steel: {shops: that could use steel tools, have: and have them},
// politics: politicalCount, with each class's power and the support for each policy and law}
function livesOf(village) {
	let lives = {kinds: {}, steps: {}, shod: {}, money: {noble: 0}, food: foodLasts(village), gdp: gdpOf(village), trades: {}, steel: {shops: 0, have: 0}, politics: politicalCount(village)};
	for(let kind of KINDS) {
		lives.kinds[kind] = lives.shod[kind] = lives.money[kind] = 0;
		lives.steps[kind] = Array(STEPS).fill(0);
	}
	let foodPrice = village.priceOf('food');
	for(let firm of village.firmList) {
		let type = firm.typeName;
		if(firm.bankrupt) continue;
		if(type == 'noble') lives.money.noble += firm.inventory.money;
		else if(type == 'pop') {
			let kind = kindOf(firm);
			lives.kinds[kind]++;
			lives.steps[kind][stepOf(firm, foodPrice)]++;
			lives.shod[kind] += firm.lacking.includes('shoes') ? 0 : 1;
			lives.money[kind] += firm.inventory.money;
		}
		else {
			let trade = lives.trades[type] = lives.trades[type] || {busy: 0, slow: 0, idle: 0, worked: 0}, share = shareWorked(firm);
			trade[share >= GUILD_BUSY ? 'busy' : share >= WORK_IDLE ? 'slow' : 'idle']++;
			trade.worked += share;
			if(type in STEEL_SHOPS) {
				lives.steel.shops++;
				lives.steel.have += firm.hasSteel ? 1 : 0;
			}
		}
	}
	for(let type in lives.trades) {
		let trade = lives.trades[type];
		trade.worked /= trade.busy + trade.slow + trade.idle;
	}
	return lives;
}
function noteLives(village) {
	let lives = Object.assign({tick: ticks}, livesOf(village) );
	village.livesLog.push(lives);
	addStanding(lives, politicsOf(village) ); // goes by the log, this count too
	while(village.livesLog[0].tick < ticks - LIVES_LOG_TICKS)
		village.livesLog.shift();
	for(let firm of village.firmList) {
		if(firm.typeName == 'pop' || firm.typeName == 'noble') continue;
		firm.lotsLog.push({tick: ticks, lots: firm.lotsEver});
		if(firm.lotsLog.length > WORK_COUNTS) firm.lotsLog.shift();
	}
}

// ---- the size of the economy ----
// A village's gdp (the author, 2026-12-29): the finished goods bought there in a year, by families, nobles and men at arms, at their usual prices.
// Not what trades buy of each other, or a loaf would count as wheat and flour too. It's a sum over what the market already counts. In tests it
// came within 7% of adding up what every firm really makes, and years when it's higher for each family are years with fewer poor ones
const FINISHED_GOODS = ['bread', 'meat', 'ale', 'clothes', 'shoes', 'arrows', 'armor', 'books'];
function finishedSales(village) { // on one market day
	return FINISHED_GOODS.reduce( (sum, good)=> sum + (village.roundTrades[good] ? village.roundTrades[good].amount * village.usualPrices[good] : 0), 0);
}
// over the past year. null until there has been one
function gdpOf(village) {
	if(ticks < YEAR_LENGTH) return null;
	return village.priceLog.reduce( (sum, {tick, gdp})=> sum + (tick > ticks - YEAR_LENGTH ? gdp : 0), 0);
}

// ---- reports ----
// A price as someone would know it who last heard from the village at lastTick. null if they never saw one.
function priceReport(village, good, lastTick=Infinity) {
	let log = village.priceLog.filter(entry => entry.tick <= lastTick && good in entry.prices);
	if(log.length == 0) return null;

	let last = log[log.length-1];
	let year = log.filter(entry => entry.tick > last.tick - YEAR_LENGTH);
	let usual = year.reduce( (sum, entry)=> sum + entry.prices[good], 0) / year.length;
	let before = log.filter(entry => entry.tick <= last.tick - TREND_TICKS).pop() || log[0];
	let price = last.prices[good], change = price / before.prices[good] - 1, stale = notSoldLately(last, good);
	return {
		price, usual, change,
		stale, soldAt: last.sold[good], // stale: nobody has bought any lately, so the price is an old one. soldAt: from when, or undefined if never
		level: stale ? 'normal' : price <= usual*CHEAP ? 'cheap' : price >= usual*DEAR ? 'dear' : 'normal',
		trend: change >= TREND_SIZE ? 'rising' : change <= -TREND_SIZE ? 'falling' : 'steady'
	};
}

// by what's known at an entry of the price log
const notSoldLately = (entry, good)=> !(entry.tick - entry.sold[good] <= SOLD_LATELY);

// What a good sold for between two ticks: [[{tick, price}]], oldest first, only the market days when any was sold. Split wherever it
// went unsold for longer than SOLD_LATELY, so nothing is drawn across that as if it had had a steady price
function salesOf(village, good, from, to) {
	let runs = [], last = -Infinity;
	for(let {tick, prices, sold} of village.priceLog) {
		if(tick <= from || tick > to || sold[good] !== tick) continue;
		if(tick - last > SOLD_LATELY) runs.push([]);
		runs[runs.length-1].push({tick, price: prices[good]});
		last = tick;
	}
	return runs;
}

const plural = (type)=> type.endsWith('y') ? type.slice(0, -1) + 'ies' : type + (type.endsWith('ch') ? 'es' : 's');

// what the firms of a trade are called in a village: Red Rock's coalmines are 'coal mines' (villages.js)
const tradesCalled = (type, village)=> plural(village.called[type] || type);

// what keeps a firm from working, or null if it isn't held up (having plenty unsold isn't being held up).
// A working firm uses up what it bought before the next market, so an empty shelf says nothing by itself. It's held up if it
// has made nothing for STOPPED_AFTER, and why is what kept it from buying at the last market: its price has changed since
const STOPPED_AFTER = 6; // ticks: two market days
function whatStops(firm) {
	if(isOverstocked(firm) || ticks - firm.lastMade <= STOPPED_AFTER || !firm.heldUp) return null;
	let missing = Object.keys(firm.produceCost).filter(input => !firm.has(input, firm.produceCost[input] + firm.upkeepOf(input) ) );
	if(!missing.length) return null; // it can start again
	let {why, input} = firm.heldUp;
	return why == 'none' ? "they can't get enough " + input
		: why == 'poor' ? "they can't afford " + mainInput(firm, missing)
		: mainInput(firm) + ' costs them too much';
}
// the input a firm spends most on, out of all of them or only these
function mainInput(firm, inputs=Object.keys(firm.produceCost) ) {
	let costOf = (input)=> paidInput(firm, input) * firm.village.priceOf(input);
	return inputs.slice().sort( (a, b)=> costOf(b) - costOf(a))[0];
}

// Why a good costs what it does: short sentences, most useful first. Only for a village one can see into.
// They follow the rules in adjustPrice(): sellers raise prices when they run low and cut them when they have too much,
// but don't go below what the good costs them to make.
function whyPrice(village, good) {
	let firms = village.firms().filter(firm => firm.producedGoods[good]);
	if(firms.length == 0) {
		let couldBe = Object.keys(RECIPES).some(type => good in RECIPES[type].producedGoods && village.caps[type] !== 0);
		return [couldBe ? 'Nobody here makes it any more.' : 'Nobody here makes it. (WIP)', ...(good in village.marketPrices ? [] : ['None has been sold here yet. (WIP)'])];
	}

	let why = [];
	let {offered, short} = ledgerOf(village, good);
	let sold = (village.roundTrades[good] || {amount: 0}).amount;
	let left = offered - sold;
	let comfortable = firms.reduce( (sum, firm)=> sum + TARGET_STOCK_LOTS * expectedOutput(firm, good), 0);
	let atCost = firms.filter(firm => firm.sell[good] <= costPrice(firm, good) * 1.01).length;

	if(offered == 0)
		why.push('None was for sale on the last market day.');
	else if(sold == 0 && notSoldLately({tick: ticks, sold: village.lastSold}, good) )
		why.push('There\'s some for sale, but nobody has bought any lately.');
	else if(left < comfortable*0.6)
		why.push('Sellers are running low, which pushes the price up.');
	else if(atCost >= firms.length*0.5) {
		why.push('Sellers have plenty, but most are already charging no more than it costs them to make.');
		// the input that changed their costs the most
		let changes = Object.keys(firms[0].produceCost).map(input => {
			let {price, change} = priceReport(village, input) || {price: 0, change: 0};
			return {input, change, effect: Math.abs(paidInput(firms[0], input) * price * change / (1 + change) )};
		}).sort( (a, b)=> b.effect - a.effect);
		if(Math.abs(changes[0].change) >= TREND_SIZE)
			why.push(capitalizeFirst(changes[0].input) + ' has gone ' + (changes[0].change > 0 ? 'up ' : 'down ') + Math.round(Math.abs(changes[0].change)*100) + '% lately, and they need it.');
		else
			why.push('Their biggest cost is ' + mainInput(firms[0]) + '.');
	}
	else if(left > comfortable*1.2)
		why.push('Sellers have more than they want, which pushes the price down.');
	else
		why.push('Sellers have about as much as they like to keep.');

	if(short >= Math.max(1, sold*0.05) )
		why.push('Buyers wanted ' + Math.round(short) + ' more than they could find.');

	// is the trade that makes most of it held up?
	let makers = {};
	for(let firm of firms)
		(makers[firm.type()] = makers[firm.type()] || []).push(firm);
	let type = Object.keys(makers).sort( (a, b)=> makers[b].length - makers[a].length)[0];
	let reasons = {};
	for(let firm of makers[type]) {
		let reason = whatStops(firm);
		if(reason) reasons[reason] = (reasons[reason] || 0) + 1;
	}
	let main = Object.keys(reasons).sort( (a, b)=> reasons[b] - reasons[a])[0];
	let total = makers[type].length;
	if(main && reasons[main] >= total*0.25)
		why.push(reasons[main] + ' of the ' + total + ' ' + tradesCalled(type, village) + ' have stopped work: ' + main + '.');
	if(village.events.length) { // the weather, or something else: then it's not like every year's season (events.js)
		let made = seasonal(makers[type][0], good), season = getSeasonName(currentSeason);
		return why.concat(made <= 0.8 ? 'Less of it is made this ' + season + '.' : made >= 1.2 ? 'More of it is made this ' + season + '.' : []);
	}

	let season = SEASONS[currentSeason][good];
	if(season <= 1 - 0.2 * SEASON_STRENGTH) why.push('Less of it is made in ' + getSeasonName(currentSeason) + '.');
	if(season >= 1 + 0.2 * SEASON_STRENGTH) why.push('More of it is made in ' + getSeasonName(currentSeason) + '.');
	return why;
}

const capitalizeFirst = (text)=> text[0].toUpperCase() + text.slice(1);
