// The player's side of the page: the village bar, and the Advanced Orders, Compare Villages, Firms and Resources tabs.
// The bar and the trade table are built once and then only updated, so clicks and typing aren't lost when a tick passes.

function drawPlayerUI() {
	drawLetters();
	drawVillageBar();
	drawTripReport();
	drawMarketTable();
	drawTradeTable();
	drawCompareTable();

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

// ---- village bar ----
function setupVillageBar() {
	villages.forEach( (village, i)=> {
		$('#village-bar').append(
			'<div class="col-md-4 mt-2"><div class="village-card" id="village-' + i + '">' +
				'<b class="village-name"></b> <span class="village-here"></span>' +
				'<div class="village-info small"></div>' +
				'<button class="btn btn-sm btn-dark mt-1 travel-btn">Travel here (' + TRAVEL_TIME + ' ticks)</button>' +
			'</div></div>');
		$('#village-' + i).click( ()=> {
			if(!isOpen(player, 'villages', village.name) ) return;
			viewed = village;
			drawAll();
		});
		$('#village-' + i + ' .travel-btn').click( (evt)=> {
			evt.stopPropagation(); // leaving doesn't change which village is on screen
			if(knowsEverything() )
				player.travelTo(village, {tick: ticks, prices: Object.assign({}, village.marketPrices)});
			else
				player.travelTo(village);
			resetTradeTable();
			scheduleTick(); // the road goes by faster
			drawAll();
		});
	});
}

function drawVillageBar() {
	let onRoad = player.village === null;
	$('#cart-status').html('<i class="fas fa-shopping-cart"></i> Cart ' + player.load() + ' / ' + CART_SIZE +
		' | ' + getSprite('money', 'xs') + ' ' + Math.floor(player.inventory.money) +
		(onRoad ? ' | On the road to ' + player.destination.name + ', ' + (player.arrivesAt - ticks) + ' ticks to go' : '') );

	villages.forEach( (village, i)=> {
		let card = $('#village-' + i);
		let soldiers = village.noble.soldiers.length;
		let open = isOpen(player, 'villages', village.name);
		card.toggleClass('locked', !open);
		card.find('.village-name').html(open ? village.name : '<i class="fas fa-lock"></i> Somewhere down the road');
		card.toggleClass('viewed', village == viewed);
		card.find('.village-here').html(village == player.village ? '<i class="fas fa-shopping-cart"></i> You are here' : '');
		card.find('.village-info').html(!open ? 'You don\'t know the way yet.' : 'Known for its ' + village.knownFor + '<br>' +
			village.count('pop') + ' households, ' + soldiers + (soldiers == 1 ? ' man' : ' men') + ' at arms');
		card.find('.travel-btn').toggle(open && village != player.village).prop('disabled', onRoad);
	});
}

// ---- trip reports ----
let closedTrip = null; // the report the player has put away. It comes back if they sell more there
let closedAfter = 0;   // how many sales it had then
let tripHTML = '';     // what's on the page now, so it's only redrawn when something changed

const coins = (amount)=> Math.round(Math.abs(amount) ).toLocaleString('en-US');
const gainOrLoss = (amount)=> '<span class="' + (amount < 0 ? 'loss' : 'gain') + '">' + (amount < 0 ? '&minus;' : '+') + coins(amount) + '</span>';

function drawTripReport() {
	let trip = player.trips[0];
	let tmpHTML = '';
	if(player.village === null)
		tmpHTML = describeHopes();
	else if(trip && trip == player.visit && (trip != closedTrip || trip.timesSold > closedAfter))
		tmpHTML = describeTrip(trip);
	if(tmpHTML == tripHTML) return;

	tripHTML = tmpHTML;
	$('#trip-report').html(tmpHTML);
	$('#close-trip').click( ()=> {
		closedTrip = trip;
		closedAfter = trip.timesSold;
		drawTripReport();
	});
}

// on the road: what the player is betting on
function describeHopes() {
	let rows = '', total = 0, known = true;
	for(let good in player.cargo) {
		let cargo = player.cargo[good], paid = cargo.cost / cargo.amount;
		let hope = cargo.hopedFor ? (cargo.hopedFor - paid) * cargo.amount : null;
		if(hope === null) known = false;
		else total += hope;
		rows += '<tr><td>' + getSprite(good, 'xs') + ' ' + cargo.amount + ' ' + good + '</td><td>' + round(paid, 2) + '</td><td>' +
			(hope === null ? '?' : round(cargo.hopedFor, 2) ) + '</td><td>' + (hope === null ? '?' : gainOrLoss(hope) ) + '</td></tr>';
	}
	if(rows == '') return '';
	return '<div class="trip-card"><h5>On the road to ' + player.destination.name + (known ? (total < 0 ? ', expecting ' : ', hoping for ') + gainOrLoss(total) : '') + '</h5>' +
		'<table><tr><th></th><th>Paid</th><th>Last heard</th><th>Profit</th></tr>' + rows + '</table></div>';
}

function describeTrip(trip) {
	let profit = tripProfit(trip), rows = '', story = '', unsold = Object.keys(player.cargo).length > 0;
	for(let good in trip.sales) {
		let sale = trip.sales[good];
		rows += '<tr><td>' + getSprite(good, 'xs') + ' ' + sale.amount + ' ' + good + ' <small>from ' + sale.from.name + '</small></td>' +
			'<td>' + round(sale.cost / sale.amount, 2) + '</td><td>' + (sale.hopedFor ? round(sale.hopedFor, 2) : '&ndash;') + '</td>' +
			'<td><b>' + round(sale.revenue / sale.amount, 2) + '</b></td><td>' + gainOrLoss(sale.revenue - sale.cost) + '</td></tr>';
		let sentences = whatHappened(trip, good).join(' ');
		if(sentences)
			story += '<p>' + (Object.keys(trip.sales).length > 1 ? '<b>' + capitalize(good) + ':</b> ' : '') + sentences + '</p>';
	}
	let all = player.trips.reduce( (sum, other)=> sum + tripProfit(other), 0);
	return '<div class="trip-card"><button id="close-trip" class="close" aria-label="Close">&times;</button>' +
		'<h5>Sold in ' + trip.village.name + (unsold ? ' so far' : '') + ': <span class="trip-profit">' + gainOrLoss(profit) + '</span>' +
			(isBestTrip(player.trips, trip) ? ' <span class="best-trip"><i class="fas fa-star"></i> Your best trip yet</span>' : '') + '</h5>' +
		'<table><tr><th></th><th>Paid</th><th>Last heard</th><th>Got</th><th>Profit</th></tr>' + rows + '</table>' + story +
		(player.trips.length == 1 ? '' : '<small>' + player.trips.length + ' trips so far, ' + gainOrLoss(all) + ' in all.</small>') + '</div>';
}

// ---- trading ----
function setupTradeTable() {
	let tmpHTML = '<tr><th></th><th>Good</th><th>Price</th><th>In cart</th><th>Weight</th><th>Buy/Sell</th><th>Amount</th><th></th><th>Most to pay / least to take</th></tr>';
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
			let price = Number(row.find('.price').val() );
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
	player.setOrder(good, isSelling(good) ? 'sell' : 'buy', Number(row.find('.amount').val() ), Number(row.find('.price').val() ) );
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
		: 'You\'re on the road to ' + player.destination.name + '.');
	$('#trade-table input, #trade-table button').prop('disabled', !here);

	for(let good of player.goods() ) {
		let row = $('#trade-' + good);
		row.toggle(isOpen(player, 'goods', good) );
		let price = here || knowsEverything() ? viewed.marketPrices[good] : news && news.prices[good];
		row.find('.market-price').html(price ? round(price, 2) : '&ndash;');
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
			priceInput.val(round(order.price, 2) );
		}
		else if(!order && !amount.is(':focus') && Number(amount.val() ) > 0 && Number(priceInput.val() ) > 0) {
			amount.val(0);
			priceInput.data('typed', false); // filled, so start afresh
		}
		// suggest the market price until there's an order or the player types a price
		if(!priceInput.is(':focus') && !priceInput.data('typed') && !order && price)
			priceInput.val(round(price, 2) );
	}

	$('#trade-log').html(player.log.slice(0, 8).map(entry =>
		'Tick ' + entry.tick + ': ' + (entry.side == 'buy' ? 'bought ' : 'sold ') + entry.amount + ' ' + entry.good + ' at ' + round(entry.price, 2)
	).join('<br>') || 'None yet.');
}

// ---- compare villages ----
function drawCompareTable() {
	let seen = villages.map(village => village == player.village || knowsEverything()
		? {tick: ticks, prices: village.marketPrices} : player.news[village.name] || {tick: null, prices: {} });

	let tmpHTML = '<tr><th>Good</th>';
	villages.forEach( (village, i)=> {
		let age = seen[i].tick === null ? 'no word yet' : ticks == seen[i].tick ? 'now' : (ticks - seen[i].tick) + ' ticks ago';
		tmpHTML += '<th>' + village.name + '<br><small>' + age + '</small></th>';
	});
	tmpHTML += '<th>Full cart</th></tr>';

	for(let good of player.goods().filter(good => isOpen(player, 'goods', good) ) ) {
		let prices = seen.map(news => news.prices[good]);
		let known = prices.filter(price => price !== undefined);
		let low = Math.min(...known), high = Math.max(...known);
		tmpHTML += '<tr><td>' + getSprite(good, 'xs') + capitalize(good) + '</td>';
		for(let price of prices) {
			let mark = known.length < 2 || low == high ? '' : price == low ? 'price-low' : price == high ? 'price-high' : '';
			tmpHTML += '<td><span class="' + mark + '">' + (price === undefined ? '&ndash;' : round(price, 2) ) + '</span></td>';
		}
		tmpHTML += '<td>' + (known.length < 2 ? '&ndash;' : Math.round( (high - low) * Math.floor(CART_SIZE / weightOf(good) ) ) ) + '</td></tr>';
	}
	$('#compare-table').html(tmpHTML);
}
