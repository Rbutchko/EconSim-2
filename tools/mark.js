#!/usr/bin/env node
// The player's mark (js/mark.js) is an estimate that only watches the market. Two checks:
//
// 1. Does it leave the economy exactly as it was? The same worlds with and without it, with a player who trades, and a holding that does
//    too: every village has to come out the same to the last coin.
// 2. How close is it, and how fast? A cart of each good is sold in each village, and the same market day is also held for real without it, with
//    the same random numbers, and then put back. That's the true answer, and how the mark was worked out at first, but too slow for a server.
//
//   npm run mark                 4 worlds, a year and a half each
//   node tools/mark.js 8

'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const {inParallel, serveWorker} = require('./parallel');

const FILES = ['main', 'villages', 'ways', 'parties', 'needs', 'events', 'firms', 'nobles', 'masters', 'pricing', 'trade', 'buy', 'market', 'village-report', 'politics', 'trips', 'happenings', 'scenes', 'disasters', 'letters', 'road', 'people', 'player', 'holdings'];
const PAGE_ORDER = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').match(/js\/[\w-]+\.js/g);
const LASTS = 450;
const ROUNDS = 6; // carts of each good to compare, in each world
const GOODS = ['bread', 'meat', 'wheat', 'flour', 'ale', 'clothes', 'shoes', 'wool', 'leather', 'tools', 'ore', 'metal', 'lumber', 'arrows', 'armor', 'books', 'coal', 'steel'];

function load(marked, extra='') {
	const files = FILES.concat(marked ? ['mark'] : []).sort( (a, b)=> PAGE_ORDER.indexOf('js/' + a + '.js') - PAGE_ORDER.indexOf('js/' + b + '.js') );
	const code = files.map(file => fs.readFileSync(path.join(__dirname, '..', 'js', file + '.js'), 'utf8') ).join('\n') + extra, errors = [];
	const run = vm.runInNewContext('(function() { "use strict";' + code + '\nreturn code => eval(code); })()', {performance, console: {log() {}, error: (...words)=> errors.push(words.join(' '))} });
	run('verbose = false');
	return {run, errors};
}

// ---- 1. the same economy? ----
function world({seed, marked}) {
	const {run, errors} = load(marked);
	run('seedRandom(' + seed + '); start(undefined, THREE_VILLAGES); while(ticks < PLAYER_ARRIVES) step(); player = new Player(villages[0]); openHolding(player); player.inventory.money = 20000');
	const [one, two] = [run('player'), run('new Player(villages[0])')], villages = run('villages'), step = run('step'), home = villages[0], holding = one.holdings[0];
	two.inventory.money = 20000;
	holding.paidTo = Infinity;
	holding.putIn(5000);
	holding.hiring.setPrice(home.usualPrices.labor * 1.2);
	const goods = ['wheat', 'bread', 'ore', 'tools', 'flour'];
	let marks = 0, wrong = [];
	for(let t = 0; t < LASTS; t++) {
		if(t % 30 == 0) {
			holding.warehouses[0].setOrder('wheat', t % 60 ? 'sell' : 'buy', home.usualPrices.wheat * (t % 60 ? 0.6 : 1.3) );
			[one, two].forEach( (player, i)=> { // in Riverside, both buy and then sell; the first goes to Red Rock with it now and then
				if(!player.village) return;
				const held = player.goods().find(good => player.inventory[good] > 0);
				if(held) player.easyOrder(held, 'sell');
				else player.easyOrder(goods[(t / 30 + i) % goods.length], 'buy');
			});
		}
		if(t % 120 == 45) one.travelTo(villages[t % 240 == 45 ? 2 : 0]);
		step();
		for(const player of [one, two])
			for(const good in player.marks || {}) {
				const mark = player.marks[good];
				marks++;
				if(!(mark.sold > 0) || mark.sold > mark.all) wrong.push('tick ' + run('ticks') + ': sold ' + mark.sold + ' ' + good + ' of ' + mark.all);
				if(Object.values(player.meant.adds).concat(Object.values(player.meant.most)).some(number => !Number.isFinite(number) ) ) wrong.push('tick ' + run('ticks') + ': ' + JSON.stringify(player.meant) );
			}
	}
	return {marks, wrong, errors, rng: run('rng()'), trips: one.trips.length + two.trips.length,
		all: JSON.stringify([villages.map(village => [village.marketPrices, village.usualPrices, village.ledger, village.firms().map(firm => [firm.firmNum, firm.type(), firm.inventory, firm.sell, firm.sold, firm.offered])]),
			[one, two].map(player => [player.inventory, player.orders, player.log, player.trades.map( ({good, amount, cost, revenue})=> [good, amount, cost, revenue])]), holding.money, holding.log])};
}

// ---- 2. how close? ----
// runs inside the game's code, with all it can see
const EXACT = `
let testing = null; // {player, days: [], times}
const holdQuick = holdMarket, watch = watchMarket;
holdMarket = (village)=> testing ? holdTested(village) : holdQuick(village);
watchMarket = (village, sellers)=> { let day = watch(village, sellers); if(testing) testing.day = day; return day; };
function holdTested(village) {
	let {player, days, times} = testing;
	if(player.village != village) {
		let started = performance.now();
		holdQuick(village);
		times.plain += performance.now() - started;
		times.plainDays++;
		return;
	}
	let poor = poorestIn(village), prices = Object.assign({}, village.marketPrices), kept = ['marketPrices', 'usualPrices', 'lastSold'].map(name => [name, Object.assign({}, village[name])]), log = village.priceLog.slice();
	let drawn = [], real = rng, replay = ()=> { let next = 0; rng = ()=> { if(next == drawn.length) drawn.push(real() ); return drawn[next++]; }; };

	// without the player: what they sell is there, but nobody can pay for it, so the same random numbers are drawn
	let firms = village.firms(), started = performance.now(), putBack = rememberAll(village), trades = [], more = new Map(), saved = new Map();
	for(let good in player.sell) player.sell[good] = 1e12;
	replay();
	watcher = {opens() {}, asks() {}, trades: (seller, buyer, good, units, price)=> trades.push({seller, buyer, good, units, price})};
	doTrades(village);
	watcher = null;
	let then = new Map(firms.map(firm => [firm, Object.assign({}, firm.inventory)]) ), pricesThen = village.marketPrices;
	putBack();
	for(let [name, was] of kept) village[name] = was;
	village.priceLog = log;
	times.exact += performance.now() - started;

	replay();
	started = performance.now();
	holdQuick(village);
	times.quick += performance.now() - started;
	rng = real;
	if(!player.marks || !Object.keys(player.marks).length) return;
	for(let firm of firms) {
		let was = then.get(firm), extra = {};
		for(let good in was) if(good != 'money' && firm.inventory[good] != was[good]) extra[good] = firm.inventory[good] - was[good];
		more.set(firm, extra);
		saved.set(firm, firm.inventory.money - was.money);
	}
	let good = Object.keys(player.marks)[0], sum = (list, of)=> list.reduce( (total, one)=> total + of(one), 0);
	let mark = player.marks[good], bought = trades.filter(trade => trade.good == good), meant = whatItMeant(village, player, {trades, more, saved}, prices, poor, marksOf(player, testing.day, {trades}, poor) );
	let units = sum(bought, trade => trade.units), cost = sum(bought, trade => trade.units * trade.price), everyone = Object.keys(mark.buyers).filter(who => who != 'poor');
	let all = {units: mark.all, cost: village.roundTrades[good].cost};
	days.push({good, sold: mark.sold, revenue: mark.sold * player.sell[good],
		more: [sum(everyone, who => mark.buyers[who].more), all.units - units], cheaper: [sum(everyone, who => mark.buyers[who].saved), units ? cost / units * all.units - all.cost : 0],
		lost: [sum(Object.values(mark.lost), lost => lost), cost - (all.cost - mark.sold * player.sell[good])],
		meant: ['poorSaved', 'born', 'clothes', 'shoes', 'kits'].map(what => [player.meant.adds[what], meant.adds[what]]).concat(['spenders', 'armable'].map(what => [player.meant.most[what], meant.most[what]]) )});
}

// Remembers everything a market day can change in a village, and returns what puts it back: its firms and holdings, the players there, and all they hold
function rememberAll(village) {
	let seen = new Set([village]), found = [], waiting = [...new Set([...village.firms(), ...village.visitors, ...village.holdings])];
	let visit = (thing)=> { if(thing !== null && typeof thing == 'object' && !seen.has(thing) && !(thing instanceof Village) ) { seen.add(thing); waiting.push(thing); } };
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
	found.push(remember(village) );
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

function testAll(goods, rounds) {
	let days = [], times = {plain: 0, quick: 0, exact: 0, plainDays: 0, days: 0};
	player = new Player(villages[0]);
	travelers = [];
	for(let i = 0; i < rounds * goods.length; i++) {
		let village = villages[(i + Math.floor(i / goods.length) ) % villages.length], good = goods[i % goods.length];
		player.village = null;
		village.visitors = [];
		testing = {player, days, times};
		do { step(); } while(village.ticksToMarket() > 0);
		if(!village.marketPrices[good]) continue;
		let units = Math.floor(CART_SIZE / weightOf(good) );
		Object.assign(player, {village, visit: newVisit(village), inventory: Object.assign(player.inventory, {[good]: units}), carts: [{good, amount: units}], cargo: {[good]: {amount: units, cost: 0, from: villages.find(other => other != village)}} });
		village.visitors = [player];
		player.easyOrder(good, 'sell', [0]);
		times.days++;
		step();
		player.clearOrders();
		player.inventory[good] = 0;
	}
	testing = null;
	return {days, times};
}
`;
function compare({seed}) {
	const {run, errors} = load(true, EXACT );
	run('seedRandom(' + seed + '); start(undefined, THREE_VILLAGES); while(ticks < PLAYER_ARRIVES) step()');
	return Object.assign(run('testAll(' + JSON.stringify(GOODS) + ', ' + ROUNDS + ')'), {errors});
}
const pad = (text, width)=> String(text).padStart(width);
function printCloseness(results) {
	const days = results.flatMap(result => result.days), mean = (list)=> list.reduce( (sum, number)=> sum + number, 0) / list.length;
	console.log('\nfor a cart of each good on one market day: the estimate, the true answer, and how far off it is on an average day');
	console.log('good     days  sold |        got more       |  paid less, coppers   |    others sold less, coppers');
	for(const good of GOODS) {
		const of = days.filter(day => day.good == good);
		if(!of.length) continue;
		const three = (what, times, width)=> pad(Math.round(mean(of.map(day => day[what][0] * times) ) ), width) + pad(Math.round(mean(of.map(day => day[what][1] * times) ) ), width) + pad(Math.round(mean(of.map(day => Math.abs(day[what][0] - day[what][1]) * times) ) ), width);
		console.log(good.padEnd(8) + pad(of.length, 5) + pad(Math.round(mean(of.map(day => day.sold) ) ), 6) + ' | ' + three('more', 1, 7) + ' | ' + three('cheaper', 10, 7) + ' | ' + three('lost', 10, 9) );
	}
	console.log('\nwhat it meant, over all the days: the estimate, the true answer, and on how many days they differ');
	['poorest saved, coppers', 'new families', 'more with clothes', 'more with shoes', 'more with arms', 'more can buy comforts', 'more can afford arms'].forEach( (name, i)=> {
		const pairs = days.map(day => day.meant[i]), times = i ? 1 : 10;
		console.log(name.padEnd(24) + pad(Math.round(times * pairs.reduce( (sum, [quick])=> sum + quick, 0) ), 7) + pad(Math.round(times * pairs.reduce( (sum, [, exact])=> sum + exact, 0) ), 7) +
			pad(pairs.filter( ([quick, exact])=> Math.abs(quick - exact) > (i ? 0 : 1) ).length, 7) + ' of ' + pairs.length);
	});
	const total = (what)=> results.reduce( (sum, result)=> sum + result.times[what], 0) / results.reduce( (sum, result)=> sum + result.times.days, 0);
	console.log('\na market day takes ' + (results.reduce( (sum, result)=> sum + result.times.plain, 0) / results.reduce( (sum, result)=> sum + result.times.plainDays, 0) ).toFixed(1) + ' ms, one with the estimate ' + total('quick').toFixed(1) + ' ms, and holding it a second time to be exact adds ' + total('exact').toFixed(1) + ' ms');
}

async function main() {
	const worlds = Number(process.argv[2]) || 4, jobs = [];
	for(let seed = 1; seed <= worlds; seed++) jobs.push({seed, marked: false}, {seed, marked: true}, {seed, compare: true});
	const results = await inParallel(__filename, jobs);
	let bad = 0;
	for(let i = 0; i < jobs.length; i += 3) {
		const [without, marked, compared] = results.slice(i, i + 3);
		const same = without.all === marked.all && without.rng === marked.rng, fine = same && marked.marks > 0 && !marked.wrong.length && !marked.errors.length && !compared.errors.length;
		if(!fine) bad++;
		console.log('world ' + jobs[i].seed + ': ' + marked.marks + ' marks, ' + marked.trips + ' trips, ' + (same ? 'the same economy' : 'A DIFFERENT ECONOMY') + marked.wrong.concat(marked.errors, compared.errors).slice(0, 5).map(line => '\n  ' + line).join('') );
	}
	printCloseness(results.filter( (result, i)=> jobs[i].compare) );
	process.exitCode = bad ? 1 : 0;
}
if(!serveWorker(job => job.compare ? compare(job) : world(job) ) ) main();
