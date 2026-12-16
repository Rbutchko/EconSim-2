//google charts

google.charts.load('current', {packages:['corechart','line']});
// google.charts.setOnLoadCallback(drawChart); // Do NOT do this, passes empty param and messes up variables

const PRICE_GRAPH_SIZE = 100;
let prevPrices = [];

// shift cuts from beginning, push pushes to end
// this function maintains the prevPrices object, which is graphed by drawChart
// this function is called by drawChart in the beginning
function addPrevPrices(newPrices) {
	if(prevPrices.length < PRICE_GRAPH_SIZE) {
		prevPrices.push(newPrices);
	}
	else {
		prevPrices.shift();
		prevPrices.push(newPrices);
	}
}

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
	'armor'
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
	'#5DA5DA'
];
// note: when a resource isn't drawn, its color isn't skipped. meaning the next resource uses that color, and so on

function drawChart(avgPrices) {
	addPrevPrices(avgPrices);

	let data = new google.visualization.DataTable();

	data.addColumn('number', 'Time');
	for(let resource of RESOURCE_TYPES) {
		if(! $('#'+resource+'-check').is(':checked') ) continue;
		data.addColumn('number', capitalize(resource) );
	}

	// data.addColumn('number', 'Guardians of the Galaxy');
	// data.addColumn('number', 'The Avengers');
	// data.addColumn('number', 'Transformers: Age of Extinction');

	// data.addRows([
	// 	[1, 37.8, 80.8, 41.8],
	// 	[2, 30.9, 69.5, 32.4],
	// 	[3, 25.4, 57, 25.7],
	// 	[4, 11.7, 18.8, 10.5],
	// 	[5, 11.9, 17.6, 10.4],
	// 	[6, 8.8, 13.6, 7.7],
	// 	[7, 7.6, 12.3, 9.6],
	// 	[8, 12.3, 29.2, 10.6],
	// 	[9, 16.9, 42.9, 14.8],
	// 	[10, 12.8, 30.9, 11.6],
	// 	[11, 5.3, 7.9, 4.7],
	// 	[12, 6.6, 8.4, 5.2],
	// 	[13, 4.8, 6.3, 3.6],
	// 	[14, 4.2, 6.2, 3.4]
	// ]);

	let rows = [];
	for(let i=0; i<prevPrices.length; i++) {
		let tmp = [i];
		for(let resource of RESOURCE_TYPES) {
			if(! $('#'+resource+'-check').is(':checked') ) continue;
			tmp.push(prevPrices[i][resource] ? prevPrices[i][resource].price : null); // null: nobody sells it
		}
		rows.push(tmp);
	}
	data.addRows(rows);

	let options = {
		title: 'Resource Prices',
		hAxis: {
			title: 'Time'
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