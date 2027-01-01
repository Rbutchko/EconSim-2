// Do the merchant hall's offers (js/hall.js) win, and by how much? One player per world stays in Riverside and says yes to
// every offer, for 8 years from when the player arrives. In the game each person asks once; here they come back every year. Simulation only.
//   node tools/hall.js [worlds] [seed]    default 6 worlds from seed 1
// For each kind of offer: how often it gained, the gain against the stake (median and range), and the price at the start and end
// against the usual price. The first offers are meant to win most years: they teach the seasons (the author, 2026-12-21).

'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const REPO = process.env.REPO = process.env.REPO || path.join(__dirname, '..');
const {inParallel, serveWorker} = require(REPO + '/tools/parallel.js');
const YEARS = +process.env.YEARS || 8;

function load() {
	const order = fs.readFileSync(REPO + '/index.html', 'utf8').match(/js\/[\w-]+\.js/g);
	const files = ['main', 'villages', 'ways', 'parties', 'needs', 'events', 'firms', 'nobles', 'masters', 'pricing', 'trade', 'buy', 'market', 'village-report', 'politics', 'trips', 'happenings', 'scenes', 'disasters', 'letters', 'road', 'people', 'hall', 'player']
		.sort( (a, b)=> order.indexOf('js/' + a + '.js') - order.indexOf('js/' + b + '.js') );
	const code = files.concat('story').map(f => fs.readFileSync(REPO + '/js/' + f + '.js', 'utf8') ).join('\n'); // and the hall's words, for why prices moved
	const storySources = {hall: fs.readFileSync(REPO + '/story/hall.txt', 'utf8')};
	return vm.runInThisContext('(function(console, storySources){"use strict";' + code + '\napplyStory("hall", storySources.hall);\nreturn c=>eval(c)})')({log() {}, error() {}}, storySources);
}

function run({seed}) {
	const r = load();
	r(`verbose=false;seedRandom(${seed});start(undefined,THREE_VILLAGES);while(ticks<PLAYER_ARRIVES)step();
		player=new Player(villages.find(v=>v.name==HALL_VILLAGE));player.inventory.money=100000`);
	const step = r('step'), p = r('player'), T = ()=> r('ticks'), end = T() + YEARS * 300;
	const waiting = r('waitingAsks'), agree = r('agreeTo'), collect = r('collectResults'), hall = r('hallOf');
	const usual = (good)=> r(`hallVillage().usualPrices['${good}']`);
	const deals = [];
	while(T() < end) {
		step();
		for(const ask of waiting(p) ) agree(p, ask);
		for(const {deal, ask} of collect(p) ) {
			p.happened.filter(record => record.name == 'hall ' + ask.id).forEach(record => { record.again = true; }); // in the game each asks once; here they come back each year, to measure many
			deals.push({id: ask.id, stake: deal.stake, payout: deal.payout, amount: deal.amount, start: deal.startPrice, end: deal.endPrice, usual: usual(ask.good), why: deal.why});
		}
		if(hall(p).missed.length) hall(p).missed = [];
	}
	return deals;
}

async function main() {
	const worlds = +(process.argv[2] || 6), seed = +(process.argv[3] || 1), jobs = [];
	for(let s = seed; s < seed + worlds; s++) jobs.push({seed: s});
	const all = [].concat(...await inParallel(__filename, jobs, d => process.stderr.write(d + '/' + jobs.length + '\r') ) );
	const pct = (x)=> (x >= 0 ? '+' : '') + Math.round(x * 100) + '%';
	const med = (a)=> { a = a.slice().sort( (x, y)=> x - y); return a[Math.floor(a.length / 2)]; };
	console.log(worlds + ' worlds, ' + YEARS + ' years each, saying yes to every offer');
	for(const id of [...new Set(all.map(d => d.id) )]) {
		const ds = all.filter(d => d.id == id), gains = ds.map(d => d.payout / d.stake - 1);
		console.log(`  ${id.padEnd(7)} ${ds.length} deals, gained in ${ds.filter(d => d.payout > d.stake).length}. Gain on the stake: median ${pct(med(gains) )}, from ${pct(Math.min(...gains) )} to ${pct(Math.max(...gains) )}.` +
			` Price at start ${med(ds.map(d => d.start / d.usual) ).toFixed(2)}x usual, at end ${med(ds.map(d => d.end / d.usual) ).toFixed(2)}x. Traded ${med(ds.map(d => d.amount) )} (median)`);
		const whys = {};
		for(const d of ds) whys[d.why] = (whys[d.why] || 0) + 1;
		for(const why in whys) console.log('      ' + whys[why] + 'x ' + why);
	}
}
if(!serveWorker(run) ) main();
