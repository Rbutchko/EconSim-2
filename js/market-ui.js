// The Market tab: every good with its price, whether that's cheap or dear, and one button to trade it.
// Clicking a good shows its price in every village the player has been to, as of their last visit, and why it costs what it does.
// The table is built once and then only updated, so clicks aren't lost when a tick passes.

let chosenGood = 'wheat';
const foldedGroups = new Set(); // groups of goods the player has folded away

// the last tick the player knows a village's prices from, 0 if they've never been there
function seenUntil(village) {
	if(village == player.village || seesEverything() ) return ticks;
	return player.news[village.name] ? player.news[village.name].tick : 0;
}

function setupMarketTable() {
	let tmpHTML = '<thead><tr><th></th><th>Good</th><th class="spark">Last year</th><th class="num">Price</th><th></th><th class="num in-cart">In cart</th><th></th></tr></thead>';
	for(let group in GOOD_GROUPS) {
		tmpHTML += '<tr class="good-group"><th colspan="7"><button class="fold-btn"><i class="fas fa-chevron-down"></i> ' + group + '</button> <span class="folded-goods"></span></th></tr>';
		for(let good of GOOD_GROUPS[group]) {
			tmpHTML += '<tr id="market-' + good + '" class="good-row">' +
				'<td>' + getSprite(good) + '</td>' +
				'<td>' + capitalize(good) + '</td>' +
				'<td class="spark"></td>' +
				'<td class="num price"></td>' +
				'<td class="tag"></td>' +
				'<td class="num in-cart"></td>' +
				'<td class="num"><button class="btn btn-sm btn-dark trade-btn"></button></td>' +
			'</tr>';
		}
	}
	$('#market-table').html(tmpHTML);
	Object.keys(GOOD_GROUPS).forEach( (group, i)=> $('#market-table .fold-btn').eq(i).click( ()=> {
		if(!foldedGroups.delete(group) ) foldedGroups.add(group);
		drawMarketTable();
	}) );

	for(let good of player.goods() ) {
		let row = $('#market-' + good);
		row.click( ()=> {
			chosenGood = good;
			drawMarketTable();
		});
		row.find('.trade-btn').click( (evt)=> {
			evt.stopPropagation();
			if(player.orders[good])
				player.setOrder(good, 'buy', 0); // cancel
			else
				player.easyOrder(good, player.inventory[good] > 0 ? 'sell' : 'buy');
			resetTradeTable();
			drawPlayerUI();
		});
	}
}

const TREND_ARROWS = {'rising': '<i class="fas fa-arrow-up"></i>', 'falling': '<i class="fas fa-arrow-down"></i>', 'steady': ''};

function drawMarketTable() {
	if(!$('#market').hasClass('active') ) return;
	let here = viewed == player.village;
	let wait = viewed.ticksToMarket() + 1;
	$('#market-note').html( (player.notice ? '<b>' + player.notice + '</b><br>' : '') + (here ? 'Market in ' + viewed.name + ' in ' + wait + (wait == 1 ? ' tick' : ' ticks') + '. Click a good to see more about it.'
		: 'Prices in ' + viewed.name + (seenUntil(viewed) == ticks ? ' today. ' : ' from ' + (ticks - seenUntil(viewed) ) + (ticks - seenUntil(viewed) == 1 ? ' tick ago. ' : ' ticks ago. ') ) +
			(player.village ? 'Your cart is in ' + player.village.name + '.' : 'You\'re on the road to ' + player.destination.name + '.') ) );

	Object.keys(GOOD_GROUPS).forEach( (group, i)=> {
		let goods = GOOD_GROUPS[group].filter(good => isOpen(player, 'goods', good) ), folded = foldedGroups.has(group);
		let row = $('#market-table .good-group').eq(i).toggle(goods.length > 0).toggleClass('folded', folded);
		row.find('.fold-btn').attr('aria-expanded', !folded);
		// what's inside, so nothing in the cart is forgotten
		row.find('.folded-goods').html(!folded ? '' : goods.map(good => getSprite(good, 'xs') + ' ' + (player.inventory[good] > 0 ? '<b>' + player.inventory[good] + ' ' + good + ' in cart</b>' : good) ).join(' &nbsp; ') );
	});
	let isFolded = (good)=> [...foldedGroups].some(group => GOOD_GROUPS[group].includes(good) );
	for(let good of player.goods() ) {
		let row = $('#market-' + good);
		row.toggle(isOpen(player, 'goods', good) && !isFolded(good) );
		let report = priceReport(viewed, good, seenUntil(viewed) );
		row.toggleClass('chosen', good == chosenGood);
		let cargo = player.cargo[good];
		row.find('.in-cart').html(cargo ? cargo.amount + ' <small>(paid ' + round(cargo.cost / cargo.amount, 2) + ' each)</small>' : '');
		drawTradeButton(row.find('.trade-btn'), good, here);
		if(!report) {
			row.find('.price').html('&ndash;');
			continue;
		}
		row.find('.price').html(TREND_ARROWS[report.trend] + ' ' + round(report.price, 2) );
		row.find('.tag').html('<span class="level level-' + report.level + '" title="Usually about ' + round(report.usual, 2) + '">' + report.level + '</span>');
		let log = viewed.priceLog.filter(entry => entry.tick <= seenUntil(viewed) && entry.tick > ticks - YEAR_LENGTH && good in entry.prices);
		row.find('.spark').html(sparkline(log.map(entry => entry.prices[good]) ) );
	}
	drawGoodDetail();
}

// so nobody sells at a loss without knowing it
function likelyGain(good, side, price) {
	let cargo = player.cargo[good];
	if(side == 'buy' || !cargo) return '';
	let gain = Math.round(cargo.amount * price * EASY_SELL - cargo.cost);
	return gain < 0 ? ' (lose ' + -gain + ')' : ' (gain ' + gain + ')';
}

// one button per good: sell it if it's in the cart, otherwise buy as much as fits; or cancel an order that's still open
function drawTradeButton(button, good, here) {
	let order = player.orders[good], price = viewed.marketPrices[good];
	let side = player.inventory[good] > 0 ? 'sell' : 'buy';
	let amount = !here || !price ? 0 : side == 'sell' ? player.inventory[good] : player.canBuy(good, Math.max(price, MIN_PRICE) );
	let text = order ? 'Cancel ' + (order.side == 'sell' ? 'selling ' : 'buying ') + order.amount
		: !here ? '&ndash;' : amount > 0 ? (side == 'sell' ? 'Sell ' : 'Buy ') + amount + ' for about ' + Math.round(amount * price * (side == 'sell' ? EASY_SELL : 1) ) + likelyGain(good, side, price)
		: player.roomFor(good) == 0 ? 'Cart is full' : 'Can\'t afford it';
	button.html(text)
		.prop('disabled', !order && amount == 0)
		.toggleClass('btn-dark', !order && side == 'buy').toggleClass('btn-success', !order && side == 'sell').toggleClass('btn-outline-dark', !!order);
}

function drawGoodDetail() {
	let report = priceReport(viewed, chosenGood, seenUntil(viewed) );
	let title = capitalize(chosenGood) + ' in ' + viewed.name;
	if(report)
		title += ': ' + (report.level == 'normal' ? 'about its usual price' : report.level) + (report.trend == 'steady' ? '' : ' and ' + report.trend) +
			' <small>(' + round(report.price, 2) + ', usually about ' + round(report.usual, 2) + ')</small>';
	$('#good-title').html(getSprite(chosenGood) + ' ' + title);
	$('#good-why').html(seenUntil(viewed) == ticks ? whyPrice(viewed, chosenGood).join(' ') : 'You\'d have to be in ' + viewed.name + ' to find out why.');
	drawGoodChart(chosenGood, seenUntil);
}
