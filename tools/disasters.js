// How hard each disaster hits a village, and how long it takes to come back. Simulation only.
//   node tools/disasters.js [worlds] [seed]    default 6 worlds from seed 101; about 10 minutes
//   VERBOSE=1 node tools/disasters.js           a line for every world, not only the medians
//
// Twin worlds: the same seed with no disasters at all (the control), and with one disaster that strikes in year 4 (they
// only come by themselves from year 12; the village is settled well before that). Everything is the same until it strikes,
// so the difference afterwards is the disaster, plus the drift of two worlds that no longer share their random numbers:
// the line "other villages, households, lowest" shows how big that drift is. Values are 15-tick averages, smoothed over 75.
//
// households lowest: the treated village's households over the control's, at the worst point within two years.
// back: ticks from the strike until households stay within 3% of the control's for 75 ticks ("not in 5 years": not by year 9).
// food stocks: the village's wheat, flour and bread (firms and households) over the control's, 15 and 75 ticks after.
// prices: the highest a good's price got over the control's, within a year. Trade back: ticks until the trade it destroys
// has as many firms as before, or as the control.

'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const REPO = process.env.REPO = process.env.REPO || path.join(__dirname, '..');
const {inParallel, serveWorker} = require(REPO + '/tools/parallel.js');
const W = 15, END = 9 * 300, YEAR4 = 3 * 300;
const CASES = [['blight', 'Riverside'], ['blight', 'Crestwood'], ['blight', 'Red Rock'], ['collapse', 'Riverside'],
	['fire', 'Riverside'], ['fire', 'Crestwood'], ['fire', 'Red Rock']];
const GOODS = ['wheat', 'flour', 'bread', 'ore', 'metal', 'tools', 'leather', 'shoes'];
const DESTROYS = {blight: 'farm', collapse: 'mine', fire: 'tanner'};

function load() {
	const order = fs.readFileSync(REPO + '/index.html', 'utf8').match(/js\/[\w-]+\.js/g);
	const files = ['main', 'villages', 'ways', 'needs', 'events', 'firms', 'nobles', 'masters', 'pricing', 'trade', 'buy', 'market', 'village-report', 'trips', 'happenings', 'scenes', 'disasters', 'letters', 'road', 'people', 'player']
		.sort( (a, b)=> order.indexOf('js/' + a + '.js') - order.indexOf('js/' + b + '.js') );
	const code = files.map(f => fs.readFileSync(REPO + '/js/' + f + '.js', 'utf8') ).join('\n');
	return vm.runInNewContext('(function(){"use strict";' + code + '\nreturn c=>eval(c)})()', {console: {log() {}, error() {}}});
}

// one world, with the disaster `c` ([kind, village]) or none
function run({seed, c}) {
	const r = load();
	r(`verbose=false;for(let k in DISASTERS)DISASTERS[k].chance=0;seedRandom(${seed});start(undefined,THREE_VILLAGES)`);
	const step = r('step'), V = r('villages'), T = ()=> r('ticks'), D = r('DISASTERS');
	const out = {seed, c, strike: null, hh: {}, price: {}, food: {}, firms: {}};
	for(const v of V) { out.hh[v.name] = []; out.food[v.name] = []; out.price[v.name] = {}; for(const g of GOODS) out.price[v.name][g] = []; out.firms[v.name] = {farm: [], mine: [], tanner: []}; }
	const strikeAt = c ? YEAR4 + ['winter', 'spring', 'summer', 'fall'].indexOf(D[c[0]].season) * 75 : -1;
	const sum = {};
	for(const v of V) { sum[v.name] = {}; for(const g of GOODS) sum[v.name][g] = 0; }
	while(T() < END) {
		if(T() == strikeAt) { r('startDisaster')(V.find(v => v.name == c[1]), c[0], 0); out.strike = strikeAt; }
		step();
		for(const v of V) for(const g of GOODS) sum[v.name][g] += v.marketPrices[g] || 0;
		if(T() % W) continue;
		for(const v of V) {
			for(const g of GOODS) { out.price[v.name][g].push(sum[v.name][g] / W); sum[v.name][g] = 0; }
			out.food[v.name].push(v.firms().reduce( (s, f)=> s + f.inventory.wheat + f.inventory.flour + f.inventory.bread, 0) );
			out.hh[v.name].push(v.count('pop') );
			for(const t in out.firms[v.name]) out.firms[v.name][t].push(v.count(t) );
		}
	}
	return out;
}

const mean = (a)=> a.reduce( (s, x)=> s + x, 0) / a.length;
const median = (a)=> { a = a.filter(x => x != null && isFinite(x) ).sort( (x, y)=> x - y); return a.length ? a[Math.floor(a.length / 2)] : NaN; };
// a median where null is "never": it sorts last
const medianOrNull = (a)=> { a = a.map(x => x == null ? Infinity : x).sort( (x, y)=> x - y); const m = a[Math.floor(a.length / 2)]; return m === Infinity ? null : m; };
const smooth = (a, k)=> mean(a.slice(Math.max(0, k - 2), k + 3) );
const pct = (x)=> (x >= 1 ? '+' : '') + Math.round(100 * (x - 1) ) + '%';
const times = (x)=> 'x' + x.toFixed(1);
const ticksText = (t)=> t == null ? 'not in 5 years' : t + ' ticks';

function compare(t, c) {
	const [kind, v] = t.c, s = t.strike / W, n = t.hh[v].length, others = Object.keys(t.hh).filter(o => o != v);
	const ratio = (a, b, k)=> smooth(a, k) / smooth(b, k);
	let low = Infinity, lowAt = s;
	for(let k = s; k < Math.min(n - 2, s + 40); k++) { const x = ratio(t.hh[v], c.hh[v], k); if(x < low) { low = x; lowAt = k; } }
	let back = null;
	for(let k = lowAt; k < n - 6; k++) if([0, 1, 2, 3, 4].every(j => ratio(t.hh[v], c.hh[v], k + j) >= 0.97) ) { back = (k - s) * W; break; }
	const peak = (g, vil)=> { let m = 0; for(let k = s; k < s + 20; k++) m = Math.max(m, ratio(t.price[vil][g], c.price[vil][g], k) ); return m; };
	const drift = Math.min(...others.map(o => { let m = Infinity; for(let k = s; k < s + 40; k++) m = Math.min(m, ratio(t.hh[o], c.hh[o], k) ); return m; }) );
	const trade = DESTROYS[kind], before = t.firms[v][trade][s - 1];
	let tradeBack = null;
	for(let k = s + 1; k < n; k++) if(t.firms[v][trade][k] >= Math.min(before, c.firms[v][trade][k]) ) { tradeBack = (k - s) * W; break; }
	return {seed: t.seed, households: c.hh[v][s], low, back, food15: t.food[v][s + 1] / c.food[v][s + 1], food75: t.food[v][s + 5] / c.food[v][s + 5],
		prices: Object.fromEntries(GOODS.map(g => [g, peak(g, v)]) ), elsewhere: Math.max(...others.map(o => peak('bread', o) ) ), drift,
		trade, before, after: t.firms[v][trade][s + 1], tradeBack};
}

async function main() {
	const n = +process.argv[2] || 6, seed0 = +process.argv[3] || 101, jobs = [];
	for(let s = seed0; s < seed0 + n; s++) for(const c of [null].concat(CASES) ) jobs.push({seed: s, c});
	const res = await inParallel(__filename, jobs, d => process.stderr.write(d + '/' + jobs.length + '\r') );
	console.log('One disaster striking in year 4, against the same world without it. Medians of ' + n + ' worlds');
	for(const c of CASES) {
		const all = res.filter(t => t.c && t.c[0] == c[0] && t.c[1] == c[1]).map(t => compare(t, res.find(x => x.seed == t.seed && !x.c) ) );
		// a world where the village has none of the trade it destroys, or has died out, says nothing about the disaster
		const rows = all.filter(x => x.before > 0 && x.households >= 20), skipped = all.length - rows.length;
		console.log('\n== ' + c[0] + ' in ' + c[1] + ' (' + rows.length + ' worlds' + (skipped ? ', ' + skipped + ' left out: no ' + DESTROYS[c[0]] + 's there, or the village had died out' : '') + ')');
		if(!rows.length) continue;
		console.log('  households lowest ' + pct(median(rows.map(x => x.low) ) ) + ' (' + pct(Math.min(...rows.map(x => x.low) ) ) + ' to ' + pct(Math.max(...rows.map(x => x.low) ) ) + ')' +
			', back after ' + ticksText(medianOrNull(rows.map(x => x.back) ) ) +
			' (' + rows.filter(x => x.back == null).length + ' of ' + rows.length + ' not in 5 years)');
		console.log('  food stocks ' + pct(median(rows.map(x => x.food15) ) ) + ' at once, ' + pct(median(rows.map(x => x.food75) ) ) + ' a season later');
		console.log('  prices at their highest ' + GOODS.map(g => g + ' ' + times(median(rows.map(x => x.prices[g]) ) ) ).join(', ') + '; bread elsewhere ' + times(median(rows.map(x => x.elsewhere) ) ) );
		console.log('  ' + DESTROYS[c[0]] + 's ' + median(rows.map(x => x.before) ) + ' -> ' + median(rows.map(x => x.after) ) + ', back after ' + ticksText(medianOrNull(rows.map(x => x.tradeBack) ) ) +
			'   (other villages, households, lowest: ' + pct(median(rows.map(x => x.drift) ) ) + ')');
		if(process.env.VERBOSE) for(const x of rows) console.log('    seed ' + x.seed + ': households ' + x.households + ', lowest ' + pct(x.low) + ', back ' + ticksText(x.back) +
			', bread ' + times(x.prices.bread) + ', ' + x.trade + 's ' + x.before + ' -> ' + x.after);
	}
}
if(!serveWorker(run) ) main();
