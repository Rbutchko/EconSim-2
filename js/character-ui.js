// The Character tab (the author's design, 2026-12-23): what the player has on them, what's in each of their carts, their trip reports,
// their accolades, and their reputation in each town they've been to. Later also their stats. Letter 6 opens it. The rules are in player.js (SLOTS).
// What goes there is bought by visiting people on the Village tab (sells in people.js).
//
// Something of their own is sold by putting it on an empty cart: drag it there, or tap it and then tap the cart. The same way it goes
// from one slot to another. Where they have warehouses, those are here too, and goods can go from any place to any other they fit
// (moveGoods in holdings.js). Drags are pointer events, so they work the same with a finger and a mouse. The tab's wrapper holds the
// drag and not the slot, since a slot may be drawn anew while a tick passes (as on the chart, market-ui.js)

let chosenSpot = null;     // the place tapped, {slot}, {cart} or {warehouse}, waiting for where what's in it should go
let ownDrag = null;        // {spot, full, x, y, pointer, moved, ghost}: a press, full if there's something there to pick up, and a drag once it has moved
let ownNote = '';          // what the last thing done came to, until the next
let ownAsk = null;         // {from, to}: goods they tried to put in an empty warehouse with orders for another good. The note has a button to call those off
const openTrips = new Set(); // the trip reports the player has opened
const openFolds = new Map([['last', true]]); // the folds of trip reports they've tapped, 'last', 'best', 'worst' or a year -> is it open? Only the last trips are at first
const BEST_TRIPS = 5;      // and as many of the worst
const DRAG_AFTER = 8;      // pixels: less than this is a tap

function setupCharacter() {
	let pack = $('#character-pack');
	pack.on('pointerdown', '.own-spot', (evt)=> {
		if(ownDrag) return; // a second finger
		let spot = spotOf($(evt.currentTarget) );
		ownDrag = {spot, full: !!goodsAt(player, spot), x: evt.clientX, y: evt.clientY, pointer: evt.originalEvent.pointerId};
		if(ownDrag.full) pack[0].setPointerCapture(ownDrag.pointer);
	});
	pack.on('pointermove', (evt)=> {
		if(!ownDrag || ownDrag.pointer !== evt.originalEvent.pointerId || !ownDrag.full || !goodsAt(player, ownDrag.spot) ) return;
		if(!ownDrag.moved) {
			if(Math.abs(evt.clientX - ownDrag.x) + Math.abs(evt.clientY - ownDrag.y) < DRAG_AFTER) return;
			ownDrag.moved = true;
			chosenSpot = ownDrag.spot; // lights up where it can go
			ownDrag.ghost = $('<div id="own-ghost">').html(getSprite(goodsAt(player, ownDrag.spot).good, 'md') ).appendTo('body');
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
		chosenSpot = null;
		if(target.length) putOwn(drag.spot, spotOf(target) );
		drawCharacter();
	});
	pack.on('pointercancel', (evt)=> {
		if(!ownDrag || ownDrag.pointer !== evt.originalEvent.pointerId) return;
		if(ownDrag.moved) chosenSpot = null;
		endOwnDrag();
		drawCharacter();
	});
	pack.on('click', '.own-spot', (evt)=> { if(evt.originalEvent && evt.originalEvent.detail === 0) tapSpot(spotOf($(evt.currentTarget) ) ); }); // from the keyboard
	$('#own-note').on('click', '#own-call-off', ()=> {
		let {from, to} = ownAsk;
		chosenSpot = null;
		putOwn(from, to, true);
		drawCharacter();
	});
	$('#warehouse-fold').click( ()=> {
		warehousesFolded = !warehousesFolded;
		drawCharacter();
	});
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
	$('#character-trips').on('click', '.trip-fold', (evt)=> {
		let fold = $(evt.currentTarget).data('fold');
		openFolds.set(fold, !openFolds.get(fold) );
		drawCharacter();
	});
}
// a slot, a cart or a warehouse on the page: {slot}, {cart} or {warehouse}, by its place, or {feed: true}
const spotOf = (spot)=> spot.is('#own-feed') ? {feed: true} : spot.data('cart') !== undefined ? {cart: spot.data('cart')} : spot.data('warehouse') !== undefined ? {warehouse: spot.data('warehouse')} : {slot: spot.data('slot')};
const spotWords = (spot)=> spot.slot !== undefined ? 'your ' + SLOTS[spot.slot].name.toLowerCase() : spot.feed ? 'the horse feed' : spot.warehouse !== undefined ? 'warehouse ' + (spot.warehouse + 1)
	: player.carts.length > 1 ? 'cart ' + (spot.cart + 1) : 'your cart';
const spotAt = (evt)=> $(document.elementFromPoint(evt.clientX, evt.clientY) || []).closest('#character-pack .own-spot');
function endOwnDrag() {
	if(ownDrag && ownDrag.ghost) ownDrag.ghost.remove();
	ownDrag = null;
	$('#character-pack .own-spot').removeClass('over');
}

// a tap picks something up, and the next one says where it goes. On itself, it's put back
function tapSpot(spot) {
	if(chosenSpot && !goodsAt(player, chosenSpot) ) chosenSpot = null; // used up meanwhile
	if(!chosenSpot) {
		if(goodsAt(player, spot) ) {
			chosenSpot = spot;
			ownNote = '';
			ownAsk = null;
		}
		else if(spot.feed)
			ownNote = 'Wheat for your horses. Each cart\'s horse eats one every ' + FEED_EVERY + ' ticks on the road, and you can keep ' + FEED_SIZE + ' for each. Jones ' + (player.visitScenes.includes('Mysterious sheep: rancher') ? 'and the rancher in Crestwood sell it' : 'sells it') + '. (WIP)';
	}
	else {
		let from = chosenSpot;
		chosenSpot = null;
		if(!samePlace(spot, from) ) putOwn(from, spot);
	}
	drawCharacter();
}

// where something of theirs goes, and what came of it, in words
function putOwn(from, spot, sure=false) {
	let thing = goodsAt(player, from);
	ownNote = '';
	ownAsk = null;
	if(!thing || samePlace(from, spot) ) return;
	let {good, amount} = thing, why = whyNotMove(player, from, spot, sure);
	if(why == 'set') ownAsk = {from, to: spot};
	if(why) return ownNote = cantMove(from, spot, good, why);
	let moved = moveGoods(player, from, spot, sure);
	if(from.slot !== undefined && spot.slot !== undefined) return; // plain to see
	if( (from.slot !== undefined || from.feed) && spot.cart !== undefined) {
		player.picked = [spot.cart]; // so the Market's button sells it
		pickedWarehouse = null;
		chosenGood = good;
	}
	resetTradeTable();
	drawPlayerUI();
	ownNote = canMoveGoods(player) || spot.cart === undefined ? moved + ' ' + good + ' moved to ' + spotWords(spot) + (moved < amount ? '. There was no room for the other ' + (amount - moved) : '') + '. (WIP)'
		: 'On ' + spotWords(spot) + ' now: ' + moved + ' ' + good + '. You can sell that on the Market tab. (WIP)';
}
function cantMove(from, spot, good, why) {
	if(why == 'trading') return 'That cart is in the middle of a trade. Call it off on the Market tab first. (WIP)';
	if(why == 'set') { // the author wondered if it should do nothing, or call off the orders (2026-12-24). It asks, so a slip doesn't undo them
		let warehouse = warehouseAt(player, spot);
		return warehouse.name() + ' is for ' + warehouse.good + '. Its ' + (!warehouse.joined() ? 'order' : warehouse.hasOrders() ? 'order and its lines with ' + warehouse.good : 'lines with ' + warehouse.good) + ' would go. (WIP) <button id="own-call-off" class="btn btn-sm btn-outline-dark">Use it for ' + good + '</button>';
	}
	if(why == 'closed') return 'No market here would buy ' + good + ' from you yet. (WIP)';
	if(spot.slot !== undefined) return good == 'armor' ? 'Armor is too heavy to carry. You can only wear it. (WIP)' : SLOTS[spot.slot].only ? 'You can only wear armor there. (WIP)' : 'There\'s no room for it there. (WIP)';
	if(spot.feed) return good == 'wheat' ? 'Your horses have all the wheat you can keep for them. (WIP)' : 'That\'s only for the horses\' wheat, which Jones sells. (WIP)';
	if(spot.warehouse !== undefined) {
		let warehouse = warehouseAt(player, spot);
		return warehouse.name() + (warehouse.good == good ? ' is full' : warehouse.whyNot(good) == 'coming' ? ' has ' + warehouse.good + ' on its way' : warehouse.good ? ' holds ' + warehouse.good + ', and holds one good at a time' : ' has no room for that') + '. (WIP)';
	}
	return player.carts[spot.cart].good == good ? 'That cart is full. (WIP)' : 'That cart isn\'t empty, and a cart carries one good at a time. (WIP)';
}

// ---- drawing ----
const weightWords = (amount, of)=> '<small class="own-weight">' + round(amount, 1) + ' / ' + of + '</small>';

function drawCharacter() {
	if(!$('#character').hasClass('active') || ownDrag) return; // it holds still while a finger is on it: some phones lose a drag whose start is drawn anew
	if(chosenSpot && !goodsAt(player, chosenSpot) ) chosenSpot = null;
	player.settleCarts();
	let thing = chosenSpot && goodsAt(player, chosenSpot), moving = canMoveGoods(player);
	if(ownAsk && (!moving || whyNotMove(player, ownAsk.from, ownAsk.to) != 'set') ) { // not so anymore
		ownAsk = null;
		ownNote = '';
	}
	setHTML($('#own-slots'), SLOTS.map( (slot, i)=> {
		let has = player.own[i];
		return '<button class="own-spot own-slot' + (has ? ' filled' : '') + '" data-slot="' + i + '" aria-label="' + slot.name + ': ' + (has ? has.amount + ' ' + has.good : 'empty') + '">' +
			'<span class="own-thing">' + (has ? getSprite(has.good, 'md') + '<b>' + has.amount + '</b>' : '') + '</span>' +
			'<span class="own-name">' + slot.name + '</span>' +
			(slot.only ? weightWords(has ? has.amount : 0, slot.pieces) : weightWords(has ? has.amount * weightOf(has.good) : 0, slotWeight(slot) ) ) + '</button>';
	}).join('') );
	setHTML($('#own-feed').toggleClass('filled', player.feed > 0), '<span class="own-thing">' + (player.feed ? getSprite('wheat', 'md') : '') + '</span><span><span class="own-name">Horse feed:</span> ' + (player.feed ? player.feed + ' wheat' : 'none') + // his name, 'just an idea'
		'<br>' + weightWords(player.feed, player.feedSize() ) + '</span>');
	setHTML($('#own-note'), ownNote ? '<b>' + ownNote + '</b>'
		: moving ? (thing ? 'You picked up the ' + thing.good + ' from ' + spotWords(chosenSpot) + '. Tap where it should go. (WIP)'
			: 'Drag goods between you, your carts and your warehouses, or tap them and then where they should go. As much goes as fits. (WIP)')
		: thing ? 'You picked up the ' + thing.good + '. Tap an empty cart to sell all of it from there, or another place on you. (WIP)'
		: player.own.some(has => has) ? 'To sell something of yours, drag it onto an empty cart, or tap it and then the cart. It takes up the whole cart, and doesn\'t come back to you. (WIP)'
		: 'You have nothing on you. What the people you visit sell you goes here. (WIP)');
	setHTML($('#own-carts'), player.carts.map( (cart, i)=> {
		let name = player.carts.length > 1 ? 'Cart ' + (i + 1) : 'Cart';
		return '<button class="own-spot own-cart' + (goodsAt(player, {cart: i}) ? ' filled' : '') + '" data-cart="' + i + '">' + oneCart(player, i, '', 'character') +
			'<span><span class="own-name">' + name + ':</span> ' + (cart.good && cart.amount > 0 ? Math.floor(cart.amount) + ' ' + cart.good : cart.good ? 'waiting for ' + cart.good : 'empty') +
			'<br>' + weightWords(cart.good ? cart.amount * weightOf(cart.good) : 0, CART_SIZE) + '</span></button>';
	}).join('') );
	drawOwnWarehouses(moving);
	lightUp();
	drawThings();
	drawTrips();
	// all their trading has changed in each town so far (mark.js). Not there until there's something
	let made = villages.map(village => [village.name, meaningInWords(player.impact[village.name], true, shareOfGdp(player, village) )]).filter( ([, words])=> words);
	$('#character-impact-card').toggle(made.length > 0);
	setHTML($('#character-impact'), made.map( ([name, words])=> '<b>' + name + '</b>' + words).join('') );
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
	$('#character-pack .own-spot').each( (i, box)=> {
		let spot = spotOf($(box) );
		$(box).toggleClass('chosen', !!chosenSpot && samePlace(chosenSpot, spot) ).toggleClass('can-go', !!chosenSpot && !whyNotMove(player, chosenSpot, spot) );
	});
}

// their warehouses, under the carts, only while they're where those are (the author, 2026-12-24: "under a submenu too")
let warehousesFolded = false;
function drawOwnWarehouses(here) {
	$('#own-warehouses').toggle(here);
	if(!here) return;
	setHTML($('#warehouse-fold').attr('aria-expanded', !warehousesFolded), '<i class="fas fa-chevron-' + (warehousesFolded ? 'right' : 'down') + '"></i> Your warehouses');
	setHTML($('#own-stores').toggle(!warehousesFolded), holdingIn(player, player.village).warehouses.map( (warehouse, i)=> {
		let amount = warehouse.amount();
		return '<button class="own-spot own-slot' + (amount > 0 ? ' filled' : '') + '" data-warehouse="' + i + '" aria-label="' + warehouse.name() + ': ' + holdsWords(warehouse) + '">' +
			oneWarehouse(warehouse, '', 'store', false) + weightWords(amount ? amount * weightOf(warehouse.good) : 0, WAREHOUSE_SIZE) + '<span class="own-name">' + warehouse.number + '</span></button>'; // the number last, or it reads as how much is in there (the author)
	}).join('') );
}

// Every trip report (the author, 2026-12-24: keep them all), in folds: the last ten, the best and the worst five, and then all of them by year,
// the latest first. A trip can be in more than one. One line each, and a tap opens the whole report (describeTrip in player-ui.js)
function drawTrips() {
	let row = (trip, i)=> {
		let open = openTrips.has(trip), goods = Object.keys(trip.sales);
		return '<button class="read-row trip-row" data-trip="' + i + '" aria-expanded="' + open + '"><i class="fas fa-chevron-' + (open ? 'down' : 'right') + '"></i>' + goods.map(good => getSprite(good, 'xs') ).join('') +
			' <b>' + trip.village.name + '</b> ' + gainOrLoss(tripProfit(trip) ) + '<small>' + capitalize(dateOf(trip.tick) ) + '</small></button>' + (open ? describeTrip(trip) : '');
	};
	let trips = player.trips, byProfit = trips.slice().sort( (a, b)=> tripProfit(b) - tripProfit(a) );
	let fold = (id, name, some)=> {
		let open = !!openFolds.get(id);
		return !some.length ? '' : '<button class="read-row trip-fold" data-fold="' + id + '" aria-expanded="' + open + '"><i class="fas fa-chevron-' + (open ? 'down' : 'right') + '"></i><b>' + name + '</b> ' +
			gainOrLoss(some.reduce( (sum, trip)=> sum + tripProfit(trip), 0) ) + '<small>' + some.length + (some.length == 1 ? ' report' : ' reports') + '</small></button>' +
			(open ? '<div class="trip-folded">' + some.map(trip => row(trip, trips.indexOf(trip) ) ).join('') + '</div>' : '');
	};
	let years = [...new Set(trips.map(trip => yearOf(trip.tick) ) )].sort( (a, b)=> b - a);
	setHTML($('#character-trips'), !trips.length ? '<p class="mb-1">You haven\'t sold anything yet. (WIP)</p>' :
		fold('last', 'Last ' + RECORDS_SHOWN, trips.slice(0, RECORDS_SHOWN) ) +
		(trips.length > 1 ? fold('best', 'Top ' + BEST_TRIPS, byProfit.slice(0, BEST_TRIPS) ) : '') +
		fold('worst', 'Bottom ' + BEST_TRIPS, byProfit.slice(BEST_TRIPS).slice(-BEST_TRIPS).reverse() ) + // none that's among the best
		years.map(year => fold(year, 'Year ' + year, trips.filter(trip => yearOf(trip.tick) == year) ) ).join('') );
}

// from a sale's note: to its report, opened
function showTrip(trip) {
	openTrips.add(trip);
	openFolds.set('last', true); // the latest sale is always there
	$('#character-tab').tab('show');
	drawCharacter();
	setTimeout( ()=> {
		let row = $('#character-trips .trip-row[data-trip="' + player.trips.indexOf(trip) + '"]')[0];
		if(row) row.scrollIntoView({behavior: 'smooth'});
	}, 200);
}
