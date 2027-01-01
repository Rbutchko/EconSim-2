// Does a village ever die, or lose (nearly) all its firms? Simulation only.
//   node tools/collapse.js [worlds] [seed]    default 24 worlds from seed 1, ticks up to 1500 (TO=9000 for 30 years: 45 seconds a world on each core)
//
// A village is marked DIED, with the year, when it had fewer than 10 households at some point from year 3 on. None of those came back.
// For each world and village: the fewest firms (not households or nobles) it had from year 3 on, against the most, and
// its households at the end. A village is marked COLLAPSED when it kept under a quarter of its firms. For those, the
// closures in the 60 ticks around the fall are listed by trade and by what the firm was short of when its upkeep came due
// (e.g. farm:tools is a farm that closed without the tools its upkeep takes).
// Found 2026-12-21: Riverside in seeds 7 and 102, both at ticks 870 to 915, as upkeep reached 3x (2x now); mostly firms short of
// tools and lumber, and smiths short of lumber, so no more tools were made. See notes/balance-tests.md
// Later, with TO=9300, 17 of 120 worlds lost a village by year 30. What stops nearly all of it is in notes/dying-towns.md

'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const REPO = process.env.REPO = process.env.REPO || path.join(__dirname, '..');
const {inParallel, serveWorker} = require(REPO + '/tools/parallel.js');
const TO = +process.env.TO || 1500, FROM = 600;

function load() {
	const order = fs.readFileSync(REPO + '/index.html', 'utf8').match(/js\/[\w-]+\.js/g);
	const files = ['main', 'villages', 'ways', 'parties', 'needs', 'events', 'firms', 'nobles', 'masters', 'pricing', 'trade', 'buy', 'market', 'village-report', 'politics', 'trips', 'happenings', 'scenes', 'disasters', 'letters', 'road', 'people', 'player']
		.sort( (a, b)=> order.indexOf('js/' + a + '.js') - order.indexOf('js/' + b + '.js') );
	const code = files.map(f => fs.readFileSync(REPO + '/js/' + f + '.js', 'utf8') ).join('\n');
	// in this context, not one of its own: the same numbers, over twice as fast
	return vm.runInThisContext('(function(console){"use strict";' + code + '\nreturn c=>eval(c)})')({log() {}, error() {}});
}

function run({seed}) {
	const r = load();
	r(`verbose=false;seedRandom(${seed});start(undefined,THREE_VILLAGES)`);
	const step = r('step'), V = r('villages'), T = ()=> r('ticks');
	const out = {}, closures = {};
	for(const v of V) { out[v.name] = {most: 0, fewest: Infinity, fewestAt: 0, counts: [], died: null}; closures[v.name] = []; }
	const isFirm = (f)=> f.type() != 'pop' && f.type() != 'noble';
	while(T() < TO) {
		const before = new Map(V.map(v => [v, v.firms().filter(isFirm)]) );
		step();
		for(const [v, firms] of before) for(const f of firms) if(f.bankrupt || !v.firms().includes(f) ) {
			const short = Object.keys(f.upkeepCost).filter(g => (f.inventory[g] || 0) < f.upkeepCost[g]);
			closures[v.name].push({tick: T(), why: f.type() + ':' + (short.join('+') || 'other')});
		}
		if(T() % 15 || T() < FROM) continue;
		for(const v of V) {
			const o = out[v.name], firms = v.firms().filter(isFirm).length;
			o.most = Math.max(o.most, firms);
			if(firms < o.fewest) { o.fewest = firms; o.fewestAt = T(); }
			o.counts.push([T(), firms]);
			if(o.died === null && v.count('pop') < 10) o.died = Math.floor(T() / 300) + 1;
		}
	}
	for(const v of V) {
		const o = out[v.name];
		o.households = v.count('pop');
		o.collapsed = o.fewest < o.most / 4;
		if(o.collapsed) {
			// the fall: from the last time it had at least half its most, 60 ticks on
			const fell = (o.counts.filter( ([t, n])=> t < o.fewestAt && n >= o.most / 2).pop() || o.counts[0])[0];
			const why = {};
			for(const c of closures[v.name]) if(c.tick >= fell - 15 && c.tick <= fell + 45) why[c.why] = (why[c.why] || 0) + 1;
			o.fell = fell;
			o.why = Object.entries(why).sort( (a, b)=> b[1] - a[1]).slice(0, 10);
		}
		delete o.counts;
	}
	return {seed, villages: out};
}

async function main() {
	const n = +process.argv[2] || 24, seed0 = +process.argv[3] || 1;
	const res = await inParallel(__filename, [...Array(n).keys()].map(i => ({seed: seed0 + i}) ), d => process.stderr.write(d + '/' + n + '\r') );
	console.log('fewest firms from year 3 on, of the most, and households at tick ' + TO);
	for(const w of res) console.log(String(w.seed).padStart(4) + '  ' + Object.entries(w.villages).map( ([name, o])=>
		(name + ' ' + o.fewest + '/' + o.most + ', ' + o.households + ' hh' + (o.collapsed ? ' COLLAPSED' : '') + (o.died ? ' DIED year ' + o.died : '') ).padEnd(38) ).join('') );
	const fallen = [].concat(...res.map(w => Object.entries(w.villages).filter( ([, o])=> o.collapsed).map( ([name, o])=> ({seed: w.seed, name, o}) ) ) );
	console.log('\n' + fallen.length + ' of ' + res.length * 3 + ' villages collapsed');
	console.log(res.filter(w => Object.values(w.villages).some(o => o.died) ).length + ' of ' + res.length + ' worlds lost a village (under 10 households)');
	for(const f of fallen) console.log('  seed ' + f.seed + ', ' + f.name + ', falling from tick ' + f.o.fell + ': closures ' + f.o.why.map( ([w, c])=> w + ' ' + c).join(', ') );
	if(fallen.length) process.exitCode = 1;
}
if(!serveWorker(run) ) main();
