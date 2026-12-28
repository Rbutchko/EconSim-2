// The painted land under the Map tab: the hexagons it's laid out in, the ways the roads take along them, how much of it the
// player has uncovered, and zooming in on it. Where the villages are is in PLACES in villages.js, and the Map tab itself is map-ui.js.
//
// There are two pictures, the same tree for tree. In valley-covered.webp only what anyone can see from Riverside is there: the
// river and the one that joins it, the mountains, the forest, the red waste and its rock. In valley.webp is everything. The map
// starts as the first one, and the second shows through it along the roads the player has taken and around the places they've
// been to (the author, 2026-12-26: "Ordinarily you have to explore to find something")

// in the map's own units: x from the left, y from the top. The pictures are drawn twice as fine
const MAP_WIDTH = 1600, MAP_HEIGHT = 930, PIXELS = 2;

// ---- hexagons ----
// They stand on a corner, in rows, counted from Riverside: [row, column], rows down and columns to the right. Every other row is
// half a hexagon further right
const HEX = 26; // from the middle to a corner
const HEX_WIDTH = HEX * Math.sqrt(3), HEX_MIDDLE = {x: 836, y: 630};
const hexAt = ([row, column])=> ({x: HEX_MIDDLE.x + HEX_WIDTH * (column + (row % 2 ? 0.5 : 0) ), y: HEX_MIDDLE.y + HEX * 1.5 * row});

// The hexagons every road goes through, as they're painted. The ones to the hideout aren't painted: nobody uses them any more.
// How many ticks a road takes doesn't come from this, but from roads in PLACES
const WAYS = {
	'Riverside to Crestwood': [[0, 0], [-1, 0], [-2, 1], [-3, 0], [-4, 0], [-5, -1], [-6, -1], [-7, -2], [-8, -1], [-9, -1], [-10, -1], [-11, -1]],
	'Riverside to Red Rock': [[0, 0], [-1, 0], [-2, 1], [-3, 1], [-4, 2], [-4, 3], [-4, 4], [-5, 4]],
	'Crestwood to Red Rock': [[-11, -1], [-10, -1], [-9, -1], [-8, 0], [-7, 0], [-6, 1], [-5, 1], [-5, 2], [-5, 3], [-5, 4]],
	'Red Rock to The hideout': [[-5, 4], [-5, 5], [-5, 6], [-5, 7], [-5, 8], [-4, 9], [-3, 9], [-3, 10]],
	'Riverside to The hideout': [[0, 0], [-1, 0], [-2, 1], [-2, 2], [-2, 3], [-2, 4], [-2, 5], [-2, 6], [-2, 7], [-2, 8], [-2, 9], [-3, 9], [-3, 10]]
};

// What grows on the hexagons the roads go through, as they're painted, and the pictures of it in img/places, by day and by night.
// The picture is behind the page while the cart is on one of them (drawStatus in map-ui.js). faint: a dark one, shown fainter so
// the page stays easy to read. The villages, and the open fields next to Riverside, are in none of them. A new road's hexagons go here too
const LANDS = [
	{name: 'light forest', art: 'light-forest-WIP.svg', nightArt: 'light-forest-night-WIP.svg', hexagons: [[-10, -1], [-2, 1], [-2, 2], [-2, 3], [-2, 4], [-2, 5], [-2, 6]]},
	{name: 'dark forest', art: 'dark-forest-WIP.svg', nightArt: 'dark-forest-night-WIP.svg', faint: true, hexagons: [
		[-9, -1], [-8, -1], [-7, -2], [-6, -1], [-5, -1], [-4, 0], [-3, 0], // Crestwood to Riverside
		[-8, 0], [-7, 0], [-6, 1], [-5, 1], [-4, 2], [-3, 1],               // and to Red Rock, from both
		[-2, 7], [-2, 8], [-2, 9], [-3, 9], [-4, 9] ]},                     // around the hideout
	{name: 'red waste', art: 'red-waste-WIP.svg', nightArt: 'red-waste-night-WIP.svg', hexagons: [[-5, 2], [-5, 3], [-4, 3], [-4, 4], [-5, 5], [-5, 6], [-5, 7], [-5, 8]]}
];
const landAt = ([row, column])=> LANDS.find(land => land.hexagons.some(hexagon => hexagon[0] == row && hexagon[1] == column) );

const wayName = (from, to)=> from + ' to ' + to;

// the hexagons from one place to another, by their names. None if it isn't written above
function hexagonsBetween(from, to) {
	let way = WAYS[wayName(from, to)], back = WAYS[wayName(to, from)];
	return way || (back ? back.slice().reverse() : []);
}
// and their middles. Straight there if there are none
function wayBetween(from, to) {
	let way = hexagonsBetween(from, to);
	return way.length ? way.map(hexAt) : [placeCalled(from), placeCalled(to)];
}
// the land the cart is in, this part of the way along, from 0 to 1. On a hexagon that has none it's the last one they came
// through, so it stays until they're there. Nothing if they haven't come through any yet
function landOnWay(from, to, part) {
	let way = hexagonsBetween(from, to), at = Math.round(Math.min(1, Math.max(0, part) ) * (way.length - 1) );
	return way.slice(0, at + 1).map(landAt).filter(land => land).pop();
}

// the same as the line that's painted: it takes the corners a little short, and bends instead of turning
const LINE_STEPS = 8; // points for each hexagon
const wayLines = {}; // name -> the points, worked out once
function wayLine(from, to) {
	let name = wayName(from, to);
	if(wayLines[name]) return wayLines[name];
	let way = wayBetween(from, to), line = [], between = (axis)=> (point, i)=> i == 0 || i == way.length - 1 ? point[axis] : (way[i-1][axis] + 2 * point[axis] + way[i+1][axis]) / 4;
	let xs = way.map(between('x') ), ys = way.map(between('y') );
	let bend = (all, i, t)=> {
		let [a, b, c, d] = [i-1, i, i+1, i+2].map(at => all[Math.min(all.length - 1, Math.max(0, at) )]);
		return (2*b + (c - a)*t + (2*a - 5*b + 4*c - d)*t*t + (3*b - a - 3*c + d)*t*t*t) / 2;
	};
	for(let i=0; i<way.length-1; i++)
		for(let step=0; step<LINE_STEPS; step++) line.push({x: bend(xs, i, step / LINE_STEPS), y: bend(ys, i, step / LINE_STEPS)});
	line.push({x: xs[xs.length - 1], y: ys[ys.length - 1]});
	return wayLines[name] = line;
}
// the point this part of the way along a line, from 0 to 1
function pointAlong(line, part) {
	let at = Math.min(1, Math.max(0, part) ) * (line.length - 1), i = Math.min(line.length - 2, Math.floor(at) ), rest = at - i;
	return {x: line[i].x + (line[i+1].x - line[i].x) * rest, y: line[i].y + (line[i+1].y - line[i].y) * rest};
}
const pointsOf = (line)=> line.map(point => point.x.toFixed(1) + ',' + point.y.toFixed(1) ).join(' ');

// ---- what's uncovered ----
const VIEW_ON_ROAD = 78, VIEW_AT_PLACE = 106; // how far around them the land shows, in the map's units
const VIEW_ASIDE = {x: 12, y: 14};             // a place's fields are to the right and below it. Also, the stream across from Crestwood stays hidden this way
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
	let seen = [], along = (from, to, part)=> {
		let line = wayLine(from, to);
		for(let i=0; i <= part * (line.length - 1) + 1e-9; i += LINE_STEPS / 2) seen.push({x: line[i].x, y: line[i].y, far: VIEW_ON_ROAD});
	};
	for(let {from, to} of player.roadsTaken) {
		along(from, to, 1);
		for(let place of [from, to]) seen.push({x: placeCalled(place).x + VIEW_ASIDE.x, y: placeCalled(place).y + VIEW_ASIDE.y, far: VIEW_AT_PLACE});
	}
	if(player.destination) along(player.from.name, player.destination.name, tripDone() );
	return seen;
}

// Only what's new is drawn, on top of what was there, so it costs nothing on most ticks
function drawLand() {
	if(!land || !land.covered) return;
	let paper = land.canvas.getContext('2d');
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
const CLOSEST = 4, ZOOM_STEP = 1.5;
const HEXAGONS_FROM = 26, HEXAGONS_AT = 40; // how wide a hexagon is on the screen, in pixels, when they start to show, and when they're there
let zoom = 1, movedOnTrip = null; // the trip on which the player moved the map themselves, so it doesn't follow the cart on that one

const mapView = ()=> $('#map-view')[0], mapLand = ()=> $('#map-land')[0];

// at: {x, y}, the point in the box, in pixels, that stays where it is. Its middle if there's none
function zoomTo(closer, at) {
	let view = mapView(), sheet = mapLand(), before = sheet.offsetWidth;
	if(!before) return;
	at = at || {x: view.clientWidth / 2, y: view.clientHeight / 2};
	let x = view.scrollLeft + at.x, y = view.scrollTop + at.y;
	zoom = Math.min(CLOSEST, Math.max(1, closer) );
	sheet.style.setProperty('--zoom', zoom);
	let grown = sheet.offsetWidth / before;
	view.scrollLeft = x * grown - at.x;
	view.scrollTop = y * grown - at.y;
	drawZoom();
}
function drawZoom() {
	let sheet = mapLand(), wide = sheet.offsetWidth / MAP_WIDTH * HEX_WIDTH;
	sheet.style.setProperty('--hexagons', Math.min(1, Math.max(0, (wide - HEXAGONS_FROM) / (HEXAGONS_AT - HEXAGONS_FROM) ) ) );
	$('#zoom-in').prop('disabled', zoom >= CLOSEST);
	$('#zoom-out').prop('disabled', zoom <= 1);
}
// a point of the map to the middle of the box
function lookAt(point) {
	let view = mapView(), sheet = mapLand();
	view.scrollLeft = point.x / MAP_WIDTH * sheet.offsetWidth - view.clientWidth / 2;
	view.scrollTop = point.y / MAP_HEIGHT * sheet.offsetHeight - view.clientHeight / 2;
}
// whether a point is in the box, and not right at its edge
function inView(point) {
	let view = mapView(), sheet = mapLand(), edge = 24;
	let x = point.x / MAP_WIDTH * sheet.offsetWidth - view.scrollLeft, y = point.y / MAP_HEIGHT * sheet.offsetHeight - view.scrollTop;
	return x > edge && x < view.clientWidth - edge && y > edge && y < view.clientHeight - edge;
}
let mapShown = false; // once it has been on the screen, where the player left it is where it stays
function followCart(cart) {
	if(!mapLand().offsetWidth) return;
	drawZoom();
	if(!mapShown || (player.destination && movedOnTrip != player.journeys && !inView(cart) ) ) lookAt(cart);
	mapShown = true;
}

function setupZoom() {
	let view = mapView(), from = null, dragged = false, fingers = null;
	let inBox = (x, y)=> { let box = view.getBoundingClientRect(); return {x: x - box.left, y: y - box.top}; };
	let moved = ()=> { movedOnTrip = player.journeys; };
	// from all of it, it goes in on the place that's chosen
	$('#zoom-in').click( ()=> {
		if(zoom == 1 && chosenPlace) lookAt(placeCalled(chosenPlace.name) );
		zoomTo(zoom * ZOOM_STEP);
		if(zoom == ZOOM_STEP && chosenPlace) lookAt(placeCalled(chosenPlace.name) );
	});
	$('#zoom-out').click( ()=> zoomTo(zoom / ZOOM_STEP) );
	view.addEventListener('wheel', (evt)=> {
		if(evt.deltaY < 0 ? zoom >= CLOSEST : zoom <= 1) return; // nothing to do here, so the page scrolls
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
