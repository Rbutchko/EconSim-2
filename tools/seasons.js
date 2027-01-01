// How prices move through the year, and what a full cart could earn on each route. Simulation only.
//   node tools/seasons.js [worlds] [seed]    default 9 worlds from seed 1, the three villages, years 3 to 11 measured
//   YEARS=25 node tools/seasons.js           run longer (disasters start in year 12; a village's years with one are left out)
//
// Prices are averaged over 15 ticks (5 market days). For each year, each 15-tick price is divided by that year's average,
// and those are averaged over the years and worlds: the pattern. "x3.7" is its dearest time over its cheapest.
// Noise is how far a single 15 ticks strays from the pattern, typically: when it's much smaller than the swing, a player
// can plan around the season. In-year swing is the dearest 15 ticks over the cheapest in one year, pattern and noise together.
//
// A cart's paper gain: a full cart (CART_SIZE by weight) bought at one village's price and sold at another's 15 ticks later,
// at EASY_SELL. Prices don't move as the player trades here, so it's what the gaps offer, not what a trader gets:
// tools/trip-routes.js has that. In gold (100 of the game's money).

'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const REPO = process.env.REPO = process.env.REPO || path.join(__dirname, '..');
const {inParallel, serveWorker} = require(REPO + '/tools/parallel.js');
const YEARS = +process.env.YEARS || 11, FROM_YEAR = 2, W = 15, PER_YEAR = 300 / W;
const SEASONS = ['winter', 'spring', 'summer', 'fall'];

function load() {
	const order = fs.readFileSync(REPO + '/index.html', 'utf8').match(/js\/[\w-]+\.js/g);
	const files = ['main', 'villages', 'ways', 'parties', 'needs', 'events', 'firms', 'nobles', 'masters', 'pricing', 'trade', 'buy', 'market', 'village-report', 'politics', 'trips', 'happenings', 'scenes', 'disasters', 'letters', 'road', 'people', 'player']
		.sort( (a, b)=> order.indexOf('js/' + a + '.js') - order.indexOf('js/' + b + '.js') );
	const code = files.map(f => fs.readFileSync(REPO + '/js/' + f + '.js', 'utf8') ).join('\n');
	return vm.runInThisContext('(function(console){"use strict";' + code + '\nreturn c=>eval(c)})')({log() {}, error() {}});
}

// one world: 15-tick average prices for every village and good, and the disasters
function run({seed}) {
	const r = load();
	r(`verbose=false;seedRandom(${seed});start(undefined,THREE_VILLAGES)`);
	const step = r('step'), V = r('villages'), T = ()=> r('ticks'), goods = Object.keys(V[0].marketPrices);
	const price = {}, sum = {};
	for(const v of V) { price[v.name] = {}; sum[v.name] = {}; for(const g of goods) { price[v.name][g] = []; sum[v.name][g] = 0; } }
	while(T() < YEARS * 300) {
		step();
		for(const v of V) for(const g of goods) sum[v.name][g] += v.marketPrices[g] || 0;
		if(T() % W == 0) for(const v of V) for(const g of goods) { price[v.name][g].push(sum[v.name][g] / W); sum[v.name][g] = 0; }
	}
	return {seed, goods, villages: V.map(v => v.name), price, weight: r('WEIGHT'), cart: r('CART_SIZE'), easySell: r('EASY_SELL'),
		disasters: r('disasters')().map(d => ({village: d.village, starts: d.starts, ends: d.ends}) )};
}

const mean = (a)=> a.reduce( (s, x)=> s + x, 0) / a.length;
const quantile = (a, p)=> { a = a.slice().sort( (x, y)=> x - y); return a[Math.floor(p * (a.length - 1) )]; };
const when = (i)=> ['early', 'early', 'mid', 'late', 'late'][i % 5] + ' ' + SEASONS[Math.floor(i / 5)];
const gold = (x)=> (x / 100).toFixed(1) + 'g';

async function main() {
	const n = +process.argv[2] || 9, seed0 = +process.argv[3] || 1;
	const worlds = await inParallel(__filename, [...Array(n).keys()].map(i => ({seed: seed0 + i}) ), d => process.stderr.write(d + '/' + n + '\r') );
	const {goods, villages, weight, cart, easySell} = worlds[0];
	const hit = (w, v, k)=> w.disasters.some(d => d.village == v && k * W >= d.starts - W && k * W < d.ends + 300);
	console.log(n + ' worlds, years ' + (FROM_YEAR + 1) + ' to ' + YEARS + '. Pattern: dearest time over cheapest, on average. W/Sp/Su/F: each season against the year\n');
	for(const v of villages) {
		const rows = [];
		for(const g of goods) {
			if(g == 'labor') continue;
			const profile = [...Array(PER_YEAR)].map( ()=> []), swings = [], levels = [];
			let missing = 0, all = 0;
			for(const w of worlds) for(let y = FROM_YEAR; y < YEARS; y++) {
				const ks = [...Array(PER_YEAR).keys()].map(i => y * PER_YEAR + i), ps = ks.map(k => w.price[v][g][k]);
				all++;
				if(ks.some(k => hit(w, v, k) ) ) continue;
				if(ps.some(p => !(p > 0) ) ) { missing++; continue; }
				const m = mean(ps);
				ps.forEach( (p, i)=> profile[i].push(p / m) );
				swings.push(Math.max(...ps) / Math.min(...ps) );
				levels.push(m);
			}
			if(!levels.length) { rows.push({g, text: g.padEnd(8) + ' no market in most years'}); continue; }
			const P = profile.map(mean), hi = P.indexOf(Math.max(...P) ), lo = P.indexOf(Math.min(...P) );
			const noise = mean(profile.map( (a, i)=> Math.sqrt(mean(a.map(x => (x - P[i]) ** 2) ) ) ) );
			const amp = P[hi] / P[lo];
			rows.push({g, amp, text: g.padEnd(8) + (' x' + amp.toFixed(1) ).padEnd(7) + ('dear ' + when(hi) ).padEnd(19) + ('cheap ' + when(lo) ).padEnd(20) +
				'noise ' + (100 * noise).toFixed(0).padStart(3) + '%  in-year swing x' + quantile(swings, 0.5).toFixed(1).padEnd(6) +
				' W/Sp/Su/F ' + [0, 1, 2, 3].map(s => mean(P.slice(s * 5, s * 5 + 5) ).toFixed(2) ).join(' ') +
				'   price ' + quantile(levels, 0.5).toFixed(1) + (missing > all / 10 ? '   no market in ' + Math.round(100 * missing / all) + '% of years' : '') });
		}
		rows.sort( (a, b)=> (b.amp || 0) - (a.amp || 0) );
		console.log('== ' + v);
		for(const row of rows) console.log('  ' + row.text);
		console.log();
	}

	console.log('A full cart on paper, best good each 15 ticks (median, 10th and 90th percentile), by season, and the goods that were best most often');
	for(const A of villages) for(const B of villages) {
		if(A == B) continue;
		const best = [], bySeason = [[], [], [], []], wins = {};
		for(const w of worlds) for(let k = FROM_YEAR * PER_YEAR; k < YEARS * PER_YEAR - 1; k++) {
			let top = 0, topGood = null;
			for(const g of goods) {
				if(g == 'labor') continue;
				const pa = w.price[A][g][k], pb = w.price[B][g][k + 1];
				if(!(pa > 0 && pb > 0) ) continue;
				const gain = (pb * easySell - pa) * cart / (weight[g] || 1);
				if(gain > top) { top = gain; topGood = g; }
			}
			best.push(top);
			bySeason[Math.floor(k % PER_YEAR / 5)].push(top);
			if(topGood) wins[topGood] = (wins[topGood] || 0) + 1;
		}
		console.log('  ' + (A + ' to ' + B).padEnd(24) + gold(quantile(best, 0.5) ).padStart(7) + ' (' + gold(quantile(best, 0.1) ) + ' to ' + gold(quantile(best, 0.9) ) + ')' +
			'   ' + bySeason.map( (a, s)=> SEASONS[s] + ' ' + gold(quantile(a, 0.5) ) ).join(', ') +
			'   ' + Object.entries(wins).sort( (a, b)=> b[1] - a[1]).slice(0, 3).map( ([g, c])=> g + ' ' + Math.round(100 * c / best.length) + '%').join(', ') );
	}
}
if(!serveWorker(run) ) main();
