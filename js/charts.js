//google charts

google.charts.load('current', {packages:['corechart','line']});
// google.charts.setOnLoadCallback(drawChart); // Do NOT do this, passes empty param and messes up variables

// note: we are omitting 'money' (it doesn't have a price)
const RESOURCE_TYPES = [
	'bread',
	'ore',
	'lumber',
	'metal',
	'wheat',
	'flour',
	'tools',
	'labor',
	'wool',
	'clothes',
	'skins',
	'leather',
	'shoes',
	'meat',
	'ale',
	'arrows',
	'armor',
	'books'
];

const RESOURCE_COLORS = [
	'#FFFA61',
	'#AB9E9B',
	'#55842C',
	'#E4DFBF',
	'#E08C1D',
	'#DBAC86',
	'#967752',
	'#7A5AA6',
	'#2F8F9D',
	'#C2407A',
	'#D98880',
	'#8E3B1F',
	'#1F3A93',
	'#D62828',
	'#111111',
	'#5DA5DA',
	'#00A88F'
];
// note: when a resource isn't drawn, its color isn't skipped. meaning the next resource uses that color, and so on

// lastTick: draw nothing later than this, for a village the player hasn't been to since
function drawChart(village, lastTick=Infinity) {
	if(!google.visualization || !google.visualization.DataTable) return; // still loading
	let history = village.priceLog.filter(entry => entry.tick <= lastTick);

	let data = new google.visualization.DataTable();

	data.addColumn('number', 'Time');
	for(let resource of RESOURCE_TYPES) {
		if(! $('#'+resource+'-check').is(':checked') ) continue;
		data.addColumn('number', capitalize(resource) );
	}

	let rows = [];
	for(let entry of history) {
		let tmp = [entry.tick];
		for(let resource of RESOURCE_TYPES) {
			if(! $('#'+resource+'-check').is(':checked') ) continue;
			tmp.push(resource in entry.prices && !notSoldLately(entry, resource) ? entry.prices[resource] : null); // null: nobody sells it, or buys it
		}
		rows.push(tmp);
	}
	data.addRows(rows);

	let options = {
		title: 'Resource Prices',
		hAxis: {
			title: 'Tick',
			format: '#'
		},
		vAxis: {
			title: 'Price'
		},
		colors: RESOURCE_COLORS,
		backgroundColor: 'transparent',
		gridlineColor: '#333'
	};

	let chart = new google.visualization.LineChart(document.getElementById('linechart') );
	chart.draw(data, options);
}

// ---- one good, in every village, over the last year ----
// A line goes only through the market days when some was sold, and stops where none was for a while (SOLD_LATELY): the last price
// used to go on as a flat line, which looked like a steady price (the author asked about ale, 2026-12-26). drawUnsold says so at its end
const VILLAGE_COLORS = ['#2a78d6', '#1baf7a', '#c2410c']; // the same for a village on every chart

// seenUntil: village -> the last tick the player has news from
let goodChart = null;      // the price chart on the page now, to find where a click on it is
let unsoldMarks = {dots: [], ends: []}; // for that chart: {tick, price, color} of sales with no line to them, and {village, tick, price, color} where a line stopped
const SEASON_CLASSES = ['winter', 'spring', 'summer', 'fall'];

function drawGoodChart(good, seenUntil) {
	if(!google.visualization || !google.visualization.DataTable) return; // still loading
	let data = new google.visualization.DataTable();
	data.addColumn('number', 'Tick');
	let known = villages.filter(village => seenUntil(village) > 0);
	for(let village of known) {
		data.addColumn('number', village.name);
		data.addColumn({type: 'string', role: 'tooltip'}); // only the price: the tick is on the axis
	}
	let sales = known.map(village => salesOf(village, good, ticks - YEAR_LENGTH, seenUntil(village) ) ), highest = 0;
	// Each village has its own market days, so on another's its line is on its way between two prices. Where it has none it stops:
	// the chart leaves a gap at an empty place, so there's always a row halfway between two of its lines
	let halfway = (runs)=> runs.slice(1).map( (run, i)=> (runs[i][runs[i].length-1].tick + run[0].tick) / 2);
	let days = [...new Set([].concat(...sales.map(runs => [].concat(...runs).map( ({tick})=> tick).concat(halfway(runs) ) ) ) )].sort( (a, b)=> a - b);
	let rows = days.map(tick => [tick]);
	known.forEach( (village, i)=> {
		let points = sales[i], at = 0;
		for(let row of rows) {
			while(at < points.length && points[at][points[at].length-1].tick < row[0]) at++;
			let run = points[at], next = run && row[0] >= run[0].tick ? run.findIndex( ({tick})=> tick >= row[0]) : -1;
			if(next < 0) { row.push(null, null); continue; }
			let to = run[next], from = to.tick == row[0] ? to : run[next-1], along = to == from ? 0 : (row[0] - from.tick) / (to.tick - from.tick);
			row.push(round(from.price + (to.price - from.price) * along, 2), village.name + ': ' + coinsText(from.price) );
			highest = Math.max(highest, to.price);
		}
	});
	unsoldMarks = {dots: [], ends: []};
	known.forEach( (village, i)=> {
		let color = VILLAGE_COLORS[villages.indexOf(village)], report = priceReport(village, good, seenUntil(village) ), last = sales[i][sales[i].length-1];
		for(let run of sales[i])
			if(run.length == 1) unsoldMarks.dots.push(Object.assign({color}, run[0]) );
		if(report && report.stale) unsoldMarks.ends.push(Object.assign({village, color, below: last && last.length > 1 && last[last.length-2].price > last[last.length-1].price}, last && last[last.length-1]) ); // below: the line came down to it
		if(report && !rows.length) highest = Math.max(highest, report.price); // an empty chart still has prices at its side, to plan by
	});
	if(!rows.length) rows.push([ticks].concat(...known.map(()=> [null, null]) ) );
	data.addRows(rows);
	let onPhone = window.innerWidth < 768; // there, every bit of width goes to the graph
	// a line and a name where each season begins. No year: the chart is always the last year. The season it is now has no name
	// here: it's written over the chart with its icon instead (drawPlans in market-ui.js)
	let axisTicks = [], seasonStart = Math.floor(ticks / SEASON_LENGTH) * SEASON_LENGTH;
	for(let tick = Math.ceil(Math.max(0, ticks - YEAR_LENGTH) / SEASON_LENGTH) * SEASON_LENGTH; tick <= ticks; tick += SEASON_LENGTH)
		axisTicks.push({v: tick, f: tick == seasonStart ? ' ' : capitalize(getSeasonName(tick / SEASON_LENGTH % 4 + 1) )});
	let colors = known.map(village => VILLAGE_COLORS[villages.indexOf(village)]);
	goodChart = new google.visualization.LineChart(document.getElementById('good-chart') );
	google.visualization.events.addListener(goodChart, 'ready', ()=> drawPlans(good) );
	// turned to a later year (later-years.js): the same past year, dashed on a tint, as a guide to that time of year
	let later = viewYear > 0, series = {};
	if(later) known.forEach( (village, i)=> series[i] = {lineDashStyle: [6, 4]} );
	goodChart.draw(data, {
		colors,
		series,
		lineWidth: 2,
		backgroundColor: later ? '#ece9fb' : 'transparent',
		// the legend on the left, and on a phone a little smaller: the right end of the top is for "now" and the cart (drawPlans in market-ui.js)
		legend: {position: 'top', alignment: 'start', textStyle: {fontSize: onPhone ? 10 : 13}},
		chartArea: onPhone ? {left: 34, right: 10, top: 44, bottom: 28} : {left: 60, right: 20, top: 48, bottom: 40},
		hAxis: {ticks: axisTicks, gridlines: {color: '#ccc'}, viewWindow: {min: ticks - YEAR_LENGTH, max: ticks}},
		vAxis: {ticks: priceTicks(highest), gridlines: {color: '#ddd'}, minorGridlines: {count: 0}}
	});
}

// Over the chart, where nobody has bought any lately: the last price paid, as a dot at the end of the line, and that there's none
// since. A village with no sale in the whole year has no line, so that's said at the bottom. Also a dot for a sale by itself, too far from the others for a line
function drawUnsold(into, layout, area, good) {
	let dot = ({tick, price, color})=> $('<div class="sale-dot">').css({left: layout.getXLocation(tick), top: layout.getYLocation(price), background: color}).appendTo(into);
	unsoldMarks.dots.forEach(dot);
	if(viewYear > 0) return; // a later year's chart is only a guide to that time of year
	let taken = []; // the labels so far, so they don't cover each other
	for(let end of unsoldMarks.ends) {
		let {village, tick, price, color, below} = end, noLine = tick === undefined;
		if(!noLine) dot(end);
		let label = $('<div class="unsold-label">').css('color', color).text(village.name + ': ' + (noLine ? unsoldWords(good).replace('lately', 'all year') : unsoldWords(good) ) ).appendTo(into);
		let width = label.outerWidth(), height = label.outerHeight(), right = area.left + area.width, bottom = area.top + area.height;
		let left = Math.max(area.left, Math.min(noLine ? right - width - 6 : layout.getXLocation(tick) + 6, right - width - 6) );
		let top = Math.max(area.top, noLine ? bottom - height - 2 : below ? Math.min(layout.getYLocation(price) + 5, bottom - height) : layout.getYLocation(price) - height - 5);
		let covers = (y)=> taken.some(other => left < other.left + other.width && other.left < left + width && y < other.top + height && other.top < y + height);
		// the nearest free place, up or down
		for(let step = 0, start = top; covers(top) && step < 12; step++) {
			let y = start + (step % 2 ? 1 : -1) * Math.ceil( (step + 1) / 2) * (height + 1);
			if(y >= area.top && y + height <= bottom) top = y;
		}
		taken.push({left, top, width});
		label.css({left, top});
	}
}

// lines across the chart at round prices, named in coins: about four of them, from 0 to above the highest price
function priceTicks(highest) {
	let step = 1 / COPPER_IN; // a copper
	for(let i = 0; highest / step > 4; i++) step *= [2, 2, 3][i % 3]; // 1, 2, 4, 12, 24, 48 copper, and then 1, 2, 4 ... silver
	let lines = [];
	for(let price = 0; price < highest + step; price += step) lines.push({v: round(price, 2), f: price ? coinsText(price) : '0'});
	return lines;
}

// a small line of the prices a good sold for between two ticks, as SVG. runs: from salesOf, a line for each
function sparkline(runs, from, to, width=110, height=28) {
	let sales = [].concat(...runs);
	if(!sales.length) return '';
	let prices = sales.map( ({price})=> price), low = Math.min(...prices), high = Math.max(...prices);
	let x = (tick)=> round(2 + (tick - from) / (to - from) * (width-8), 1);
	let y = (price)=> round(height - 4 - (high > low ? (price-low) / (high-low) : 0.5) * (height-8), 1);
	let dot = ({tick, price}, r, color)=> '<circle cx="' + x(tick) + '" cy="' + y(price) + '" r="' + r + '" fill="' + color + '"/>';
	return '<svg width="' + width + '" height="' + height + '" aria-hidden="true">' +
		runs.map(run => run.length > 1 ? '<polyline fill="none" stroke="#555" stroke-width="2" points="' + run.map( ({tick, price})=> x(tick) + ',' + y(price) ).join(' ') + '"/>' : dot(run[0], 1.5, '#555') ).join('') +
		dot(sales[sales.length-1], 3, '#222') + '</svg>';
}
