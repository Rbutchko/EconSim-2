// The Map tab: the villages, the roads between them, and the cart. This is where the player travels.
// It's built once and then only updated, so clicks aren't lost when a tick passes and the cart rolls smoothly.

// Where each place is drawn, in the map's own units (it's 200 wide and 100 high), and its icon from sprites.js.
// All roads take the same time, so they're drawn the same length
const PLACES = {
	'Riverside': {x: 100, y: 72, icon: 'farm'},
	'Woodside':  {x: 67,  y: 15, icon: 'forester'},
	'Red Ridge': {x: 133, y: 15, icon: 'mine'}
};
// Places that aren't villages, for as long as the story needs them. One is on the map once the story opens it (places in
// letters.js), and the cart can stop there, but there's no market. Its moment (road.js) happens on arrival. roads: the villages
// it has roads to. Once the player has been and gone on to somewhere else, it's gone from the map
const SPOTS = {
	'The hideout': {x: 167, y: 70, icon: 'camp', moment: 'hideout', roads: ['Red Ridge', 'Riverside'], art: 'hideout-WIP.svg',
		about: 'An old charcoal burners\' camp in the hills, between Red Ridge and Riverside. Jones says there have been fires there at night. (WIP)'}
};
const spotsOpen = ()=> Object.keys(SPOTS).filter(name => {
	let spot = SPOTS[name];
	return isOpen(player, 'places', name) && (!player.momentsSeen.includes(spot.moment) || player.at == spot || (!!player.destination && player.from == spot) );
});
// where a place is drawn: a village's, or one of those
const mapPoint = (place)=> place.spot ? place : PLACES[place.name];
for(let name in SPOTS) Object.assign(SPOTS[name], {name, spot: true});

const MAP_WIDTH = 200, MAP_HEIGHT = 100;

let chosenPlace; // the village described next to the map

const placeAt = (x, y)=> ({left: x / MAP_WIDTH * 100 + '%', top: y / MAP_HEIGHT * 100 + '%'});

function setupMap() {
	loadAllArt();
	// back from another app or tab: draw everything again, since some of it may have changed or failed to load while it was away
	document.addEventListener('visibilitychange', ()=> { if(!document.hidden && player) drawAll(); });
	let roads = '';
	villages.forEach( (village, i)=> {
		for(let j=0; j<i; j++)
			roads += roadHTML(PLACES[village.name], PLACES[villages[j].name], 'id="road-' + j + '-' + i + '" class="road"');
	});
	for(let name in SPOTS)
		roads += SPOTS[name].roads.map( (village, j)=> roadHTML(SPOTS[name], PLACES[village], 'class="road spot-road-' + Object.keys(SPOTS).indexOf(name) + '"') ).join('');
	$('#map-drawing').html('<svg viewBox="0 0 ' + MAP_WIDTH + ' ' + MAP_HEIGHT + '" aria-hidden="true">' +
		'<path class="river" d="M 0 88 C 40 78, 60 98, 100 91 S 160 82, 200 94"></path>' + roads + '<line id="road-done" pathLength="100"></line></svg>' +
		villages.map( (village, i)=> '<button class="place" id="place-' + i + '">' + getSprite(PLACES[village.name].icon, 'md') + '<i class="fas fa-question unknown-icon"></i><span></span></button>').join('') +
		Object.keys(SPOTS).map( (name, i)=> '<button class="place spot" id="spot-' + i + '">' + getSprite(SPOTS[name].icon, 'md') + '<span>' + name + '</span></button>').join('') +
		'<div id="map-cart" title="Your cart">' + cartIcon() + '</div>');
	villages.forEach( (village, i)=> {
		$('#place-' + i).css(placeAt(PLACES[village.name].x, PLACES[village.name].y) ).click( ()=> {
			if(!isOpen(player, 'villages', village.name) ) return;
			chosenPlace = village; // the market shown stays the one the cart is at
			drawAll();
		});
	});
	Object.keys(SPOTS).forEach( (name, i)=> {
		$('#spot-' + i).css(placeAt(SPOTS[name].x, SPOTS[name].y) ).click( ()=> {
			chosenPlace = SPOTS[name];
			drawAll();
		});
	});
	$('#travel-later-btn').click( ()=> {
		player.leaveAfter = player.leaveAfter == chosenPlace ? null : chosenPlace; // a second click cancels
		drawAll();
	});
	$('#travel-btn').click( ()=> {
		if(!player.travelTo(chosenPlace) ) return;
		resetTradeTable();
		drawAll();
	});
}

const roadHTML = (from, to, attributes)=> '<line ' + attributes + ' x1="' + from.x + '" y1="' + from.y + '" x2="' + to.x + '" y2="' + to.y + '"></line>';

// where the player is, shown above all tabs: the village's name on its picture. On the road there's no picture, only words
function drawStatus() {
	let place = player.village || player.at, art = place && artOf(place), pin = '<i class="fas fa-map-marker-alt"></i> ';
	// behind the page: the place they're in, or on the road the one they left, until they get to the next
	let behind = place || player.from, backdrop = behind && artOf(behind);
	$('#page-art').css('background-image', artImage(backdrop) ).toggleClass('faint', !!behind && !!behind.spot); // the hideout's picture is darker, so it's fainter
	$('body').toggleClass('in-village', !!backdrop); // the chain mail only before there's a picture
	// The picture stays in the top bar on the road too, dimmed: the place they left, with where they're going under it. So nothing
	// around it moves when they set out or arrive, and the status line next to it reads the same in both
	let onRoad = !place && !!backdrop, banner = art || (onRoad ? backdrop : null);
	let going = !onRoad ? '' : player.stuck ? 'Stuck on the road to ' + tripName() : 'To ' + tripName();
	$('#banner-art').toggle(!!banner).toggleClass('on-road', onRoad).css('background-image', artImage(banner) ).html(!banner ? '' : onRoad
		? '<b><i class="fas fa-route"></i> ' + going + '<small class="road-left">' + ticksToGo() + hopesInWords(true) + '</small></b>' // what the cargo should bring there (player-ui.js)
		: '<b>' + pin + place.name + '</b>');
	player.settleCarts();
	setHTML($('#cart-status'),  (banner ? '' : '<b class="mr-3">' + pin + (place ? (player.at ? 'At ' : 'In ') + placeName(place) : player.stuck ? 'Stuck on the road to ' + tripName() : 'On the road to ' + tripName() + ', ' + ticksToGo() ) + '</b>') +
		(place || banner ? '' : hopesInWords() ) +
		'<span class="status-item">' + cartWithGoods(player, '', player.allCarts(), 'bar') + (player.carts.length > 1 ? ' Carts ' : ' Cart ') + Math.ceil(player.load() ) + ' / ' + player.capacity() + '</span>' +
		(player.needsFood() ? '<span class="ml-3 supplies status-item" title="Your own things, in a corner of the cart"><span' + (player.supplies.food == 0 ? ' class="loss"' : '') + '>Food ' + player.supplies.food + ' / ' + SUPPLIES.food.room +
			'</span> &middot; Tools ' + player.supplies.tools + ' / ' + SUPPLIES.tools.room +
			(isOpen(player, 'people', 'The armorer') ? ' &middot; Armor ' + player.supplies.armor + ' / ' + SUPPLIES.armor.room : '') + '</span>' : '') +
		'<span class="ml-3 status-item" title="Your money">' + coins(player.inventory.money, 2, true) + '</span>');
}

// ---- the cart picker ----
// With more than one cart, the carts at "now" on a good's chart (Market tab) open a row of all of them, each with the icon of the
// good it holds (the author, 2026-12-21: "the cart right by the now button"). The ones picked are what the Market's buttons trade
// with, and what new plans on the chart are for. A buy fills the picked carts left to right. A tap picks a cart or puts it back
// (at least one stays picked), except that while one cart is picked that has plans or a trade going on, a tap on another picks
// just that one instead, since that's most likely what's meant (the author, 2026-12-21). "Pick several" makes every tap add or
// take away
let cartMenuOpen = false, pickSeveral = false;
// does this set of carts have plans waiting, or a trade going on?
function cartsBusy(carts) {
	let set = player.planSets[carts.slice().sort( (a, b)=> a - b).join(',')];
	return (set && (Object.keys(set.plans).length > 0 || Object.keys(set.laterPlans).length > 0) )
		|| Object.values(player.orders).some(order => (order.carts || []).some(i => carts.includes(i) ) );
}
function setupCartPicker() {
	// on the press, not the click: the chart is drawn anew every tick, and a redraw between press and release would lose a click
	$('#chart-wrap').on('pointerdown', '.now-carts', (evt)=> {
		evt.preventDefault();
		cartMenuOpen = !cartMenuOpen;
		drawPlans(chosenGood);
	});
	$('#cart-menu').on('pointerdown', '.cart-pick', (evt)=> {
		let i = $(evt.currentTarget).data('cart');
		if(!pickSeveral && player.picked.length == 1 && player.picked[0] != i && cartsBusy(player.picked) ) player.picked = [i]; // switch to that one
		else if(!player.picked.includes(i) ) player.picked = player.picked.concat([i]).sort( (a, b)=> a - b);
		else if(player.picked.length > 1) player.picked = player.picked.filter(other => other != i);
		drawAll();
	});
	$('#cart-menu').on('pointerdown', '.pick-several', ()=> {
		pickSeveral = !pickSeveral;
		drawCartMenu();
	});
	$('#cart-menu').on('pointerdown', '.cart-menu-close', ()=> {
		cartMenuOpen = false;
		drawPlans(chosenGood);
	});
}
// under the carts at "now", inside the chart (drawPlans in market-ui.js)
function drawCartMenu() {
	let menu = $('#cart-menu'), button = $('#chart-plans .now-carts'), open = cartMenuOpen && player.carts.length > 1 && button.length > 0;
	menu.toggle(open);
	if(!open) return;
	let wrap = $('#chart-wrap'), at = button.offset(), from = wrap.offset();
	// its right edge under the button's, since "now" is near the chart's right side
	menu.css({right: Math.max(0, wrap.outerWidth() - (at.left - from.left + button.outerWidth() ) ), top: at.top - from.top + button.outerHeight() + 4});
	setHTML(menu, '<div class="cart-menu-row">' + player.carts.map( (cart, i)=> '<button class="cart-pick' + (player.picked.includes(i) ? ' picked' : '') + '" data-cart="' + i + '" aria-pressed="' + player.picked.includes(i) + '">' +
		oneCart(player, i, '', 'menu') + '<small>Cart ' + (i + 1) + (cart.good ? ': ' + Math.floor(cart.amount) + ' ' + cart.good : ': empty') + '</small></button>').join('') +
		'<button class="cart-menu-close" aria-label="Close"><i class="fas fa-times"></i></button></div>' +
		'<div class="cart-menu-note"><button class="pick-several' + (pickSeveral ? ' on' : '') + '" aria-pressed="' + pickSeveral + '"><i class="far fa-' + (pickSeveral ? 'check-square' : 'square') + '"></i> Pick several</button> ' +
		'Each cart has its own plans, and a buy fills the picked carts left to right.</div>');
}
// which carts the Market's buttons are for, in words: "Trading with cart 2." or "Trading with carts 1 and 2."
function pickedInWords() {
	let names = player.picked.map(i => i + 1);
	return 'Trading with ' + (names.length == 1 ? 'cart ' + names[0] : 'carts ' + names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1]) + '.';
}

// where the cart is headed
const tripName = ()=> placeName(player.destination);

function ticksToGo() {
	let left = player.arrivesAt - ticks;
	return left + (left == 1 ? ' tick' : ' ticks') + ' to go';
}

function drawMap() {
	if(!$('#map').hasClass('active') ) return;
	let here = player.village || player.at;
	let from = mapPoint(here || player.from); // the place they're in, or left last
	let to = mapPoint(player.destination || here);
	let done = here ? 0 : 1 - (player.arrivesAt - ticks) / player.tripTime;
	let cart = {x: from.x + (to.x - from.x) * done, y: from.y + (to.y - from.y) * done};
	// on the road, the cart rolls to where it will be at the next tick over the whole tick, so it never stops; the road behind it too
	let glide = here ? 300 : tickLength();
	$('#map-cart').css(placeAt(cart.x, cart.y) ).css('transition-duration', glide + 'ms, ' + glide + 'ms, 0.6s').toggleClass('resting', !!here);
	$('#road-done').attr({x1: from.x, y1: from.y, x2: to.x, y2: to.y}).css({'stroke-dashoffset': 100 - done*100, 'transition-duration': glide + 'ms'});

	if(player.destination)
		chosenPlace = player.destination;
	else if(!chosenPlace || (chosenPlace.spot && !spotsOpen().includes(chosenPlace.name) ) )
		chosenPlace = here;

	villages.forEach( (village, i)=> {
		let open = isOpen(player, 'villages', village.name);
		$('#place-' + i).toggleClass('locked', !open).toggleClass('unknown', !hasSeen(village) ).toggleClass('chosen', village == chosenPlace).prop('disabled', !open);
		setHTML($('#place-' + i).find('span'), open ? village.name : '?');
		for(let j=0; j<i; j++)
			$('#road-' + j + '-' + i).toggle(open && isOpen(player, 'villages', villages[j].name) );
	});
	Object.keys(SPOTS).forEach( (name, i)=> {
		$('#spot-' + i).toggle(spotsOpen().includes(name) ).toggleClass('chosen', chosenPlace == SPOTS[name]);
		$('.spot-road-' + i).toggle(spotsOpen().includes(name) );
	});
	describePlace(chosenPlace);
}

// the picture from the scene of arriving there. A place the player hasn't seen has none yet
function artOf(village) {
	if(village.spot) // once they've been
		return player.at == village || player.momentsSeen.includes(village.moment) ? byNight(village.art, player.night) : null;
	let scene = SCENES.find(scene => scene.art && (scene.when.arrive || scene.when.leave) == village.name); // Riverside's scene comes on leaving it
	return scene && hasSeen(village) ? byNight(scene.art, player.night) : null; // the night version while it's night (scenes.js)
}
const artImage = (art)=> art ? 'url("' + loadArt(art) + '")' : '';

// The places' pictures are loaded once up front and kept, so arriving somewhere doesn't wait on the network. A phone can lose a
// picture's download while the page is in the background, and the page never asks for it again by itself, so a picture that
// failed is asked for again a few seconds later, with a new address so it isn't the failed answer (the author, 2026-12-21:
// Riverside's picture didn't show after a trip made with the phone on something else)
const ART_RETRY = 3000, ART_TRIES = 20;
const artLoads = {}; // picture -> {url, tries, image, failedAt}: the address to show it from
function loadArt(art) {
	let load = artLoads[art];
	if(load && (!load.failedAt || Date.now() - load.failedAt < ART_RETRY || load.tries >= ART_TRIES) ) return load.url;
	let tries = load ? load.tries + 1 : 0, url = 'img/places/' + art + (tries ? '?try=' + tries : '');
	let image = new Image();
	load = artLoads[art] = {url, tries, image, failedAt: 0};
	image.onerror = ()=> { load.failedAt = Date.now(); setTimeout( ()=> { if(typeof player != 'undefined' && player) drawStatus(); }, ART_RETRY + 50); };
	image.src = url;
	return url;
}
// every place's picture, by day and by night, at the start
function loadAllArt() {
	let arts = SCENES.map(scene => scene.art).concat(Object.values(SPOTS).map(spot => spot.art) ).filter(art => art);
	for(let art of arts.concat(arts.map(art => NIGHT_ART[art]).filter(art => art) ) ) loadArt(art);
}

// behind the description on the map
function drawPlaceArt(village) {
	let art = artOf(village);
	$('#place-detail').toggleClass('has-art', !!art);
	$('#place-art').css('background-image', artImage(art) );
	$('#place-art-note').toggle(!!art && art.includes('WIP') );
}

function describeSpot(spot) {
	drawPlaceArt(spot);
	$('#place-name').html(spot.name);
	$('#place-info').html(spot.about + '<br>' + (player.at == spot ? 'You are here. Click a village to go on.' : 'Roads go there from ' + spot.roads.join(' and ') + '.') );
	drawTravelButton(spot);
}

// to go to the place described, if there's a road from here
function drawTravelButton(place) {
	let here = player.village || player.at;
	setHTML($('#travel-btn').toggle(place != here).prop('disabled', !here || !canGo(player, here, place) ),
		!here ? (player.stuck ? 'Stuck on the road' : 'On your way, ' + ticksToGo() )
			: !canGo(player, here, place) ? 'No road there from ' + placeName(here)
			: (player.busy() ? 'Go now' : 'Travel here') + ' (' + player.timeToTravel() + ' ticks' + (player.slowedBy ? ', slowly: the cart is in a bad way' : player.timeToTravel() > TRAVEL_TIME ? ', slowly: you have no food' : '') + ')');
	// or once the trades going on and planned here are done
	let later = player.village && place != here && canGo(player, here, place) && (player.busy() || player.leaveAfter == place);
	setHTML($('#travel-later-btn').toggle(!!later).toggleClass('btn-warning', player.leaveAfter == place).toggleClass('btn-outline-dark', player.leaveAfter != place),
		player.leaveAfter == place ? 'Leaving once your trades are done. Click to stay' : 'Go once your trades here are done');
}

// what a place is like, the player only knows after going there
const hasSeen = (village)=> player.visited.has(village.name) || seesEverything();

function describePlace(village) {
	if(village.spot)
		return describeSpot(village);
	let here = village == player.village, news = player.news[village.name];
	let current = here || seesEverything();
	let households = current ? village.count('pop') : news && news.households, soldiers = current ? village.menAtArms() : news && news.soldiers;
	let ago = news ? ticks - news.tick : 0;
	drawPlaceArt(village);
	$('#place-name').html(village.name);
	$('#place-info').html(!hasSeen(village) ? 'You\'ve never been here.' : 'Known for its ' + village.knownFor + '<br>' +
		(here ? 'You are here. Click another village to view it.' : news ? 'You left ' + ago + (ago == 1 ? ' tick' : ' ticks') + ' ago.' : '') + '<br>' +
		households + ' households, ' + soldiers + (soldiers == 1 ? ' man' : ' men') + ' at arms' + (current ? '' : ' then') +
		(signOf(player, village) ? '<div class="village-trouble mt-2"><i class="fas fa-exclamation-triangle"></i> ' + signOf(player, village) + '</div>' : '') );
	drawTravelButton(village);
}
