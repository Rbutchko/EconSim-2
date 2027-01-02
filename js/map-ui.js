// The Map tab: the villages, the roads between them, and the cart. This is where the player travels: to a village, or to any
// hexagon they pick (ways.js), also when they're on the road already.
// The painted land under it, how much of it shows and zooming in are in land.js.
// It's built once and then only updated, so clicks aren't lost when a tick passes and the cart rolls smoothly.

// Every place, with where it's drawn, is in PLACES in villages.js. The ones that aren't villages (SPOTS) are on the map once
// the story opens them. One with a moment (road.js) is gone again once the player has been and gone on to somewhere else
const spotsOpen = ()=> SPOTS.filter(spot => spot.hamlet ? isThere(player, spot) : isOpen(player, 'places', spot.name)
	&& (!hasHappened(player, spot.moment) || player.at == spot || (!!player.destination && player.from == spot) ) );

let chosenPlace;  // the place described on the map: a village, one of SPOTS, or just a hexagon (wildPlace in ways.js)
let lastHeaded;   // where they were going when it was last drawn: setting out for somewhere, by themselves or not, shows that place

const placeAt = (point)=> ({left: point.x / MAP_WIDTH * 100 + '%', top: point.y / MAP_HEIGHT * 100 + '%'}); // {x, y}, in the map's units (land.js)

function setupMap() {
	loadAllArt();
	// back from another app or tab: draw everything again, since some of it may have changed or failed to load while it was away
	document.addEventListener('visibilitychange', ()=> { if(!document.hidden && player) drawAll(); });
	let roads = '';
	villages.forEach( (village, i)=> {
		for(let j=0; j<i; j++)
			roads += roadHTML(village, villages[j], 'id="road-' + j + '-' + i + '"');
	});
	SPOTS.forEach( (spot, i)=> {
		roads += roadsTo(spot).map(village => roadHTML(spot, placeCalled(village), 'class="spot-road-' + i + '"') ).join('');
	});
	let svg = (inside)=> '<svg viewBox="0 0 ' + MAP_WIDTH + ' ' + MAP_HEIGHT + '" aria-hidden="true">' + inside + '</svg>';
	// the way the cart has come is on a sheet of its own, since it moves all the time
	$('#map-drawing').html('<div id="map-view"><div id="map-land"><canvas width="' + MAP_WIDTH * PIXELS + '" height="' + MAP_HEIGHT * PIXELS + '"></canvas>' +
		svg(hexagonsHTML() + roads) + svg('<g id="hex-chosen"></g><polyline id="road-ahead"></polyline><polyline id="road-done" pathLength="100"></polyline>') +
		'<div class="land-name">Red Waste</div>' +
		villages.map( (village, i)=> '<button class="place" id="place-' + i + '"><i class="fas fa-question unknown-icon"></i><span></span></button>').join('') +
		SPOTS.map( (spot, i)=> '<button class="place spot' + (spot.hamlet ? ' hamlet' : '') + '" id="spot-' + i + '">' + getSprite(spot.icon, 'sm') + '<span>' + spot.name + '</span></button>').join('') +
		'<div id="map-parties"></div><div id="map-cart" title="Your cart">' + cartIcon() + '</div></div></div>' +
		'<div id="map-zoom"><button id="zoom-in" aria-label="Zoom in"><i class="fas fa-plus"></i></button><button id="zoom-out" aria-label="Zoom out"><i class="fas fa-minus"></i></button></div>');
	setupLand();
	setupZoom();
	setupFullScreen();
	// anywhere on the map that isn't a place's own button: the hexagon there
	$('#map-land').click( (evt)=> {
		if($(evt.target).closest('.place, .party').length) return;
		let box = mapLand().getBoundingClientRect(), hexagon = hexNear({x: (evt.clientX - box.left) / box.width * MAP_WIDTH, y: (evt.clientY - box.top) / box.height * MAP_HEIGHT});
		if(!hexagon) return;
		chosenPlace = placeOn(player, hexagon);
		drawAll();
	});
	$('#map-parties').on('click', '.party', function() { // a second tap puts their words away again
		let id = Number(this.dataset.party);
		chosenParty = chosenParty == id ? null : id;
		drawParties();
	});
	villages.forEach( (village, i)=> {
		$('#place-' + i).css(placeAt(onMap(village) ) ).click( ()=> {
			if(!isOpen(player, 'villages', village.name) ) return;
			chosenPlace = village; // the market shown stays the one the cart is at
			drawAll();
		});
	});
	SPOTS.forEach( (spot, i)=> {
		$('#spot-' + i).css(placeAt(spot) ).click( ()=> {
			chosenPlace = spot;
			drawAll();
		});
	});
	$('#travel-later-btn').click( ()=> {
		player.leaveAfter = player.leaveAfter == chosenPlace ? null : chosenPlace; // a second click cancels
		drawAll();
	});
	$('#travel-btn').click( ()=> {
		let onRoad = !!player.destination;
		if(!player.travelTo(chosenPlace) ) return;
		if(!onRoad) resetTradeTable();
		drawAll();
	});
}

// The map fills the whole screen (the author, 2027-01-01: "fullscreening the map rather than having it be a window on the map tab"). It's still the Map tab:
// while that's open the top bar floats over it with only what's needed there, all of it in styles.css under html.map-open. Closing it goes back to the tab
// they came from. So does a phone's back button, which would leave the game otherwise, so an open map is a step in the browser's history
let tabBefore = '#market-tab';
function setupFullScreen() {
	let isOpenNow = ()=> $('#map-tab').hasClass('active'), inHistory = ()=> !!(history.state && history.state.map);
	let close = ()=> $(tabBefore).tab('show');
	if(inHistory() ) history.replaceState(null, ''); // the page was loaded again while the map was open
	$('a[data-toggle="tab"]').on('shown.bs.tab', (evt)=> {
		$('html').toggleClass('map-open', isOpenNow() );
		if(isOpenNow() && evt.relatedTarget) tabBefore = '#' + evt.relatedTarget.id;
		if(isOpenNow() && !inHistory() ) history.pushState({map: true}, '');
		if(!isOpenNow() && inHistory() ) history.back();
	});
	window.addEventListener('popstate', ()=> {
		if(inHistory() && !isOpenNow() ) $('#map-tab').tab('show');
		if(!inHistory() && isOpenNow() ) close();
	});
	$('#map-close').click(close);
	$('#place-fold').click( ()=> $('#place-detail').toggleClass('folded') ); // only its name and the button to go there, to see more of the map
}

// a road they know of: the hexagons it goes through, which show when zoomed in, and a dashed line until they've taken it and see the road itself
const roadHTML = (from, to, attributes)=> '<g ' + attributes + '><g class="way">' + hexagonsBetween(from.name, to.name).slice(1, -1).map(hexAt).map(hexagonHTML).join('') + '</g>' +
	'<polyline class="road" points="' + pointsOf(lineThrough(hexagonsBetween(from.name, to.name).map(hexAt) ) ) + '"></polyline></g>';
// have they been all the way along it?
const hasTaken = (one, other)=> hexagonsBetween(one.name, other.name).every( (hexagon, i, way)=> i == 0 || player.stepsTaken.has(stepKey(way[i-1], hexagon) ) );
// the names of the villages with a road to this place
const roadsTo = (spot)=> villages.map(village => village.name).filter(name => hexagonsBetween(spot.name, name).length);

// where the player is, shown above all tabs: the village's name on its picture. On the road there's no picture, only words
function drawStatus() {
	let place = player.village || player.at, pin = '<i class="fas fa-map-marker-alt"></i> ', onRoad = !place;
	// behind the page, the place they're in, or on the road the land they're going through (LANDS in ways.js). A place's own hexagon
	// shows the place, so they leave town through the town
	let around = place || placeOn(player, player.hexNow() ), art = artOf(around) || artOf(wildPlace(player.hexNow() ) );
	$('#page-art').css('background-image', artImage(art) ).toggleClass('faint', !!around.spot || (!!around.wild && !!landAt(around.hexagon).faint) ); // the hideout's picture is darker, so it's fainter
	$('body').toggleClass('in-village', !!art); // the chain mail only before there's a picture
	// The same picture is in the top bar, on the road dimmed, with where they're going on it. So nothing around it moves when they set out
	// or arrive, and the status line next to it reads the same in both
	let going = !onRoad ? '' : player.stuck ? 'Stuck on the road to ' + tripName() : 'To ' + tripName();
	$('#banner-art').toggle(!!art).toggleClass('on-road', onRoad).css('background-image', artImage(art) ).html(!art ? '' : onRoad
		? '<b><i class="fas fa-route"></i> ' + going + '<small class="road-left">' + ticksToGo() + hopesInWords(true) + '</small></b>' // what the cargo should bring there (player-ui.js)
		: '<b>' + pin + place.name + '</b>');
	player.settleCarts();
	setHTML($('#cart-status'),  (art ? '' : '<b class="mr-3">' + pin + (place ? (place.spot ? 'At ' : 'In ') + placeName(place) : player.stuck ? 'Stuck on the road to ' + tripName() : 'On the road to ' + tripName() + ', ' + ticksToGo() ) + '</b>') +
		(place || art ? '' : hopesInWords() ) +
		'<span class="status-item">' + cartWithGoods(player, '', player.allCarts(), 'bar') + (player.carts.length > 1 ? ' Carts ' : ' Cart ') + Math.ceil(player.load() ) + ' / ' + player.capacity() + '</span>' +
		foodInWords() +
		'<span class="ml-3 status-item" title="Your money">' + coins(player.inventory.money, 2, true) + '</span>' +
		(player.debt ? '<span class="ml-3 status-item" title="What you owe the bank in Riverside. Visit it there to pay it back (WIP)">Loan ' + coins(player.debt.owed, 1) + '</span>' : '') );
}

// The trip their food and feed are measured against: the one they're on, the one picked on the map while that's open, or the one
// they'll leave on once their trades are done. None if they aren't going anywhere
function tripAhead() {
	let here = player.village || player.at, picked = $('#map').hasClass('active') ? chosenPlace : null;
	return player.destination || [picked, player.leaveAfter].find(place => place && place != here && canGo(player, place) ) || null;
}
const SUPPLY_NAMES = {food: {name: 'Food', icon: 'bread'}, feed: {name: 'Feed', icon: 'wheat'}};
const LEVEL_CLASS = {short: ' loss', low: ' running-low', '': ''}; // red, and flashing dully (the author, 2026-12-27)

// in the top bar, what they and the horses have to eat on the road (the author, 2026-12-24), from when they can have any on them. Red when
// it isn't enough for the trip, and flashing when it's running low (suppliesFor in player.js). The rest of what they have on them is on the Character tab
function foodInWords() {
	if(!isOpen(player, 'tabs', 'character') ) return '';
	let supplies = player.suppliesFor(tripAhead() );
	let left = (kind, about)=> '<span class="ml-3 status-item' + LEVEL_CLASS[supplies[kind].level] + '" title="' + about + levelInWords(supplies[kind]) + '">' +
		getSprite(SUPPLY_NAMES[kind].icon, 'xs') + ' ' + SUPPLY_NAMES[kind].name + ' ' + supplies[kind].have + '</span>';
	return left('food', 'The bread you have on you. You eat one every ' + BREAD_EVERY + ' ticks on the road') +
		left('feed', 'Wheat for the horses. Each cart\'s horse eats one every ' + FEED_EVERY + ' ticks on the road');
}
const levelInWords = ({have, need, level})=> level == 'short' ? (have < need ? '. Not enough: the road takes ' + need : '. You have none') : level == 'low' ? '. Running low' : '';

// the same over the map, next to what the trip takes
function drawMapNeeds() {
	let place = tripAhead(), supplies = player.suppliesFor(place), needs = $('#map-needs').toggle(player.needsFood() );
	setHTML(needs, ['food', 'feed'].map(kind => '<span class="status-item' + LEVEL_CLASS[supplies[kind].level] + '">' + getSprite(SUPPLY_NAMES[kind].icon, 'xs') + ' ' +
		SUPPLY_NAMES[kind].name + ' ' + supplies[kind].have + (place ? ' / ' + supplies[kind].need : '') + '</span>').join('') +
		(place ? '<small>' + (player.destination ? 'for the rest of the road to ' : 'for the road to ') + placeName(place) + ' (WIP)</small>' : '') );
}

// everything that flashes keeps the same time, though it's drawn anew now and then: without this, each drawing would start its flash over
function flashTogether() {
	if(!document.getAnimations) return;
	for(let animation of document.getAnimations() )
		if(animation.animationName == 'running-low') animation.startTime = 0;
}

// ---- the cart picker ----
// With more than one cart, the carts at "now" on a good's chart (Market tab) open a row of all of them, each with the icon of the
// good it holds (the author, 2026-12-21: "the cart right by the now button"). The ones picked are what the Market's buttons trade
// with, and what new plans on the chart are for. A buy fills the picked carts left to right. A tap picks a cart or puts it back
// (at least one stays picked). A cart with plans of its own, or a trade going on, is on its own schedule, so it doesn't join
// others: a tap on it, or on another cart while it's picked, picks just the one tapped (the author, 2026-12-21). Those carts wear
// a little clock (oneCart in display.js)
// Their warehouses here are in the same menu, and can be picked instead of the carts (holdings-ui.js)
let cartMenuOpen = false;
const canPickCarts = ()=> player.carts.length > 1 || warehousesHere().length > 0;
function setupCartPicker() {
	// on the press, not the click: the chart is drawn anew every tick, and a redraw between press and release would lose a click
	$('#chart-wrap').on('pointerdown', '.now-carts', (evt)=> {
		evt.preventDefault();
		cartMenuOpen = !cartMenuOpen;
		drawPlans(chosenGood);
	});
	$('#cart-menu').on('pointerdown', '.cart-pick', (evt)=> {
		let i = $(evt.currentTarget).data('cart');
		if(warehousesHere().length && (i === undefined || player.carts.length == 1) ) cartMenuOpen = false; // there's no more to pick, and it covers the chart
		if(i === undefined) return pickWarehouse($(evt.currentTarget).data('warehouse') );
		if(warehouseHere() ) { // back to the carts: just the one tapped
			pickedWarehouse = null;
			player.picked = [i];
		}
		else if(!player.picked.includes(i) && (player.cartBusy(i) || player.picked.some(other => player.cartBusy(other) ) ) )
			player.picked = [i]; // a switch, not a group: one of them has its own plans
		else if(!player.picked.includes(i) ) player.picked = player.picked.concat([i]).sort( (a, b)=> a - b);
		else if(player.picked.length > 1) player.picked = player.picked.filter(other => other != i);
		drawAll();
	});
	$('#cart-menu').on('pointerdown', '.cart-menu-close', ()=> {
		cartMenuOpen = false;
		drawPlans(chosenGood);
	});
}
// under the carts at "now", inside the chart (drawPlans in market-ui.js)
function drawCartMenu() {
	let menu = $('#cart-menu'), button = $('#chart-plans .now-carts'), open = cartMenuOpen && canPickCarts() && button.length > 0, isPicked = (i)=> !warehouseHere() && player.picked.includes(i);
	menu.toggle(open);
	if(!open) return;
	let wrap = $('#chart-wrap'), at = button.offset(), from = wrap.offset();
	// its right edge under the button's, since "now" is near the chart's right side
	menu.css({right: Math.max(0, wrap.outerWidth() - (at.left - from.left + button.outerWidth() ) ), top: at.top - from.top + button.outerHeight() + 4});
	setHTML(menu, '<div class="cart-menu-row">' + player.carts.map( (cart, i)=> '<button class="cart-pick' + (isPicked(i) ? ' picked' : '') + '" data-cart="' + i + '" aria-pressed="' + isPicked(i) + '">' +
		oneCart(player, i, '', 'menu') + '<small>Cart ' + (i + 1) + (cart.good ? ': ' + Math.floor(cart.amount) + ' ' + cart.good : ': empty') + '</small></button>').join('') +
		'<button class="cart-menu-close" aria-label="Close"><i class="fas fa-times"></i></button></div>' + warehousePicks() +
		'<div class="cart-menu-note">' + (player.carts.length > 1 ? 'Tap carts to pick them. A cart with <i class="fas fa-clock"></i> has its own plans, so it\'s picked on its own.' : '') +
			(warehousesHere().length ? ' A warehouse is picked on its own too, and trades with the holding\'s money. (WIP)' : '') + '</div>');
}
// which carts the Market's buttons are for, in words: "Trading with cart 2." or "Trading with carts 1 and 2."
function pickedInWords() {
	if(warehouseHere() ) return 'Trading for ' + warehouseHere().name().toLowerCase() + '.';
	let names = player.picked.map(i => i + 1);
	return 'Trading with ' + (names.length == 1 ? 'cart ' + names[0] : 'carts ' + names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1]) + '.';
}

// where the cart is headed
const tripName = ()=> placeName(player.destination);

function ticksToGo() {
	let left = player.arrivesAt - ticks;
	return left + (left == 1 ? ' tick' : ' ticks') + ' to go';
}

// ---- other people on the road ----
// The parties (parties.js) the player can see, each with a ring in its town's color, like on the charts. They roll on over the whole tick, as the cart does.
// A tap says who they are. (WIP, claude's words)
let chosenParty = null; // the id of the one that's told about
const cartsInWords = (goods)=> Object.keys(goods).map(good => Math.round(goods[good] * weightOf(good) / CART_SIZE) + ' carts of ' + good).join(' and ');
const menInWords = (men)=> men ? ' with ' + men + (men == 1 ? ' man' : ' men') + ' at arms' : '';
const factionColor = (name)=> name == BANDITS ? '#222' : VILLAGE_COLORS[villages.findIndex(village => village.name == name)];
const PARTY_LOOKS = {
	hunters: {icon: 'hunter', words: (party)=> 'Hunters from ' + party.faction + (party.isGoingHome() ? ', on their way home with meat and skins' : party.trip ? ', on their way to hunt' : ', hunting here') + ' (WIP)'},
	noble: {icon: 'rider', words: (party)=> 'A noble of ' + party.faction + menInWords(party.men() ) + (party.place ? (party.isGoingHome() ? ', on their way home from a patrol' : party.trip ? (party.place.road ? ', on patrol along ' : ', on patrol to ') + placeName(party.place) : ', on patrol here') : party.load ? ', on their way home with ' + cartsInWords(party.load) : party.trip ? ', on their way to collect what\'s owed' : ', collecting what\'s owed here') + ' (WIP)'},
	bandits: {icon: 'bandit', words: (party)=> party.men() + ' bandits' + (party.running ? ', running from someone stronger' : party.isGoingHome() ? ', on their way back with ' + (party.load ? 'what they took' : 'nothing') : party.trip ? ', looking for someone to rob' : party.target.hamlet ? ', robbing the people here' : ', lying in wait') + ' (WIP)'},
	army: {icon: 'rider', words: (party)=> 'The army of ' + party.faction + menInWords(party.men() ) + (party.isBeaten ? ', on their way home after losing a battle' : party.isGoingHome() ? ', on their way home' : party.trip ? (party.isGuarding() ? ', on their way to defend ' : ', on their way to take ') + hamletName(party.hamlet) : party.isGuarding() ? ', guarding the people here' : ', taking ' + hamletName(party.hamlet) ) + ' (WIP)'}
};
// by its name once you know it's there
const hamletName = ({place})=> spotsOpen().includes(place) ? placeName(place) : 'a hamlet';
// who a town is at war with, and over what. Everyone in the valley hears of it
function warInWords(name) {
	let war = wars.find(({sides})=> sides.includes(name) );
	return war ? 'At war with ' + war.sides.find(side => side != name) + ' over ' + hamletName(war.hamlet) + '. ' : '';
}
// while they chase or fight, that's all there is to say
function partyInWords(party) {
	let other = party.fight ? party.fight.against(party) : party.chasing && party.chasing.who;
	let who = ({kind, faction}, start)=> kind == 'bandits' ? (start ? party.men() + ' bandits' : 'bandits')
		: kind == 'hunters' ? (start ? 'H' : 'h') + 'unters from ' + faction : kind == 'army' ? (start ? 'T' : 't') + 'he army of ' + faction + (start ? menInWords(party.men() ) : '') : (start ? 'A' : 'a') + ' noble of ' + faction + (start ? menInWords(party.men() ) : '');
	return other ? who(party, true) + (party.fight ? ', fighting ' : ', after ') + who(other) + ' (WIP)' : party.search ? who(party, true) + ', looking for tracks (WIP)' : PARTY_LOOKS[party.kind].words(party);
}
// words near the side of the map move over, so they can all be read
function keepInView(words) {
	let {left, right} = words.css('margin-left', 0)[0].getBoundingClientRect(), view = mapView().getBoundingClientRect();
	words.css('margin-left', Math.max(0, view.left + 4 - left) || Math.min(0, view.right - 4 - right) );
}
const partyPoint = (party)=> party.trip ? pointAlong(tripLine(party.trip), alongTrip(party.trip, party.roadDone() ) ) : hexAt(party.hexagon);
function drawParties() {
	let seen = parties.filter(party => seesEverything() || seesParty(player, party) ), box = $('#map-parties');
	box.children().each( (i, mark)=> { if(!seen.some(party => party.id == mark.dataset.party) ) mark.remove(); });
	for(let party of seen) {
		let mark = box.children('[data-party="' + party.id + '"]'), {icon} = PARTY_LOOKS[party.kind], words = partyInWords(party), told = chosenParty == party.id;
		if(!mark.length) mark = $('<button class="party" data-party="' + party.id + '">' + getSprite(icon, 'sm') + getSprite('fight', 'sm') + '<span></span></button>')
			.css('border-color', factionColor(party.faction) ).appendTo(box);
		mark.css(placeAt(partyPoint(party) ) ).css('transition-duration', tickLength() + 'ms').attr('aria-label', words).toggleClass('told', told).toggleClass('fighting', !!party.fight);
		setHTML(mark.children('span'), told ? words : '');
		if(told) keepInView(mark.children('span') );
	}
}

const AT_TOP = 150; // so close to the top of the map, in its own units, the cart stands beside a town instead of above it
function drawMap() {
	if(!$('#map').hasClass('active') ) return;
	let here = player.village || player.at;
	let cart = cartPoint(), line = here ? [cart, cart] : tripLine(player.trip), done = here ? 0 : lengthAlong(line, alongTrip(player.trip, player.roadDone() ) );
	drawLand();
	followCart(cart);
	// on the road, the cart rolls to where it will be at the next tick over the whole tick, so it never stops; the road behind it too
	let glide = here ? 300 : tickLength();
	$('#map-cart').css(placeAt(cart) ).css('transition-duration', glide + 'ms, ' + glide + 'ms, 0.6s').toggleClass('resting', !!here && !here.wild).toggleClass('at-top', cart.y < AT_TOP); // next to a town, not on top of it
	$('#road-done').attr('points', pointsOf(line) ).css({'stroke-dashoffset': 100 - done*100, 'transition-duration': glide + 'ms'});

	if(player.destination && player.destination != lastHeaded)
		chosenPlace = player.destination;
	else if(!chosenPlace || !isThere(player, chosenPlace) && !(chosenPlace.spot && spotsOpen().includes(chosenPlace) ) )
		chosenPlace = here || player.destination;
	lastHeaded = player.destination;

	// the hexagon that's picked, and the way there
	setHTML($('#hex-chosen'), chosenPlace.wild ? hexagonHTML(hexAt(chosenPlace.hexagon) ) : '');
	let way = chosenPlace != here && chosenPlace != player.destination && canGo(player, chosenPlace) ? player.wayTo(chosenPlace) : null;
	$('#road-ahead').attr('points', pointsOf(way && way.steps.length ? lineThrough([cart].concat(way.steps.map(step => hexAt(step.to) ) ) ) : player.trip && chosenPlace == player.destination ? line : []) );

	villages.forEach( (village, i)=> {
		let open = isOpen(player, 'villages', village.name);
		$('#place-' + i).toggle(open).toggleClass('unknown', !hasSeen(village) ).toggleClass('chosen', village == chosenPlace);
		setHTML($('#place-' + i).find('span'), village.name);
		for(let j=0; j<i; j++)
			$('#road-' + j + '-' + i).toggle(open && isOpen(player, 'villages', villages[j].name) ).toggleClass('taken', hasTaken(village, villages[j]) || seesEverything() );
	});
	SPOTS.forEach( (spot, i)=> {
		$('#spot-' + i).toggle(spotsOpen().includes(spot) ).toggleClass('chosen', chosenPlace == spot).toggleClass('found', !spot.hamlet && (player.at == spot || hasHappened(player, spot.moment) || seesEverything() ) ); // no hamlet is painted yet, so it keeps its icon
		let hamlet = hamlets.find(hamlet => hamlet.place == spot);
		if(hamlet) $('#spot-' + i).children('img').css('border-color', factionColor(hamlet.owner) ); // whoever owns it now (the author, 2027-01-01)
		$('.spot-road-' + i).toggle(spotsOpen().includes(spot) );
	});
	drawParties();
	drawMapNeeds();
	describePlace(chosenPlace);
}

// its picture, the night version while it's night (scenes.js). A place the player hasn't seen has none yet
function artOf(place) {
	if(place.wild) {
		let land = knownLand(player, place.hexagon);
		if(!land.ticks) return null;
		let {art, nightArt} = isOnRoad(player, place.hexagon) ? land : land.offRoad;
		return player.night ? nightArt : art;
	}
	let seen = place.spot ? player.at == place || hasHappened(player, place.moment) : hasSeen(place);
	return seen ? byNight(placeCalled(place.name).art, player.night) : null;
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
// every place's picture, by day and by night, and those of the land between them, at the start
function loadAllArt() {
	for(let place of PLACES.concat(Object.values(LANDS), Object.values(LANDS).map(land => land.offRoad || {}) ) )
		for(let art of [place.art, place.nightArt]) if(art) loadArt(art);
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
	$('#place-info').html(spot.about + '<br>' + (player.at == spot ? 'You are here. Click where to go on the map.' : roadsTo(spot).length ? 'Roads go there from ' + roadsTo(spot).join(' and ') + '.' : '') + (spot.hamlet ? hamletInWords(spot) : '') + roadInWords(spot) );
	drawTravelButton(spot);
}

// who collects there, and while they're there, what's waiting to be collected. (WIP, claude's words)
function hamletInWords(spot) {
	let hamlet = hamlets.find(hamlet => hamlet.place == spot), store = hamlet && hamlet.store();
	return !hamlet ? '' : '<br>The nobles of ' + hamlet.owner + ' collect here.' + (hamlet.taken ? ' They took it from ' + hamlet.taken.from + ' in year ' + yearOf(hamlet.taken.at) + '.' : '') + (wars.some(war => war.hamlet == hamlet) ? ' ' + listed(wars.find(war => war.hamlet == hamlet).sides) + ' are at war over it.' : '') + (player.at == spot || seesEverything() ? (hamlet.isHalfFull() ? ' There\'s ' + cartsInWords(store) + ' waiting for them.' : hamlet.robbed == hamlet.emptied ? ' Bandits took everything ' + (ticks - hamlet.robbed) + ' ticks ago.' : ' They were here not long ago.') : '') + ' (WIP)';
}

// just a hexagon: what's there, and how a cart gets through it
function describeWild(place) {
	drawPlaceArt(place);
	let land = knownLand(player, place.hexagon), onRoad = isOnRoad(player, place.hexagon);
	$('#place-name').html(land.name);
	$('#place-info').html( (player.at == place ? 'You are here. Click where to go on the map.' : land.blocked || (onRoad ? 'A road goes through here. (WIP)'
		: 'Off the road, a hexagon takes ' + land.ticks + ' ticks here, instead of ' + ROAD_TICKS + '. (WIP)') ) + roadInWords(place) );
	drawTravelButton(place);
}

// what the road there eats, before they set out
function roadInWords(place) {
	if(!canGo(player, place) || !player.needsFood() ) return '';
	let road = player.roadNeeds(place);
	return '<br>The road there takes ' + road.bread + ' food and ' + road.feed + ' feed. (WIP)';
}
// why a trip takes longer than the road is long
function slowInWords(place) {
	let road = player.roadNeeds(place), short = [road.noBread && 'food', road.noFeed && 'feed for the horses'].filter(what => what);
	return player.slowedBy ? ', slowly: the cart is in a bad way' : short.length ? ', slowly: not enough ' + short.join(' or ') : '';
}

// to go to the place described, if there's a way from here
function drawTravelButton(place) {
	let here = player.village || player.at, can = canGo(player, place), blocked = place.wild && !knownLand(player, place.hexagon).ticks;
	setHTML($('#travel-btn').toggle(place != here && !blocked).prop('disabled', !can),
		!here && player.stuck ? 'Stuck on the road'
			: place == player.destination ? 'On your way, ' + ticksToGo()
			: !can ? 'You know no way there (WIP)'
			: (!here ? (place == player.from ? 'Turn back' : 'Go here instead') : player.busy() ? 'Go now' : 'Travel here') + ' (' + player.timeToTravel(place) + ' ticks' + slowInWords(place) + ')');
	// or once the trades going on and planned here are done
	let later = player.village && place != here && can && (player.busy() || player.leaveAfter == place);
	setHTML($('#travel-later-btn').toggle(!!later).toggleClass('btn-warning', player.leaveAfter == place).toggleClass('btn-outline-dark', player.leaveAfter != place),
		player.leaveAfter == place ? 'Leaving once your trades are done. Click to stay' : 'Go once your trades here are done');
}

// what a place is like, the player only knows after going there
const hasSeen = (village)=> player.visited.has(village.name) || seesEverything();

function describePlace(village) {
	if(village.spot)
		return describeSpot(village);
	if(village.wild)
		return describeWild(village);
	let here = village == player.village, news = player.news[village.name];
	let current = here || seesEverything();
	let households = current ? village.count('pop') : news && news.households, soldiers = current ? village.menAtArms() : news && news.soldiers;
	let ago = news ? ticks - news.tick : 0;
	drawPlaceArt(village);
	$('#place-name').html(village.name);
	$('#place-info').html(!hasSeen(village) ? 'You\'ve never been here.' + roadInWords(village) : 'Known for its ' + village.knownFor + '<br>' +
		[here ? 'You are here. Click where to go on the map.' : news ? 'You left ' + ago + (ago == 1 ? ' tick' : ' ticks') + ' ago.' : '', roadInWords(village).replace('<br>', '')].filter(line => line).map(line => line + '<br>').join('') +
		households + ' households, ' + soldiers + (soldiers == 1 ? ' man' : ' men') + ' at arms' + (current ? '' : ' then') +
		(warInWords(village.name) ? '<br>' + warInWords(village.name) + '(WIP)' : '') +
		(signOf(player, village) ? '<div class="village-trouble mt-2"><i class="fas fa-exclamation-triangle"></i> ' + signOf(player, village) + '</div>' : '') );
	drawTravelButton(village);
}
