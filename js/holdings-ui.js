// The page's side of a player's holding (holdings.js): the Holdings tab, with its money and warehouses, and warehouses on the Market tab.
// There a warehouse is picked in the cart picker (map-ui.js), and then the chart, the buttons and the prices are for it instead of the carts.

let pickedWarehouse = null; // the warehouse the Market is for, or null when it's for the carts picked (player.picked)

// that warehouse, while the player looks at the market where it is. Once they leave, the Market is for the carts again
function warehouseHere() {
	if(pickedWarehouse && !pickedWarehouse.holding.isHere() ) pickedWarehouse = null;
	return viewed == player.village ? pickedWarehouse : null;
}
// their warehouses in the village they're in
function warehousesHere() {
	let holding = viewed == player.village && player.village ? holdingIn(player, viewed) : null;
	return holding ? holding.warehouses : [];
}

const PUT_AMOUNTS = [100, 500, 2000]; // 1, 5 and 20 gold

function setupHoldings() {
	if(!player.open) openHolding(player); // without the story (?skipstory), everything's there from the start
	$('.money-moves').append(PUT_AMOUNTS.map(amount => '<button class="btn btn-sm btn-outline-dark" data-amount="' + amount + '">' + coins(amount) + '</button>').join('') +
		'<button class="btn btn-sm btn-outline-dark" data-amount="all">All</button>');
	$('.money-moves').on('click', 'button', (evt)=> {
		let holding = player.holdings[0], amount = $(evt.currentTarget).data('amount');
		if(amount == 'all') amount = Infinity;
		$(evt.currentTarget).parent().data('way') == 'in' ? holding.putIn(amount) : holding.takeOut(amount);
		drawAll();
	});
	$('#warehouses').on('click', '.warehouse', (evt)=> openWarehouse(player.holdings[0].warehouses[$(evt.currentTarget).data('warehouse')]) );
	$('#cart-menu').on('pointerdown', '.menu-repeat', pressRepeat);
	let popup = $('#warehouse-popup');
	popup.on('click', '.warehouse-repeat', ()=> {
		openedWarehouse.setRepeat(!openedWarehouse.repeat);
		drawAll();
	});
	popup.on('click', '.warehouse-stop', (evt)=> {
		openedWarehouse.clearOrder($(evt.currentTarget).data('side') );
		drawAll();
	});
	popup.on('click', '.warehouse-prices', ()=> {
		pickWarehouse(openedWarehouse.number - 1);
		popup.modal('hide');
		$('#market-tab').tab('show');
	});
	popup.on('hidden.bs.modal', ()=> openedWarehouse = null);
}

// A box on the Holdings tab shows as little as it can: what's in it, and how full it is. The rest is in its popup (the author, 2026-12-24)
let openedWarehouse = null; // the one whose popup is open
function openWarehouse(warehouse) {
	openedWarehouse = warehouse;
	drawPopup();
	$('#warehouse-popup').modal('show');
}

// the button for testing, at the bottom of the page
function unlockHolding() {
	openHolding(player);
	if(player.holdings[0].isHere() ) $('#holdings-tab').tab('show');
	else player.finished.push({note: 'You have four warehouses in ' + player.holdings[0].village.name + ' now, on the Holdings tab while you\'re there. (WIP)'});
	drawAll();
}

// ---- drawings ----
// a warehouse in the same few lines as the carts (cartIcon in display.js): a house with a roof, and what's in it as a load inside
function warehouseIcon(full=0, arrow='', key='') {
	let id = 'warehouse-load-' + (key || cartIcons++), height = 11 * Math.min(Math.max(full, 0), 1);
	let arrows = {in: '<path d="M16 -8 V0 M12.5 -3.5 L16 0 L19.5 -3.5"/>', out: '<path d="M16 0 V-8 M12.5 -4.5 L16 -8 L19.5 -4.5"/>'};
	return '<svg class="cart-icon' + (arrow ? ' cart-' + arrow : '') + '" viewBox="0 ' + (arrow ? -9 : 2) + ' 32 ' + (arrow ? 31 : 20) + '" aria-hidden="true">' +
		'<clipPath id="' + id + '"><path d="M6 9 H26 V20.5 H6 Z"/></clipPath>' +
		(full > 0 ? '<rect class="cart-load" clip-path="url(#' + id + ')" x="6" y="' + (20.5 - height) + '" width="20" height="' + height + '"/>' : '') +
		'<g class="cart-lines"><path d="M2.5 10.5 L16 3 L29.5 10.5"/><path d="M6 9 V20.5 H26 V9"/>' + (arrow ? arrows[arrow] : '') + '</g></svg>';
}
// with its good's icon above it, like oneCart in display.js, faded while there's none of it in there yet
// badge: also a clock if it has orders, or an arrow if they repeat
function oneWarehouse(warehouse, empty='', key='', badge=true) {
	let good = warehouse.good;
	return '<span class="cart-with"><span class="cart-body">' + warehouseIcon(warehouse.amount() / warehouse.size(), '', key && key + '-' + warehouse.number) +
		(badge && warehouse.hasOrders() ? '<i class="fas fa-' + (warehouse.repeat ? 'redo' : 'clock') + ' warehouse-badge" title="' + (warehouse.repeat ? 'Has orders that repeat' : 'Has orders') + '"></i>' : '') + '</span>' +
		(good ? '<span class="cart-goods' + (warehouse.amount() > 0 ? '' : ' faded') + '">' + getSprite(good, 'xs') + '</span>' : empty ? '<span class="cart-empty">' + empty + '</span>' : '') + '</span>';
}
const holdsWords = (warehouse)=> warehouse.amount() > 0 ? warehouse.amount() + ' of ' + warehouse.size() + ' ' + warehouse.good : 'empty';

// ---- on the Market tab ----
const WAREHOUSE_HINT = 'Set a price for this warehouse: drag in from the side of the chart. With a mouse, you can also point and click. Click a price to remove it. (WIP)';

// the warehouses here, in the cart picker
function warehousePicks() {
	let warehouses = warehousesHere();
	return !warehouses.length ? '' : '<div class="cart-menu-row warehouse-row">' + warehouses.map( (warehouse, i)=> '<button class="cart-pick' + (warehouse == pickedWarehouse ? ' picked' : '') +
		'" data-warehouse="' + i + '" aria-pressed="' + (warehouse == pickedWarehouse) + '">' + oneWarehouse(warehouse, '', 'menu') + '<small>' + warehouse.name() + '</small><small>' + holdsWords(warehouse) + '</small></button>').join('') + '</div>' +
		(warehouses.includes(pickedWarehouse) ? '<button class="btn btn-sm menu-repeat ' + (pickedWarehouse.repeat ? 'btn-dark' : 'btn-outline-dark') + '" aria-pressed="' + pickedWarehouse.repeat + '">' + repeatWords(pickedWarehouse) + '</button>' : '');
}
function pickWarehouse(i) {
	pickedWarehouse = warehousesHere()[i] || null;
	if(pickedWarehouse && pickedWarehouse.good) chosenGood = pickedWarehouse.good; // most likely it's that one's prices they want
	drawAll();
}

// its prices for this good, as the chart draws plans (plansOf in market-ui.js)
function warehousePlans(warehouse, good) {
	let have = {};
	for(let side in warehouse.good == good ? warehouse.orders : {})
		have[side] = {price: warehouse.orders[side].price, order: true};
	return have;
}
// Which side a new price is for. With none yet, as the warehouse says: sell what it holds, otherwise buy. With one, a price on
// its far side is for the other: over what it pays is a sale, under what it asks a buy. With both, the nearest moves
function warehouseSide(warehouse, good, price) {
	let {buy, sell} = warehousePlans(warehouse, good);
	if(buy && sell) return price <= buy.price ? 'buy' : price >= sell.price ? 'sell' : price - buy.price < sell.price - price ? 'buy' : 'sell';
	if(buy) return price > buy.price ? 'sell' : 'buy';
	if(sell) return price < sell.price ? 'buy' : 'sell';
	return warehouse.amount() > 0 ? 'sell' : 'buy';
}
// why it can't have that price, or nothing
function cantOrder(warehouse, good, side, price) {
	let why = warehouse.whyNot(good, side, price);
	return why == 'holds' ? warehouse.name() + ' holds ' + warehouse.good : why == 'set' ? warehouse.name() + ' is set for ' + warehouse.good
		: why == 'prices' ? 'It has to sell for more than it pays' : '';
}
// a good's button, for the warehouse picked: stop its orders, or an order at today's price
function pressWarehouse(warehouse, good) {
	if(warehouse.good == good && warehouse.hasOrders() ) {
		warehouse.clearOrder('buy');
		warehouse.clearOrder('sell');
	}
	else
		warehouse.setOrder(good, warehouse.amount() > 0 ? 'sell' : 'buy', todaysPrice(good) );
	drawAll();
}
// whole coppers, so it's the price the player reads
const todaysPrice = (good)=> Math.max(round(viewed.marketPrices[good] || 0, 1), 1 / COPPER_IN);
function drawWarehouseButton(button, warehouse, good, price) {
	let mine = warehouse.good == good, orders = mine ? Object.keys(warehouse.orders) : [], holds = mine ? warehouse.amount() : 0, taken = warehouse.whyNot(good, 'buy', 0);
	let text, can = true;
	if(orders.length) text = orders.length > 1 ? 'Stop both orders' : 'Stop ' + orders[0] + 'ing at ' + coins(warehouse.orders[orders[0]].price);
	else if(taken) [text, can] = [(taken == 'holds' ? 'Holds ' : 'Set for ') + warehouse.good, false];
	else if(!price) [text, can] = ['None for sale yet', false];
	else if(holds > 0) text = 'Sell ' + holds + ' <span class="btn-price">at ' + coins(todaysPrice(good) ) + '</span>' + gainWords(holds * todaysPrice(good) - warehouse.cost);
	else if(warehouse.holding.money < todaysPrice(good) ) [text, can] = ['No money in the holding', false];
	else text = 'Buy ' + warehouse.size(good) + ' <span class="btn-price">at ' + coins(todaysPrice(good) ) + '</span>';
	setHTML(button, text).prop('disabled', !can)
		.toggleClass('btn-dark', can && !orders.length && !holds).toggleClass('btn-success', can && !orders.length && holds > 0).toggleClass('btn-warning', orders.length > 0)
		.toggleClass('btn-outline-dark', !can).removeClass('sold');
}
// next to the button at the top of the chart
function drawRepeat(button, warehouse) {
	button.toggle(!!warehouse);
	if(warehouse) setHTML(button, repeatWords(warehouse) ).toggleClass('btn-dark', warehouse.repeat).toggleClass('btn-outline-dark', !warehouse.repeat).attr('aria-pressed', warehouse.repeat);
}
function pressRepeat() {
	let warehouse = warehouseHere();
	if(warehouse) warehouse.setRepeat(!warehouse.repeat);
	drawAll();
}
const repeatWords = (warehouse)=> '<i class="fas fa-redo"></i> Repeat: ' + (warehouse.repeat ? 'on' : 'off');

const warehouseHolds = (warehouse, good)=> warehouse.good == good && warehouse.amount() > 0 ? warehouse.amount() + ' <small>(paid ' + coins(warehouse.cost / warehouse.amount() ) + ' each)</small>' : '';
// under the chart: what's in it, what it's doing, and the money there is for it
function warehouseInWords(warehouse) {
	let {buy, sell} = warehouse.orders, again = warehouse.repeat;
	let does = !buy && !sell ? 'It has no orders.' : [buy ? 'It buys until it\'s full' : '', sell ? (buy ? 'sells' : 'It sells') + ' until it\'s empty' : ''].filter(words => words).join(' and ') + (again ? ', again and again.' : ', once.');
	return '<b>' + warehouse.name() + '</b> (' + holdsWords(warehouse) + '). ' + does + ' The holding has ' + coins(warehouse.holding.money, 2, true) + ' to buy with. (WIP)';
}

// ---- the Holdings tab ----
function drawHoldings() {
	drawPopup();
	let holding = player.holdings[0]; // one for now, in Riverside
	$('#unlock-firms').toggle(!holding);
	$('#holding').toggle(!!holding);
	if(!holding || !$('#holdings').hasClass('active') ) return;
	let here = holding.isHere();
	setHTML($('#holding-money'), coins(holding.money, 2, true) );
	$('.money-moves').each( (i, moves)=> {
		let there = $(moves).data('way') == 'in' ? player.inventory.money : holding.money;
		$(moves).find('button').each( (j, button)=> { $(button).prop('disabled', !here || !(there > 0) || there < Number($(button).data('amount') ) ); });
	});
	setHTML($('#holding-note'), here ? 'Your warehouses buy with this money, and what they sell goes back into it. They go on while you travel. (WIP)'
		: 'You have to be in ' + holding.village.name + ' to put money in, take it out, or change an order. (WIP)');
	setHTML($('#warehouses'), holding.warehouses.map( (warehouse, i)=> '<button class="warehouse holding-card" data-warehouse="' + i + '" title="' + warehouse.name() + ': ' + holdsWords(warehouse) + '">' +
		oneWarehouse(warehouse, '', 'box', false) + '<small>' + warehouse.name() + '</small></button>').join('') );
	setHTML($('#holding-log'), (holding.log.slice(0, 8).map(entry => '<div>' + capitalize(dateOf(entry.tick) ) + ': Warehouse ' + entry.warehouse + (entry.side == 'buy' ? ' bought ' : ' sold ') +
		entry.amount + ' ' + entry.good + ' at ' + coins(entry.money / entry.amount) + '</div>').join('') || 'None yet.') + (holding.earned ? '<div>In all, their sales have made ' + gainOrLoss(holding.earned) + '.</div>' : '') );
}
// everything about the one clicked, and what can be done with it
function drawPopup() {
	let warehouse = openedWarehouse;
	if(!warehouse) return;
	if(reading || !$('#holdings').hasClass('active') ) return $('#warehouse-popup').modal('hide'); // a letter or scene opened over it, or they left
	let {buy, sell} = warehouse.orders, off = warehouse.holding.isHere() ? '' : ' disabled';
	let lines = ['buy', 'sell'].filter(side => warehouse.orders[side]).map(side => '<div>' + priceWords(side, warehouse.orders[side].price, warehouse.good) +
		' <button class="btn btn-sm btn-outline-dark warehouse-stop" data-side="' + side + '"' + off + '>Stop</button></div>');
	if(buy && warehouse.room() > 0 && warehouse.holding.money < buy.price) lines.push('<div class="loss">The holding doesn\'t have the money to buy more. (WIP)</div>');
	setHTML($('#warehouse-popup .modal-body'), '<button class="close" data-dismiss="modal" aria-label="Close">&times;</button>' +
		'<div class="warehouse-top">' + oneWarehouse(warehouse, '', 'popup', false) + '<div><b>' + warehouse.name() + '</b><br>' + capitalize(holdsWords(warehouse) ) +
			(warehouse.amount() > 0 ? ' <small>(paid ' + coins(warehouse.cost / warehouse.amount() ) + ' each)</small>' : '') + '</div></div>' +
		'<div class="warehouse-orders">' + (lines.join('') || 'No orders') + '</div>' +
		'<button class="btn btn-sm warehouse-prices ' + (buy || sell ? 'btn-outline-dark' : 'btn-dark') + '"' + off + '>' + (buy || sell ? 'Change its orders' : 'Set an order') + '</button> ' +
		'<button class="btn btn-sm warehouse-repeat ' + (warehouse.repeat ? 'btn-dark' : 'btn-outline-dark') + '" aria-pressed="' + warehouse.repeat + '"' + off + '>' + repeatWords(warehouse) + '</button>');
}
