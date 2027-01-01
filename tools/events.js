// What does each of the weather's and the year's other events (js/events.js) do to prices? Simulation only.
//   node tools/events.js [worlds] ["event, event"]    default 6 worlds and every event: about 10 minutes. One event takes under a minute
//
// Each world is run twice from the same seed, with the event in year 5 and without, and nothing else going on. Printed: each village's
// prices with it over those without, while it lasts (a season) and in the season after, when it's clearly more than chance; and the
// households a year later. For what comes to one village only, that one (here) and the other two. Results: notes/yearly-events.md

'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const {inParallel, serveWorker} = require('./parallel');
const REPO = path.join(__dirname, '..');

function load() {
	const order = fs.readFileSync(REPO + '/index.html', 'utf8').match(/js\/[\w-]+\.js/g);
	const files = ['main', 'villages', 'ways', 'parties', 'needs', 'events', 'firms', 'nobles', 'masters', 'pricing', 'trade', 'buy', 'market', 'village-report', 'politics', 'trips', 'happenings', 'scenes', 'disasters', 'letters', 'road', 'people', 'player']
		.sort( (a, b)=> order.indexOf('js/' + a + '.js') - order.indexOf('js/' + b + '.js') );
	const code = files.map(f => fs.readFileSync(REPO + '/js/' + f + '.js', 'utf8') ).join('\n').replace(/const EVENT_CHANCE = [\d.]+/, 'const EVENT_CHANCE = 0');
	return vm.runInThisContext('(function(console){"use strict";' + code + '\nreturn c=>eval(c)})')({log() {}, error() {}});
}

function run({seed, kind, at, where}) {
	const r = load();
	r(`verbose=false;seedRandom(${seed});start(undefined,THREE_VILLAGES)`);
	const step = r('step'), V = r('villages'), T = ()=> r('ticks'), log = [];
	while(T() < at + 375) {
		if(kind && T() == at) r('startEvent')(kind, where === null ? null : V[where]);
		step();
		if(T() > at && T() % 3 == 0) log.push({t: T() - at, by: V.map(v => Object.assign({households: v.count('pop')}, v.marketPrices) )});
	}
	// typical prices over a stretch of time: the geometric mean
	const typical = (from, to)=> V.map( (v, i)=> {
		const days = log.filter(({t})=> t > from && t <= to), out = {};
		for(const key in days[0].by[i]) out[key] = Math.exp(days.reduce( (sum, day)=> sum + Math.log(day.by[i][key]), 0) / days.length);
		return out;
	});
	return {seed, kind, at, where, during: typical(0, 75), after: typical(75, 150), later: typical(300, 375)};
}

async function main() {
	const EVENTS = load()('YEAR_EVENTS'), worlds = +process.argv[2] || 6, kinds = process.argv[3] ? process.argv[3].split(/, */) : Object.keys(EVENTS);
	const jobs = [], plain = new Map();
	for(const kind of kinds)
		for(let seed = 1; seed <= worlds; seed++) {
			const {season = seed % 4 + 1, accident, place, villages} = EVENTS[kind], at = 1200 + (season - 1) * 75 + (accident ? 15 : 0);
			jobs.push({seed, kind, at, where: place ? (villages ? 0 : seed % 3) : null});
			if(!plain.has(seed + ' ' + at) ) plain.set(seed + ' ' + at, jobs.push({seed, kind: null, at}) - 1);
		}
	const res = await inParallel(__filename, jobs, done => process.stderr.write(done + '/' + jobs.length + '\r') );
	for(const kind of kinds) {
		const runs = res.filter(run => run.kind == kind), one = runs[0].where !== null;
		console.log('\n' + kind);
		for(const when of ['during', 'after', 'later']) {
			const found = [];
			for(const place of one ? ['here', 'others'] : [0, 1, 2])
				for(const key in runs[0][when][0]) {
					if( (when == 'later') != (key == 'households') ) continue;
					const logs = [];
					for(const run of runs) for(const v of [0, 1, 2])
						if(one ? (place == 'here') == (v == run.where) : v == place)
							logs.push(Math.log(run[when][v][key] / res[plain.get(run.seed + ' ' + run.at)][when][v][key]) );
					const mean = logs.reduce( (a, b)=> a + b, 0) / logs.length, spread = Math.sqrt(logs.reduce( (a, b)=> a + (b - mean) ** 2, 0) / logs.length / (logs.length - 1) );
					if(when == 'later' || (Math.abs(mean) > 0.08 && Math.abs(mean) > 2.5 * spread) )
						found.push({size: Math.abs(mean), words: (one ? place : ['Riverside', 'Crestwood', 'Red Rock'][place]) + ' ' + key + ' x' + Math.exp(mean).toFixed(2)});
				}
			console.log('  ' + {during: 'while it lasts', after: 'the season after', later: 'a year later'}[when] + ': ' + (found.sort( (a, b)=> b.size - a.size).slice(0, 12).map(f => f.words).join(', ') || 'nothing clear') );
		}
	}
}
if(!serveWorker(run) ) main();
