// The player's side of the page: the trade notes, trip reports, records, and the Advanced Orders, Firms and Resources tabs.
// A trade that goes through is told of in a small note at the bottom of the page, on any tab; it goes away by itself.
// While a letter or scene is open, the notes wait, so they don't cover its text: they come once it's closed (messages-ui.js)
function tellFinished() {
	if(reading) return;
	let idle = !player.busy() && player.village; // so the player knows nothing more will happen by itself
	for(let trade of player.finished.splice(0) ) {
		let note = $('<div class="trade-toast trade-toast-' + (trade.side || 'note') + (trade.hall ? ' hall-note' : '') + '" role="status">').html(trade.note ? trade.note : trade.line ? lineInWords(trade.line) : '<i class="fas fa-check"></i> ' +
			(trade.side == 'sell' ? 'Sold ' : 'Bought ') + trade.amount + ' ' + trade.good + ' for ' + coins(trade.money, 2) +
			(trade.trip ? tripInWords(trade.trip) : '') +
			(idle ? '<br><small>No other trades are planned or going on.</small>' : '') )
			.appendTo('#trade-toasts').click( ()=> {
				note.remove();
				if(trade.letters) return $('#letters-tab').tab('show');
				if(trade.holdings) return $('#holdings-tab').tab('show');
				if(!trade.trip) return;
				if(isOpen(player, 'tabs', 'character') ) return showTrip(trade.trip);
				$('#letters-tab').tab('show'); // the whole report is there until the Character tab opens
				setTimeout( ()=> document.getElementById('last-trip').scrollIntoView({behavior: 'smooth'}), 200);
			});
		if(trade.trip || trade.letters || trade.holdings) note.attr('title', trade.letters ? 'Click to open the Letters tab' : trade.holdings ? 'Click to open the Holdings tab' : 'Click for the whole report').append('<small class="toast-more"> &rsaquo;</small>');
		setTimeout( ()=> note.fadeOut(600, ()=> note.remove() ), trade.letters || trade.holdings || trade.line ? 15000 : trade.plan || trade.trip ? 10000 : 6000); // what the plans did, and a trip's result, stay longer
		if(trade.plan) flashPlan(trade.plan);
	}
}

// a small thing on the road (tellLine in happenings.js), in the words of story/road.txt
function lineInWords({name, tick, news}) {
	let words = shortText(MOMENTS[name].text);
	if(news) words = words.replace('{good}', news.good).replace('{village}', news.village).replace('{price}', coins(news.price) ).replace('{ago}', tick - news.left + ' ticks ago');
	return '<i class="fas fa-route"></i> ' + words;
}

// A gentle chime when a series of trades has finished and nothing is left pending: the player is in a village with no trade
// going on or planned, so nothing more will happen by itself. Not for a single order that filled (the author): the player
// was watching that one anyway. Also while a letter or scene is open: then a trip set for once the trades are done is
// waiting only on them closing it. Only when a tick brought it about, not when the player called off their own last trade
let turnSeen = {tick: -1, waiting: true, orders: new Set()};
function noticeTurn() {
	let waiting = !!player.village && !player.busy(), orders = waiting ? new Set() : turnSeen.orders;
	for(let good in player.orders) orders.add(good + ' ' + player.orders[good].side); // each order of the series, once
	if(ticks != turnSeen.tick && waiting && !turnSeen.waiting && turnSeen.orders.size > 1) chime();
	turnSeen = {tick: ticks, waiting, orders};
}

// The trade table is built once and then only updated, so clicks and typing aren't lost when a tick passes.

function drawPlayerUI() {
	noticeTurn();
	tellFinished();
	drawLetters();
	drawMessages();
	drawStatus();
	drawMap();
	drawMarketTable();
	drawTradeTable();
	drawRecords();
	drawVillageTab();
	drawCharacter();
	drawHoldings();
	drawHallLive();
	flashTogether();

	let tmpHTML = '<div class="row">';
	for(let firm of FIRMS) {
		tmpHTML += '<div class="col-sm-4">' + capitalize(firm) + ': ' + getCountOfPlayerFirms(firm) + getSprite(firm, 'md') + '<br><br></div>';
	}
	$('#player-firms').html(tmpHTML+'</div>');
	// TODO: click on firm and open it. display flavor, buy/sell buttons, graphs, on/off firm toggle
	// TODO: pie chart for types of firms
	// TODO: what the firm inputs and outputs
	// TODO: list of all firms of that type, view their inventory and manage them, buy/sell, etc

	tmpHTML = '<div class="row">';
	for(let item of ['money'].concat(player.goods() ) )
		tmpHTML += '<div class="col-sm-4">' + capitalize(item) + ': ' + Math.floor(player.inventory[item]) + getSprite(item, 'md') + '<br><br></div>';
	$('#player-inventory').html(tmpHTML+'</div>');
	// TODO: click on resource and open it. display flavor, price, graphs
	// TODO: pie chart for types of resources
	// TODO: what firms produce or require this resource
}

// ---- trip reports ----
// A sale's note at the bottom of the page says what the trip made (tellFinished). The reports are on the Character tab
// (character-ui.js), and on the road the status line says what the cargo should bring
const gainOrLoss = (amount)=> '<span class="' + (amount < 0 ? 'loss' : 'gain') + '">' + (amount < 0 ? '&minus;' : '+') + coins(Math.abs(amount), 2) + '</span>';

// the trip in a few words, for a sale's note
function tripInWords(trip) {
	let unsold = Object.keys(trip.sales).some(good => player.cargo[good]);
	return '<br><small>' + (trip.held ? 'This deal' : 'This trip') + (unsold ? ' so far' : '') + ': </small><b class="toast-profit">' + gainOrLoss(tripProfit(trip) ) + '</b>' +
		(isBestTrip(player.trips, trip) ? ' <i class="fas fa-star"></i> <small>your best yet</small>' : '');
}

// on the road: what the cargo should bring at the prices of the last visit, in a few words for the status line
function hopesInWords(short=false) {
	let total = 0, any = false;
	for(let good in player.cargo) {
		let cargo = player.cargo[good];
		if(!cargo.hopedFor) return ''; // no prices from there to go by
		total += (cargo.hopedFor - cargo.cost / cargo.amount) * cargo.amount;
		any = true;
	}
	if(short) return any ? ' &middot; expect ' + gainOrLoss(total) : ''; // under the picture in the top bar
	return any ? '<span class="ml-3" title="What your cargo would bring at the prices of your last visit there">Expect ' + gainOrLoss(total) + '</span>' : '';
}

// the latest trip, in full, on the Letters tab, only until letter 6 opens the Character tab, which has them all (the author, 2026-12-24)
function drawLastTrip() {
	let trip = isOpen(player, 'tabs', 'character') ? null : player.trips[0];
	$('#last-trip').html(trip ? '<h5>Your last ' + (trip.held ? 'deal' : 'trip') + '</h5>' + describeTrip(trip) : '');
}

function describeTrip(trip) {
	let profit = tripProfit(trip), rows = '', story = '', unsold = Object.keys(trip.sales).some(good => player.cargo[good]);
	for(let good in trip.sales) {
		let sale = trip.sales[good];
		rows += '<tr><td>' + getSprite(good, 'xs') + ' ' + sale.amount + ' ' + good + ' <small>from ' + sale.from.name + '</small></td>' +
			'<td>' + coins(sale.cost / sale.amount) + '</td>' + (trip.held ? '' : '<td>' + (sale.hopedFor ? coins(sale.hopedFor) : '&ndash;') + '</td>') +
			'<td><b>' + coins(sale.revenue / sale.amount) + '</b></td><td>' + gainOrLoss(sale.revenue - sale.cost) + '</td></tr>';
		let sentences = whatHappened(trip, good).join(' ');
		if(sentences)
			story += '<p>' + (Object.keys(trip.sales).length > 1 ? '<b>' + capitalize(good) + ':</b> ' : '') + sentences + '</p>';
	}
	let trips = sameKind(player.trips, trip), all = trips.reduce( (sum, other)=> sum + tripProfit(other), 0);
	return '<div class="trip-card">' +
		'<h5>' + (trip.held ? 'Bought and sold in ' : 'Sold in ') + trip.village.name + (unsold ? ' so far' : '') + ': <span class="trip-profit">' + gainOrLoss(profit) + '</span>' +
			(isBestTrip(player.trips, trip) ? ' <span class="best-trip"><i class="fas fa-star"></i> Your best ' + (trip.held ? 'deal' : 'trip') + ' yet</span>' : '') + '</h5>' +
		'<table><tr><th></th><th>Paid</th>' + (trip.held ? '' : '<th>Last visit</th>') + '<th>Got</th><th>Profit</th></tr>' + rows + '</table>' + story +
		(trips.length == 1 ? '' : '<small>' + trips.length + (trip.held ? ' deals without traveling so far, ' : ' trips so far, ') + gainOrLoss(all) + ' in all.</small>') + '</div>';
}

// ---- records ----
function drawRecords() {
	if(!$('#letters').hasClass('active') ) return;
	drawLastTrip();
	let records = recordsOf(player);
	let stats = {
		'Trades': records.trades + (records.trades ? ' (' + Math.round(records.gains / records.trades * 100) + '% made money)' : ''),
		'Earned from trading': gainOrLoss(records.profit),
		'Best good': records.bestGood ? getSprite(records.bestGood.good, 'xs') + ' ' + capitalize(records.bestGood.good) + ' ' + gainOrLoss(records.bestGood.profit) : '&ndash;',
		'Journeys': player.journeys
	};
	if(player.open)
		stats['Sent home'] = coins(player.sentHome, 2);
	$('#record-stats').html(Object.keys(stats).map(name => '<div><small>' + name + '</small><br><b>' + stats[name] + '</b></div>').join('') );
	$('#recent-trades').html(describeTrades(records.recent, 'No trades yet.', false) );
	$('#best-trades').html(describeTrades(records.best, 'No profits yet.') );
	$('#worst-trades').html(describeTrades(records.worst, 'No losses yet.') );
}

function describeTrades(trades, none, numbered=true) {
	if(trades.length == 0) return '<tr><td>' + none + '</td></tr>';
	return '<tr><th></th><th>Trade</th><th>Paid</th><th>Got</th><th>Profit</th><th>When</th></tr>' + trades.map( (trade, i)=>
		'<tr><td>' + (numbered ? i+1 : '') + '</td>' +
		(trade.hall ? // a deal at the merchant hall (hall.js): what was put in and got back, in all
			'<td>' + getSprite(trade.good, 'xs') + ' ' + trade.hall + '<br><small>at the merchant hall (WIP)</small></td>' +
			'<td>' + coins(trade.cost) + '<br><small>in all</small></td><td>' + coins(trade.revenue) + '<br><small>in all</small></td>'
		:	'<td>' + getSprite(trade.good, 'xs') + ' ' + trade.amount + ' ' + trade.good + '<br><small>' +
			(trade.from == trade.village ? 'in ' + trade.village.name : trade.from.name + ' to ' + trade.village.name) + '</small></td>' +
			'<td>' + coins(trade.cost / trade.amount) + '</td><td>' + coins(trade.revenue / trade.amount) + '</td>') +
		'<td>' + gainOrLoss(tradeProfit(trade) ) + '</td><td>' + dateOf(trade.tick) + '</td></tr>').join('');
}

// ---- trading ----
function setupTradeTable() {
	let tmpHTML = '<tr><th></th><th>Good</th><th>Price</th><th>In cart</th><th>Weight</th><th>Buy/Sell</th><th>Amount</th><th></th><th>Most to pay / least to take, in coppers</th></tr>';
	for(let good of player.goods() ) {
		tmpHTML += '<tr id="trade-' + good + '">' +
			'<td>' + getSprite(good) + '</td>' +
			'<td>' + capitalize(good) + '</td>' +
			'<td class="market-price"></td>' +
			'<td class="in-cart"></td>' +
			'<td>' + weightOf(good) + '</td>' +
			'<td>' +
				'<div class="custom-control custom-switch">' +
					'<input type="checkbox" class="custom-control-input side-switch" id="' + good + '-switch">' +
					'<label class="custom-control-label" for="' + good + '-switch">Buy</label>' +
				'</div>' +
			'</td>' +
			'<td><input type="number" class="form-control order-input amount" min="0" value="0" aria-label="Amount of ' + good + '"></td>' +
			'<td><button class="btn btn-sm btn-outline-dark max-btn">Max</button></td>' +
			'<td><input type="number" class="form-control order-input price" min="0" step="any" aria-label="Price of ' + good + '"></td>' +
		'</tr>';
	}
	$('#trade-table').html(tmpHTML);

	for(let good of player.goods() ) {
		let row = $('#trade-' + good);
		row.find('.price').on('input', (evt)=> $(evt.target).data('typed', evt.target.value != '') );
		row.find('input').on('input change', ()=> placeOrder(good) );
		row.find('.max-btn').click( ()=> {
			let price = Number(row.find('.price').val() ) / COPPER_IN;
			let canBuy = price > 0 ? Math.min(player.roomFor(good), Math.floor(player.inventory.money / price) ) : 0;
			row.find('.amount').val(isSelling(good) ? player.inventory[good] : canBuy);
			placeOrder(good);
		});
	}
	resetTradeTable();
}

const isSelling = (good)=> $('#' + good + '-switch').is(':checked');

// the inputs are the order: changing them changes it
function placeOrder(good) {
	let row = $('#trade-' + good);
	row.find('label').html(isSelling(good) ? 'Sell' : 'Buy');
	player.setOrder(good, isSelling(good) ? 'sell' : 'buy', Number(row.find('.amount').val() ), Number(row.find('.price').val() ) / COPPER_IN); // the price is typed in coppers
	drawTradeTable();
}

// a new village: no orders yet, and goods in the cart are probably for sale
function resetTradeTable() {
	for(let good of player.goods() ) {
		let row = $('#trade-' + good);
		row.find('.amount').val(0);
		row.find('.price').val('').data('typed', false);
		row.find('.side-switch').prop('checked', player.inventory[good] > 0);
		row.find('label').html(isSelling(good) ? 'Sell' : 'Buy');
	}
}

function drawTradeTable() {
	let here = viewed == player.village;
	let news = player.news[viewed.name];
	$('#trade-note').html(here ? 'An order stays open until it fills or you leave. The market is open every ' + TRADE_INTERVAL + ' ticks.'
		: player.village ? 'Your cart is in ' + player.village.name + '. Travel to ' + viewed.name + ' to trade here.'
		: whereIsCart() );
	$('#trade-table input, #trade-table button').prop('disabled', !here);

	for(let good of player.goods() ) {
		let row = $('#trade-' + good);
		row.toggle(isOpen(player, 'goods', good) );
		let price = here ? viewed.marketPrices[good] : news && news.prices[good];
		row.find('.market-price').html(price ? coins(price) : '&ndash;');
		row.find('.in-cart').html(player.inventory[good]);
		row.toggleClass('font-weight-bold', here && good in player.orders);
		if(!here) continue;

		// the rest follows the simulation, except what's being typed in right now
		let amount = row.find('.amount'), priceInput = row.find('.price');
		let order = player.orders[good];
		if(order && !amount.is(':focus') && !priceInput.is(':focus') ) { // it may have been placed on the Market tab
			row.find('.side-switch').prop('checked', order.side == 'sell');
			row.find('label').html(order.side == 'sell' ? 'Sell' : 'Buy');
			amount.val(order.amount);
			priceInput.val(round(order.price * COPPER_IN, 1) );
		}
		else if(!order && !amount.is(':focus') && Number(amount.val() ) > 0 && Number(priceInput.val() ) > 0) {
			amount.val(0);
			priceInput.data('typed', false); // filled, so start afresh
		}
		// suggest the market price until there's an order or the player types a price
		if(!priceInput.is(':focus') && !priceInput.data('typed') && !order && price)
			priceInput.val(round(price * COPPER_IN, 1) );
	}

	$('#trade-log').html(player.log.slice(0, 8).map(entry =>
		capitalize(dateOf(entry.tick) ) + ': ' + (entry.side == 'buy' ? 'bought ' : 'sold ') + entry.amount + ' ' + entry.good + ' at ' + coins(entry.price)
	).join('<br>') || 'None yet.');
}

// in a sentence, for when the player can't trade where they're looking
function whereIsCart() {
	return player.village ? 'Your cart is in ' + player.village.name + '.' : player.at ? 'Your cart is ' + (player.at.wild ? 'in ' : 'at ') + placeName(player.at) + '.' : 'You\'re on the road to ' + placeName(player.destination) + '.';
}
