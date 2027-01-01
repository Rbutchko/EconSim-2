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
	if(news) words = fillHall(words, {good: news.good, village: news.village, price: coins(news.price), ago: tick - news.left + ' ticks ago'});
	return '<i class="fas fa-route"></i> ' + words;
}

// what a merchant on the road offers, filled in. Plain text, since a message shows that
const withOffer = (text, {offer})=> offer ? fillHall(text, {good: offer.good, amount: offer.amount, village: offer.village, price: coinsText(offer.price), money: coinsText(offer.price * offer.amount, 2)}) : text;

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
		sentences += elsewhereInWords(trip, good);
		if(sentences)
			story += '<p>' + (Object.keys(trip.sales).length > 1 ? '<b>' + capitalize(good) + ':</b> ' : '') + sentences + '</p>';
	}
	let trips = sameKind(player.trips, trip), all = trips.reduce( (sum, other)=> sum + tripProfit(other), 0);
	return '<div class="trip-card">' +
		'<h5>' + (trip.held ? 'Bought and sold in ' : 'Sold in ') + trip.village.name + (unsold ? ' so far' : '') + ': <span class="trip-profit">' + gainOrLoss(profit) + '</span>' +
			(isBestTrip(player.trips, trip) ? ' <span class="best-trip"><i class="fas fa-star"></i> Your best ' + (trip.held ? 'deal' : 'trip') + ' yet</span>' : '') + '</h5>' +
		'<table><tr><th></th><th>Paid</th>' + (trip.held ? '' : '<th>Last visit</th>') + '<th>Got</th><th>Profit</th></tr>' + rows + '</table>' + story + markInWords(trip) +
		(trips.length == 1 ? '' : '<small>' + trips.length + (trip.held ? ' deals without traveling so far, ' : ' trips so far, ') + gainOrLoss(all) + ' in all.</small>') + '</div>';
}

// what the other town paid for this on the day they arrived, once they've been there since, and what that would have made
function elsewhereInWords(trip, good) {
	let sale = trip.sales[good];
	if(trip.held || !sale.onArrival) return '';
	let words = Object.keys(sale.elsewhere).map(name => {
		let ratio = sale.elsewhere[name] / sale.onArrival, more = sale.revenue * (ratio - 1), paid = name + ' paid ' + coins(sale.elsewhere[name]) + ' that day, against ' + coins(sale.onArrival) + ' here';
		return Math.abs(ratio - 1) <= ABOUT_THE_SAME ? 'You could have gone to ' + name + ' too: it paid about the same that day.'
			: ratio > 1 ? paid + ': about ' + coins(more, 1) + ' more for this load.' : 'You picked the better town: ' + paid + '.';
	});
	// still to come, while the chart there will go back far enough
	let unseen = villages.filter(village => village != trip.village && village != sale.from && !(village.name in sale.elsewhere) && player.visited.has(village.name) );
	if(ticks - trip.tick < PRICE_LOG_TICKS - YEAR_LENGTH / 2)
		words = words.concat(unseen.map(village => 'The next time you\'re in ' + village.name + ', you\'ll see here what it would have paid.') );
	return words.length ? ' ' + words.join(' ') + ' (WIP)' : '';
}

// How the player changed the place, on the days they sold there (mark.js): who got more, who paid less, and who sold less because of them, and
// then what that meant for the village. It's an estimate, so it only tells what's clear, and nothing of what didn't change (the author, 2026-12-29)
const MARK_NOTED = 0.02; // money that comes to less than this share of the sale isn't worth telling
const MORE_NOTED = 0.1;  // nor is it that someone got more, if that's less than this share of what the player sold
const SHARE_NOTED = 0.01; // nor paying less, or saving, by less than this share
const sidesWords = {pop: 'households', soldier: 'men at arms'};
const sideWords = (who, village)=> sidesWords[who] || tradesCalled(who, village);
const manyWords = (count, one, many=one + 's')=> count.toLocaleString('en-US') + ' ' + (count == 1 ? one : many);
const about = (amount)=> 'about ' + (amount < 20 ? Math.round(amount) : Number(amount.toPrecision(2) ) ).toLocaleString('en-US');
function markInWords(trip) {
	let lines = '';
	for(let good in trip.sales) {
		let {mark, revenue} = trip.sales[good];
		if(!mark || !mark.all) continue;
		let share = mark.sold / mark.all, words = [];
		words.push('You sold ' + (share > 0.99 ? 'all' : share < 0.01 ? 'less than 1%' : Math.round(share * 100) + '%') + ' of the ' + good + ' bought on the days you were selling.');
		// a trade that buys more than this at a time: then it hangs on one of them buying or not, and the estimate can't tell (npm run mark, for wheat)
		let lotOf = (who)=> who != 'pop' && RECIPES[who] && amountOf(trip.village.recipeOf(who).produceCost, good);
		// the two who bought the most, and the armorers if it lets them make more
		let everyone = Object.keys(mark.buyers).filter(who => who != 'poor' && who != 'player').sort( (a, b)=> mark.buyers[b].units - mark.buyers[a].units);
		let buyers = everyone.filter( (who, i)=> i < 2 || (who == 'armorer' && mark.buyers[who].more >= lotOf(who) ) ), big = buyers.find(who => lotOf(who) > mark.sold);
		for(let who of buyers) {
			let {more, saved, paid} = mark.buyers[who], cheaper = saved / (paid + saved);
			let gotMore = !big && more >= Math.max(1, who == 'armorer' ? lotOf(who) : mark.sold * MORE_NOTED), noted = cheaper >= SHARE_NOTED;
			if(!gotMore && !noted) continue;
			words.push('The ' + sideWords(who, trip.village) + (gotMore ? ' got ' + about(more) + ' more ' + good + ' than they would have' : '') + (gotMore && noted ? ', and' : '') +
				(noted ? ' paid ' + about(cheaper * 100) + '% less for ' + (good.endsWith('s') ? 'them' : 'it') : '') + '.' + (gotMore ? madeFrom(good, who, more, trip.village) : '') );
		}
		let hurt = Object.keys(mark.lost).sort( (a, b)=> mark.lost[b] - mark.lost[a])[0];
		if(big) words.push('The ' + sideWords(big, trip.village) + ' buy ' + lotOf(big) + ' ' + good + ' at a time, so it\'s hard to tell what a load this small changed.');
		else if(hurt && mark.lost[hurt] > revenue * MARK_NOTED && mark.lost[hurt] >= mark.usual[hurt] * SHARE_NOTED)
			words.push('The ' + sideWords(hurt, trip.village) + ' ' + (mark.lost[hurt] >= mark.usual[hurt] * 0.99 ? 'sold none of theirs, because of you.' : 'took in ' + about(mark.lost[hurt] / mark.usual[hurt] * 100) + '% less than they would have.') );
		for(let {player: rival, lost} of mark.rivals)
			if(lost > revenue * MARK_NOTED) words.push( (rival.name || 'Another merchant') + ' took in about ' + coins(lost, 2) + ' less.');
		lines += '<p>' + words.join(' ') + '</p>';
	}
	return lines ? '<div class="trip-mark"><b>Your mark on ' + trip.village.name + ' (WIP)</b>' + lines + meaningInWords(trip.meant) + '</div>' : '';
}
// what a trade can make from that much more of what it works with
function madeFrom(good, who, more, village) {
	let recipe = RECIPES[who] && village.recipeOf(who), made = recipe && Object.keys(recipe.producedGoods)[0];
	let each = made && amountOf(recipe.produceCost, good);
	if(!made || made == 'labor' || made == 'money' || !each) return '';
	return ' That\'s enough to make ' + about(more / each * recipe.producedGoods[made]) + ' ' + made + '.';
}

// so what (the author, 2026-12-29): the population first, since everyone knows what that's worth. Only the lines for what changed
// inAll: for everything they've traded here so far, and not one trip, with what part of the village's gdp they brought
function meaningInWords(meant, inAll=false, gdpShare=0) {
	if(!meant) return '';
	let {adds, most, homes, poor, poorHeld, ready, canPay} = meant, lines = [];
	let line = (name, words)=> lines.push('<li><b>' + name + ':</b> ' + words + '</li>');
	let share = (count)=> { let of = Math.abs(count) / homes * 100; return (of < 0.1 ? 'less than 0.1' : of < 10 ? of.toFixed(1) : Math.round(of) ) + '%'; };

	if(gdpShare >= 0.005) line('GDP', 'you brought ' + (gdpShare * 100).toFixed(gdpShare < 0.1 ? 1 : 0) + '% of the goods people here bought in the past year.');
	let families = adds.born + adds.spared;
	if(families) line('Population', manyWords(Math.abs(families), families > 0 ? 'more family' : 'fewer family', families > 0 ? 'more families' : 'fewer families') + ' because of you, ' + share(families) + ' of the ' +
		homes.toLocaleString('en-US') + ' here.' + (adds.spared ? ' ' + manyWords(adds.spared, 'family', 'families') + ' would have starved.' : '') );
	if(!inAll) {
		if(adds.working) line('Work', manyWords(adds.working, 'household') + (adds.working == 1 ? ' has' : ' have') + ' the food to work more than they could have.');
		let gain = poorHeld > 0 ? adds.poorSaved / poorHeld : 0;
		if(gain >= SHARE_NOTED) line('Savings', 'the poorest third saved ' + about(gain * 100) + '% of what they have put by.');
	}
	if(adds.clothes) line('Clothes', inAll ? 'you kept a household in clothes ' + manyWords(adds.clothes, 'time') + '.' : manyWords(adds.clothes, 'more household') + ((adds.clothes == 1 ? ' has' : ' have') + ' enough. Without, they\'d get a fifth less work done.') );
	if(adds.shoes) line('Shoes', inAll ? 'you kept a household in shoes ' + manyWords(adds.shoes, 'time') + '.' : manyWords(adds.shoes, 'more household') + ((adds.shoes == 1 ? ' has' : ' have') + ' enough. Without, they\'d get a tenth less work done.') );
	if(!inAll && most.spenders > 0) line('Spending', manyWords(most.spenders, 'more household') + (most.spenders == 1 ? ' has' : ' have') + ' enough put by to buy clothes, shoes and treats, ' + share(most.spenders) + ' of them.');

	// the men at arms, and with a change, what keeps their number down
	let arms = [];
	if(adds.kits) arms.push(manyWords(adds.kits, 'more household') + (adds.kits == 1 ? ' owns' : ' own') + ' a full set of arms.');
	if(adds.fit) arms.push(manyWords(adds.fit, 'man', 'men') + ' could go on serving, who had run short of arrows or armor.');
	if(!inAll && most.armable > 0) arms.push(manyWords(most.armable, 'more household') + ' can afford a full set of arms.');
	if(arms.length && !inAll) arms.push(canPay ? 'The nobles can pay for more men.' : 'The nobles can\'t pay for more men yet.');
	if(arms.length) line('Men at arms', arms.join(' ') );
	return lines.length ? '<ul>' + lines.join('') + '</ul>' : '';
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
			'<td>' + getSprite(trade.good, 'xs') + ' ' + trade.hall + '<br><small>' + (trade.onRoad ? 'on the way to ' + trade.village.name : 'at the merchant hall') + ' (WIP)</small></td>' +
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
