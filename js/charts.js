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
let chartView = 'rolling'; // set aside for now, to think about (the author): 'calendar': the x axis is the year, winter to winter, with this year up to now and last year after it.
                            // 'rolling': the last year up to now. The player picks, above the chart
const SEASON_CLASSES = ['winter', 'spring', 'summer', 'fall'];

// where a tick goes on the chart's x axis. In the calendar, a time of year; rolling, the tick itself
const chartX = (tick)=> chartView == 'calendar' ? tick % YEAR_LENGTH : tick;
// a color halfway to white, for last year in the calendar
const faint = (hex)=> '#' + [1, 3, 5].map(i => Math.round( (parseInt(hex.substr(i, 2), 16) + 255) / 2).toString(16).padStart(2, '0') ).join('');

function drawGoodChart(good, seenUntil) {
	if(!google.visualization || !google.visualization.DataTable) return; // still loading
	let calendar = chartView == 'calendar', yearStart = Math.floor(ticks / YEAR_LENGTH) * YEAR_LENGTH;
	let data = new google.visualization.DataTable();
	data.addColumn('number', 'Tick');
	let known = villages.filter(village => seenUntil(village) > 0);
	let parts = calendar ? ['this year', 'last year'] : ['']; // the calendar draws each village twice
	for(let village of known)
		for(let part of parts) {
			data.addColumn('number', village.name + (part == 'last year' ? ' last year' : '') );
			data.addColumn({type: 'string', role: 'tooltip'}); // only the price: the tick is on the axis
		}
	// each village has its own market days, so a row only has a price for one or some of them
	let rows = {}, columns = known.length * parts.length;
	known.forEach( (village, i)=> {
		for(let entry of village.priceLog) {
			if(entry.tick > seenUntil(village) || entry.tick <= ticks - YEAR_LENGTH || !(good in entry.prices) ) continue;
			let part = calendar && entry.tick < yearStart ? 1 : 0, x = chartX(entry.tick), column = (i * parts.length + part) * 2 + 1;
			let row = rows[x] = rows[x] || [x].concat(...Array(columns).fill(null).map(()=> [null, null]) );
			row[column] = round(entry.prices[good], 2);
			row[column+1] = village.name + (part ? ' last year' : '') + ': ' + round(entry.prices[good], 2);
		}
	});
	data.addRows(Object.values(rows) );
	let onPhone = window.innerWidth < 768; // there, every bit of width goes to the graph
	let axisTicks = [];
	if(calendar) // the seasons are colored bands, named in the middle
		SEASON_CLASSES.forEach( (season, i)=> axisTicks.push({v: (i + 0.5) * SEASON_LENGTH, f: capitalize(season)}) );
	else // a line and a name where each season begins
		for(let tick = Math.ceil(Math.max(0, ticks - YEAR_LENGTH) / SEASON_LENGTH) * SEASON_LENGTH; tick <= ticks; tick += SEASON_LENGTH)
			axisTicks.push({v: tick, f: capitalize(getSeasonName(tick / SEASON_LENGTH % 4 + 1) ) + (onPhone ? '' : ' (' + tick + ')')});
	let colors = [], series = {};
	known.forEach( (village, i)=> parts.forEach( (part, j)=> {
		let color = VILLAGE_COLORS[villages.indexOf(village)];
		colors.push(j ? faint(color) : color);
		if(j) series[i * parts.length + j] = {visibleInLegend: false, lineWidth: 1.5};
	}) );
	goodChart = new google.visualization.LineChart(document.getElementById('good-chart') );
	google.visualization.events.addListener(goodChart, 'ready', ()=> drawPlans(good) );
	goodChart.draw(data, {
		colors, series,
		lineWidth: 2,
		interpolateNulls: true,
		backgroundColor: 'transparent',
		legend: {position: 'top'},
		chartArea: onPhone ? {left: 34, right: 10, top: 34, bottom: 28} : {left: 60, right: 20, top: 40, bottom: 40},
		hAxis: calendar ? {ticks: axisTicks, textPosition: 'none', gridlines: {color: 'transparent'}, viewWindow: {min: 0, max: YEAR_LENGTH}} // named with icons, over the chart
			: {ticks: axisTicks, gridlines: {color: '#ccc'}, viewWindow: {min: ticks - YEAR_LENGTH, max: ticks}},
		vAxis: {minValue: 0, gridlines: {color: '#ddd'}, minorGridlines: {count: 0}}
	});
	$('#good-season').toggle(!calendar); // the bands say the season
	$('.chart-view').each( (i, button)=> $(button).toggleClass('active', $(button).data('view') == chartView) );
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
