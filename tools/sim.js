#!/usr/bin/env node
// Run the economy headless (no browser), fast and repeatable.
//
//   node tools/sim.js                       2000 ticks, seed 1, report every 250 ticks
//   node tools/sim.js --ticks 5000 --every 500
//   node tools/sim.js --runs 5 --seed 10    seeds 10..14, one summary line per run, side by side (see parallel.js)
//   node tools/sim.js --villages            three villages with different land, and a row for each at the end
//   node tools/sim.js --check               exit 1 on a broken state, if a firm type dies out (not steelsmiths, see below), or if a firm closes over its own upkeep (watchUpkeep)
//   node tools/sim.js --json                final stats as JSON (for scripts / spreadsheets)
//
// The same seed always gives the same run. The game files are loaded in strict mode,
// so an undeclared variable throws instead of silently becoming a global.

'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const {inParallel, serveWorker} = require('./parallel');

const CORE_FILES = ['main.js', 'villages.js', 'ways.js', 'parties.js', 'needs.js', 'events.js', 'firms.js', 'nobles.js', 'masters.js', 'pricing.js', 'trade.js', 'buy.js', 'market.js', 'village-report.js', 'politics.js', 'trips.js', 'happenings.js', 'scenes.js', 'disasters.js', 'letters.js', 'road.js', 'people.js', 'player.js'];
// in the order the page loads them, so that a file using something before the page has it fails here too
const PAGE_ORDER = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').match(/js\/[\w-]+\.js/g);
CORE_FILES.sort( (a, b)=> PAGE_ORDER.indexOf('js/' + a) - PAGE_ORDER.indexOf('js/' + b) );
const RESOURCES = ['bread', 'ore', 'lumber', 'metal', 'wheat', 'flour', 'tools', 'labor', 'wool', 'clothes', 'skins', 'leather', 'shoes', 'meat', 'arrows', 'armor', 'books', 'coal', 'steel'];
const FIRM_TYPES = ['mine', 'smith', 'forester', 'farm', 'mill', 'baker', 'refinery', 'mint', 'ranch', 'tailor', 'tanner', 'cobbler', 'hunter', 'fletcher', 'armorer', 'collier', 'coalmine', 'steelsmith', 'pop', 'noble'];

function parseArgs(argv) {
	const opts = { ticks: 2000, seed: 1, runs: 1, firms: 100, every: 250, check: false, json: false, verbose: false, villages: false };
	for(let i = 0; i < argv.length; i++) {
		const name = argv[i].replace(/^--/, '');
		if(name == 'help' || name == 'h') {
			console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 13).map(l => l.replace(/^\/\/ ?/, '')).join('\n'));
			process.exit(0);
		}
		if(!(name in opts)) throw new Error('unknown option --' + name + ' (try --help)');
		if(typeof opts[name] == 'boolean') opts[name] = true;
		else opts[name] = Number(argv[++i]);
	}
	return opts;
}

// a fresh, isolated copy of the simulation
function loadSim(opts) {
	const errors = [];
	const quiet = {
		log: (...a) => { if(opts.verbose) console.log(...a); },
		error: (...a) => errors.push(a.join(' ')),
	};
	// all the files go inside one function, so each copy keeps to itself. It returns run(code), which can see everything in them.
	// Not in a context of its own (vm.runInNewContext): there every Math.min has to be looked up outside, which took half the time
	const code = CORE_FILES.map(file => fs.readFileSync(path.join(__dirname, '..', 'js', file), 'utf8') ).join('\n');
	const run = vm.runInThisContext('(function(console) { "use strict";' + code + '\nreturn code => eval(code); })', { filename: 'econsim-core' })(quiet);
	const get = run('(() => ({ AIs, ticks, numBankrupt, currentSeason }))');
	run('verbose = ' + opts.verbose);
	return { get, run, errors };
}

// all villages together, or just the one given
function snapshot(sim, village) {
	const { AIs, ticks, numBankrupt } = sim.get();
	const activity = (village ? [village] : sim.run('villages')).reduce((sum, v) => sum + v.activity, 0);
	const live = village ? village.firms() : AIs.filter(Boolean);
	const counts = {}, prices = {}, stock = {};
	for(const t of FIRM_TYPES) counts[t] = 0;
	for(const r of RESOURCES) stock[r] = 0;
	const priceSum = {}, priceN = {};
	let money = 0;
	for(const f of live) {
		counts[f.type()]++;
		money += f.inventory.money;
		for(const r of RESOURCES) stock[r] += f.inventory[r];
		for(const r of Object.keys(f.sell)) {
			if(r == 'money') continue;
			priceSum[r] = (priceSum[r] || 0) + f.sell[r];
			priceN[r] = (priceN[r] || 0) + 1;
		}
	}
	for(const r of RESOURCES) prices[r] = priceN[r] ? +(priceSum[r] / priceN[r]).toFixed(2) : null;
	money = Math.round(money);
	const rents = {};
	for(const v of village ? [village] : sim.run('villages') )
		for(const t of Object.keys(v.rentsCollected) ) rents[t] = (rents[t] || 0) + v.rentsCollected[t];
	const soldiers = live.filter(f => f.isSoldier).length;
	return { rents, soldiers, tick: ticks, live: live.length, bankrupt: numBankrupt, money, activity, counts, prices, stock };
}

// things that should never happen; returns a list of messages
function problems(sim) {
	const out = sim.errors.slice(0, 5).map(e => 'console.error: ' + e);
	if(sim.errors.length > 5) out.push('... ' + (sim.errors.length - 5) + ' more console.error calls');
	for(const f of sim.get().AIs.filter(Boolean)) {
		for(const r of Object.keys(f.sell)) if(!Number.isFinite(f.sell[r])) out.push(f.str() + ' has price ' + f.sell[r]);
		for(const [res, amt] of Object.entries(f.inventory)) {
			if(!Number.isFinite(amt) || amt < 0) out.push(f.str() + ' has ' + amt + ' ' + res);
		}
	}
	return out;
}

// For --check: firms that close for want of upkeep they had after the last market, and then used up in their own work. That's a mistake in the
// rules and not bad luck. Refineries did it until 2026-12-31: they kept fuel aside, but not the coal they'd have paid it in
function watchUpkeep(sim) {
	const rules = sim.run('Firm').prototype, {buy, doProduction, payUpkeep} = rules, usedUp = new Set();
	rules.buy = function(offers) {
		usedUp.delete(this);
		return buy.call(this, offers);
	};
	rules.doProduction = function() {
		const had = this.hasUpkeep(), made = doProduction.call(this);
		if(made && had && !this.hasUpkeep() ) usedUp.add(this);
		return made;
	};
	rules.payUpkeep = function() {
		payUpkeep.call(this);
		if(this.bankrupt && usedUp.delete(this) ) sim.errors.push(this.str() + ' closed for want of upkeep it had used up in its own work');
	};
}

const pad = (s, n) => String(s).padStart(n);
const abbrev = { mine: 'mine', smith: 'smth', forester: 'frst', farm: 'farm', mill: 'mill', baker: 'bakr', refinery: 'refn', mint: 'mint', ranch: 'rnch', tailor: 'tail', tanner: 'tann', cobbler: 'cobb', hunter: 'hunt', fletcher: 'flet', armorer: 'armr', collier: 'coll', coalmine: 'cmin', steelsmith: 'stsm', pop: 'pop', noble: 'nobl' };

function printHeader() {
	console.log(
		pad('tick', 6) + pad('live', 6) + pad('dead', 6) + pad('money', 10) + pad('trade', 7) + ' |' +
		RESOURCES.map(r => pad(r, 8)).join('') + ' |' +
		FIRM_TYPES.map(t => pad(abbrev[t], 5)).join(''));
	console.log(pad('', 35) + ' |' + ' average sell price'.padEnd(8 * RESOURCES.length) + ' |' + ' firms by type');
}
function printRow(s) {
	console.log(
		pad(s.tick, 6) + pad(s.live, 6) + pad(s.bankrupt == null ? '-' : s.bankrupt, 6) + pad(s.money, 10) + pad(s.activity, 7) + ' |' +
		RESOURCES.map(r => pad(s.prices[r] == null ? '-' : s.prices[r].toFixed(2), 8)).join('') + ' |' +
		FIRM_TYPES.map(t => pad(s.counts[t], 5)).join(''));
}

function runOne(opts, seed, printRows) {
	const sim = loadSim(opts);
	if(opts.check) watchUpkeep(sim);
	sim.run('seedRandom(' + seed + '); start(' + opts.firms + (opts.villages ? ', THREE_VILLAGES' : '') + ');');
	const villages = sim.run('villages');
	const step = sim.run('step');
	let peak = 0, extinctAt = null;
	if(printRows) printRow(snapshot(sim));
	for(let t = 1; t <= opts.ticks; t++) {
		step();
		const live = sim.get().AIs.filter(Boolean).length;
		peak = Math.max(peak, live);
		if(live == 0 && extinctAt == null) extinctAt = t;
		if(printRows && (t % opts.every == 0 || t == opts.ticks || live == 0)) printRow(snapshot(sim));
		if(live == 0) break;
	}
	if(printRows) console.log('\nrents collected: ' + (Object.entries(snapshot(sim).rents).map(([t, m]) => t + ' ' + Math.round(m)).join(', ') || 'none') +
		'\nmen at arms: ' + snapshot(sim).soldiers);
	if(printRows && extinctAt != null) console.log('\nevery firm is gone by tick ' + extinctAt);
	const final = snapshot(sim);
	// not a trade there never is, like a coal mine where there's no coal, nor steelsmiths: no town starts with one, and few can keep one (notes/steel-mills.md)
	const gone = v => FIRM_TYPES.filter(t => !v.count(t) && v.caps[t] !== 0 && t != 'steelsmith');
	let missing = gone(villages[0]);
	if(villages.length > 1) {
		// bankruptcies aren't counted per village, so that column stays empty
		final.villages = {};
		for(const v of villages) final.villages[v.name] = Object.assign(snapshot(sim, v), { bankrupt: null });
		missing = [].concat(...villages.map(v => gone(v).map(t => v.name + ':' + t)));
		if(printRows) {
			for(const v of villages) {
				console.log('\n' + v.name);
				printRow(final.villages[v.name]);
			}
		}
	}
	return { seed, peak, extinctAt, missing, final, problems: problems(sim) };
}

async function main() {
	const opts = parseArgs(process.argv.slice(2));
	const single = opts.runs == 1 && !opts.json;
	let results;

	if(single) { // one run, printed as it goes
		console.log('seed ' + opts.seed + ', ' + opts.firms + ' starting firms, ' + opts.ticks + ' ticks\n');
		printHeader();
		results = [runOne(opts, opts.seed, true)];
	}
	else
		results = await inParallel(__filename, [...Array(opts.runs).keys()].map(i => ({opts, seed: opts.seed + i}) ) );

	if(opts.json) {
		console.log(JSON.stringify(results, null, 2));
	} else if(!single) {
		console.log(pad('seed', 6) + pad('peak', 6) + pad('final', 7) + pad('dead', 7) + pad('extinct', 9) + pad('money', 12) + pad('trade', 8) + '  problems  died out');
		for(const r of results) {
			console.log(pad(r.seed, 6) + pad(r.peak, 6) + pad(r.final.live, 7) + pad(r.final.bankrupt, 7) +
				pad(r.extinctAt == null ? '-' : 't' + r.extinctAt, 9) + pad(r.final.money, 12) + pad(r.final.activity, 8) +
				pad(r.problems.length, 10) + '  ' + (r.missing.join(' ') || '-') );
		}
	}

	const bad = results.filter(r => r.problems.length);
	for(const r of bad) {
		console.error('\nseed ' + r.seed + ' problems:\n  ' + r.problems.join('\n  '));
	}
	if(opts.check && results.some(r => r.problems.length || r.missing.length) ) process.exit(1);
}

if(!serveWorker( ({opts, seed})=> runOne(opts, seed, false) ) ) main();
