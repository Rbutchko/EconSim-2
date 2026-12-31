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
	'books',
	'coal',
	'steel'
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
	'#00A88F',
	'#7F8C2E',
	'#B85CFF',
	'#FF7F50'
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
let priceLines = [];       // for that chart: the lines across it, from priceTicks
let unsoldMarks = {dots: [], ends: []}; // for that chart: {tick, price, color} of sales with no line to them, and {village, tick, price, color} where a line stopped
const SEASON_CLASSES = ['winter', 'spring', 'summer', 'fall'];
// On a phone every bit of width goes to the graph: the prices at its side get only the room they need. They were tried on the graph itself, but its
// lines went over them (the author, 2026-12-26). A finger pulls a price from there too, so it's never too narrow for one
const onPhone = ()=> window.innerWidth < 768;
const sideRoom = ()=> onPhone() ? Math.max(32, ...priceLines.map( ({v, f})=> f.length * (Math.abs(v % SILVER) < 0.001 ? 7.5 : 5.6) + 9) ) : 72; // pixels
const PRICE_LINE_ROOM = 40;                // pixels between two of the lines across, at least: a line for the eye, and room for a finger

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
	if(!highest) highest = SILVER; // nothing known of any price: a silver's worth of lines, to plan by
	if(!rows.length) rows.push([ticks].concat(...known.map(()=> [null, null]) ) );
	data.addRows(rows);
	// a line where each season begins. Its name is written below by drawSeasons, not by the chart, which leaves out a name that's partly off the edge
	let axisTicks = seasonStarts().map(tick => ({v: tick, f: ' '}) );
	let margins = onPhone() ? {right: 5, top: 44, bottom: 32} : {right: 20, top: 48, bottom: 40};
	priceLines = priceTicks(highest, $('#good-chart').height() - margins.top - margins.bottom);
	margins.left = sideRoom();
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
		backgroundColor: 'transparent', // the lines across are under it (drawPriceLines). A later year's tint is the wrapper's, in styles.css
		// on a phone the villages' names start at the very left instead (drawVillageNames), clear of "now" and the cart on the right
		legend: onPhone() ? 'none' : {position: 'top', alignment: 'start', textStyle: {fontSize: 13}},
		chartArea: margins,
		hAxis: {ticks: axisTicks, gridlines: {color: '#ccc'}, viewWindow: {min: ticks - YEAR_LENGTH, max: ticks}},
		vAxis: {ticks: priceLines, textPosition: 'none', gridlines: {color: 'transparent'}, minorGridlines: {count: 0}} // drawn by drawPriceLines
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

// Lines across the chart at round prices, from 0 to above the highest price: as many as there's room for, so a taller chart has finer
// ones. Every step divides a silver evenly (144 copper), so each whole silver has a line of its own: 1, 2, 4, 6, 12, 24, 48 or 72 copper,
// then the same in silver up to a gold
function priceTicks(highest, height) {
	let step = 1 / COPPER_IN, most = Math.max(3, Math.floor(height / PRICE_LINE_ROOM) || 0); // step: a copper
	for(let i = 0; highest / step > most; i++) step *= [2, 2, 1.5, 2, 2, 2, 1.5, 2][i % 8];
	let lines = [];
	for(let i = 0; (i - 1) * step < highest - 0.001 || i < 2; i++) lines.push({v: round(i * step, 2), f: i ? coinsText(i * step) : '0'});
	return lines;
}

// Drawn under the graph. Whole silvers (or golds, once a price is over one) are the landmarks, bold and
// with a darker line, and the ones between are parts of them: with 24 copper a line, that's every sixth (the author asked how to show 144s, 2026-12-26)
function drawPriceLines(layout, area) {
	let into = $('#chart-lines').empty(), coin = priceLines[priceLines.length-1].v >= GOLD ? GOLD : SILVER;
	let isWhole = ({v})=> v > 0 && Math.abs(v / coin - Math.round(v / coin) ) < 0.001, parts = priceLines.slice(1).some(line => !isWhole(line) );
	for(let line of priceLines) {
		let top = layout.getYLocation(line.v), whole = isWhole(line);
		$('<span class="line-price">').text(line.f).toggleClass('whole', whole).toggleClass('zero', !line.v).css({top, right: into.width() - area.left + (onPhone() ? 4 : 8)}).appendTo(into);
		if(line.v) // the bottom of the chart has its own line
			$('<i class="price-line">').toggleClass('whole', whole && parts).css({top, left: area.left, width: area.width}).appendTo(into);
	}
}

function drawVillageNames(area) {
	if(!onPhone() ) return;
	let names = villages.filter(village => seenUntil(village) > 0).map(village => '<span><i style="background: ' + VILLAGE_COLORS[villages.indexOf(village)] + '"></i>' + village.name + '</span>');
	$('<div class="village-names">').css('top', area.top - 29).html(names.join('') ).appendTo('#chart-lines');
}

// the ticks in the last year when a season began
function seasonStarts() {
	let starts = [];
	for(let tick = Math.ceil(Math.max(0, ticks - YEAR_LENGTH) / SEASON_LENGTH) * SEASON_LENGTH; tick <= ticks; tick += SEASON_LENGTH) starts.push(tick);
	return starts;
}
// Their names under the chart, the one it is now bold, with its icon. All kept inside the chart, so the page doesn't get wider than a phone,
// and clear of each other: early in a season its name is at the right edge, and the one before it moves over
function drawSeasons(into, layout, area) {
	let edge = into.width() - 1, now = Math.floor(ticks / SEASON_LENGTH) * SEASON_LENGTH;
	for(let tick of seasonStarts().reverse() ) {
		let name = getSeasonName(tick / SEASON_LENGTH % 4 + 1);
		let label = $('<div class="season-name-at">').toggleClass('season-now', tick == now).css('top', area.top + area.height + 5).html(capitalize(name) + (tick == now ? getSprite(name, 'xs') : '') ).appendTo(into);
		let width = label.outerWidth(), left = Math.max(0, Math.min(layout.getXLocation(tick) - width / 2, edge - width) );
		label.css('left', left);
		edge = left - 6;
	}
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
