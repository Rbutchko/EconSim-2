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
			tmp.push(resource in entry.prices ? entry.prices[resource] : null); // null: nobody sells it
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
const VILLAGE_COLORS = ['#2a78d6', '#1baf7a', '#c2410c']; // the same for a village on every chart

// seenUntil: village -> the last tick the player has news from
let goodChart = null;      // the price chart on the page now, to find where a click on it is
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
	// each village has its own market days, so a row only has a price for one or some of them
	let rows = {}, columns = known.length, highest = 0;
	known.forEach( (village, i)=> {
		for(let entry of village.priceLog) {
			if(entry.tick > seenUntil(village) || entry.tick <= ticks - YEAR_LENGTH || !(good in entry.prices) ) continue;
			let x = entry.tick, column = i * 2 + 1;
			let row = rows[x] = rows[x] || [x].concat(...Array(columns).fill(null).map(()=> [null, null]) );
			row[column] = round(entry.prices[good], 2);
			row[column+1] = village.name + ': ' + coinsText(entry.prices[good]);
			highest = Math.max(highest, entry.prices[good]);
		}
	});
	data.addRows(Object.values(rows) );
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
		interpolateNulls: true,
		backgroundColor: later ? '#ece9fb' : 'transparent',
		// the legend on the left, and on a phone a little smaller: the right end of the top is for "now" and the cart (drawPlans in market-ui.js)
		legend: {position: 'top', alignment: 'start', textStyle: {fontSize: onPhone ? 10 : 13}},
		chartArea: onPhone ? {left: 34, right: 10, top: 44, bottom: 28} : {left: 60, right: 20, top: 48, bottom: 40},
		hAxis: {ticks: axisTicks, gridlines: {color: '#ccc'}, viewWindow: {min: ticks - YEAR_LENGTH, max: ticks}},
		vAxis: {ticks: priceTicks(highest), gridlines: {color: '#ddd'}, minorGridlines: {count: 0}}
	});
}

// lines across the chart at round prices, named in coins: about four of them, from 0 to above the highest price
function priceTicks(highest) {
	let step = 1 / COPPER_IN, times = twelves ? [2, 1.5, 2, 2] : [2, 2.5, 2]; // a copper, and then 1, 2, 5, 10, 20, 50 ... copper. In twelves (twelves.js) 1, 2, 3, 6, and a dozen of each
	for(let i = 0; highest / step > 4; i++) step *= times[i % times.length];
	let lines = [];
	for(let price = 0; price < highest + step; price += step) lines.push({v: round(price, 2), f: price ? coinsText(price) : '0'});
	return lines;
}

// a small line of recent prices, as SVG
function sparkline(prices, width=110, height=28) {
	if(prices.length < 2) return '';
	let low = Math.min(...prices), high = Math.max(...prices);
	let x = (i)=> round(2 + i / (prices.length-1) * (width-8), 1);
	let y = (price)=> round(height - 4 - (high > low ? (price-low) / (high-low) : 0.5) * (height-8), 1);
	let end = prices.length-1;
	return '<svg width="' + width + '" height="' + height + '" aria-hidden="true">' +
		'<polyline fill="none" stroke="#555" stroke-width="2" points="' + prices.map( (price, i)=> x(i) + ',' + y(price) ).join(' ') + '"/>' +
		'<circle cx="' + x(end) + '" cy="' + y(prices[end]) + '" r="3" fill="#222"/></svg>';
}
