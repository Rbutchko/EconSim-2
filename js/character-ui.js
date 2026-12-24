// The Character tab (the author's design, 2026-12-23): what the player has on them, what's in each of their carts, their trip reports,
// their accolades, and their reputation in each town they've been to. Later also their stats. Letter 6 opens it. The rules are in player.js (SLOTS).
// Also the part of the Village tab where they buy things for themselves, apart from what they buy for the business.
//
// Something of their own is sold by putting it on an empty cart: drag it there, or tap it and then tap the cart. The same way it goes
// from one slot to another. Drags are pointer events, so they work the same with a finger and a mouse. The tab's wrapper holds the
// drag and not the slot, since a slot may be drawn anew while a tick passes (as on the chart, market-ui.js)

let chosenSlot = null;     // the slot tapped, waiting for where it should go
let ownDrag = null;        // {slot, spot, x, y, pointer, moved, ghost}: a press, and a drag once it has moved
let ownNote = '';          // what the last thing done came to, until the next
const openTrips = new Set(); // the trip reports the player has opened
const DRAG_AFTER = 8;      // pixels: less than this is a tap

function setupCharacter() {
	let pack = $('#character-pack');
	pack.on('pointerdown', '.own-spot', (evt)=> {
		if(ownDrag) return; // a second finger
		let spot = $(evt.currentTarget), slot = spot.data('slot');
		ownDrag = {spot: spotOf(spot), slot: slot !== undefined && player.own[slot] ? slot : null, x: evt.clientX, y: evt.clientY, pointer: evt.originalEvent.pointerId};
		if(ownDrag.slot !== null) pack[0].setPointerCapture(ownDrag.pointer);
	});
	pack.on('pointermove', (evt)=> {
		if(!ownDrag || ownDrag.pointer !== evt.originalEvent.pointerId || ownDrag.slot === null || !player.own[ownDrag.slot]) return;
		if(!ownDrag.moved) {
			if(Math.abs(evt.clientX - ownDrag.x) + Math.abs(evt.clientY - ownDrag.y) < DRAG_AFTER) return;
			ownDrag.moved = true;
			chosenSlot = ownDrag.slot; // lights up where it can go
			ownDrag.ghost = $('<div id="own-ghost">').html(getSprite(player.own[ownDrag.slot].good, 'md') ).appendTo('body');
			lightUp();
		}
		ownDrag.ghost.css({left: evt.clientX, top: evt.clientY});
		pack.find('.own-spot').removeClass('over');
		spotAt(evt).addClass('over');
	});
	pack.on('pointerup', (evt)=> {
		let drag = ownDrag;
		if(!drag || drag.pointer !== evt.originalEvent.pointerId) return;
		endOwnDrag();
		if(!drag.moved) return tapSpot(drag.spot);
		let target = spotAt(evt);
		chosenSlot = null;
		if(target.length) putOwn(drag.slot, spotOf(target) );
		drawCharacter();
	});
	pack.on('pointercancel', (evt)=> {
		if(!ownDrag || ownDrag.pointer !== evt.originalEvent.pointerId) return;
		if(ownDrag.moved) chosenSlot = null;
		endOwnDrag();
		drawCharacter();
	});
	pack.on('click', '.own-spot', (evt)=> { if(evt.originalEvent && evt.originalEvent.detail === 0) tapSpot(spotOf($(evt.currentTarget) ) ); }); // from the keyboard
	$('#own-things').on('click', '.own-special', (evt)=> {
		let id = $(evt.currentTarget).data('thing');
		chosenThing = chosenThing == id ? null : id;
		drawThings();
	});
	$('#character-trips').on('click', '.trip-row', (evt)=> { // anywhere on the row
		let trip = player.trips[$(evt.currentTarget).data('trip')];
		if(!openTrips.delete(trip) ) openTrips.add(trip);
		drawCharacter();
	});
	$('#yourself-list').on('click', '.buy-own', (evt)=> {
		let button = $(evt.currentTarget), good = button.data('good');
		if(!player.village) return;
		buyOwn(player, good, ownOffer(player, good, button.hasClass('buy-one') ? 1 : slotful(good) ) );
		drawAll();
	});
}
// a slot or a cart on the page: {slot} or {cart}, by its place
const spotOf = (spot)=> spot.data('cart') !== undefined ? {cart: spot.data('cart')} : {slot: spot.data('slot')};
const spotAt = (evt)=> $(document.elementFromPoint(evt.clientX, evt.clientY) || []).closest('#character-pack .own-spot');
function endOwnDrag() {
	if(ownDrag && ownDrag.ghost) ownDrag.ghost.remove();
	ownDrag = null;
	$('#character-pack .own-spot').removeClass('over');
}

// a tap picks something up, and the next one says where it goes. On itself, it's put back
function tapSpot(spot) {
	if(chosenSlot !== null && !player.own[chosenSlot]) chosenSlot = null; // used up meanwhile
	if(chosenSlot === null) {
		if(spot.slot !== undefined && player.own[spot.slot]) {
			chosenSlot = spot.slot;
			ownNote = '';
		}
	}
	else {
		let from = chosenSlot;
		chosenSlot = null;
		if(spot.slot !== from) putOwn(from, spot);
	}
	drawCharacter();
}

// where something of theirs goes, and what came of it, in words
function putOwn(from, spot) {
	let thing = player.own[from];
	ownNote = '';
	if(!thing || spot.slot === from) return;
	if(spot.slot !== undefined) {
		if(!player.moveOwn(from, spot.slot) )
			ownNote = thing.good == 'armor' ? 'Armor is too heavy to carry. You can only wear it. (WIP)' : SLOTS[spot.slot].only ? 'You can only wear armor there. (WIP)' : 'There\'s no room for it there. (WIP)';
		return;
	}
	if(!player.canSellOwn(from) )
		ownNote = 'No market here would buy ' + thing.good + ' from you yet. (WIP)';
	else if(!player.cartOpen(spot.cart) )
		ownNote = 'That cart isn\'t empty, and a cart carries one good at a time. (WIP)';
	else {
		player.putOnCart(from, spot.cart);
		player.picked = [spot.cart]; // so the Market's button sells it
		chosenGood = thing.good;
		resetTradeTable();
		drawPlayerUI();
		ownNote = 'On ' + (player.carts.length > 1 ? 'cart ' + (spot.cart + 1) : 'your cart') + ' now: ' + thing.amount + ' ' + thing.good + '. You can sell that on the Market tab. (WIP)';
	}
}

// ---- drawing ----
const weightWords = (amount, of)=> '<small class="own-weight">' + round(amount, 1) + ' / ' + of + '</small>';

function drawCharacter() {
	if(!$('#character').hasClass('active') || ownDrag) return; // it holds still while a finger is on it: some phones lose a drag whose start is drawn anew
	if(chosenSlot !== null && !player.own[chosenSlot]) chosenSlot = null;
	player.settleCarts();
	let thing = player.own[chosenSlot];
	setHTML($('#own-slots'), SLOTS.map( (slot, i)=> {
		let has = player.own[i];
		return '<button class="own-spot own-slot' + (has ? ' filled' : '') + '" data-slot="' + i + '" aria-label="' + slot.name + ': ' + (has ? has.amount + ' ' + has.good : 'empty') + '">' +
			'<span class="own-thing">' + (has ? getSprite(has.good, 'md') + '<b>' + has.amount + '</b>' : '') + '</span>' +
			'<span class="own-name">' + slot.name + '</span>' +
			(slot.only ? weightWords(has ? has.amount : 0, slot.pieces) : weightWords(has ? has.amount * weightOf(has.good) : 0, BAG_WEIGHT) ) + '</button>';
	}).join('') );
	setHTML($('#own-note'), ownNote ? '<b>' + ownNote + '</b>'
		: thing ? 'You picked up the ' + thing.good + '. Tap an empty cart to sell all of it from there, or another place on you. (WIP)'
		: player.own.some(has => has) ? 'To sell something of yours, drag it onto an empty cart, or tap it and then the cart. It takes up the whole cart, and doesn\'t come back to you. (WIP)'
		: 'You have nothing on you. What you buy for yourself on the Village tab goes here. (WIP)');
	setHTML($('#own-carts'), player.carts.map( (cart, i)=> {
		let name = player.carts.length > 1 ? 'Cart ' + (i + 1) : 'Cart';
		return '<button class="own-spot own-cart" data-cart="' + i + '">' + oneCart(player, i, '', 'character') +
			'<span><span class="own-name">' + name + ':</span> ' + (cart.good && cart.amount > 0 ? Math.floor(cart.amount) + ' ' + cart.good : cart.good ? 'waiting for ' + cart.good : 'empty') +
			'<br>' + weightWords(cart.good ? cart.amount * weightOf(cart.good) : 0, CART_SIZE) + '</span></button>';
	}).join('') );
	lightUp();
	drawThings();
	drawTrips();
	setHTML($('#character-accolades'), accoladesOf(player).map(badge => '<li><i class="fas fa-award"></i> ' + badge + '</li>').join('') || '<li class="none">None yet. (WIP)</li>');
	setHTML($('#character-reputation'), villages.filter(village => player.visited.has(village.name) ).map(village => '<div><small>' + village.name + '</small><br><b>' + (player.reputation[village.name] || 0) + '</b></div>').join('') );
}

// Special things, like the spectacles (THINGS in hall.js): a box each under the places, only while there are any. They weigh nothing,
// and can't be dragged or sold. A tap says what one is, and a second tap puts that away
let chosenThing = null;
function drawThings() {
	let things = thingsOf(player), chosen = things.find(thing => thing.id == chosenThing);
	$('#own-special').toggle(things.length > 0);
	setHTML($('#own-things'), things.map(thing => '<button class="own-special' + (thing == chosen ? ' chosen' : '') + '" data-thing="' + thing.id + '" title="' + thing.name + '" aria-label="' + thing.name + '">' + getSprite(thing.icon, 'md') + '</button>').join('') );
	setHTML($('#own-thing-about').toggle(!!chosen), chosen ? '<b>' + chosen.name + '.</b> ' + chosen.about : '');
}

// what's picked up, and where it can go
function lightUp() {
	let thing = player.own[chosenSlot];
	$('#own-slots .own-slot').each( (i, slot)=> { $(slot).toggleClass('chosen', !!thing && i == chosenSlot).toggleClass('can-go', !!thing && i != chosenSlot && slotSize(SLOTS[i], thing.good) > 0); });
	$('#own-carts .own-cart').each( (i, cart)=> { $(cart).toggleClass('can-go', !!thing && player.cartOpen(i) && player.canSellOwn(chosenSlot) ); });
}

// the latest trips, one line each. A tap opens the whole report, the same as on the Letters tab (player-ui.js)
function drawTrips() {
	setHTML($('#character-trips'), player.trips.slice(0, RECORDS_SHOWN).map( (trip, i)=> {
		let open = openTrips.has(trip), goods = Object.keys(trip.sales);
		return '<button class="read-row trip-row" data-trip="' + i + '" aria-expanded="' + open + '"><i class="fas fa-chevron-' + (open ? 'down' : 'right') + '"></i>' + goods.map(good => getSprite(good, 'xs') ).join('') +
			' <b>' + trip.village.name + '</b> ' + gainOrLoss(tripProfit(trip) ) + '<small>' + capitalize(dateOf(trip.tick) ) + '</small></button>' + (open ? describeTrip(trip) : '');
	}).join('') || '<p class="mb-1">You haven\'t sold anything yet. (WIP)</p>');
}

// ---- buying for themselves, on the Village tab ----
// how many of a good to fill the slot it would go in
function slotful(good) {
	let i = player.slotsFor(good)[0];
	return i === undefined ? 0 : player.slotRoom(i, good);
}
const WHY_NOT_OWN = {stock: 'None for sale', room: 'No room on you', money: 'Can\'t afford it'};
let yourselfRows = ''; // the goods in the list now. The list is built once for them and then only updated, so clicks aren't lost when a tick passes

function drawForYourself() {
	let shown = !!player.village && viewed == player.village && isOpen(player, 'tabs', 'character');
	$('#village-yourself').toggle(shown);
	if(!shown) return;
	let goods = goodsForThemselves(player, player.village);
	if(goods.join() != yourselfRows) {
		yourselfRows = goods.join();
		$('#yourself-list').html(goods.map(good => '<div class="yourself-row" data-good="' + good + '">' + getSprite(good) + '<span class="yourself-good"><b>' + capitalize(good) + '</b> <span class="yourself-price"></span><br><small></small></span>' +
			'<span class="yourself-buttons"><button class="btn btn-sm btn-dark buy-own buy-one" data-good="' + good + '"></button><button class="btn btn-sm btn-dark buy-own buy-slot" data-good="' + good + '"></button></span></div>').join('') );
	}
	$('#yourself-list .yourself-row').each( (i, element)=> {
		let row = $(element), good = row.data('good'), one = ownOffer(player, good, 1), slot = ownOffer(player, good, slotful(good) ), has = player.carried(good);
		setHTML(row.find('.yourself-price'), coins(one.price) );
		setHTML(row.find('small'), has ? 'On you: ' + has : '');
		setHTML(row.find('.buy-one'), one.why ? WHY_NOT_OWN[one.why] : 'Buy 1').prop('disabled', !!one.why).toggleClass('btn-dark', !one.why).toggleClass('btn-outline-dark', !!one.why);
		setHTML(row.find('.buy-slot').toggle(slot.amount > 1), '<span>' + slot.amount + ' for ' + coins(slot.cost, 2) + '</span>');
	});
}
