// The painted land under the Map tab: the lines of the roads on it, how much of it the player has uncovered, and zooming in on it.
// What the land is, hexagon by hexagon, is in ways.js, where the villages are in PLACES in villages.js, and the Map tab itself is map-ui.js.
//
// There are two pictures, the same tree for tree. In valley-covered.webp only what anyone can see from Riverside is there: the
// river and the one that joins it, the mountains, the forest, the red waste and its rock. In valley.webp is everything. The map
// starts as the first one, and the second shows through it along the ways the player has taken and around the places they've
// been to (the author, 2026-12-26: "Ordinarily you have to explore to find something")

const PIXELS = 1.5; // how much finer the pictures are drawn than the map's own units (ways.js)

// ---- the line of a road ----
// The same as the one that's painted: it takes the corners a little short, and bends instead of turning
const LINE_STEPS = 8; // points for each hexagon
function lineThrough(way) {
	let line = [], between = (axis)=> (point, i)=> i == 0 || i == way.length - 1 ? point[axis] : (way[i-1][axis] + 2 * point[axis] + way[i+1][axis]) / 4;
	let xs = way.map(between('x') ), ys = way.map(between('y') );
	let bend = (all, i, t)=> {
		let [a, b, c, d] = [i-1, i, i+1, i+2].map(at => all[Math.min(all.length - 1, Math.max(0, at) )]);
		return (2*b + (c - a)*t + (2*a - 5*b + 4*c - d)*t*t + (3*b - a - 3*c + d)*t*t*t) / 2;
	};
	for(let i=0; i<way.length-1; i++)
		for(let step=0; step<LINE_STEPS; step++) line.push({x: bend(xs, i, step / LINE_STEPS), y: bend(ys, i, step / LINE_STEPS)});
	line.push({x: xs[xs.length - 1], y: ys[ys.length - 1]});
	return line;
}
// the point this part of the way along a line, from 0 to 1
function pointAlong(line, part) {
	let at = Math.min(1, Math.max(0, part) ) * (line.length - 1), i = Math.min(line.length - 2, Math.floor(at) ), rest = at - i;
	return {x: line[i].x + (line[i+1].x - line[i].x) * rest, y: line[i].y + (line[i+1].y - line[i].y) * rest};
}
const pointsOf = (line)=> line.map(point => point.x.toFixed(1) + ',' + point.y.toFixed(1) ).join(' ');

// The line of a trip (wayTo in player.js), and how much of it is behind the cart after so many ticks of its road, from 0 to 1. A trip
// that began on the road starts where the cart was on the line of the one before
const tripLines = new WeakMap(); // trip -> its line, worked out once
function tripLine(trip) {
	if(!tripLines.has(trip) ) {
		let from = trip.before ? pointAlong(tripLine(trip.before.trip), alongTrip(trip.before.trip, trip.before.done) ) : hexAt(trip.steps[0].from);
		tripLines.set(trip, lineThrough([from].concat(trip.steps.map(step => hexAt(step.to) ) ) ) );
		trip.before = null;
	}
	return tripLines.get(trip);
}
function alongTrip(trip, done) {
	let number = 0;
	while(number < trip.steps.length - 1 && done >= trip.steps[number].ticks) done -= trip.steps[number++].ticks;
	return (number + Math.min(1, Math.max(0, done / trip.steps[number].ticks) ) ) / trip.steps.length;
}
// the same part of a line, by its length: hexagons aren't all as far apart on it, but the page draws lines by length
function lengthAlong(line, part) {
	let at = part * (line.length - 1), all = 0, behind = 0;
	for(let i=1; i<line.length; i++) {
		let length = Math.hypot(line[i].x - line[i-1].x, line[i].y - line[i-1].y);
		all += length;
		behind += length * Math.min(1, Math.max(0, at - i + 1) );
	}
	return all ? behind / all : 0;
}
const cartPoint = ()=> player.trip ? pointAlong(tripLine(player.trip), alongTrip(player.trip, player.roadDone() ) ) : hexAt(player.hexagon);

// ---- what's uncovered ----
const VIEW_ON_ROAD = 78, VIEW_AT_PLACE = 106; // how far around them the land shows, in the map's units
const VIEW_ASIDE = {x: 12, y: 14};             // a place's fields are to the right and below it.
const LAND_RETRY = 3000, LAND_TRIES = 20;     // as for the places' pictures, see loadArt in map-ui.js
let land; // {canvas, covered, whole, uncovered}: the two pictures, once they're loaded, and what has been drawn so far

function setupLand() {
	land = {canvas: $('#map-land canvas')[0], covered: null, whole: null, uncovered: new Set()};
	loadLand('valley-covered.webp', (image)=> { land.covered = image; });
	loadLand('valley.webp', (image)=> { land.whole = image; });
}
function loadLand(file, done, tries=0) {
	let image = new Image();
	image.onload = ()=> {
		done(image);
		land.uncovered = null; // start over with what's there now
		drawLand();
	};
	image.onerror = ()=> { if(tries < LAND_TRIES) setTimeout( ()=> loadLand(file, done, tries + 1), LAND_RETRY); };
	image.src = 'img/map/' + file + (tries ? '?try=' + tries : '');
}

// everywhere the player has been: [{x, y, far}]
function landSeen() {
	let seen = [], add = ({x, y})=> seen.push({x, y, far: VIEW_ON_ROAD});
	for(let steps of player.stepsTaken.values() ) {
		let [from, to] = steps.map(hexAt);
		for(let part of [0, 0.5, 1]) add({x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part});
	}
	for(let village of villages.filter(village => player.visited.has(village.name) && player.stepsTaken.size) ) {
		let {x, y} = onMap(village);
		seen.push({x: x + VIEW_ASIDE.x, y: y + VIEW_ASIDE.y, far: VIEW_AT_PLACE});
	}
	if(player.trip) { // and up to where the cart is, in halves of a hexagon
		let step = player.stepNow(), from = hexAt(step.from), to = hexAt(step.to);
		if(step.part >= 0.5) add({x: (from.x + to.x) / 2, y: (from.y + to.y) / 2});
	}
	return seen;
}

// Only what's new is drawn, on top of what was there, so it costs nothing on most ticks
function drawLand() {
	if(!land || !land.covered) return;
	let paper = land.canvas.getContext('2d', {willReadFrequently: true}); // so the browser draws it in one piece with what's over it. On its own, pieces of the roads were left behind when the map jumped
	if(!land.uncovered) {
		land.uncovered = new Set();
		paper.drawImage(land.covered, 0, 0, land.canvas.width, land.canvas.height);
	}
	if(!land.whole || land.uncovered.has('all') ) return;
	if(seesEverything() ) {
		land.uncovered.add('all');
		return paper.drawImage(land.whole, 0, 0, land.canvas.width, land.canvas.height);
	}
	for(let {x, y, far} of landSeen() ) {
		let spot = Math.round(x) + ' ' + Math.round(y) + ' ' + far;
		if(land.uncovered.has(spot) ) continue;
		land.uncovered.add(spot);
		paper.drawImage(roundPiece(land.whole, x, y, far), Math.round( (x - far) * PIXELS), Math.round( (y - far) * PIXELS) );
	}
}
// a round piece of a picture, fading out at its edge
function roundPiece(image, x, y, far) {
	let piece = document.createElement('canvas'), brush = piece.getContext('2d'), middle = far * PIXELS;
	piece.width = piece.height = middle * 2;
	let fade = brush.createRadialGradient(middle, middle, middle * 0.7, middle, middle, middle);
	fade.addColorStop(0, '#000');
	fade.addColorStop(1, 'transparent');
	brush.fillStyle = fade;
	brush.fillRect(0, 0, middle * 2, middle * 2);
	brush.globalCompositeOperation = 'source-in';
	brush.drawImage(image, -Math.round( (x - far) * PIXELS), -Math.round( (y - far) * PIXELS), MAP_WIDTH * PIXELS, MAP_HEIGHT * PIXELS);
	return piece;
}

// ---- the hexagons, drawn ----
// all of them, over the whole map: one piece with two rows, that repeats
function hexagonsHTML() {
	let half = HEX_WIDTH / 2, d = 'M' + half + ' 0 V' + HEX / 2 + ' L0 ' + HEX + ' V' + HEX * 2 + ' L' + half + ' ' + HEX * 2.5 + ' V' + HEX * 3 +
		' M' + half + ' ' + HEX / 2 + ' L' + HEX_WIDTH + ' ' + HEX + ' V' + HEX * 2 + ' L' + half + ' ' + HEX * 2.5;
	return '<defs><pattern id="hexagons" patternUnits="userSpaceOnUse" x="' + HEX_MIDDLE.x + '" y="' + HEX_MIDDLE.y + '" width="' + HEX_WIDTH + '" height="' + HEX * 3 + '">' +
		'<path d="' + d + '"></path></pattern></defs><rect class="hexagons" width="' + MAP_WIDTH + '" height="' + MAP_HEIGHT + '" fill="url(#hexagons)"></rect>';
}
const hexagonHTML = ({x, y})=> '<polygon points="' + pointsOf([0, 1, 2, 3, 4, 5].map(i => ({x: x + HEX * 0.94 * Math.sin(Math.PI / 3 * i), y: y - HEX * 0.94 * Math.cos(Math.PI / 3 * i)}) ) ) + '"></polygon>';

// ---- zooming in ----
// The map is a box that scrolls, so a finger moves it by itself. A mouse drags it, and the buttons, the wheel or two fingers zoom
const ZOOM_STEP = 1.5;
const closest = ()=> Math.max(ZOOM_STEP, MAP_WIDTH * PIXELS / (mapLand().offsetWidth / zoom) ); // where the picture is at its full size. Closer, it only gets blurry
const HEXAGONS_FROM = 26, HEXAGONS_AT = 40; // how wide a hexagon is on the screen, in pixels, when they start to show, and when they're there
let zoom = 1, movedOnTrip = null; // the trip on which the player moved the map themselves, so it doesn't follow the cart on that one

const mapView = ()=> $('#map-view')[0], mapLand = ()=> $('#map-land')[0];

// at: {x, y}, the point in the box, in pixels, that stays where it is. Its middle if there's none
function zoomTo(closer, at) {
	let view = mapView(), sheet = mapLand(), before = sheet.offsetWidth;
	if(!before) return;
	at = at || {x: view.clientWidth / 2, y: view.clientHeight / 2};
	let x = view.scrollLeft + at.x, y = view.scrollTop + at.y - sheet.offsetTop;
	zoom = Math.min(closest(), Math.max(1, closer) );
	sheet.style.setProperty('--zoom', zoom);
	let grown = sheet.offsetWidth / before;
	view.scrollLeft = x * grown - at.x;
	view.scrollTop = y * grown - at.y + sheet.offsetTop;
	drawZoom();
}
function drawZoom() {
	let sheet = mapLand(), wide = sheet.offsetWidth / MAP_WIDTH * HEX_WIDTH;
	sheet.style.setProperty('--hexagons', Math.min(1, Math.max(0, (wide - HEXAGONS_FROM) / (HEXAGONS_AT - HEXAGONS_FROM) ) ) );
	sheet.classList.toggle('hexagons-shown', wide > HEXAGONS_FROM);
	$('#zoom-in').prop('disabled', zoom >= closest() );
	$('#zoom-out').prop('disabled', zoom <= 1);
}
// on a phone, how much of the box the words about a place cover, at the bottom
function coveredBelow() {
	let words = $('#place-detail');
	return words.outerWidth() > mapView().clientWidth / 2 ? words.outerHeight() : 0;
}
// a point of the map to the middle of the box, between what's over it at the top and at the bottom
function lookAt(point) {
	let view = mapView(), sheet = mapLand();
	view.scrollLeft = point.x / MAP_WIDTH * sheet.offsetWidth - view.clientWidth / 2;
	view.scrollTop = point.y / MAP_HEIGHT * sheet.offsetHeight - (view.clientHeight - sheet.offsetTop - coveredBelow() ) / 2;
}
// whether a point is in the box, and not right at its edge
function inView(point) {
	let view = mapView(), sheet = mapLand(), edge = 24;
	let x = point.x / MAP_WIDTH * sheet.offsetWidth - view.scrollLeft, y = point.y / MAP_HEIGHT * sheet.offsetHeight + sheet.offsetTop - view.scrollTop;
	return x > edge && x < view.clientWidth - edge && y > sheet.offsetTop + edge && y < view.clientHeight - coveredBelow() - edge;
}
let mapShown = false; // once it has been on the screen, where the player left it is where it stays
function followCart(cart) {
	if(!mapLand().offsetWidth) return;
	drawZoom();
	if(!mapShown) zoomTo(HEXAGONS_AT / (mapLand().offsetWidth / MAP_WIDTH * HEX_WIDTH) ); // so close that the hexagons are there. All of the valley is further out
	if(!mapShown || (player.destination && movedOnTrip != player.journeys && !inView(cart) ) ) lookAt(cart);
	mapShown = true;
}

function setupZoom() {
	let view = mapView(), from = null, dragged = false, fingers = null;
	let inBox = (x, y)=> { let box = view.getBoundingClientRect(); return {x: x - box.left, y: y - box.top}; };
	let moved = ()=> { movedOnTrip = player.journeys; };
	// from all of it, it goes in on the place that's chosen
	$('#zoom-in').click( ()=> {
		if(zoom == 1 && chosenPlace) lookAt(onMap(chosenPlace) );
		zoomTo(zoom * ZOOM_STEP);
		if(zoom == ZOOM_STEP && chosenPlace) lookAt(onMap(chosenPlace) );
	});
	$('#zoom-out').click( ()=> zoomTo(zoom / ZOOM_STEP) );
	view.addEventListener('wheel', (evt)=> {
		if(evt.deltaY < 0 ? zoom >= closest() : zoom <= 1) return; // nothing to do here, so the page scrolls
		evt.preventDefault();
		moved();
		zoomTo(zoom * Math.exp(-evt.deltaY * (evt.deltaMode ? 0.05 : 0.0015) ), inBox(evt.clientX, evt.clientY) );
	}, {passive: false});

	view.addEventListener('pointerdown', (evt)=> {
		moved();
		dragged = false;
		if(evt.pointerType == 'mouse' && evt.button == 0) from = {x: evt.clientX, y: evt.clientY, left: view.scrollLeft, top: view.scrollTop};
	});
	window.addEventListener('pointermove', (evt)=> {
		if(!from) return;
		if(!dragged && Math.hypot(evt.clientX - from.x, evt.clientY - from.y) < 5) return;
		dragged = true;
		view.scrollLeft = from.left - (evt.clientX - from.x);
		view.scrollTop = from.top - (evt.clientY - from.y);
	});
	window.addEventListener('pointerup', ()=> { from = null; });
	view.addEventListener('click', (evt)=> { // letting go over a village after a drag isn't a click on it
		if(dragged) evt.stopPropagation();
		dragged = false;
	}, true);

	let spread = (touches)=> Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);
	view.addEventListener('touchstart', (evt)=> { if(evt.touches.length == 2) fingers = {far: spread(evt.touches), zoom}; }, {passive: true});
	view.addEventListener('touchmove', (evt)=> {
		if(!fingers || evt.touches.length != 2) return;
		evt.preventDefault();
		let [one, two] = evt.touches;
		zoomTo(fingers.zoom * spread(evt.touches) / fingers.far, inBox( (one.clientX + two.clientX) / 2, (one.clientY + two.clientY) / 2) );
	}, {passive: false});
	view.addEventListener('touchend', (evt)=> { if(evt.touches.length < 2) fingers = null; });
	window.addEventListener('resize', ()=> { if(mapLand().offsetWidth) drawZoom(); });
}
