#!/usr/bin/env node
// How much does it take to move a village's economy? An outside trader (a stand-in for a player) sells a good into one
// village's market, or buys it out, and the run is compared with the same world (same seed) without it.
//
//   node tools/influence.js --run out.jsonl [--seeds 1,2] [--goods wheat,ore] [--villages Riverside] [--modes flow,pulse]
//   node tools/influence.js --report out.jsonl        tables from the results
//   node tools/influence.js --one seed,village,good,dir,mode,size   a single run, printed (dir sell/buy, mode flow/pulse)
//
// The world runs THREE_VILLAGES from the start to tick 600 (two years; the second is the normal it's measured against), then
// the trader arrives and stays to tick 1500. Every run has the trader there from tick 600, doing nothing in the baseline, so
// the random numbers stay in step as long as possible.
//   flow:  size x the village's normal daily volume of the good (units traded per market day over the year before),
//          every market day for a year (100 market days), then it stops and the village has two years to recover.
//   pulse: size x the stock of the good held in the village (the year's average), once, offered (or bid for) until it's gone.
// Selling asks 0.9 x the last market price, never under half the usual price; buying bids 1.15 x it, never over twice.
// Nothing in the simulation is changed: the trader is a visitor, like the player, and trades only on market day.
// Villages never trade with each other, so a neighbor can only change through the random numbers drifting apart; the null
// runs (one unit sold once) show how big that drift is.

'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const {inParallel, serveWorker} = require('./parallel');

const ROOT = path.join(__dirname, '..');
const CORE_FILES = ['main.js', 'villages.js', 'ways.js', 'parties.js', 'needs.js', 'events.js', 'firms.js', 'nobles.js', 'masters.js', 'pricing.js', 'trade.js', 'buy.js', 'market.js', 'village-report.js', 'politics.js', 'trips.js', 'happenings.js', 'scenes.js', 'disasters.js', 'letters.js', 'road.js', 'people.js', 'player.js'];
const PAGE_ORDER = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').match(/js\/[\w-]+\.js/g);
CORE_FILES.sort( (a, b)=> PAGE_ORDER.indexOf('js/' + a) - PAGE_ORDER.indexOf('js/' + b) );
const GOODS = ['bread', 'ore', 'lumber', 'metal', 'wheat', 'flour', 'tools', 'wool', 'clothes', 'skins', 'leather', 'shoes', 'meat', 'arrows', 'armor', 'books'];
const TYPES = ['mine', 'smith', 'forester', 'farm', 'mill', 'baker', 'refinery', 'mint', 'ranch', 'tailor', 'tanner', 'cobbler', 'hunter', 'fletcher', 'armorer', 'bookmaker', 'pop', 'noble'];
const VILLAGES = ['Riverside', 'Crestwood', 'Red Rock'];
const T0 = 600, FLOW_DAYS = 100, END = 1500, BIN = 15, SEASON = 75;
const ASK = 0.9, FLOOR = 0.5, BID = 1.15, CEIL = 2;

function loadSim() {
	const code = CORE_FILES.map(file => fs.readFileSync(path.join(ROOT, 'js', file), 'utf8') ).join('\n');
	return vm.runInThisContext('(function(console) { "use strict";' + code + '\nreturn code => eval(code); })',
		{filename: 'econsim-core'})({log() {}, error() {} });
}

// the outside trader, made inside the simulation so it can use its trading functions. Not built with the Firm constructor,
// which would draw random numbers and take a firm number
const AGENT = `(function(village) {
	let a = Object.create(Firm.prototype);
	Object.assign(a, {village, typeName: 'trader', inventory: {money: 1e15}, sell: {}, sold: {}, offered: {}, upkeepCost: {}, produceCost: {},
		producedGoods: {}, moneyToSave: 0, bankrupt: false, firmNum: -1, plan: null, done: {units: 0, money: 0, days: 0}});
	for(let g in STARTING_PRICES) a.inventory[g] = 0;
	a.price = function() { // what to ask or bid on the next market day
		let p = this.plan, m = village.marketPrices[p.good] || p.usual;
		return p.dir == 'sell' ? Math.max(m * ${ASK}, p.usual * ${FLOOR}) : Math.min(m * ${BID}, p.usual * ${CEIL});
	};
	a.forSale = function(good) { return this.inventory[good]; };
	a.buy = function(pc) {
		let p = this.plan;
		if(!p || p.dir != 'buy' || p.want <= 0) return;
		let had = this.inventory[p.good], m = this.inventory.money;
		buyFromSellers(this, pc, p.good, Math.floor(p.want), this.price() );
		let got = this.inventory[p.good] - had;
		p.want -= got;
		this.done.units += got; this.done.money += m - this.inventory.money;
		this.inventory[p.good] = 0; // carried off
		this.inventory.money = 1e15;
	};
	a.afterMarket = function() {
		let p = this.plan;
		if(!p) return;
		this.done.days++;
		if(p.dir == 'sell') {
			let s = this.sold[p.good] || 0;
			this.done.units += s; this.done.money += s * (this.sell[p.good] || 0);
		}
		this.inventory.money = 1e15;
		this.next();
	};
	// before the next market day: top up (flow) and price
	a.next = function() {
		let p = this.plan;
		if(p.mode == 'flow') {
			if(p.daysLeft-- <= 0) { this.stop(); return; }
			if(p.dir == 'sell') this.inventory[p.good] = Math.min(this.inventory[p.good] + p.amount, 3 * p.amount); // an unsold backlog of 3 days at most
			else p.want = p.amount;
		}
		else if((p.dir == 'sell' ? this.inventory[p.good] : p.want) < 1 || p.daysLeft-- <= 0) { this.stop(); return; }
		if(p.dir == 'sell') this.sell[p.good] = this.price();
	};
	a.stop = function() { this.inventory[this.plan.good] = 0; this.sell = {}; this.plan = null; };
	a.start = function(plan) {
		this.plan = plan;
		if(plan.mode == 'pulse') {
			plan.daysLeft = 150;
			if(plan.dir == 'sell') this.inventory[plan.good] = Math.round(plan.amount); else plan.want = plan.amount;
			if(plan.dir == 'sell') this.sell[plan.good] = this.price();
		}
		else { plan.daysLeft = ${FLOW_DAYS}; this.next(); }
	};
	village.visitors.push(a);
	return a;
})`;

function villageState(v) {
	let money = 0, stock = {};
	for(const g of GOODS) stock[g] = 0;
	for(const f of v.firmList) {
		money += f.inventory.money;
		for(const g of GOODS) stock[g] += f.inventory[g];
	}
	const counts = {};
	for(const t of TYPES) counts[t] = v.count(t);
	return {money, stock, counts, soldiers: v.menAtArms()};
}

// job: {seed, village, good, dir: 'sell' | 'buy' | 'none', mode: 'flow' | 'pulse', size}
function runJob(job) {
	const r = loadSim();
	r('seedRandom(' + job.seed + '); start(100, THREE_VILLAGES);');
	const step = r('step'), V = r('villages'), ticks = () => r('ticks');
	const target = V.find(v => v.name == job.village);
	// the normal year before the trader comes
	const norm = {volume: {}, stock: {}, price: {}};
	for(const g of GOODS) { norm.volume[g] = 0; norm.stock[g] = 0; norm.price[g] = 0; }
	let days = 0, samples = 0, priceDays = {};
	// per village: season means of prices, firm counts at the end of each season, households, money, and firms opened and closed
	const out = {};
	for(const v of V) out[v.name] = {seasons: [], opened: {}, closed: {}};
	let acc = null, ids = {};
	const newAcc = () => { const a = {}; for(const v of V) { a[v.name] = {sum: {}, n: {}, vol: {}}; } return a; };
	const idsOf = v => new Map(v.firmList.map(f => [f.firmNum, f.type()]) );
	for(const v of V) ids[v.name] = idsOf(v);
	let agent = null, bins = [];
	while(ticks() < END) {
		const t = ticks();
		if(t == T0) {
			for(const g of GOODS) { norm.volume[g] /= days; norm.stock[g] /= samples; norm.price[g] = priceDays[g] ? norm.price[g] / priceDays[g] : null; }
			agent = r(AGENT)(target);
			acc = newAcc();
			if(job.dir != 'none') {
				const amount = job.mode == 'flow' ? job.size * norm.volume[job.good] : job.size * norm.stock[job.good];
				agent.start({good: job.good, dir: job.dir, mode: job.mode, amount: Math.max(1, Math.round(amount) ), usual: target.usualPrices[job.good]});
			}
		}
		const market = V.map(v => v.ticksToMarket() == 0);
		step();
		V.forEach( (v, i)=> {
			if(!market[i]) return;
			if(t >= T0 - 300 && t < T0) {
				if(v == target) {
					days++;
					for(const g of GOODS) {
						norm.volume[g] += v.roundTrades[g] ? v.roundTrades[g].amount : 0;
						if(v.marketPrices[g]) { norm.price[g] += v.marketPrices[g]; priceDays[g] = (priceDays[g] || 0) + 1; }
					}
				}
			}
			if(acc) {
				const a = acc[v.name];
				for(const g of GOODS) if(v.marketPrices[g]) { a.sum[g] = (a.sum[g] || 0) + v.marketPrices[g]; a.n[g] = (a.n[g] || 0) + 1; }
				for(const g of GOODS) a.vol[g] = (a.vol[g] || 0) + (v.roundTrades[g] ? v.roundTrades[g].amount : 0);
				if(v == target && job.good) {
					const b = Math.floor( (t - T0) / BIN);
					bins[b] = bins[b] || {sum: 0, n: 0};
					if(v.marketPrices[job.good]) { bins[b].sum += v.marketPrices[job.good]; bins[b].n++; }
				}
			}
		});
		if(t >= T0 - 300 && t < T0 && t % 15 == 0) {
			samples++;
			const s = villageState(target);
			for(const g of GOODS) norm.stock[g] += s.stock[g];
		}
		if(t >= T0) {
			for(const v of V) {
				const now = idsOf(v), o = out[v.name];
				for(const [id, ty] of now) if(!ids[v.name].has(id) ) o.opened[ty] = (o.opened[ty] || 0) + 1;
				for(const [id, ty] of ids[v.name]) if(!now.has(id) ) o.closed[ty] = (o.closed[ty] || 0) + 1;
				ids[v.name] = now;
			}
		}
		else if(t == T0 - 1) for(const v of V) ids[v.name] = idsOf(v);
		if(ticks() > T0 && (ticks() - T0) % SEASON == 0) {
			for(const v of V) {
				const a = acc[v.name], s = villageState(v), price = {}, vol = {};
				for(const g of GOODS) { price[g] = a.n[g] ? a.sum[g] / a.n[g] : null; vol[g] = a.vol[g] / 25; }
				out[v.name].seasons.push({price, vol, counts: s.counts, money: Math.round(s.money), soldiers: s.soldiers, stock: job.good ? s.stock[job.good] : null});
			}
			acc = newAcc();
		}
	}
	return {job, norm, done: agent.done, villages: out, targetPrice: bins.map(b => b && b.n ? b.sum / b.n : null)};
}

const MAIN_GOODS = ['wheat', 'flour', 'bread', 'meat', 'lumber', 'ore', 'metal', 'tools'];
const SIZES = {flow: [0.01, 0.05, 0.25, 1, 3], pulse: [0.25, 1, 3]};
const NULLS = [['arrows', 'sell'], ['wheat', 'sell'], ['ore', 'sell'], ['books', 'buy'], ['tools', 'buy'], ['lumber', 'sell']];

function jobs(opts) {
	const list = [];
	// the baselines and null runs first, then the flows, then the pulses, so a sweep stopped early is still of use
	for(const seed of opts.seeds) for(const village of opts.villages) {
		list.push({seed, village, good: null, dir: 'none', mode: 'flow', size: 0});
		for(const [good, dir] of NULLS) list.push({seed, village, good, dir, mode: 'pulse', size: 0, null: true}); // one unit, once
	}
	for(const mode of opts.modes) for(const seed of opts.seeds) for(const village of opts.villages)
		for(const good of opts.goods) for(const dir of ['sell', 'buy']) for(const size of SIZES[mode])
			list.push({seed, village, good, dir, mode, size});
	return list;
}


// ---------------- report ----------------
// Each run is compared with its own baseline (same seed, the trader there but idle), year by year: the year of the flow (or the
// year after the pulse), and the two after. The 3 seeds are averaged. The null runs, one unit traded once, show how far a run
// drifts by chance alone: a difference counts only past twice that drift for an average of 3 (|z| > 2).
const KEY = ['farm', 'mill', 'baker', 'forester', 'mine', 'refinery', 'smith', 'mint', 'ranch', 'hunter', 'tanner', 'tailor', 'cobbler', 'fletcher', 'armorer', 'bookmaker'];
const mean = a => a.length ? a.reduce( (x, y)=> x + y, 0) / a.length : 0;
const YEARS = [[0, 4], [4, 8], [8, 12]];

// how a run differs from its baseline in a village: a flat list of numbers, by name
function features(run, base, vname, good) {
	const R = run.villages[vname].seasons, B = base.villages[vname].seasons, f = {};
	YEARS.forEach( ([a, b], y)=> {
		const win = (S, fn) => mean(S.slice(a, b).map(fn) );
		f['h' + y] = win(R, s => s.counts.pop) / win(B, s => s.counts.pop) - 1;
		f['m' + y] = win(R, s => s.money) / win(B, s => s.money) - 1;
		for(const t of KEY) f[t + y] = win(R, s => s.counts[t]) - win(B, s => s.counts[t]);
		for(const g of MAIN_GOODS) f[g + y] = Math.log( (win(R, s => s.price[g] || 0) || 1e-9) / (win(B, s => s.price[g] || 0) || 1e-9) );
		if(good && MAIN_GOODS.indexOf(good) < 0) f[good + y] = Math.log( (win(R, s => s.price[good] || 0) || 1e-9) / (win(B, s => s.price[good] || 0) || 1e-9) );
	});
	f.hMin = Math.min(...R.map( (s, i)=> s.counts.pop / B[i].counts.pop - 1) );
	if(good) f.peak = Math.max(...R.slice(0, 4).map( (s, i)=> Math.abs(Math.log( (s.price[good] || 1e-9) / (B[i].price[good] || 1e-9) )) ));
	f.died = KEY.filter(t => R.some( (s, i)=> s.counts[t] == 0 && B[i].counts[t] > 0) );
	return f;
}

function report(file) {
	const res = fs.readFileSync(file, 'utf8').trim().split('\n').map(l => JSON.parse(l) );
	const bases = {}, nulls = {};
	for(const r of res) {
		const k = r.job.seed + '|' + r.job.village;
		if(r.job.dir == 'none') bases[k] = r;
	}
	// null drift per village, pooled over seeds: root mean square of each feature
	const noise = {};
	for(const v of VILLAGES.filter(x => res.some(r => r.job.null && r.job.village == x) )) {
		const fs_ = res.filter(r => r.job.null && r.job.village == v).map(r => features(r, bases[r.job.seed + '|' + v], v, null) );
		const nb = res.filter(r => r.job.null && r.job.village == v).map(r => VILLAGES.filter(x => x != v).map(x => features(r, bases[r.job.seed + '|' + v], x, null) ));
		const rms = {};
		for(const key of Object.keys(fs_[0]) ) if(key != 'died') rms[key] = Math.sqrt(mean(fs_.map(f => f[key] * f[key]) ));
		rms.nb2 = Math.sqrt(mean([].concat(...nb.map(l => l.map(f => f.h2 * f.h2)) )) );
		rms.died = fs_.filter(f => f.died.length).length / fs_.length;
		nulls[v] = {rms, n: fs_.length, died: [].concat(...fs_.map(f => f.died) )};
	}
	const lines = [];
	const p = s => lines.push(s);
	const pct = (x, d=0) => (x >= 0 ? '+' : '') + (100 * x).toFixed(d) + '%';
	const lp = x => pct(Math.exp(x) - 1); // a log ratio as a percent
	p('Drift by chance (null runs: one unit traded once), root mean square over ' + nulls[Object.keys(nulls)[0]].n + ' runs per village, by year after the trader came');
	for(const v of Object.keys(nulls) ) {
		const n = nulls[v].rms;
		p('  ' + v.padEnd(10) + ' households ' + [0, 1, 2].map(y => '±' + (100 * n['h' + y]).toFixed(1) + '%').join(' ') + '   money ' + [0, 1, 2].map(y => '±' + (100 * n['m' + y]).toFixed(1) + '%').join(' ') +
			'   prices y1 ' + MAIN_GOODS.map(g => g + ' ±' + (100 * n[g + '0']).toFixed(0) + '%').join(' ') + '   firms y3 ' + ['farm', 'baker', 'refinery', 'smith'].map(t => t + ' ±' + n[t + '2'].toFixed(1)).join(' ') +
			'   a trade hit 0 in ' + nulls[v].died.join(',') );
	}
	p('');

	// group the runs over seeds
	const groups = {};
	for(const r of res) {
		if(r.job.dir == 'none' || r.job.null) continue;
		const j = r.job, k = [j.village, j.good, j.dir, j.mode, j.size].join('|');
		const base = bases[j.seed + '|' + j.village];
		(groups[k] = groups[k] || {job: j, runs: []}).runs.push({r, f: features(r, base, j.village, j.good),
			nb: VILLAGES.filter(x => x != j.village).map(x => features(r, base, x, null) )});
	}
	const rows = [];
	for(const k in groups) {
		const {job, runs} = groups[k], v = job.village, g = job.good, N = nulls[v].rms, n = runs.length;
		const avg = key => mean(runs.map(x => x.f[key]) );
		const z = key => avg(key) / ((N[key] || 1e-9) / Math.sqrt(n) );
		// many numbers are compared for each run, so a difference counts only well past chance (|z| > 3), and only if it's big enough to matter
		const real = (key, size) => Math.abs(z(key) ) > 3 && Math.abs(avg(key) ) >= size;
		const firmsMoved = y => KEY.filter(t => real(t + y, Math.max(3, 0.15 * mean(runs.map(x => mean(bases[x.r.job.seed + '|' + v].villages[v].seasons.slice(8).map(s => s.counts[t]) )) ))) );
		const diedIn = KEY.filter(t => runs.filter(x => x.f.died.includes(t) ).length >= 2 && nulls[v].died.filter(d => d == t).length <= 1);
		const hs = [0, 1, 2].map(y => avg('h' + y) );
		// what it did while it lasted (year 1, and the year after), the strongest first; in capitals if it still shows in year 3
		let cls;
		const lasting = real('h2', 0.05) || firmsMoved(2).length > 0 || real(g + '2', 0.1);
		const early = [0, 1];
		if(Math.min(...hs) < -0.15 || diedIn.length) cls = 'COLLAPSE';
		else if(early.some(y => real('h' + y, 0.1) && hs[y] > 0) ) cls = 'BOOM';
		else if(early.some(y => real('h' + y, 0.07) && hs[y] < 0) ) cls = 'HARM';
		else if(early.some(y => firmsMoved(y).length) ) cls = 'RESTRUCTURE';
		else if(early.some(y => real(g + y, 0.1) ) ) cls = 'SHOCK';
		else if(lasting) cls = 'LATE'; // nothing at first, but something in year 3
		else cls = 'noise';
		if(cls != 'noise' && cls != 'COLLAPSE' && lasting) cls += '+';
		// when the price came back: the first year from which on it stays within reach of chance
		const back = [0, 1, 2].find(y => [y, 1, 2].filter(x => x >= y).every(x => !real(g + x, 0.1) ));
		const units = mean(runs.map(x => x.r.done.units) ), price = mean(runs.map(x => x.r.norm.price[g] || 0) );
		rows.push({village: v, good: g, dir: job.dir, mode: job.mode, size: job.size, cls,
			volume: mean(runs.map(x => x.r.norm.volume[g]) ), stock: mean(runs.map(x => x.r.norm.stock[g]) ), price,
			units, perDay: job.mode == 'flow' ? units / FLOW_DAYS : null, money: mean(runs.map(x => x.r.done.money) ), worth: units * price,
			price1: avg(g + '0'), price2: avg(g + '1'), price3: avg(g + '2'), peak: avg('peak'), back: back === undefined ? null : back,
			h: hs, hz: [0, 1, 2].map(y => z('h' + y) ), hMin: avg('hMin'), m: [0, 1, 2].map(y => avg('m' + y) ), mz: [0, 1, 2].map(y => z('m' + y) ),
			firms0: firmsMoved(0).map(t => t + (avg(t + '0') > 0 ? '+' : '') + avg(t + '0').toFixed(0) ),
			firms2: firmsMoved(2).map(t => t + (avg(t + '2') > 0 ? '+' : '') + avg(t + '2').toFixed(0) ),
			died: diedIn, other1: MAIN_GOODS.filter(o => o != g && real(o + '0', 0.15) ).map(o => o + ' ' + lp(avg(o + '0')) ),
			neighbors: mean(runs.map(x => Math.max(...x.nb.map(f => Math.abs(f.h2) )) )), neighborZ: Math.max(...[0, 1].map(i => Math.abs(mean(runs.map(x => x.nb[i].h2) )) / (N.nb2 / Math.sqrt(n) ) )),
			seeds: n});
	}
	fs.writeFileSync(file.replace(/\.jsonl$/, '') + '-rows.json', JSON.stringify({noise: nulls, rows}, null, 1) );

	const ORDER = {flow: 0, pulse: 1}, sortKey = w => [VILLAGES.indexOf(w.village), MAIN_GOODS.indexOf(w.good), w.dir == 'sell' ? 0 : 1, ORDER[w.mode]].join('|');
	rows.sort( (a, b)=> sortKey(a).localeCompare(sortKey(b) ) || a.size - b.size);
	const short = {noise: '.', SHOCK: 's', RESTRUCTURE: 'r', BOOM: 'b', HARM: 'h', LATE: 'l', COLLAPSE: 'C'};
	for(const k in Object.assign({}, short) ) if(k != 'noise' && k != 'COLLAPSE') short[k + '+'] = short[k].toUpperCase();
	p('Summary: . noise, s price shock, r firms restructure, b boom (households up 10%+), h harm (households down 7%+), C collapse (households down 15%+ or a trade dies out),');
	p('l a change only in year 3. In capitals: still there in year 3, two years after a flow stopped. Sizes:');
	p('  flow ' + SIZES.flow.map(x => x * 100 + '%').join(' ') + ' of daily volume a market day for a year; pulse ' + SIZES.pulse.map(x => x * 100 + '%').join(' ') + ' of the stock, once');
	for(const v of VILLAGES) for(const g of MAIN_GOODS) {
		const of = (dir, mode) => rows.filter(w => w.village == v && w.good == g && w.dir == dir && w.mode == mode).map(w => short[w.cls]).join('');
		const w = rows.find(x => x.village == v && x.good == g);
		if(!w) continue;
		p('  ' + v.padEnd(10) + g.padEnd(7) + ('vol ' + w.volume.toFixed(0) + '/day, stock ' + w.stock.toFixed(0) + ', price ' + w.price.toFixed(2)).padEnd(40) +
			'sell flow ' + of('sell', 'flow').padEnd(6) + 'pulse ' + of('sell', 'pulse').padEnd(4) + '   buy flow ' + of('buy', 'flow').padEnd(6) + 'pulse ' + of('buy', 'pulse') );
	}
	p('');
	p('Details. units: what the trader actually moved (per market day for a flow); worth at the usual price. price y1/y2/y3: the good\'s average price against the baseline in each year;');
	p('households and money y1/y2/y3 likewise (* past chance). firms: trades whose number moved past chance, in year 1 and year 3. other: other goods\' prices moved in year 1');
	for(const w of rows) {
		const star = (x, zz) => pct(x) + (Math.abs(zz) > 2 ? '*' : ' ');
		p([w.village.padEnd(10), w.good.padEnd(6), w.dir.padEnd(4), w.mode.padEnd(5), (w.size * 100 + '%').padStart(5), w.cls.padEnd(8),
			(w.perDay != null ? w.perDay.toFixed(0) + '/d' : w.units.toFixed(0)).padStart(8), ('=' + Math.round(w.worth) ).padStart(9),
			' price ' + [w.price1, w.price2, w.price3].map(lp).join(' ').padEnd(18) + 'peak ' + lp(w.peak).padEnd(6),
			' hh ' + w.h.map( (x, i)=> star(x, w.hz[i]) ).join(' ').padEnd(21), ' money ' + w.m.map( (x, i)=> star(x, w.mz[i]) ).join(' ').padEnd(22),
			' firms ' + (w.firms0.join(' ') || '-') + ' | ' + (w.firms2.join(' ') || '-') + (w.died.length ? ' DIED ' + w.died.join(',') : ''),
			w.other1.length ? ' other: ' + w.other1.join(', ') : '', w.neighborZ > 2 ? ' NEIGHBOR z' + w.neighborZ.toFixed(1) : ''].join(' ') );
	}
	console.log(lines.join('\n') );
}

function parseList(s, f=x => x) { return s.split(',').map(x => f(x.trim()) ); }

async function main() {
	const argv = process.argv.slice(2), opt = {};
	for(let i = 0; i < argv.length; i += 2) opt[argv[i].replace(/^--/, '')] = argv[i + 1];
	if(opt.report) return report(opt.report);
	if(opt.one) {
		const [seed, village, good, dir, mode, size] = parseList(opt.one);
		const res = runJob({seed: +seed, village, good, dir, mode, size: +size});
		console.log(JSON.stringify({norm: {volume: res.norm.volume[good], stock: res.norm.stock[good], price: res.norm.price[good]}, done: res.done,
			targetPrice: res.targetPrice.map(x => x && +x.toFixed(2) ), pops: res.villages[village].seasons.map(s => s.counts.pop)}) );
		return;
	}
	if(!opt.run) { console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 20).map(l => l.replace(/^\/\/ ?/, '')).join('\n')); return; }
	const o = {seeds: parseList(opt.seeds || '1,2,3', Number), villages: opt.villages ? parseList(opt.villages) : VILLAGES,
		goods: opt.goods ? parseList(opt.goods) : MAIN_GOODS, modes: opt.modes ? parseList(opt.modes) : ['flow', 'pulse']};
	// each result is added to the file as it comes, and runs already there are skipped, so a long sweep can be stopped and picked up again
	const have = new Set(fs.existsSync(opt.run) ? fs.readFileSync(opt.run, 'utf8').split('\n').filter(Boolean).map(l => JSON.stringify(JSON.parse(l).job) ) : []);
	const list = jobs(o).filter(j => !have.has(JSON.stringify(j) ));
	console.error(list.length + ' runs to do, ' + have.size + ' done before');
	const started = Date.now();
	let done = 0;
	await inParallel(__filename, list.map(job => ({job, file: opt.run}) ), ()=> {
		if(++done % 10 == 0) console.error(done + '/' + list.length + ' after ' + Math.round( (Date.now() - started) / 1000) + 's');
	});
	console.error('done in ' + Math.round( (Date.now() - started) / 1000) + 's');
}

// a worker adds its line to the file itself, all at once (one write of a whole line, so lines from workers don't mix)
if(!serveWorker( ({job, file})=> { const res = runJob(job); fs.appendFileSync(file, JSON.stringify(res) + '\n'); return 0; }) ) main();
