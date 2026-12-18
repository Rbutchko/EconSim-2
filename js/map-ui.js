// The Map tab: the villages, the roads between them, and the cart. This is where the player travels.
// It's built once and then only updated, so clicks aren't lost when a tick passes and the cart rolls smoothly.

// Where each place is drawn, in the map's own units (it's 200 wide and 100 high), and its icon from sprites.js.
// All roads take the same time, so they're drawn the same length
const PLACES = {
	'Riverside': {x: 100, y: 72, icon: 'farm'},
	'Woodside':  {x: 67,  y: 15, icon: 'forester'},
	'Red Ridge': {x: 133, y: 15, icon: 'mine'}
};
const MAP_WIDTH = 200, MAP_HEIGHT = 100;

let chosenPlace; // the village described next to the map

const placeAt = (x, y)=> ({left: x / MAP_WIDTH * 100 + '%', top: y / MAP_HEIGHT * 100 + '%'});

function setupMap() {
	let roads = '';
	villages.forEach( (village, i)=> {
		for(let j=0; j<i; j++)
			roads += roadHTML(PLACES[village.name], PLACES[villages[j].name], 'id="road-' + j + '-' + i + '" class="road"');
	});
	$('#map-drawing').html('<svg viewBox="0 0 ' + MAP_WIDTH + ' ' + MAP_HEIGHT + '" aria-hidden="true">' +
		'<path class="river" d="M 0 88 C 40 78, 60 98, 100 91 S 160 82, 200 94"></path>' + roads + '<line id="road-done" pathLength="100"></line></svg>' +
		villages.map( (village, i)=> '<button class="place" id="place-' + i + '">' + getSprite(PLACES[village.name].icon, 'md') + '<i class="fas fa-question unknown-icon"></i><span></span></button>').join('') +
		'<div id="map-cart" title="Your cart"><i class="fas fa-shopping-cart"></i></div>');
	villages.forEach( (village, i)=> {
		$('#place-' + i).css(placeAt(PLACES[village.name].x, PLACES[village.name].y) ).click( ()=> {
			if(!isOpen(player, 'villages', village.name) ) return;
			chosenPlace = village;
			if(seesEverything() )
				viewed = village;
			drawAll();
		});
	});
	$('#travel-btn').click( ()=> {
		if(!player.travelTo(chosenPlace) ) return;
		resetTradeTable();
		scheduleTick(); // the road goes by faster
		drawAll();
	});
}

const roadHTML = (from, to, attributes)=> '<line ' + attributes + ' x1="' + from.x + '" y1="' + from.y + '" x2="' + to.x + '" y2="' + to.y + '"></line>';

// where the player is, shown above all tabs: the village's name on its picture. On the road there's no picture, only words
function drawStatus() {
	let art = player.village && artOf(player.village), pin = '<i class="fas fa-map-marker-alt"></i> ';
	$('#page-art').css('background-image', artImage(art) );
	$('body').toggleClass('in-village', !!art); // on the road, the chain mail shows again
	$('#banner-art').toggle(!!art).css('background-image', artImage(art) ).html(art ? '<b>' + pin + player.village.name + '</b>' : '');
	$('#cart-status').html( (art ? '' : '<b class="mr-3">' + pin + (player.village ? 'In ' + player.village.name : player.stuck ? 'Stuck on the road to ' + player.destination.name : 'On the road to ' + player.destination.name + ', ' + ticksToGo() ) + '</b>') +
		'<span><i class="fas fa-shopping-cart"></i> Cart ' + Math.ceil(player.load() ) + ' / ' + CART_SIZE + '</span>' +
		(player.needsFood() ? '<span class="ml-3 supplies" title="Your own things, in a corner of the cart"><span' + (player.supplies.food == 0 ? ' class="loss"' : '') + '>Food ' + player.supplies.food + ' / ' + SUPPLIES.food.room +
			'</span> &middot; Tools ' + player.supplies.tools + ' / ' + SUPPLIES.tools.room + '</span>' : '') +
		'<span class="ml-3">' + getSprite('money', 'xs') + ' ' + Math.floor(player.inventory.money) + '</span>');
}

function ticksToGo() {
	let left = player.arrivesAt - ticks;
	return left + (left == 1 ? ' tick' : ' ticks') + ' to go';
}

function drawMap() {
	if(!$('#map').hasClass('active') ) return;
	let from = PLACES[player.visit.village.name]; // the place they're in, or left last
	let to = PLACES[(player.destination || player.visit.village).name];
	let done = player.village ? 0 : 1 - (player.arrivesAt - ticks) / player.tripTime;
	let cart = {x: from.x + (to.x - from.x) * done, y: from.y + (to.y - from.y) * done};
	$('#map-cart').css(placeAt(cart.x, cart.y) ).toggleClass('resting', player.village !== null);
	$('#road-done').attr({x1: from.x, y1: from.y, x2: to.x, y2: to.y}).css('stroke-dashoffset', 100 - done*100); // rolls along with the cart

	if(player.destination)
		chosenPlace = player.destination;
	else if(!chosenPlace)
		chosenPlace = player.village;

	villages.forEach( (village, i)=> {
		let open = isOpen(player, 'villages', village.name);
		$('#place-' + i).toggleClass('locked', !open).toggleClass('unknown', !hasSeen(village) ).toggleClass('chosen', village == chosenPlace).prop('disabled', !open)
			.find('span').html(open ? village.name : '?');
		for(let j=0; j<i; j++)
			$('#road-' + j + '-' + i).toggle(open && isOpen(player, 'villages', villages[j].name) );
	});
	describePlace(chosenPlace);
}

// the picture from the scene of arriving there. A place the player hasn't seen has none yet
function artOf(village) {
	let scene = SCENES.find(scene => scene.art && scene.when.arrive == village.name);
	return scene && hasSeen(village) ? scene.art : null;
}
const artImage = (art)=> art ? 'url("img/places/' + art + '")' : '';

// behind the description on the map
function drawPlaceArt(village) {
	let art = artOf(village);
	$('#place-detail').toggleClass('has-art', !!art);
	$('#place-art').css('background-image', artImage(art) );
	$('#place-art-note').toggle(!!art && art.includes('WIP') );
}

// what a place is like, the player only knows after going there
const hasSeen = (village)=> player.visited.has(village.name) || seesEverything();

function describePlace(village) {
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
	$('#travel-btn').toggle(!here).prop('disabled', player.village === null)
		.html(player.village ? 'Travel here (' + player.timeToTravel() + ' ticks' + (player.timeToTravel() > TRAVEL_TIME ? ', slowly: you have no food' : '') + ')' : player.stuck ? 'Stuck on the road' : 'On your way, ' + ticksToGo() );
}
