#!/usr/bin/env node
// Lean months: try settings that should make the spring before the harvest pinch, without editing the game. Each variant is a
// set of text replacements made in the loaded copy of js/ (PATCHES below), so the files on disk stay as they are.
//
//   node tools/lean.js --run out.jsonl [--seeds 1,2,3,4,5,6] [--variants base,mines,...] [--blight 0,1,2]
//   node tools/lean.js --report out.jsonl
//   node tools/lean.js --hunger [--seeds 1,2,3]     how often households would count as hungry in the unchanged world
//
// Variants (combine with +, e.g. mines+cushion150+health):
//   mines      mines and foresters hire half the labor, and use tools worth the rest at usual prices instead
//   minesOnly  mines only, foresters as they are; minesLumber: mines only, the labor's worth in lumber instead of tools
//   mines25    a quarter of the labor; minesStart: half, and they start with enough tools for as many lots as before
//   cushion150 a food store of 150 instead of 400, and a rainy-day fund of 15 upkeeps instead of 50
//   cushion100 the same with 100 and 10
//   health     hunger as a slow illness: a health number per household that scales its ordinary work. Hungry: food in stock plus
//              what its money buys, under 3 upkeeps (health2, health5: under 2 or 5)
//   masters    masters do more of the work themselves: their workshops hire less labor
//   living     with masters: the guild floor also covers the labor the master now does (a living for the master)
// blight: 1 = a blight in Riverside in the summer of year 3 (tick 750), 2 = that and another the summer after (tick 1050).
// The world runs THREE_VILLAGES from the start to tick 1800, six years. Years 3-6 are measured.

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
const MASTER_TRADES = ['tailor', 'cobbler', 'bookmaker', 'armorer'];
const GOODS = ['wheat', 'flour', 'bread', 'meat', 'lumber', 'ore', 'metal', 'tools', 'labor', 'clothes', 'shoes', 'books', 'armor'];
const YEAR = 300, SEASON = 75, BIN = 15, FROM = 600, END = 1800;

// Always in: counting hungry households, at every household's upkeep, by two signals. It only reads, so a run without other
// patches is the unchanged world.
//   stock: less than one upkeep of food left after paying upkeep. Not used for health: food is what work is made from, so a
//          household that turns work down, or has none, looks the same as one that can't get food
//   security: food in stock plus what its money buys at today's food price, in upkeeps, under K. Counted for K = 2, 3 and 5
// village.hunger_: [upkeeps, stock, security < 2, < 3, < 5]
const COUNT = [
	["\t\tthis.lacking = [];\n\t\tfor(let resource in this.comfortCost) {",
	 "\t\tlet sec_ = (this.stock('food') + this.inventory.money / this.village.priceOf('food') ) / this.upkeepCost.food, h_ = this.village.hunger_ || (this.village.hunger_ = [0, 0, 0, 0, 0]);\n" +
	 "\t\th_[0]++; if(this.stock('food') < this.upkeepCost.food) h_[1]++; if(sec_ < 2) h_[2]++; if(sec_ < 3) h_[3]++; if(sec_ < 5) h_[4]++;\n" +
	 "\t\tthis.lacking = [];\n\t\tfor(let resource in this.comfortCost) {"]
];
// hunger as a slow illness, hungry when food security is under k upkeeps
const healthPatch = k => [
	["\t\tthis.upkeepsPaid = 0;\n", "\t\tthis.upkeepsPaid = 0;\n\t\tthis.health = 1;\n"],
	// after the comforts are settled, so a household that has meat this time heals faster
	["\t\t\t\tthis.lacking.push(resource);\n\t\t}\n\t}\n}",
	 "\t\t\t\tthis.lacking.push(resource);\n\t\t}\n" +
	 "\t\tthis.health = sec_ >= " + k + " ? Math.min(1, this.health + (this.lacking.includes('meat') ? 0.05 : 0.08) ) : Math.max(0.4, this.health - 0.15);\n\t}\n}"],
	// health scales the ordinary work; meat and books still add on top
	["return this.lacking.reduce( (total, resource)=> total - (WORK_LOST_WITHOUT[resource] || 0), 1 + bonus);",
	 "return this.health * this.lacking.reduce( (total, resource)=> total - (WORK_LOST_WITHOUT[resource] || 0), 1) + bonus;"]];
const PATCHES = {
	// mines are labor 30, tools 5; foresters labor 10, tools 2. Half the labor goes, and tools worth it come in, at Riverside's
	// usual prices in year 2 (labor about 13, tools about 14: 15 labor is 14 tools, 5 labor is 5 tools)
	mines: [["this.produceCost = {'labor': 30, 'tools': 5};", "this.produceCost = {'labor': 15, 'tools': 19};"],
		["this.produceCost = {'labor': 10, 'tools': 2};", "this.produceCost = {'labor': 5, 'tools': 7};"]],
	// a quarter of the labor instead: mine labor 22, tools 5 + 7; forester labor 7 (rounded down from 7.5), tools 2 + 3
	mines25: [["this.produceCost = {'labor': 30, 'tools': 5};", "this.produceCost = {'labor': 22, 'tools': 12};"],
		["this.produceCost = {'labor': 10, 'tools': 2};", "this.produceCost = {'labor': 7, 'tools': 5};"]],
	// half, as in mines, and mines and foresters start with as many lots of tools as before (the start is when villages are most fragile)
	minesStart: [["this.produceCost = {'labor': 30, 'tools': 5};", "this.produceCost = {'labor': 15, 'tools': 19};"],
		["this.produceCost = {'labor': 10, 'tools': 2};", "this.produceCost = {'labor': 5, 'tools': 7};"],
		["super({'money':5000, 'labor':180, 'tools':80});", "super({'money':5000, 'labor':180, 'tools':300});"],
		["super({'money': 3750, 'labor': 80, 'tools': 40});", "super({'money': 3750, 'labor': 80, 'tools': 140});"]],
	// only mines, half the labor into tools; foresters as they are
	minesOnly: [["this.produceCost = {'labor': 30, 'tools': 5};", "this.produceCost = {'labor': 15, 'tools': 19};"]],
	// only mines, half the labor into lumber (pit props) at Riverside's usual prices (lumber about 5: 15 labor is 39 lumber)
	minesLumber: [["this.produceCost = {'labor': 30, 'tools': 5};", "this.produceCost = {'labor': 15, 'tools': 5, 'lumber': 39};"]],
	cushion150: [["this.store = {'food': 400};", "this.store = {'food': 150};"], ["const RAINY_DAY_UPKEEPS = 50;", "const RAINY_DAY_UPKEEPS = 15;"]],
	cushion100: [["this.store = {'food': 400};", "this.store = {'food': 100};"], ["const RAINY_DAY_UPKEEPS = 50;", "const RAINY_DAY_UPKEEPS = 10;"]],
	health: healthPatch(3), health2: healthPatch(2), health5: healthPatch(5),
	masters: [["this.produceCost = {'leather': 3, 'labor': 8};", "this.produceCost = {'leather': 3};"],
		["this.produceCost = {'wool': 10, 'leather': 2, 'labor': 15};", "this.produceCost = {'wool': 10, 'leather': 2, 'labor': 8};"],
		["this.produceCost = {'metal': 60, 'leather': 2, 'labor': 12};", "this.produceCost = {'metal': 60, 'leather': 2, 'labor': 6};"],
		["this.produceCost = {'skins': 3, 'labor': 25};", "this.produceCost = {'skins': 3, 'labor': 15};"]],
	// the labor the master took on, paid for in the guild's floor price as a living
	living: [["\treturn (firm.lastLotCost * (1 + marginOf(firm) ) - fromOthers) / output;",
		"\tlet living_ = hasMaster(firm) ? ({cobbler: 8, tailor: 7, armorer: 6, bookmaker: 10}[firm.type()] || 0) * firm.village.priceOf('labor') : 0;\n" +
		"\treturn (firm.lastLotCost * (1 + marginOf(firm) ) + living_ - fromOthers) / output;"]]
};

function patched(variant) {
	let code = CORE_FILES.map(file => fs.readFileSync(path.join(ROOT, 'js', file), 'utf8').replace(/\r\n/g, '\n') ).join('\n'); // the files may have Windows line ends
	const list = COUNT.concat(...(variant && variant != 'base' ? variant.split('+') : []).map(v => { if(!PATCHES[v]) throw new Error('no variant ' + v); return PATCHES[v]; }) );
	for(const [from, to] of list) {
		const at = code.indexOf(from);
		if(at < 0 || code.indexOf(from, at + 1) >= 0) throw new Error('patch does not match exactly once: ' + from.slice(0, 80) );
		code = code.slice(0, at) + to + code.slice(at + from.length);
	}
	return code;
}
function loadSim(variant) {
	return vm.runInThisContext('(function(console) { "use strict";' + patched(variant) + '\nreturn code => eval(code); })',
		{filename: 'econsim-core'})({log() {}, error() {} });
}

const median = a => { const s = a.slice().sort( (x, y)=> x - y); return s.length ? s[s.length >> 1] : 0; };

// one run: {seed, variant, blight}
function runJob(job) {
	const r = loadSim(job.variant);
	r('seedRandom(' + job.seed + '); start(100, THREE_VILLAGES);');
	const step = r('step'), V = r('villages'), ticks = () => r('ticks');
	const out = {};
	for(const v of V) out[v.name] = {seasons: [], bins: {}};
	for(const v of V) for(const g of GOODS) out[v.name].bins[g] = [];
	const fresh = () => ({floor: 0, stuck: 0, stuckN: 0, sickN: 0, sickMoney: 0, sickEarn: 0, wellN: 0, wellEarn: 0, n: 0, pop: 0, food: 0, low: 0, money: 0, med: 0, health: 0, sick: 0, mMoney: 0, masters: 0, jobs: 0, days: 0, gone: {}, price: {}, pn: {}});
	const acc = {}, ids = {};
	const atFloor = {}; // per village, the households at the floor of health last time, to see who stays there
	for(const v of V) { acc[v.name] = fresh(); ids[v.name] = new Map(); atFloor[v.name] = new Set(); }
	const started = Date.now();
	while(ticks() < END) {
		const t = ticks();
		if(job.blight && (t == 750 || (job.blight > 1 && t == 1050) )) r('startDisaster(villages.find(v => v.name == "Riverside"), "blight", 0)');
		const market = V.map(v => v.ticksToMarket() == 0);
		step();
		if(t < FROM - YEAR) continue;
		V.forEach( (v, i)=> {
			const a = acc[v.name];
			if(market[i]) {
				a.days++;
				a.jobs += v.roundTrades.labor ? v.roundTrades.labor.amount : 0;
				for(const g of GOODS) {
					const p = v.marketPrices[g];
					if(p) {
						a.price[g] = (a.price[g] || 0) + p; a.pn[g] = (a.pn[g] || 0) + 1;
						const b = Math.floor( (t - FROM + YEAR) / BIN), B = out[v.name].bins[g];
						B[b] = B[b] || [0, 0]; B[b][0] += p; B[b][1]++;
					}
				}
			}
			if(t % BIN) return;
			// every 15 ticks: the households
			const pops = [], now = new Map();
			let masters = 0, mMoney = 0;
			for(const f of v.firmList) {
				now.set(f.firmNum, f.type() );
				if(f.type() != 'pop' || f.bankrupt) continue;
				if(f.workshop) { masters++; mMoney += f.inventory.money; continue; }
				if(f.isSoldier) continue;
				pops.push(f);
			}
			for(const [id, ty] of ids[v.name]) if(!now.has(id) ) a.gone[ty] = (a.gone[ty] || 0) + 1;
			ids[v.name] = now;
			const food = pops.map(f => f.stock('food') ), money = pops.map(f => f.inventory.money);
			a.n++;
			a.pop += pops.length;
			a.food += food.reduce( (x, y)=> x + y, 0) / (pops.length || 1);
			a.low += food.filter(x => x < 20).length / (pops.length || 1);
			a.money += money.reduce( (x, y)=> x + y, 0) / (pops.length || 1);
			a.med += median(money);
			a.health += pops.reduce( (x, f)=> x + (f.health === undefined ? 1 : f.health), 0) / (pops.length || 1);
			a.sick += pops.filter(f => f.health !== undefined && f.health < 0.8).length / (pops.length || 1);
			a.masters += masters; a.mMoney += masters ? mMoney / masters : 0;
			// a spiral: households at the floor of health, and whether the ones there 15 ticks ago still are; what the sick have and earn
			const floorNow = new Set();
			for(const f of pops) {
				if(f.health === undefined) continue;
				if(f.health <= 0.45) floorNow.add(f.firmNum);
				if(f.health < 0.8) { a.sickN++; a.sickMoney += f.inventory.money; a.sickEarn += f.usualEarnings || 0; }
				else { a.wellN++; a.wellEarn += f.usualEarnings || 0; }
			}
			for(const id of atFloor[v.name]) { a.stuckN++; if(floorNow.has(id) ) a.stuck++; }
			atFloor[v.name] = floorNow;
			a.floor += floorNow.size / (pops.length || 1);
		});
		if(ticks() % SEASON == 0) {
			for(const v of V) {
				const a = acc[v.name], s = {}, n = a.n || 1;
				const counts = {};
				for(const ty of TYPES) counts[ty] = v.count(ty);
				const h = v.hunger_ || [0, 0, 0, 0, 0], up = h[0] || 1;
				Object.assign(s, {t: ticks(), counts, pops: a.pop / n, food: a.food / n, low: a.low / n, money: a.money / n, med: a.med / n,
					health: a.health / n, sick: a.sick / n, masters: a.masters / n, mMoney: a.mMoney / n, jobs: a.jobs / (a.days || 1), gone: a.gone,
					upkeeps: h[0], stockHungry: h[1] / up, sec2: h[2] / up, sec3: h[3] / up, sec5: h[4] / up,
					floor: a.floor / n, stuck: a.stuckN ? a.stuck / a.stuckN : 0, sickMoney: a.sickN ? a.sickMoney / a.sickN : null, sickEarn: a.sickN ? a.sickEarn / a.sickN : null,
					wellEarn: a.wellN ? a.wellEarn / a.wellN : null, price: {}});
				for(const g of GOODS) s.price[g] = a.pn[g] ? a.price[g] / a.pn[g] : null;
				v.hunger_ = [0, 0, 0, 0, 0];
				out[v.name].seasons.push(s);
				acc[v.name] = fresh();
			}
		}
	}
	for(const v of V) for(const g of GOODS) out[v.name].bins[g] = out[v.name].bins[g].map(b => b && b[1] ? +(b[0] / b[1]).toPrecision(5) : null);
	return {job, seconds: (Date.now() - started) / 1000, bankrupt: r('numBankrupt'), villages: out};
}

const DEFAULT_VARIANTS = ['base', 'mines', 'cushion150', 'cushion100', 'health', 'health2', 'health5', 'masters', 'mines+cushion150+health', 'mines+cushion100+health',
	'mines+cushion150+health+masters', 'mines+health', 'cushion150+health'];

// ---------------- report ----------------
const mean = a => a.length ? a.reduce( (x, y)=> x + y, 0) / a.length : 0;
const sd = a => { const m = mean(a); return Math.sqrt(a.reduce( (x, y)=> x + (y - m) * (y - m), 0) / Math.max(1, a.length - 1) ); };
// seasons 4..19 are years 3-6 (the first four, from tick 300, are year 2). Spring is the second season of each year
const MEASURED = s => s >= 4;
const isSpring = i => i % 4 == 1;

// how closely a good's price follows wheat over the year: the 15-tick prices, each as a log against its own year's mean,
// correlated with wheat's the same way, and its size against wheat's (the slope)
function coupling(bins, good) {
	const w = bins.wheat, g = bins[good], xs = [], ys = [];
	for(let y = 1; y < 5 + 1; y++) {
		const idx = []; for(let b = y * 20; b < y * 20 + 20; b++) if(w[b] && g[b]) idx.push(b);
		if(idx.length < 10) continue;
		const mw = mean(idx.map(b => Math.log(w[b]) )), mg = mean(idx.map(b => Math.log(g[b]) ));
		for(const b of idx) { xs.push(Math.log(w[b]) - mw); ys.push(Math.log(g[b]) - mg); }
	}
	const sxy = xs.reduce( (s, x, i)=> s + x * ys[i], 0), sxx = xs.reduce( (s, x)=> s + x * x, 0), syy = ys.reduce( (s, y)=> s + y * y, 0);
	return {corr: sxy / Math.sqrt(sxx * syy || 1), slope: sxy / (sxx || 1), sdW: Math.sqrt(sxx / (xs.length || 1) ), sdG: Math.sqrt(syy / (ys.length || 1) )};
}

function summary(run, vname) {
	const S = run.villages[vname].seasons, M = S.filter( (s, i)=> MEASURED(i) ), Sp = S.filter( (s, i)=> MEASURED(i) && isSpring(i) );
	const other = S.filter( (s, i)=> MEASURED(i) && !isSpring(i) );
	const f = {};
	f.households = mean(M.map(s => s.counts.pop) );
	f.minHouseholds = Math.min(...M.map(s => s.counts.pop) );
	f.jobs = mean(M.map(s => s.jobs) );
	f.springJobs = mean(Sp.map(s => s.jobs) ) / (mean(other.map(s => s.jobs) ) || 1);
	f.food = mean(M.map(s => s.food) ); f.springFood = mean(Sp.map(s => s.food) );
	f.springLow = mean(Sp.map(s => s.low) );
	f.money = mean(M.map(s => s.money) ); f.median = mean(M.map(s => s.med) ); f.springMedian = mean(Sp.map(s => s.med) );
	f.health = mean(M.map(s => s.health) ); f.springHealth = mean(Sp.map(s => s.health) ); f.sick = mean(M.map(s => s.sick) );
	const rate = (L, key) => L.reduce( (x, s)=> x + s[key] * s.upkeeps, 0) / (L.reduce( (x, s)=> x + s.upkeeps, 0) || 1);
	for(const key of ['stockHungry', 'sec2', 'sec3', 'sec5']) { f[key] = rate(M, key); f['spr_' + key] = rate(Sp, key); f['fall_' + key] = rate(M.filter( (s, i)=> (i + 4) % 4 == 3), key); }
	f.floor = mean(M.map(s => s.floor) ); f.stuck = mean(M.filter(s => s.stuck).map(s => s.stuck) );
	f.sickMoney = mean(M.filter(s => s.sickMoney !== null).map(s => s.sickMoney) ); f.sickEarn = mean(M.filter(s => s.sickEarn !== null).map(s => s.sickEarn) );
	f.wellEarn = mean(M.filter(s => s.wellEarn !== null).map(s => s.wellEarn) );
	f.masters = mean(M.map(s => s.masters) ); f.mastersMoney = mean(M.map(s => s.mMoney) );
	f.households_lost = M.reduce( (x, s)=> x + (s.gone.pop || 0), 0) / 4; // a year
	f.firms_closed = M.reduce( (x, s)=> x + Object.keys(s.gone).filter(k => k != 'pop').reduce( (u, k)=> u + s.gone[k], 0), 0) / 4;
	for(const ty of ['farm', 'mill', 'baker', 'mine', 'forester', 'refinery', 'smith', 'ranch', 'tanner', 'tailor', 'cobbler', 'armorer', 'bookmaker', 'hunter'])
		f['n_' + ty] = mean(M.map(s => s.counts[ty]) );
	for(const g of ['wheat', 'bread', 'labor', 'ore', 'lumber', 'metal', 'tools', 'clothes', 'shoes', 'books']) f['p_' + g] = mean(M.map(s => s.price[g] || 0) );
	f.springWheat = mean(Sp.map(s => s.price.wheat) ) / (mean(M.map(s => s.price.wheat) ) || 1);
	for(const g of ['bread', 'labor', 'lumber', 'ore', 'metal', 'tools', 'clothes', 'shoes', 'books']) {
		const c = coupling(run.villages[vname].bins, g);
		f['c_' + g] = c.corr; f['s_' + g] = c.slope;
	}
	return f;
}

function report(file) {
	const res = fs.readFileSync(file, 'utf8').trim().split('\n').map(l => JSON.parse(l) );
	const groups = {};
	for(const r of res) (groups[r.job.variant + '|' + (r.job.blight || 0)] = groups[r.job.variant + '|' + (r.job.blight || 0)] || []).push(r);
	const p = s => console.log(s);
	const keys = Object.keys(groups).sort( (a, b)=> (a.startsWith('base|') ? -1 : 0) - (b.startsWith('base|') ? -1 : 0) || a.localeCompare(b) );
	const rows = [];
	for(const k of keys) {
		const [variant, blight] = k.split('|');
		const runs = groups[k];
		for(const v of VILLAGES) {
			const fs_ = runs.map(r => summary(r, v) );
			const row = {variant, blight: +blight, village: v, n: runs.length, seconds: mean(runs.map(r => r.seconds) ), m: {}, s: {}};
			for(const key of Object.keys(fs_[0]) ) { row.m[key] = mean(fs_.map(f => f[key]) ); row.s[key] = sd(fs_.map(f => f[key]) ); }
			rows.push(row);
		}
	}
	fs.writeFileSync(file.replace(/\.jsonl$/, '') + '-rows.json', JSON.stringify(rows, null, 1) );
	// a difference from the same blight's unchanged world: * when past 3 standard errors of the two together
	const baseOf = row => rows.find(w => w.variant == 'base' && w.blight == row.blight && w.village == row.village) || rows.find(w => w.variant == 'base' && w.blight == 0 && w.village == row.village);
	const cmp = (row, key, f) => {
		const b = baseOf(row), x = row.m[key], y = b.m[key], se = Math.sqrt(row.s[key] ** 2 / row.n + b.s[key] ** 2 / b.n);
		return f(x, y) + (row != b && Math.abs(x - y) > 3 * se && se > 0 ? '*' : ' ');
	};
	const rel = (x, y) => (y ? ((x / y - 1) >= 0 ? '+' : '') + Math.round(100 * (x / y - 1) ) + '%' : '?');
	const num = d => (x)=> x.toFixed(d);
	const pc1 = x => (100 * x).toFixed(1) + '%';
	const sections = [
		['Health of the world (years 3-6, means over seeds; * past chance against the unchanged world)', [
			['households', 'households', num(0)], ['lowest', 'minHouseholds', num(0)], ['jobs/day', 'jobs', num(0)], ['h.lost/yr', 'households_lost', num(1)],
			['closed/yr', 'firms_closed', num(1)], ['money', 'money', num(0)], ['median', 'median', num(0)], ['masters', 'masters', num(1)], ['master money', 'mastersMoney', num(0)],
			['secs', null, null]]],
		['Spring pinch', [
			['food', 'food', num(0)], ['spr food', 'springFood', num(0)], ['spr <20', 'springLow', pc1], ['health', 'health', num(3)], ['spr health', 'springHealth', num(3)],
			['sick', 'sick', pc1], ['at floor', 'floor', pc1], ['stay floor', 'stuck', pc1], ['sick money', 'sickMoney', num(0)], ['sick earn', 'sickEarn', num(0)], ['well earn', 'wellEarn', num(0)],
			['spr jobs', 'springJobs', num(2)], ['spr median', 'springMedian', num(0)], ['spr wheat', 'springWheat', num(2)]]],
		['How often each hunger signal fires, share of upkeeps (all year / spring / fall). stock: under 1 upkeep of food left; sec<K: food security under K upkeeps', [
			['stock', 'stockHungry', pc1], ['stock spr', 'spr_stockHungry', pc1], ['stock fall', 'fall_stockHungry', pc1],
			['sec<2', 'sec2', pc1], ['sec<2 spr', 'spr_sec2', pc1], ['sec<3', 'sec3', pc1], ['sec<3 spr', 'spr_sec3', pc1], ['sec<3 fall', 'fall_sec3', pc1],
			['sec<5', 'sec5', pc1], ['sec<5 spr', 'spr_sec5', pc1]]],
		['Firms (mean count)', ['farm', 'mill', 'baker', 'mine', 'forester', 'refinery', 'smith', 'ranch', 'tanner', 'tailor', 'cobbler', 'armorer', 'bookmaker', 'hunter'].map(t => [t, 'n_' + t, num(1)])],
		['Prices (mean)', ['wheat', 'bread', 'labor', 'ore', 'lumber', 'metal', 'tools', 'clothes', 'shoes', 'books'].map(g => [g, 'p_' + g, num(2)])],
		['Coupling to wheat over the year: correlation of the 15-tick price with wheat\'s (each against its own year\'s mean)', ['bread', 'labor', 'lumber', 'ore', 'metal', 'tools', 'clothes', 'shoes', 'books'].map(g => [g, 'c_' + g, num(2)])],
		['Coupling: slope (how many % the good moves for 1% of wheat)', ['bread', 'labor', 'lumber', 'ore', 'metal', 'tools', 'clothes', 'shoes', 'books'].map(g => [g, 's_' + g, num(2)])]
	];
	for(const [title, cols] of sections) {
		p(title);
		for(const v of VILLAGES) {
			p('  ' + v);
			p('    ' + 'variant'.padEnd(36) + cols.map(c => c[0].padStart(13) ).join('') );
			for(const row of rows.filter(w => w.village == v) ) {
				const b = baseOf(row);
				p('    ' + (row.variant + (row.blight ? ' blight' + row.blight : '') + ' (' + row.n + ')').padEnd(36) + cols.map( ([name, key, f])=> {
					if(!key) return row.seconds.toFixed(0).padStart(13);
					const x = row.m[key];
					const shown = row == b ? f(x) + ' ' : cmp(row, key, (a, c)=> f(a) );
					return shown.padStart(13);
				}).join('') );
			}
		}
		p('');
	}
}

// how often households would count as hungry in the unchanged world, by the threshold
function hunger(seeds) {
	for(const seed of seeds) {
		const r = loadSim('base');
		r('seedRandom(' + seed + '); start(100, THREE_VILLAGES);');
		const step = r('step'), V = r('villages');
		const after = {};
		// read each household's food right after its upkeep: wrap payUpkeep
		r(`(function() { const pay = Pop.prototype.payUpkeep; Pop.prototype.payUpkeep = function() { pay.call(this); if(!this.bankrupt && ticks >= ${FROM}) (globalThis.__after = globalThis.__after || []).push([this.village.name, ticks % ${YEAR}, this.stock('food')]); }; })()`);
		while(r('ticks') < END) step();
		const list = r('globalThis.__after');
		for(const v of VILLAGES) {
			const L = list.filter(x => x[0] == v), share = k => (100 * L.filter(x => x[2] < k).length / L.length).toFixed(2) + '%';
			const spring = L.filter(x => x[1] >= 75 && x[1] < 150), sh = k => (100 * spring.filter(x => x[2] < k).length / spring.length).toFixed(2) + '%';
			p_('seed ' + seed + ' ' + v.padEnd(10) + ' upkeeps ' + L.length + '  food after upkeep under 10: ' + share(10) + ', under 20: ' + share(20) + ', under 30: ' + share(30) + ', under 100: ' + share(100) +
				'   in spring: ' + sh(10) + ' / ' + sh(20) + ' / ' + sh(30) + ' / ' + sh(100) + '   median ' + median(L.map(x => x[2]) ).toFixed(0) + ', spring median ' + median(spring.map(x => x[2]) ).toFixed(0) );
		}
	}
}
const p_ = s => console.log(s);

const parseList = (s, f=x => x) => s.split(',').map(x => f(x.trim()) );

async function main() {
	const argv = process.argv.slice(2), opt = {};
	for(let i = 0; i < argv.length; i++) if(argv[i].startsWith('--') ) opt[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
	if(opt.report) return report(opt.report);
	if(opt.hunger) return hunger(opt.seeds ? parseList(opt.seeds, Number) : [1, 2, 3]);
	if(!opt.run) { console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 20).map(l => l.replace(/^\/\/ ?/, '') ).join('\n') ); return; }
	const seeds = parseList(opt.seeds || '1,2,3,4,5,6', Number), variants = opt.variants ? parseList(opt.variants) : DEFAULT_VARIANTS, blights = parseList(opt.blight || '0', Number);
	const list = [];
	for(const blight of blights) for(const variant of variants) for(const seed of seeds) list.push({seed, variant, blight});
	for(const j of list) patched(j.variant); // a patch that doesn't match stops it here, not in a worker
	const have = new Set(fs.existsSync(opt.run) ? fs.readFileSync(opt.run, 'utf8').split('\n').filter(Boolean).map(l => JSON.stringify(JSON.parse(l).job) ) : []);
	const todo = list.filter(j => !have.has(JSON.stringify(j) ));
	console.error(todo.length + ' runs to do, ' + have.size + ' done before');
	const started = Date.now();
	let done = 0;
	await inParallel(__filename, todo.map(job => ({job, file: opt.run}) ), ()=> {
		if(++done % 10 == 0) console.error(done + '/' + todo.length + ' after ' + Math.round( (Date.now() - started) / 1000) + 's');
	});
	console.error('done in ' + Math.round( (Date.now() - started) / 1000) + 's');
}

module.exports = {patched};
if(require.main === module && !serveWorker( ({job, file})=> { const res = runJob(job); fs.appendFileSync(file, JSON.stringify(res) + '\n'); return 0; }) ) main();
