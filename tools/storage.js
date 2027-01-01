#!/usr/bin/env node
// Storage trading: an outside trader (a stand-in for players) buys wheat in one village while it's cheap in the year and sells
// it back in the same village when it's dear, every year for three years, then stops for a year. How does that change the
// village, and how big can it get before the market is saturated and each unit earns less?
//
//   node tools/storage.js --curve                      wheat's price over the year in each village, with no trader
//   node tools/storage.js --run out.jsonl [--seeds 1,2,3] [--villages Riverside]
//   node tools/storage.js --report out.jsonl
//   --variant mines+health  runs the world with settings from tools/lean.js; --sizes cart:1,flow:0.25 only these sizes
//
// The world runs THREE_VILLAGES to tick 600, as in tools/influence.js (whose baselines and chance comparison this follows), then
// the trader comes. The year's cheap and dear seasons come from --curve: WINDOWS below. Sizes:
//   cart N: N carts (200 wheat each) bought from tick 210 of the year, the bottom of the harvest, and all offered from tick 90, near the
//           top of the spring
//   flow x: x times the village's normal daily wheat volume bid for on every market day of the cheap season, and the stock sold
//           off evenly over the market days of the dear one
// Buying bids 1.15 x the last price (at most twice the usual price), selling asks 0.9 x it (at least half the usual price):
// the player's easy orders. Profit is what the sales brought in less what the wheat cost; the trader pays no tolls or upkeep.

'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const {inParallel, serveWorker} = require('./parallel');

const ROOT = path.join(__dirname, '..');
const CORE_FILES = ['main.js', 'villages.js', 'ways.js', 'parties.js', 'needs.js', 'events.js', 'firms.js', 'nobles.js', 'masters.js', 'pricing.js', 'trade.js', 'buy.js', 'market.js', 'village-report.js', 'politics.js', 'trips.js', 'happenings.js', 'scenes.js', 'disasters.js', 'letters.js', 'road.js', 'people.js', 'player.js'];
const PAGE_ORDER = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').match(/js\/[\w-]+\.js/g);
CORE_FILES.sort( (a, b)=> PAGE_ORDER.indexOf('js/' + a) - PAGE_ORDER.indexOf('js/' + b) );
const VILLAGES = ['Riverside', 'Red Rock', 'Crestwood'];
const TYPES = ['mine', 'smith', 'forester', 'farm', 'mill', 'baker', 'refinery', 'mint', 'ranch', 'tailor', 'tanner', 'cobbler', 'hunter', 'fletcher', 'armorer', 'bookmaker', 'pop', 'noble'];
const KEY = ['farm', 'mill', 'baker', 'forester', 'mine', 'refinery', 'smith', 'ranch', 'tanner', 'cobbler'];
const GOOD = 'wheat', CART = 200, YEAR = 300, SEASON = 75, BIN = 15;
const T0 = 600, TRADE_YEARS = 3, END = T0 + (TRADE_YEARS + 2) * YEAR; // the last wheat is sold in year 4; year 5 is the one after
const ASK = 0.9, FLOOR = 0.5, BID = 1.15, CEIL = 2, BASE_MONEY = 1e12;
// tick of the year [from, to) of the cheapest and the dearest 75 ticks, from --curve: the same in all three villages, the harvest
// and the spring before it
const WINDOWS = {buy: [180, 255], sell: [75, 150]};
// a cart is bought and sold all at once, at the year's cheapest and dearest times
const CART_BUY = 210, CART_SELL = 90;
const SIZES = [['cart', 1], ['cart', 5], ['cart', 25], ['cart', 100], ['flow', 0.01], ['flow', 0.03], ['flow', 0.1], ['flow', 0.25], ['flow', 0.5], ['flow', 1], ['flow', 2], ['flow', 4]];
const NULLS = [['arrows', 'sell'], ['ore', 'sell'], ['tools', 'buy'], ['lumber', 'sell'], ['books', 'buy'], ['wheat', 'sell']];

// variant: settings tried in tools/lean.js, patched into the loaded copy (job.variant). Without one, the game as it is
function loadSim(variant) {
	const code = variant ? require('./lean').patched(variant) : CORE_FILES.map(file => fs.readFileSync(path.join(ROOT, 'js', file), 'utf8') ).join('\n');
	return vm.runInThisContext('(function(console) { "use strict";' + code + '\nreturn code => eval(code); })',
		{filename: 'econsim-core'})({log() {}, error() {} });
}

const inWindow = (t, [a, b]) => { const y = t % YEAR; return a < b ? y >= a && y < b : y >= a || y < b; };

// the trader, made inside the simulation so it can use its trading functions (see AGENT in influence.js). It must not have a
// "store": buyFromSellers takes that for a firm's own pantry
const AGENT = `(function(village) {
	let a = Object.create(Firm.prototype);
	Object.assign(a, {village, typeName: 'trader', inventory: {money: ${BASE_MONEY}}, sell: {}, sold: {}, offered: {}, upkeepCost: {}, produceCost: {},
		producedGoods: {}, moneyToSave: 0, bankrupt: false, firmNum: -1, plan: null, held: 0, today: null, log: []});
	for(let g in STARTING_PRICES) a.inventory[g] = 0;
	a.forSale = function(good) { return this.inventory[good]; };
	a.buy = function(pc) {
		let d = this.today;
		if(!d || !(d.want > 0) ) return;
		let had = this.inventory[d.good], m = this.inventory.money;
		buyFromSellers(this, pc, d.good, Math.floor(d.want), Math.min(d.market * ${BID}, d.usual * ${CEIL}) );
		let got = this.inventory[d.good] - had;
		d.bought += got; d.cost += m - this.inventory.money;
		this.inventory[d.good] -= got; this.held += got; // into the cart
	};
	a.afterMarket = function() {
		let d = this.today;
		if(!d) return;
		d.sold = d.offer - this.inventory[d.good];
		this.held -= d.sold;
		d.revenue = this.inventory.money - ${BASE_MONEY} + d.cost;
		this.inventory[d.good] = 0; this.inventory.money = ${BASE_MONEY}; this.sell = {};
		if(d.bought || d.sold || d.want || d.offer) this.log.push(d);
		this.today = null;
	};
	// before a market day: what to buy and what to offer
	a.plan_ = function(good, want, offer, usual) {
		let market = village.marketPrices[good] || usual;
		this.today = {good, want, offer, usual, market, bought: 0, cost: 0, sold: 0, revenue: 0, tick: ticks};
		if(offer > 0) { this.inventory[good] = offer; this.sell[good] = Math.max(market * ${ASK}, usual * ${FLOOR}); }
	};
	village.visitors.push(a);
	return a;
})`;

// how the trader trades on a market day at tick t. job.mode 'cart': all at once; 'flow': spread over the season
function dayPlan(job, agent, t, volume, days) {
	if(job.null) { if(agent.nullDone) return null; agent.nullDone = true; return job.dir == 'sell' ? {want: 0, offer: 1} : {want: 1, offer: 0}; } // the first market day
	if(job.mode == 'none') return null;
	if(inWindow(t, WINDOWS.buy) ) {
		if(t >= T0 + TRADE_YEARS * YEAR) return null;
		if(job.mode == 'cart') { if(t % YEAR < CART_BUY) return null; const left = job.size * CART - (agent.boughtThisYear || 0); return left > 0 ? {want: left, offer: 0} : null; }
		return {want: Math.max(1, Math.round(job.size * volume) ), offer: 0};
	}
	if(inWindow(t, WINDOWS.sell) && agent.held > 0) {
		if(job.mode == 'cart') return t % YEAR < CART_SELL ? null : {want: 0, offer: agent.held};
		const left = Math.max(1, days.sellLeft);
		return {want: 0, offer: Math.min(agent.held, Math.ceil(agent.held / left) )};
	}
	return null;
}

function villageState(v) {
	let money = 0, wheat = 0;
	for(const f of v.firmList) { money += f.inventory.money; wheat += f.inventory[GOOD]; }
	const counts = {};
	for(const t of TYPES) counts[t] = v.count(t);
	// with a variant from tools/lean.js: the share of upkeeps with food security under 3 upkeeps, and households' health
	const h = v.hunger_, pops = v.firmList.filter(f => f.type() == 'pop' && !f.bankrupt);
	const hungry = h && h[0] ? h[3] / h[0] : null;
	if(h) v.hunger_ = [0, 0, 0, 0, 0];
	const health = pops.length && pops[0].health !== undefined ? pops.reduce( (x, f)=> x + f.health, 0) / pops.length : null;
	return {money, wheat, counts, hungry, health};
}

// job: {seed, village, mode: 'none' | 'cart' | 'flow', size} or a null run {seed, village, good, dir, null: true}
function runJob(job) {
	const r = loadSim(job.variant);
	r('seedRandom(' + job.seed + '); start(100, THREE_VILLAGES);');
	const step = r('step'), V = r('villages'), ticks = () => r('ticks');
	const target = V.find(v => v.name == job.village);
	const usual = () => target.usualPrices[job.null ? job.good : GOOD];
	let volume = 0, volDays = 0, agent = null;
	const out = {}, bins = {};
	for(const v of V) { out[v.name] = {seasons: []}; bins[v.name] = []; }
	let acc = {};
	const newAcc = () => { for(const v of V) acc[v.name] = {wheat: 0, wn: 0, bread: 0, bn: 0, vol: 0}; };
	newAcc();
	// market days of the dear season still to come, for spreading the sales over it
	const SELL_DAYS = Math.round( (WINDOWS.sell[1] - WINDOWS.sell[0] + YEAR) % YEAR / 3);
	let sellLeft = SELL_DAYS, yearBought = -1;
	while(ticks() < END) {
		const t = ticks();
		if(t == T0) { volume /= volDays; agent = r(AGENT)(target); }
		const market = V.map(v => v.ticksToMarket() == 0);
		if(agent && market[V.indexOf(target)]) {
			const yr = Math.floor( (t - WINDOWS.buy[0] + YEAR) / YEAR);
			if(yr != yearBought) { agent.boughtThisYear = 0; yearBought = yr; }
			if(!inWindow(t, WINDOWS.sell) ) sellLeft = SELL_DAYS;
			const p = dayPlan(job, agent, t, volume, {sellLeft});
			if(inWindow(t, WINDOWS.sell) ) sellLeft--;
			if(p) agent.plan_(job.null ? job.good : GOOD, p.want, p.offer, usual() );
		}
		step();
		if(agent && agent.log.length && agent.log[agent.log.length - 1].tick == t) agent.boughtThisYear += agent.log[agent.log.length - 1].bought;
		V.forEach( (v, i)=> {
			if(!market[i]) return;
			const tr = v.roundTrades[GOOD] ? v.roundTrades[GOOD].amount : 0;
			if(v == target && t >= T0 - YEAR && t < T0) { volume += tr; volDays++; }
			if(t >= T0 - YEAR) {
				const b = Math.floor( (t - (T0 - YEAR) ) / BIN), B = bins[v.name];
				B[b] = B[b] || [0, 0];
				if(v.marketPrices[GOOD]) { B[b][0] += v.marketPrices[GOOD]; B[b][1]++; }
			}
			const a = acc[v.name];
			if(v.marketPrices[GOOD]) { a.wheat += v.marketPrices[GOOD]; a.wn++; }
			if(v.marketPrices.bread) { a.bread += v.marketPrices.bread; a.bn++; }
			a.vol += tr;
		});
		if(ticks() > T0 && (ticks() - T0) % SEASON == 0) {
			for(const v of V) {
				const a = acc[v.name], s = villageState(v);
				out[v.name].seasons.push({wheat: a.wn ? a.wheat / a.wn : null, bread: a.bn ? a.bread / a.bn : null, vol: a.vol / 25,
					counts: s.counts, money: Math.round(s.money), stock: s.wheat, hungry: s.hungry, health: s.health});
			}
			newAcc();
		} else if(ticks() == T0) newAcc();
	}
	const log = agent.log.map(d => [d.tick, d.bought, Math.round(d.cost), d.sold, Math.round(d.revenue), +d.market.toFixed(3)]);
	return {job, volume, usual: target.usualPrices[GOOD], log, held: agent.held, villages: out,
		wheatBins: Object.keys(bins).reduce( (o, k)=> { o[k] = bins[k].map(b => b && b[1] ? +(b[0] / b[1]).toFixed(4) : null); return o; }, {})};
}

function jobs(seeds, villages, variant, sizes=SIZES) {
	const list = [];
	const V = variant ? {variant} : {};
	for(const seed of seeds) for(const village of villages) {
		list.push(Object.assign({seed, village, mode: 'none', size: 0}, V) );
		for(const [good, dir] of NULLS) list.push(Object.assign({seed, village, good, dir, null: true}, V) );
	}
	for(const seed of seeds) for(const village of villages) for(const [mode, size] of sizes) list.push(Object.assign({seed, village, mode, size}, V) );
	return list;
}

// ---------------- the year's curve, with no trader ----------------
function curve(seeds) {
	const res = {};
	for(const seed of seeds) {
		const r = loadSim();
		r('seedRandom(' + seed + '); start(100, THREE_VILLAGES);');
		const step = r('step'), V = r('villages'), ticks = () => r('ticks');
		while(ticks() < 1800) {
			const t = ticks(), market = V.map(v => v.ticksToMarket() == 0);
			step();
			if(t < 300) continue;
			V.forEach( (v, i)=> {
				if(!market[i] || !v.marketPrices[GOOD]) return;
				const k = v.name, b = Math.floor( (t % YEAR) / BIN), yr = Math.floor(t / YEAR);
				res[k] = res[k] || {};
				const R = res[k][seed + '|' + yr] = res[k][seed + '|' + yr] || [];
				R[b] = R[b] || [0, 0];
				R[b][0] += v.marketPrices[GOOD]; R[b][1]++;
			});
		}
	}
	for(const k in res) {
		// each year as a share of its own mean, then averaged
		const years = Object.values(res[k]).map(R => { const p = R.map(b => b[0] / b[1]), m = p.reduce( (x, y)=> x + y) / p.length; return {p, m}; });
		const n = years[0].p.length, avg = [];
		for(let b = 0; b < n; b++) avg.push(years.reduce( (s, y)=> s + y.p[b] / y.m, 0) / years.length);
		const swings = years.map(y => Math.max(...y.p) / Math.min(...y.p) ).sort( (a, b)=> a - b);
		const seasons = [0, 1, 2, 3, 4].map(s => years.reduce( (x, y)=> x + y.p.slice(5 * s, 5 * s + 5).reduce( (u, w)=> u + w) / 5 / y.m, 0) / years.length);
		console.log(k.padEnd(10) + ' mean price ' + (years.reduce( (s, y)=> s + y.m, 0) / years.length).toFixed(3) +
			'   year\'s dearest 15 ticks / cheapest: median ' + swings[swings.length >> 1].toFixed(2) + ' (' + swings[0].toFixed(2) + '-' + swings[swings.length - 1].toFixed(2) + ')' +
			'   seasons (winter spring summer fall, share of the year\'s mean) ' + seasons.map(x => x.toFixed(2) ).join(' ') );
		console.log('  by 15 ticks from tick 0 of the year: ' + avg.map(x => x.toFixed(2) ).join(' ') );
	}
}

// ---------------- report ----------------
const mean = a => a.length ? a.reduce( (x, y)=> x + y, 0) / a.length : 0;
const YEARS = [[0, 4], [4, 8], [8, 12], [12, 16], [16, 20]]; // seasons after the trader came: it buys in years 1-3 and sells in 2-4; year 5 is the one after

function features(run, base, vname) {
	const R = run.villages[vname].seasons, B = base.villages[vname].seasons, f = {};
	YEARS.forEach( ([a, b], y)=> {
		const win = (S, fn) => mean(S.slice(a, b).map(fn) );
		f['h' + y] = win(R, s => s.counts.pop) / win(B, s => s.counts.pop) - 1;
		f['m' + y] = win(R, s => s.money) / win(B, s => s.money) - 1;
		f['w' + y] = Math.log(win(R, s => s.wheat) / win(B, s => s.wheat) );
		f['b' + y] = Math.log(win(R, s => s.bread) / win(B, s => s.bread) );
		for(const t of KEY) f[t + y] = win(R, s => s.counts[t]) - win(B, s => s.counts[t]);
		// the swing: dearest season over cheapest, as a log, against the baseline's
		const sw = S => { const p = S.slice(a, b).map(s => s.wheat); return Math.log(Math.max(...p) / Math.min(...p) ); };
		f['sw' + y] = sw(R) - sw(B);
		if(R[0].hungry !== undefined && R[0].hungry !== null) { f['hu' + y] = win(R, s => s.hungry) - win(B, s => s.hungry); f['he' + y] = win(R, s => s.health) - win(B, s => s.health); }
	});
	return f;
}

function report(file) {
	const res = fs.readFileSync(file, 'utf8').trim().split('\n').map(l => JSON.parse(l) );
	const bases = {};
	for(const r of res) if(r.job.mode == 'none') bases[r.job.seed + '|' + r.job.village] = r;
	const noise = {};
	for(const v of VILLAGES) {
		const fs_ = res.filter(r => r.job.null && r.job.village == v).map(r => features(r, bases[r.job.seed + '|' + v], v) );
		if(!fs_.length) continue;
		noise[v] = {};
		for(const k of Object.keys(fs_[0]) ) noise[v][k] = Math.sqrt(mean(fs_.map(f => f[k] * f[k]) ));
		noise[v].n = fs_.length;
	}
	const p = s => console.log(s);
	const pct = (x, d=0) => (x >= 0 ? '+' : '') + (100 * x).toFixed(d) + '%';
	const lp = x => pct(Math.exp(x) - 1);
	p('Drift by chance, root mean square of null runs (one unit traded once), years 1-5 after the trader came:');
	for(const v in noise) p('  ' + v.padEnd(10) + ' households ' + [0, 1, 2, 3, 4].map(y => '±' + (100 * noise[v]['h' + y]).toFixed(1) + '%').join(' ') +
		'   wheat price ' + [0, 1, 2, 3, 4].map(y => '±' + (100 * noise[v]['w' + y]).toFixed(0) + '%').join(' ') + '   swing ' + [0, 1, 2, 3, 4].map(y => '±' + (100 * noise[v]['sw' + y]).toFixed(0) + '%').join(' ') +
		'   (' + noise[v].n + ' runs)');
	p('');
	const groups = {};
	for(const r of res) {
		if(r.job.mode == 'none' || r.job.null) continue;
		const k = [r.job.village, r.job.mode, r.job.size].join('|');
		(groups[k] = groups[k] || []).push(r);
	}
	const rows = [];
	for(const k in groups) {
		const runs = groups[k], j = runs[0].job, v = j.village, N = noise[v], n = runs.length;
		const fsx = runs.map(r => features(r, bases[r.job.seed + '|' + v], v) );
		const avg = key => mean(fsx.map(f => f[key]) );
		const z = key => avg(key) / ((N[key] || 1e-9) / Math.sqrt(n) );
		// money: per trading year, from the log
		// a round of trading: the harvest's buying and the next spring's selling
		const yearOf = t => Math.max(0, Math.floor( (t - T0 - WINDOWS.buy[0]) / YEAR) );
		const per = runs.map(r => {
			const y = [0, 1, 2].map( ()=> ({bought: 0, cost: 0, sold: 0, revenue: 0}) );
			for(const [t, b, c, s, rev] of r.log) { const i = Math.min(2, yearOf(t) ); y[i].bought += b; y[i].cost += c; y[i].sold += s; y[i].revenue += rev; }
			const tot = y.reduce( (a, x)=> ({bought: a.bought + x.bought, cost: a.cost + x.cost, sold: a.sold + x.sold, revenue: a.revenue + x.revenue}), {bought: 0, cost: 0, sold: 0, revenue: 0});
			const buyP = tot.cost / tot.bought, sellP = tot.revenue / tot.sold;
			// profit: sales less what the sold units cost; whatever is left unsold is not counted (the held column)
			return {y, tot, buyP, sellP, profit: tot.revenue - tot.sold * buyP, perUnit: sellP - buyP, held: r.held, volume: r.volume, usual: r.usual};
		});
		rows.push({village: v, mode: j.mode, size: j.size, n,
			volume: mean(per.map(x => x.volume) ), usual: mean(per.map(x => x.usual) ),
			boughtYear: mean(per.map(x => x.tot.bought) ) / 3, soldYear: mean(per.map(x => x.tot.sold) ) / 3, held: mean(per.map(x => x.held) ),
			buyP: mean(per.map(x => x.buyP) ), sellP: mean(per.map(x => x.sellP) ), perUnit: mean(per.map(x => x.perUnit) ),
			profitYear: mean(per.map(x => x.profit) ) / 3,
			profitByYear: [0, 1, 2].map(i => mean(per.map(x => x.y[i].revenue - x.y[i].sold * x.buyP) )),
			perUnitByYear: [0, 1, 2].map(i => mean(per.map(x => x.y[i].sold ? x.y[i].revenue / x.y[i].sold - (x.y[i].bought ? x.y[i].cost / x.y[i].bought : x.buyP) : 0) )),
			h: [0, 1, 2, 3, 4].map(y => avg('h' + y) ), hz: [0, 1, 2, 3, 4].map(y => z('h' + y) ),
			w: [0, 1, 2, 3, 4].map(y => avg('w' + y) ), wz: [0, 1, 2, 3, 4].map(y => z('w' + y) ),
			b: [0, 1, 2, 3, 4].map(y => avg('b' + y) ), bz: [0, 1, 2, 3, 4].map(y => z('b' + y) ),
			sw: [0, 1, 2, 3, 4].map(y => avg('sw' + y) ), swz: [0, 1, 2, 3, 4].map(y => z('sw' + y) ),
			m: [0, 1, 2, 3, 4].map(y => avg('m' + y) ), mz: [0, 1, 2, 3, 4].map(y => z('m' + y) ),
			firms: [0, 1, 2, 3, 4].map(y => KEY.filter(t => Math.abs(z(t + y) ) > 3 && Math.abs(avg(t + y) ) >= 2).map(t => t + (avg(t + y) > 0 ? '+' : '') + avg(t + y).toFixed(0) ).join(' ') )});
	}
	fs.writeFileSync(file.replace(/\.jsonl$/, '') + '-rows.json', JSON.stringify({noise, rows}, null, 1) );
	rows.sort( (a, b)=> VILLAGES.indexOf(a.village) - VILLAGES.indexOf(b.village) || (a.mode == 'cart' ? 0 : 1) - (b.mode == 'cart' ? 0 : 1) || a.size - b.size);
	const star = (x, zz, f=pct) => f(x) + (Math.abs(zz) > 3 ? '*' : ' ');
	for(const v of VILLAGES) {
		const R = rows.filter(w => w.village == v);
		if(!R.length) continue;
		const ref = R.find(w => w.mode == 'cart' && w.size == 1);
		p(v + ': normal wheat volume ' + R[0].volume.toFixed(0) + ' a market day, usual price ' + R[0].usual.toFixed(3) + '. Money in gold (100 units). * past chance (|z| > 3)');
		p('  size          bought/yr  carts  buy at  sell at  per unit (vs 1 cart)  profit/yr gold   by year            unsold | wheat price y1-y5          swing y1-y5                bread y1-y5               households y1-y5             firms y4 | y5');
		for(const w of R) {
			const name = w.mode == 'cart' ? w.size + ' cart' + (w.size > 1 ? 's' : '') : (w.size * 100) + '% a day';
			p('  ' + name.padEnd(13) + w.boughtYear.toFixed(0).padStart(10) + (w.boughtYear / CART).toFixed(1).padStart(7) + w.buyP.toFixed(3).padStart(8) + w.sellP.toFixed(3).padStart(9) +
				(w.perUnit.toFixed(3) + ' (' + (ref ? (w.perUnit / ref.perUnit).toFixed(2) : '?') + ')').padStart(20) + (w.profitYear / 100).toFixed(0).padStart(14) + '   ' +
				w.profitByYear.map(x => (x / 100).toFixed(0) ).join('/').padEnd(18) + w.held.toFixed(0).padStart(7) + ' | ' +
				w.w.map( (x, i)=> star(x, w.wz[i], lp) ).join(' ').padEnd(27) + w.sw.map( (x, i)=> star(x, w.swz[i], lp) ).join(' ').padEnd(27) +
				w.b.map( (x, i)=> star(x, w.bz[i], lp) ).join(' ').padEnd(26) + w.h.map( (x, i)=> star(x, w.hz[i]) ).join(' ').padEnd(29) + (w.firms[3] || '-') + ' | ' + (w.firms[4] || '-') );
		}
		p('');
	}
}

const parseList = (s, f=x => x) => s.split(',').map(x => f(x.trim()) );

async function main() {
	const argv = process.argv.slice(2), opt = {};
	for(let i = 0; i < argv.length; i++) if(argv[i].startsWith('--') ) opt[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
	if(opt.curve) return curve(opt.seeds ? parseList(opt.seeds, Number) : [1, 2, 3]);
	if(opt.report) return report(opt.report);
	if(opt.one) {
		const [seed, village, mode, size] = parseList(opt.one);
		const res = runJob({seed: +seed, village, mode, size: +size});
		console.log(JSON.stringify({volume: res.volume, usual: res.usual, held: res.held, log: res.log, pops: res.villages[village].seasons.map(s => s.counts.pop)}) );
		return;
	}
	if(!opt.run) { console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 18).map(l => l.replace(/^\/\/ ?/, '') ).join('\n') ); return; }
	const seeds = parseList(opt.seeds || '1,2,3', Number), villages = opt.villages ? parseList(opt.villages) : VILLAGES;
	const have = new Set(fs.existsSync(opt.run) ? fs.readFileSync(opt.run, 'utf8').split('\n').filter(Boolean).map(l => JSON.stringify(JSON.parse(l).job) ) : []);
	const sizes = opt.sizes ? parseList(opt.sizes).map(x => x.split(':') ).map( ([m, n])=> [m, +n]) : SIZES; // e.g. cart:1,flow:0.25
	const list = jobs(seeds, villages, opt.variant, sizes).filter(j => !have.has(JSON.stringify(j) ));
	console.error(list.length + ' runs to do, ' + have.size + ' done before');
	const started = Date.now();
	let done = 0;
	await inParallel(__filename, list.map(job => ({job, file: opt.run}) ), ()=> {
		if(++done % 10 == 0) console.error(done + '/' + list.length + ' after ' + Math.round( (Date.now() - started) / 1000) + 's');
	});
	console.error('done in ' + Math.round( (Date.now() - started) / 1000) + 's');
}

if(!serveWorker( ({job, file})=> { const res = runJob(job); fs.appendFileSync(file, JSON.stringify(res) + '\n'); return 0; }) ) main();
