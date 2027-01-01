#!/usr/bin/env node
// Does the economy still make sense? Run this after any change to the simulation:
//
//   npm run check                  4 worlds, the three villages, years 3 to 11. Takes a few minutes
//   node tools/check.js --worlds 8 more worlds: slower, less noisy
//   node tools/check.js --seed 7     worlds from seed 7 on (the default is 1), to look at others
// The worlds run side by side, one process each (see parallel.js).
//
// Each line is something that should hold in a healthy game, with the range it should be in. It prints every value and
// whether it's in range, and exits 1 if any isn't. The ranges are in EXPECTED below: when a change is meant to move
// something, check the new value makes sense, and then move its range.
// Values are averages over every 30th tick from year 3 to year 11 (after the start has settled), across all the worlds.
// Money is measured in bread, so it doesn't matter what a coin is worth.

'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const {inParallel, serveWorker} = require('./parallel');

const FILES = ['main', 'villages', 'ways', 'parties', 'needs', 'events', 'firms', 'nobles', 'masters', 'pricing', 'trade', 'buy', 'market', 'village-report', 'politics', 'trips', 'happenings', 'scenes', 'disasters', 'letters', 'road', 'people', 'player'];
// in the order the page loads them, so that a file using something before the page has it fails here too
const PAGE_ORDER = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').match(/js\/[\w-]+\.js/g);
FILES.sort( (a, b)=> PAGE_ORDER.indexOf('js/' + a + '.js') - PAGE_ORDER.indexOf('js/' + b + '.js') );
const FROM = 2 * 300, TO = 11 * 300, EVERY = 30;

// what: shown in the report. range: [lowest, highest], either may be null
const EXPECTED = [
	// how many live there
	{what: 'households in Riverside', range: [200, 340]},
	{what: 'households in Crestwood', range: [80, 200]}, // bigger since households store food (2026-12-18)
	{what: 'households in Red Rock', range: [65, 140]},
	// the nobles' men at arms: every village should be able to keep some
	{what: 'men at arms in Riverside', range: [15, 70]},
	{what: 'men at arms in Crestwood', range: [3, 35]},
	{what: 'men at arms in Red Rock', range: [3, 35]},
	{what: 'share of the time a village has no men at arms', range: [null, 0.15]},
	{what: 'noble purses, in bread a house', range: [2000, null]},
	// firms: one rarely dies out (a noble founds it again), and the capped ones fill up
	{what: 'firm types missing from a village (rarely any)', range: [0, 0.3]},
	{what: 'farms, share of the cap', range: [0.7, 1]},
	{what: 'smiths a village', range: [3, 20]},
	{what: 'artisans a village (tailors, cobblers, bookmakers, armorers, brewers, steelsmiths)', range: [10, 60]},
	{what: 'craftsmen a village (the other shops)', range: [10, 80]},
	// artisans are better off than craftsmen, and craftsmen than workers
	{what: 'artisans\' savings over craftsmen\'s', range: [1.2, null]},
	{what: 'craftsmen\'s savings over workers\'', range: [1.2, null]},
	{what: 'artisans with a full set of arms', range: [0.08, null]},
	{what: 'craftsmen with a full set of arms, over artisans', range: [null, 0.9]},
	{what: 'workers with a full set of arms', range: [null, 0.2]},
	// trades that should pay: what it last sold for where it's taken, over where it's bought, in coins, as a merchant sees it
	{what: 'wheat: Red Rock over Riverside', range: [1.3, null]},
	{what: 'bread: Red Rock over Riverside', range: [1.3, null]},
	{what: 'ore: Riverside over Red Rock', range: [1.3, null]},
	{what: 'metal: Riverside over Red Rock', range: [1.3, null]},
	{what: 'tools: Riverside over Red Rock', range: [1.3, null]},
	{what: 'armor: Riverside over Red Rock', range: [1.3, null]},
	{what: 'shoes: Riverside over Crestwood', range: [1.3, null]},
	// nothing broken
	{what: 'errors in the console', range: [0, 0]}
];

const PRICE_GAPS = [['wheat', 'Red Rock', 'Riverside'], ['bread', 'Red Rock', 'Riverside'], ['ore', 'Riverside', 'Red Rock'], ['metal', 'Riverside', 'Red Rock'], ['tools', 'Riverside', 'Red Rock'],
	['armor', 'Riverside', 'Red Rock'], ['shoes', 'Riverside', 'Crestwood']];

function parseArgs(argv) {
	const opts = {worlds: 4, seed: 1};
	for(let i = 0; i < argv.length; i++) {
		const name = argv[i].replace(/^--/, '');
		if(!(name in opts) ) throw new Error('unknown option --' + name);
		opts[name] = Number(argv[++i]);
	}
	return opts;
}

// one world, from the start to year 11: {values: every value it measured, as lists to average, missing: ['type in village']}
function runWorld(seed) {
	const MISSING = new Set(); // trades missing at some point, for the report
	const errors = [];
	const quiet = {log() {}, error: (...a)=> errors.push(a.join(' ') )};
	const code = FILES.map(file => fs.readFileSync(path.join(__dirname, '..', 'js', file + '.js'), 'utf8') ).join('\n');
	const run = vm.runInThisContext('(function(console) { "use strict";' + code + '\nreturn code => eval(code); })', {filename: 'econsim-core'})(quiet);
	run('verbose = false; seedRandom(' + seed + '); start(undefined, THREE_VILLAGES)');
	const step = run('step'), villages = run('villages'), KIT = run('SOLDIER_KIT'), kindOf = run('kindOf');
	const startTypes = villages.map(v => new Set(v.firms().map(f => f.type() ) ) );
	const values = {};
	const add = (what, value)=> { if(isFinite(value) ) (values[what] = values[what] || []).push(value); };
	const median = (list)=> { list = list.slice().sort( (a, b)=> a - b); return list.length ? list[Math.floor(list.length / 2)] : NaN; };
	const share = (list, test)=> list.length ? list.filter(test).length / list.length : NaN;

	while(run('ticks') < TO) {
		step();
		const ticks = run('ticks');
		if(ticks < FROM || ticks % EVERY) continue;
		let people = {worker: [], craftsman: [], artisan: []}, missing = 0;
		villages.forEach( (v, i)=> {
			const bread = v.priceOf('bread');
			const firms = v.firms().filter(f => !f.bankrupt), pops = firms.filter(f => f.type() == 'pop');
			add('households in ' + v.name, pops.length);
			add('men at arms in ' + v.name, v.menAtArms() );
			add('share of the time a village has no men at arms', v.menAtArms() == 0 ? 1 : 0);
			for(const house of v.nobles) add('noble purses, in bread a house', house.inventory.money / bread);
			const here = new Set(firms.map(f => f.type() ) );
			const gone = [...startTypes[i]].filter(type => !here.has(type) );
			gone.forEach(type => MISSING.add(type + ' in ' + v.name) );
			missing += gone.length;
			add('farms, share of the cap', firms.filter(f => f.type() == 'farm').length / v.caps.farm);
			add('smiths a village', firms.filter(f => f.type() == 'smith').length);
			for(const p of pops) if(kindOf(p) in people) people[kindOf(p)].push({p, bread});
			add('artisans a village (tailors, cobblers, bookmakers, armorers, brewers, steelsmiths)', pops.filter(p => kindOf(p) == 'artisan').length);
			add('craftsmen a village (the other shops)', pops.filter(p => kindOf(p) == 'craftsman').length);
			for(const [good] of PRICE_GAPS) if(v.marketPrices[good] > 0) add('price of ' + good + ' in ' + v.name, v.marketPrices[good]);
		});
		add('firm types missing from a village (rarely any)', missing);
		const savings = (list)=> median(list.map(x => x.p.inventory.money / x.bread) );
		const {worker, craftsman, artisan} = people, armed = (list)=> share(list, x => x.p.hasAll(KIT) );
		add('artisans\' savings over craftsmen\'s', savings(artisan) / savings(craftsman) );
		add('craftsmen\'s savings over workers\'', savings(craftsman) / savings(worker) );
		add('artisans with a full set of arms', armed(artisan) );
		if(armed(artisan) ) add('craftsmen with a full set of arms, over artisans', armed(craftsman) / armed(artisan) );
		add('workers with a full set of arms', armed(worker) );
	}
	add('errors in the console', errors.length);
	return {values, missing: [...MISSING]};
}

async function main() {
	const opts = parseArgs(process.argv.slice(2) );
	const seeds = [...Array(opts.worlds).keys()].map(i => opts.seed + i);
	const worlds = await inParallel(__filename, seeds, (done)=> process.stdout.write(done + ' of ' + opts.worlds + ' worlds done\r') );
	const all = {}, MISSING = new Set();
	for(const {values, missing} of worlds) {
		for(const what in values) all[what] = (all[what] || []).concat(values[what]);
		missing.forEach(m => MISSING.add(m) );
	}
	const mean = (list)=> list.reduce( (a, b)=> a + b, 0) / list.length;
	const price = (good, village)=> mean(all['price of ' + good + ' in ' + village] || []);
	for(const [good, to, from] of PRICE_GAPS) all[good + ': ' + to + ' over ' + from] = [price(good, to) / price(good, from)];
	const show = (x)=> x === null ? '' : Math.abs(x) >= 100 ? Math.round(x) : +x.toFixed(2);
	let failed = 0;
	console.log('check'.padEnd(6) + 'value'.padStart(8) + '   range'.padEnd(16) + ' what');
	for(const {what, range} of EXPECTED) {
		const value = all[what] ? mean(all[what]) : NaN;
		const [low, high] = range;
		const ok = isFinite(value) && (low === null || value >= low) && (high === null || value <= high);
		if(!ok) failed++;
		console.log( (ok ? 'ok' : 'OUT').padEnd(6) + String(show(value) ).padStart(8) + ('   ' + (low === null ? '' : show(low) ) + '-' + (high === null ? '' : show(high) ) ).padEnd(16) + ' ' + what);
	}
	if(MISSING.size) console.log('missing at some point: ' + [...MISSING].join(', ') );
	console.log(failed ? failed + ' out of range' : 'everything in range');
	process.exit(failed ? 1 : 0);
}

if(!serveWorker(runWorld) ) main();
