// The page's side of a player's holding (holdings.js): the Holdings tab, with its money and the board its warehouses are on, and warehouses on the Market tab.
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

const PUT_AMOUNTS = [10 * SILVER, 40 * SILVER, GOLD];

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
	$('#holding-rent').on('click', 'button', ()=> {
		player.holdings[0].payRent();
		drawAll();
	});
	setupBoard();
	$('#add-firms').on('click', 'button', (evt)=> $(evt.currentTarget).data('type') == 'rent' ? endRentSoon() : addTestFirm($(evt.currentTarget).data('type') ) );
	let boxes = $('#warehouses'), panel = $('#box-panel');
	// The panel can grow over a finger that taps a box, and then the browser's click for that tap lands on whichever button is there.
	// So a click counts only if it was pressed in the panel too (or came from the keyboard)
	let pressedIn = false;
	document.addEventListener('pointerdown', (evt)=> { pressedIn = panel[0].contains(evt.target); }, true);
	panel[0].addEventListener('click', (evt)=> { if(evt.detail && !pressedIn) evt.stopImmediatePropagation(); }, true);
	let press = (what, does)=> panel.on('click', what, (evt)=> {
		does(chosenBox, $(evt.currentTarget) );
		drawAll();
	});
	press('.warehouse-for', (warehouse, button)=> {
		choosingGood = false;
		useFor(warehouse, button.data('good') );
	});
	press('.show-steps', ()=> { stepsShown = !stepsShown; });
	$('#holding-years').on('click', '.year-row', (evt)=> {
		let {warehouse, year} = $(evt.currentTarget).data(), record = shownYears(player.holdings[0]).find(shown => shown.warehouse.number == warehouse && shown.year.start == year).year;
		if(!openYears.delete(record) ) openYears.add(record);
		drawHoldings();
	});
	$('#holding-years').on('click', '.all-years', ()=> {
		allYears = !allYears;
		drawHoldings();
	});
	press('.warehouse-choose', ()=> { choosingGood = !choosingGood; });
	press('.warehouse-stop', (warehouse, button)=> warehouse.clearOrder(button.data('side'), button.data('at') ) );
	press('.box-on', (box)=> box.setOn(!box.on) );
	press('.box-priority button', (box, button)=> box.setPriority(button.data('priority') ) );
	press('.box-send', (box, button)=> startJoining(box, button.data('good') ) );
	press('.joining-stop', ()=> { joining = null; });
	panel.on('click', '.box-send', showBoard);
	panel.on('click', '.warehouse-prices', ()=> {
		pickWarehouse(chosenBox.number - 1);
		showChart();
	});
	panel.on('click', '.see-price', seeDearest);
	panel.on('click', '.firm-hire', (evt)=> {
		hiringFor = $(evt.currentTarget).data('own') ? chosenBox : null;
		chosenGood = 'labor';
		showChart();
	});
	// where the press was: a tap on a box can change the panel's height, and then its click lands on whatever the board has there now
	let onEmpty = false, onLine = false;
	boxes.on('pointerdown', (evt)=> {
		onEmpty = $(evt.target).is('#warehouses, #board-lines > svg');
		onLine = $(evt.target).closest('.line-good, .line-touch').length > 0;
	});
	boxes.on('click', '.line-good, .line-touch', (evt)=> {
		if(evt.originalEvent.detail && !onLine) return; // from the keyboard there's no press
		let line = player.holdings[0].lines[$(evt.currentTarget).data('line')];
		chosenLine = chosenLine == line ? null : line;
		drawHoldings();
	});
	boxes.on('click', '.line-remove', ()=> {
		player.holdings[0].removeLine(chosenLine);
		chosenLine = null;
		drawAll();
	});
	boxes.on('click', ()=> { // on the empty board: never mind
		if(!onEmpty || !(joining || chosenLine) ) return;
		joining = chosenLine = null;
		drawHoldings();
	});
}
// the Market, from the top of its chart: the page may be scrolled down to the board
function showChart() {
	$('#market-tab').one('shown.bs.tab', ()=> $('#good-title')[0].scrollIntoView() ).tab('show');
}
const boxOf = (evt)=> player.holdings[0].boxes()[$(evt.currentTarget).closest('.board-box').data('box')];

// ---- the board (the author's sketch, 2026-12-24) ----
// The boxes lie on a grid and are dragged where the player likes. One that's let go snaps to the nearest free place, so none covers
// another. Where the boxes are is the holding's (moveBox in holdings.js). Drags are pointer events, held by the wrapper and not the box, as on the Character tab.
//
// A box shows as little as it can: what's in it, and how full it is. A click selects it, and the panel above the board shows the rest and
// what can be done with it (the author, 2026-12-24). Boxes extended themselves before, but the biggest ran off the board
let chosenBox = null;       // the box in the panel
let choosingGood = false;   // are the goods it could be for shown there?
let changedNote = '';       // what changing its good took away, until another box is picked
const CELL_HEIGHT = 112;    // pixels, with the gap between two boxes
const CELL_WIDTH = 100;     // about: the board has as many as fit, and at least four, and they fill it from side to side
const EDGE = 40;            // a drag this near the top or bottom of the window scrolls the page, for a board that's taller than a phone
let boardDrag = null;       // {box, element, x, y (where it was pressed), pointer, moved, at, offset, place (where it would land)}

function chooseBox(box) {
	chosenBox = box;
	choosingGood = false;
	changedNote = '';
}
// an empty warehouse is for another good from now on (Warehouse.changeTo), and the panel says what went with the old one. how: draws a line, say
function useFor(warehouse, good, how=()=> warehouse.keepFor(good) ) {
	let was = warehouse.good, ordered = warehouse.hasOrders(), lines = was && was != good ? warehouse.linesNotFor(good).filter(line => !line.ending).length : 0;
	how();
	if(!was || was == good || warehouse.good != good || !(lines || ordered) ) return;
	chooseBox(warehouse);
	changedNote = 'It\'s for ' + good + ' now.' + (lines ? ' ' + (lines > 1 ? 'Its lines' : 'Its line') + ' with ' + was + (lines > 1 ? ' are' : ' is') + ' gone.' : '') + (ordered ? ' Its price was for ' + was + ', so set a new one.' : '') + ' (WIP)';
}

// a box tapped: the one to see in the panel, or where a line goes
function tapBox(box) {
	let choosing = !joining;
	if(joining) join(box);
	else chooseBox(box);
	drawHoldings();
	if(choosing) showPanel();
}
// The board is taller than what's left of a phone under the panel, so a tap may be on a box while the panel's top, with the box's name and price, is
// out of view. Then the page goes up to it, once. It doesn't follow along after that (the author, 2026-12-25)
function showPanel() {
	let {top} = $('#box-panel')[0].getBoundingClientRect();
	if(top < 0) scrollBy({top: top - 8, behavior: 'smooth'});
}

function setupBoard() {
	let board = $('#board'), wrapper = board[0];
	board.on('pointerdown', '.box-head', (evt)=> {
		if(boardDrag) return; // a second finger
		let element = $(evt.currentTarget).closest('.board-box'), corner = element[0].getBoundingClientRect(), pointer = evt.originalEvent.pointerId;
		boardDrag = {box: boxOf(evt), element, x: evt.clientX, y: evt.clientY, at: evt, pointer, offset: {x: evt.clientX - corner.left, y: evt.clientY - corner.top}};
		wrapper.setPointerCapture(pointer);
	});
	board.on('pointermove', (evt)=> {
		let drag = boardDrag;
		if(!drag || drag.pointer !== evt.originalEvent.pointerId) return;
		drag.at = evt;
		if(!drag.moved) {
			if(Math.abs(evt.clientX - drag.x) + Math.abs(evt.clientY - drag.y) < DRAG_AFTER) return;
			drag.moved = true;
			drag.element.addClass('dragged');
			$('#board-boxes').data('drawn', ''); // so once it's let go it's drawn anew, also in the same place
			let scroll = ()=> { // while it's held at the edge, as far as there's more of the board
				if(boardDrag !== drag) return;
				let y = drag.at.clientY, side = wrapper.getBoundingClientRect();
				let speed = y > innerHeight - EDGE && side.bottom > innerHeight ? 6 : y < EDGE && side.top < 0 ? -6 : 0;
				if(speed) {
					scrollBy(0, speed);
					followDrag();
				}
				requestAnimationFrame(scroll);
			};
			requestAnimationFrame(scroll);
		}
		followDrag();
	});
	board.on('pointerup', (evt)=> {
		let drag = boardDrag;
		if(!drag || drag.pointer !== evt.originalEvent.pointerId) return;
		boardDrag = null;
		let {col, row} = drag.box.at;
		if(!drag.moved || (drag.place.col == col && drag.place.row == row) ) return tapBox(drag.box); // back in its own place it's a tap too: a finger rarely holds quite still
		player.holdings[0].moveBox(drag.box, drag.place.col, drag.place.row);
		drawHoldings();
	});
	board.on('pointercancel', (evt)=> {
		if(!boardDrag || boardDrag.pointer !== evt.originalEvent.pointerId) return;
		boardDrag = null;
		drawHoldings();
	});
	board.on('click', '.box-head', (evt)=> {
		if(!evt.originalEvent || evt.originalEvent.detail !== 0) return; // only from the keyboard: a press has done it already
		tapBox(boxOf(evt) );
	});
	$(window).on('resize', ()=> { if(player.holdings.length) drawHoldings(); });
}
// the box under the finger, never off the board, and the place it would snap to
function followDrag() {
	let {box, element, at, offset} = boardDrag, land = $('#warehouses')[0].getBoundingClientRect(), wide = $('#warehouses').data('cell');
	let within = (value, most)=> Math.max(0, Math.min(most, value) );
	let left = within(at.clientX - land.left - offset.x, land.width - element.outerWidth() ), top = within(at.clientY - land.top - offset.y, land.height - element.outerHeight() );
	element.css({left, top});
	boardDrag.place = player.holdings[0].freePlace(left / wide, top / CELL_HEIGHT, box);
	drawLines({box, x: left + wide / 2 - 4, y: top + CELL_HEIGHT / 2 - 4}); // they follow it
	$('#board-place').css({display: 'block', left: boardDrag.place.col * wide, top: boardDrag.place.row * CELL_HEIGHT});
}
// ---- lines (the author's sketch: click one box, select a good, and then the other box) ----
let joining = null;    // {from, good}: a line that's waiting for the box it goes to
let boardNote = '';    // why the last tap for one came to nothing
let chosenLine = null; // the line tapped, with what it carries and a button to remove it

function startJoining(from, good) {
	joining = {from, good};
	boardNote = '';
	chosenLine = null;
}
function join(box) {
	let {from, good} = joining, holding = player.holdings[0], why = holding.whyNotLine(from, box, good);
	boardNote = '';
	if(!why) box instanceof Warehouse ? useFor(box, good, ()=> holding.addLine(from, box, good) ) : holding.addLine(from, box, good);
	else if(why != 'same') { // on itself: never mind
		boardNote = box.name() + (why == 'takes' ? ' has no use for ' + good : why == 'already' ? ' already gets ' + good + ' from there' : (why == 'holds' ? ' still holds ' + box.good + ': sell that or move it first' : ' has ' + box.good + ' on its way') ) + '. (WIP) ';
		return; // still waiting
	}
	joining = null;
}
const BOARD_WORDS = 'Tap a box to see it above the map, and drag it to move it. Tap a line to see what it carries. (WIP)';
// Meanwhile the panel is only these words, right over the board. What it gives up in height it keeps as a margin, so the board stays where it is
const joiningWords = ()=> '<div class="joining-words">' + getSprite(joining.good, 'xs') + '<span>' + (boardNote ? '<b>' + boardNote + '</b>' : '') + 'Tap where ' + joining.from.name() + ' should send its ' + joining.good + '. (WIP)</span><button class="btn btn-sm btn-outline-dark joining-stop">Never mind</button></div>';
// as far down as it takes for the whole board to show, with those words over it
function showBoard() {
	let words = $('#box-panel')[0].getBoundingClientRect(), board = $('#board')[0].getBoundingClientRect(), down = board.bottom + 8 - innerHeight;
	if(words.top < 0 || down > 0) scrollBy(0, Math.min(Math.max(down, 0), words.top - 8) );
}

// From the edge of one box to the edge of the other, behind the boxes, with the good it carries and which way it goes in the middle.
// Several between the same two boxes run side by side. dragged: a box that's being moved now, and where its middle is
function drawLines(dragged) {
	let holding = player.holdings[0], cell = $('#warehouses').data('cell'), half = {x: cell / 2 - 4, y: CELL_HEIGHT / 2 - 4};
	let middle = (box)=> dragged && dragged.box == box ? dragged : {x: box.at.col * cell + half.x, y: box.at.row * CELL_HEIGHT + half.y};
	if(!holding.lines.includes(chosenLine) ) chosenLine = null;
	let paths = '', goods = '', wayOf = [], marks = []; // wayOf: each line's places, from 0 to 1. marks: where their goods are
	holding.lines.forEach( (line, i)=> {
		let a = middle(line.from), b = middle(line.to), alike = holding.lines.filter(other => [other.from, other.to].includes(line.from) && [other.from, other.to].includes(line.to) );
		let dx = b.x - a.x, dy = b.y - a.y, far = Math.hypot(dx, dy) || 1, aside = (alike.indexOf(line) - (alike.length - 1) / 2) * 30;
		if(holding.boxes().indexOf(line.from) > holding.boxes().indexOf(line.to) ) aside = -aside; // the same side for both ways
		let shift = {x: -dy / far * aside, y: dx / far * aside}, out = Math.min(half.x / Math.abs(dx || 0.01), half.y / Math.abs(dy || 0.01), 0.5);
		let at = (part)=> ({x: a.x + shift.x + dx * (out + (1 - 2 * out) * part), y: a.y + shift.y + dy * (out + (1 - 2 * out) * part)});
		let start = at(0), end = at(1), covered = ({x, y})=> holding.boxes().some(box => { let m = middle(box); return Math.abs(m.x - x) < half.x + 10 && Math.abs(m.y - y) < half.y + 10; }) || marks.some(mark => Math.abs(mark.x - x) < 48 && Math.abs(mark.y - y) < 32);
		let mark = at([0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8, 0.1, 0.9].find(part => !covered(at(part) ) ) || 0.5), d = 'M' + [start.x, start.y].map(Math.round).join(' ') + ' L' + [end.x, end.y].map(Math.round).join(' ');
		wayOf.push(at);
		marks.push(mark);
		paths += '<path class="line' + (line == chosenLine ? ' chosen' : '') + (line.ending ? ' ending' : '') + '" d="' + d + '"/><path class="line-touch" data-line="' + i + '" d="' + d + '"/>';
		goods += '<button class="line-good' + (line == chosenLine ? ' chosen' : '') + (line.moving.length ? ' busy' : '') + '" data-line="' + i + '" style="left: ' + Math.round(mark.x) + 'px; top: ' + Math.round(mark.y) + 'px" aria-label="' + line.good + ', from ' + line.from.name() + ' to ' + line.to.name() + '">' +
			getSprite(line.good, 'xs') + '<i class="fas fa-caret-right" style="transform: rotate(' + Math.round(Math.atan2(dy, dx) * 180 / Math.PI) + 'deg)"></i></button>';
		if(line == chosenLine && !dragged) goods += '<div class="line-about" style="left: ' + Math.round(Math.min(Math.max(mark.x, 110), cell * holding.board.cols - 118) ) + 'px; top: ' + Math.round(mark.y + (mark.y > CELL_HEIGHT * (holding.board.rows - 1) ? -112 : 18) ) + 'px">' +
			'<b>' + capitalize(line.good) + '</b><br>' + line.from.name() + ' to ' + line.to.name() + '<br><small>' + (line.carried ? 'It has carried ' + whole(line.carried) + ' so far' : 'It hasn\'t carried any yet') + (line.moving.length ? ', and ' + whole(line.moving.reduce( (sum, {amount})=> sum + amount, 0) ) + (line.carried ? ' more' : '') + ' on the way' : '') + '. ' + (line.ending ? 'It ends once those are there. ' : '') + '(WIP)</small><br>' +
			'<button class="btn btn-sm btn-outline-dark line-remove"' + (holding.isHere() && !line.ending ? '' : ' disabled') + '>Remove</button></div>';
	});
	setHTML($('#board-lines'), '<svg aria-hidden="true">' + paths + '</svg>');
	setHTML($('#board-goods'), goods);
	drawLoads(wayOf, !!dragged);
}
// The goods on their way, each load on its line as far as it has come. They keep their elements from tick to tick, so they glide.
// atOnce: a box is being dragged, and they go along with it
function drawLoads(wayOf, atOnce) {
	let into = $('#board-loads'), old = new Map(into.children().get().map(element => [element.dataset.load, element]) ), from = player.holdings[0];
	from.lines.forEach( (line, i)=> line.moving.forEach(load => {
		let key = [from.boxes().indexOf(line.from), line.good, from.boxes().indexOf(line.to), load.at].join(' '), element = old.get(key);
		let place = (part)=> { let {x, y} = wayOf[i](part); $(element).css({left: x, top: y}); };
		if(!element) {
			element = $('<span class="line-load" data-load="' + key + '">' + getSprite(line.good, 'xs') + '</span>').appendTo(into)[0];
			place(0);
			element.getBoundingClientRect(); // so it starts out from the box
		}
		old.delete(key);
		element.style.transition = atOnce ? 'none' : 'left ' + tickLength() + 'ms linear, top ' + tickLength() + 'ms linear';
		place(1 - Math.max(0, load.at - ticks) / LINE_TICKS);
	}) );
	old.forEach(element => element.remove() );
}

function drawBoard() {
	if(boardDrag && boardDrag.box) return; // it holds still while a finger is on it
	let holding = player.holdings[0], across = $('#board').width(), cols = Math.max(4, Math.floor(across / CELL_WIDTH) ), cell = across / cols;
	holding.fitBoard(cols);
	$('#warehouses').data('cell', cell).css({height: CELL_HEIGHT * holding.board.rows, backgroundSize: cell + 'px ' + CELL_HEIGHT + 'px'});
	$('#board-place').css({display: 'none', width: cell - 8, height: CELL_HEIGHT - 8});
	if(joining && !holding.isHere() ) joining = null;
	setHTML($('#board-note'), BOARD_WORDS);
	setHTML($('#board-boxes'), holding.boxes().map( (box, i)=> boardBox(box, i, cell) ).join('') );
	drawLines();
}

// the button for testing, at the bottom of the page
function unlockHolding() {
	openHolding(player);
	chosenBox = player.holdings[0].firms[0];
	if(player.holdings[0].isHere() ) $('#holdings-tab').tab('show');
	else player.finished.push({note: 'You have four warehouses in ' + player.holdings[0].village.name + ' now, on the Holdings tab while you\'re there. (WIP)'});
	drawAll();
}

// and those for more firms, one each time. Without them there's only the farm until the story has a way to get the others
function addTestFirm(type) {
	let [holding] = player.holdings;
	chosenBox = type == 'warehouse' ? holding.addWarehouse() : holding.addFirm(type);
	$('#holdings-tab').tab('show');
	drawAll();
}
// so nobody has to wait years for it: it runs out in half a month
function endRentSoon() {
	player.holdings[0].paidTo = ticks + 10;
	drawAll();
}
const drawAddFirms = ()=> setHTML($('#add-firms'), player.holdings.length ? 'For testing, add a ' + ['warehouse'].concat(OWN_TRADES).map(type => '<button class="btn btn-sm btn-outline-dark mb-1" data-type="' + type + '">' + type + '</button>').join(' ') + ' or <button class="btn btn-sm btn-outline-dark mb-1" data-type="rent">let the rent run out</button>' : '');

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
// badge: also a mark if it has orders, which go on until the player stops them
function oneWarehouse(warehouse, empty='', key='', badge=true) {
	let good = warehouse.good;
	return '<span class="cart-with"><span class="cart-body">' + warehouseIcon(warehouse.amount() / warehouse.size(), '', key && key + '-' + warehouse.number) +
		(badge && warehouse.hasOrders() ? '<i class="fas fa-' + (warehouse.on ? 'redo' : 'power-off') + ' warehouse-badge" title="' + (warehouse.on ? 'It ' + warehouse.side() + 's again and again' : 'Switched off') + '"></i>' : '') + '</span>' +
		(good ? '<span class="cart-goods' + (warehouse.amount() > 0 ? '' : ' faded') + '">' + getSprite(good, 'xs') + '</span>' : empty ? '<span class="cart-empty">' + empty + '</span>' : '') + '</span>';
}
const holdsWords = (warehouse)=> warehouse.amount() > 0 ? warehouse.amount() + ' of ' + warehouse.size() + ' ' + warehouse.good : 'empty';

// ---- on the Market tab ----
// hiring for their firms and warehouses here: one price for all of them, on a chart like any good's (the author, 2026-12-24)
let hiringFor = null; // or for this box only, while the player sets its own price
function hiringHere() {
	let holding = viewed == player.village && player.village ? holdingIn(player, viewed) : null;
	return !holding ? null : hiringFor && chosenGood == 'labor' ? hiringFor.hiring : holding.hiring;
}
// what the prices on a good's chart are for, when it's not their carts: the warehouse picked, or their firms' hiring
const traderHere = (good=chosenGood)=> good == 'labor' ? hiringHere() : warehouseHere();
// what the line on the chart of something they buy is for (drawBreakEven)
const worthHint = (trader, good)=> !mostToPay(trader, good).length ? '' : ' A dotted line is the most it\'s worth, with your other prices as they are: over it, what you make with it sells at a loss. If a line is far over the price, that price hardly matters.';
const hiringHint = ()=> 'Set the most ' + (hiringFor ? hiringFor.name() + ' pays' : 'your firms and warehouses pay') + ' for work: drag in from the side of the chart. With a mouse, you can also point and click. Hold its line and drag it to move it, or tap its label to remove it.' + (hiringHere() ? worthHint(hiringHere(), 'labor') : '') + ' (WIP)';
function pressHiring() {
	let hiring = hiringHere();
	if(hiring.own() ) hiring.stop();
	else hiring.setPrice(todaysPrice('labor') );
	drawAll();
}
function drawHireButton(button) {
	let hiring = hiringHere(), price = hiring && hiring.own();
	setHTML(button, price ? (hiring.box ? 'Pay what the others do' : 'Stop hiring at ' + coins(price) ) : 'Hire <span class="btn-price">at ' + coins(todaysPrice('labor') ) + '</span>').prop('disabled', !hiring)
		.toggleClass('btn-warning', !!price).toggleClass('btn-dark', !price).removeClass('btn-outline-dark btn-success sold');
}
// the price for them all, or for one box only
function drawHiringFor(button, here) {
	let box = here && hiringFor;
	button.toggle(!!box);
	if(box) setHTML(button, '<i class="fas fa-user"></i> For ' + box.name() + ' only').attr('title', 'Set the price for all of them instead');
}
const ownPrices = (holding)=> holding.boxes().filter(box => box.hiring.own() ).map(box => box.name() + ' at ' + coins(box.hiring.own() ) ).join(', ');
const hiringInWords = (hiring)=> (hiring.box ? (hiring.own() ? hiring.box.name() + ' hires at this price or less, whatever the others pay.' : hiring.box.name() + ' pays what the others do' + (hiring.price() ? ', up to ' + coins(hiring.price() ) : '') + '. A price set here is for it only.')
	: (hiring.price() ? 'Your firms and warehouses hire who they need, at this price or less.' : 'Nobody is hired until you set a price. Firms need workers to make things, and warehouses to carry in what they buy.') +
		(ownPrices(hiring.holding) ? ' With a price of their own: ' + ownPrices(hiring.holding) + '.' : ' One can have its own price too, from its box on the Holdings tab.') ) + ' The holding has ' + coins(hiring.holding.money, 2, true) + ' to pay with. (WIP)';

// a warehouse buys or sells, at one price or at some times of the year
const warehouseHint = (warehouse)=> 'Set a price or a time for this warehouse to ' + warehouse.side() + ': drag in from the side of the chart for a price, or from the bottom for a time. With a mouse, you can also point and click. Hold a line and drag it to move it, or tap its label to remove it. It can have as many times as you like, but only one price.' +
	['', ' Over the break-even line, it\'s a profit.', ' Over both break-even lines, it\'s always a profit. Between them, only what was made in the cheap season is.'][breakEvens(warehouse, chosenGood).length] + worthHint(warehouse, chosenGood) + ' (WIP)';

// the warehouses here, in the cart picker
function warehousePicks() {
	let warehouses = warehousesHere();
	return !warehouses.length ? '' : '<div class="cart-menu-row warehouse-row">' + warehouses.map( (warehouse, i)=> '<button class="cart-pick' + (warehouse == pickedWarehouse ? ' picked' : '') +
		'" data-warehouse="' + i + '" aria-pressed="' + (warehouse == pickedWarehouse) + '">' + oneWarehouse(warehouse, '', 'menu') + '<small>' + warehouse.name() + '</small><small>' + holdsWords(warehouse) + '</small></button>').join('') + '</div>';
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
		have[side] = warehouse.orders[side].times ? {at: warehouse.orders[side].times[0], times: warehouse.orders[side].times} : {price: warehouse.orders[side].price, order: true};
	return have;
}
// A line across the chart at what one costs, so what's above it is profit (the author, 2026-12-24). Two, if that goes by the season it's made in.
// On the chart of what a chain buys, or of its work, the line is the most that's worth instead (mostToPay). trader: the warehouse, or who hires
function drawBreakEven(good, trader, plans, layout, area) {
	let most = mostToPay(trader, good), selling = !most.length && trader instanceof Warehouse, lines = (selling ? breakEvens(trader, good) : most).map(line => Object.assign(line, {y: layout.getYLocation(line.cost)}) );
	if(!selling && lines.length > 1 && lines[0].y < area.top) lines = [{cost: lines[0].cost, y: lines[0].y}]; // both off the chart: the price hardly matters
	lines.forEach( ({cost, seasons, y}, i)=> { // with two, the cheap one's label is under it and the dear one's over it, so they never meet
		let up = lines.length == 1 || i == 1 ? y >= area.top + 24 : y > area.top + area.height - 24 && y - lines[1].y > 44;
		chartLine(plans, area, 'plan-price break-even' + (up ? ' label-up' : ''), {top: y, left: area.left, width: area.width},
			(!selling ? 'Worth up to ' : (seasons ? 'Made in ' + seasons.map(getSeasonName).join(' or ') + ', breaks' : 'Breaks') + ' even at ') + coins(cost, 2) + (!selling && seasons ? ' in ' + seasons.map(getSeasonName).join(' or ') : '') + (y < area.top ? ', over the top' : '') );
	});
}
// why it can't have an order for that good, or nothing
function cantOrder(warehouse, good) {
	let why = warehouse.whyNot(good);
	return why == 'holds' ? warehouse.name() + ' holds ' + warehouse.good : why == 'coming' ? warehouse.name() + ' has ' + warehouse.good + ' on its way' : '';
}
// a good's button, for the warehouse picked: stop its orders, or an order at today's price
function pressWarehouse(warehouse, good) {
	if(warehouse.good == good && warehouse.hasOrders() ) warehouse.clearOrder(warehouse.side() );
	else warehouse.setOrder(good, warehouse.side(), todaysPrice(good) );
	drawAll();
}
// whole coppers, so it's the price the player reads
const todaysPrice = (good)=> Math.max(round(viewed.marketPrices[good] || 0, 1), 1 / COPPER_IN);
function drawWarehouseButton(button, warehouse, good, price) {
	let mine = warehouse.good == good, side = warehouse.side(), order = mine && warehouse.orders[side], holds = mine ? warehouse.amount() : 0, sells = side == 'sell', taken = warehouse.whyNot(good);
	let text, can = true;
	if(order) text = 'Stop ' + side + 'ing ' + (order.times ? (order.times.length > 1 ? 'at ' + order.times.length + ' times' : 'in ' + timeOfYear(order.times[0]) ) : 'at ' + coins(order.price) );
	else if(taken) [text, can] = [(taken == 'holds' ? 'Holds ' + warehouse.good : capitalize(warehouse.good) + ' on its way'), false];
	else if(!price) [text, can] = ['None for sale yet', false];
	else if(sells) text = 'Sell ' + (holds || 'what comes in') + ' <span class="btn-price">at ' + coins(todaysPrice(good) ) + '</span>' + (holds ? gainWords(holds * todaysPrice(good) * keptFrom(warehouse.village, good) - warehouse.cost) : '');
	else if(warehouse.room(good) == 0) [text, can] = [warehouse.amount() == warehouse.size() ? 'Full' : 'Full, with what\'s on its way', false];
	else if(warehouse.holding.money < todaysPrice(good) ) [text, can] = ['No money in the holding', false];
	else text = 'Buy ' + warehouse.room(good) + ' <span class="btn-price">at ' + coins(todaysPrice(good) ) + '</span>';
	if(can && warehouse.good && !mine) text += ' instead'; // of what it's for now
	setHTML(button, text).prop('disabled', !can)
		.toggleClass('btn-dark', can && !order && !sells).toggleClass('btn-success', can && !order && sells).toggleClass('btn-warning', !!order)
		.toggleClass('btn-outline-dark', !can).removeClass('sold');
}
// next to the button at the top of the chart, only for one that's switched off: a price does nothing until it's on
function drawSwitchOn(button, warehouse) {
	button.toggle(!!warehouse && !warehouse.on);
}
function pressSwitchOn() {
	let warehouse = warehouseHere();
	if(warehouse) warehouse.setOn(true);
	drawAll();
}
// it buys or it sells, and this turns it around
function drawTurn(button, warehouse) {
	button.toggle(!!warehouse);
	if(warehouse) setHTML(button, '<i class="fas fa-exchange-alt"></i> It ' + warehouse.side() + 's').attr('title', 'Turn it around: ' + (warehouse.side() == 'buy' ? 'sell' : 'buy') + ' instead' + (warehouse.hasOrders() ? ', and stop its order' : '') );
}
function pressTurn() {
	if(chosenGood == 'labor') hiringFor = null; // see drawHiringFor
	if(chosenGood == 'labor') return drawAll();
	let warehouse = warehouseHere();
	if(warehouse) warehouse.turn();
	drawAll();
}
const warehouseHolds = (warehouse, good)=> warehouse.good == good && warehouse.amount() > 0 ? warehouse.amount() + ' <small>(paid ' + coins(warehouse.cost / warehouse.amount() ) + ' each)</small>' : '';
// under the chart: what's in it, what it's doing, and the money there is for it
function warehouseInWords(warehouse) {
	let {buy, sell} = warehouse.orders, order = buy || sell, idle = buy && !warehouse.hiring.price() ? ' <b>It needs workers to carry in what it buys: set what you\'ll pay, under Workers.</b>' : '', costs = !buy && outlookOf(warehouse); // while they set its price
	let does = !order ? 'It has no order.' : 'It ' + warehouse.side() + 's' + (order.times ? ' in ' + order.times.map(timeOfYear).join(', ').replace(/, ([^,]*)$/, ' and $1') : ' until it\'s ' + (buy ? 'full' : 'empty') ) + (order.times ? ', every year.' : ', again and again.') + (warehouse.on ? '' : ' <b>But it\'s switched off now.</b>');
	return '<b>' + warehouse.name() + '</b> (' + holdsWords(warehouse) + '). ' + does + idle + (costs ? ' Made in ' + getSeasonName(currentSeason) + ', each should cost you about ' + coins(costs.cost / costs.amount, 2) + '.' : ' The holding has ' + coins(warehouse.holding.money, 2, true) + ' to buy with.') + ' (WIP)';
}

// ---- the Holdings tab ----
function drawHoldings() {
	let holding = player.holdings[0]; // one for now, in Riverside
	$('#unlock-firms').toggle(!holding || !holding.firms.length);
	drawAddFirms();
	$('#holding').toggle(!!holding);
	if(!holding || !$('#holdings').hasClass('active') ) return;
	let here = holding.isHere();
	$('#holding-years').parent().toggle(holding.firms.length > 0 || shownYears(holding).length > 0); // the records are for what firms make
	if(hiringFor && !holding.boxes().includes(hiringFor) ) hiringFor = null;
	setHTML($('#holding-money'), coins(holding.money, 2, true) );
	$('.money-moves').each( (i, moves)=> {
		let there = $(moves).data('way') == 'in' ? player.inventory.money : holding.money;
		$(moves).find('button').each( (j, button)=> { $(button).prop('disabled', !here || !(there > 0) || there < Number($(button).data('amount') ) ); });
	});
	setHTML($('#holding-note'), here ? 'Your warehouses buy with this money, and what they sell goes back into it. They go on while you travel. (WIP)'
		: 'You have to be in ' + holding.village.name + ' to put money in, take it out, or change an order. (WIP)');
	drawRent(holding, here);
	if(!holding.boxes().includes(chosenBox) ) chosenBox = holding.warehouses[0]; // there's always one, so the board stays where it is
	if(joining && !holding.boxes().includes(joining.from) ) joining = null; // a lent firm that went back
	drawBoard();
	drawPanel();
	drawYears(holding);
	setHTML($('#holding-log'), (holding.log.slice(0, 8).map(entry => '<div>' + capitalize(dateOf(entry.tick) ) + ': ' + entry.who + {buy: ' bought ', sell: ' sold ', hire: ' hired '}[entry.side] +
		amountOfGood(entry.amount, entry.good) + ' at ' + coins(entry.money / entry.amount) + '</div>').join('') || 'None yet.') + (holding.earned ? '<div>In all, their sales have made ' + gainOrLoss(holding.earned) + (holding.rentPaid ? ', and ' + coins(holding.rentPaid) + ' went to rent' : '') + '.</div>' : '') );
}
// The rent for the land (the author, 2026-12-25): until when it's paid, what the next years cost, and the button for those once it's time
function drawRent(holding, here) {
	let rent = holding.rent(), out = holding.ranOut(), short = holding.rentShort(), until = dateOf(holding.paidTo), years = RENT_YEARS + ' years', parts = {};
	for(let box of holding.boxes().filter(paysRent) ) {
		let type = box instanceof Warehouse ? 'warehouse' : box.type();
		parts[type] = (parts[type] || 0) + 1;
	}
	let lent = holding.firms.filter(firm => firm.lent).map(firm => '<div>' + lentWords(firm) + '</div>').join('');
	let words = out ? '<span class="loss">The time on this land ran out in ' + until + '.</span> Everything stands still until you pay, and nothing gets lost.'
		: (holding.rentPaid ? 'The rent is paid until ' : 'This land is free for you until ') + until + '.';
	setHTML($('#holding-rent'), lent + '<div>' + words + ' ' + (out ? years : 'The next ' + years) + ' cost <b>' + coins(rent) + '</b>.</div><small>' +
		capitalizeFirst(Object.keys(parts).map(type => (parts[type] > 1 ? parts[type] + ' ' + plural(type) : type) + ' ' + coins(parts[type] * rentOf(type) ) ).join(', ') ) + '.' + (holding.rentOpen() ? '' : ' You can pay in the last year.') + ' (WIP)</small>' +
		(!holding.rentOpen() ? '' : '<div><button class="btn btn-sm ' + (out ? 'btn-dark' : 'btn-outline-dark') + '"' + (here && !short ? '' : ' disabled') + '>Pay ' + coins(rent) + ' for ' + years + '</button> <small>' +
			(!here ? 'You have to be there to pay.' : short ? 'You need ' + coins(short) + ' more.' : player.inventory.money >= rent ? 'It comes out of your own money, not the holding\'s.' : 'You don\'t have enough on you, so ' + coins(roundMoney(rent - player.inventory.money) ) + ' comes out of the holding\'s money.') + '</small></div>') );
}
// how long a firm is still theirs to run: always in view, as it's a limited time (holdings.js)
const lentWords = (firm)=> '<i class="fas fa-hourglass-half"></i> ' + firm.name() + ' is yours to run for <b>' + (firm.lent.until - ticks) + ' ticks</b> more, until ' + dateOf(firm.lent.until) + '. (WIP)';
function boardBox(box, i, cell) {
	let {col, row} = box.at, place = 'left: ' + col * cell + 'px; top: ' + row * CELL_HEIGHT + 'px; width: ' + (cell - 8) + 'px', firm = !(box instanceof Warehouse);
	let classes = (!box.on || box.holding.ranOut() ? ' off' : '') + (joining && !box.holding.whyNotLine(joining.from, box, joining.good) ? ' can-go' : '') + ( (joining ? joining.from : chosenBox) == box ? ' chosen' : '');
	return '<div class="board-box holding-card' + classes + '" data-box="' + i + '" style="' + place + '"><button class="box-head" aria-pressed="' + (chosenBox == box) + '" title="' + box.name() + ': ' + boxState(box).toLowerCase() + '">' +
		(firm ? firmPicture(box) : oneWarehouse(box, '', 'box', false) ) + stopMark(box) + priorityMark(box) + '<small>' + box.name() + '</small>' + (firm ? '' : chainCost(box) ) + '</button></div>';
}
const boxState = (box)=> box instanceof Warehouse ? capitalize(holdsWords(box) ) + (box.holding.ranOut() ? '. The rent has run out' : box.on ? '' : '. Switched off') : firmStateWords(box);
// who gets goods first when several boxes want the same (the author, 2026-12-25). Only once there's more than the story's first two warehouses, which have nothing to share
const hasPriorities = (holding)=> holding.boxes().length > 2;
const priorityMark = (box)=> box.priority == PRIORITY_AT_START ? '' : '<i class="fas fa-angle-' + (box.priority > PRIORITY_AT_START ? 'up' : 'down') + ' priority-mark" title="' + capitalize(PRIORITIES[box.priority]) + ' priority"></i>';
function priorityButtons(box, off) {
	return !hasPriorities(box.holding) ? '' : '<div class="box-priority"><span>Priority</span><div class="btn-group btn-group-sm" role="group" aria-label="Priority">' + PRIORITIES.map( (name, i)=>
		'<button class="btn ' + (box.priority == i ? 'btn-dark' : 'btn-outline-dark') + '" data-priority="' + i + '" aria-pressed="' + (box.priority == i) + '"' + off + '>' + capitalize(name) + '</button>').join('') + '</div><small>' +
		['The others get goods and workers first.', 'It shares goods evenly with the others.', 'It gets goods and workers before the others.'][box.priority] + ' (WIP)</small></div>';
}
const onButton = (box, off)=> '<button class="btn btn-sm box-on ' + (box.on ? 'btn-outline-dark' : 'btn-dark') + '"' + off + '>Switch ' + (box.on ? 'off' : 'on') + '</button>';
// The box selected, always in the same place above the board. It doesn't follow the page as that scrolls (the author, 2026-12-25)
function drawPanel() {
	let box = chosenBox, firm = !(box instanceof Warehouse), panel = $('#box-panel'), height = panel.outerHeight();
	if(joining) {
		let was = panel.hasClass('joining') ? height + parseFloat(panel.css('margin-top') ) : height;
		setHTML(panel.addClass('joining'), joiningWords() );
		return panel.css('margin-top', Math.max(0, was - panel.outerHeight() ) );
	}
	panel.removeClass('joining').css('margin-top', '');
	setHTML(panel, '<div class="panel-head">' + (firm ? firmPicture(box) : oneWarehouse(box, '', 'panel', false) ) + '<span><b>' + box.name() + '</b><br>' + (firm ? stoppedWords(box) : '') + boxState(box) +
		(!firm && box.amount() > 0 ? '<br><small>Paid ' + coins(box.cost / box.amount() ) + ' each</small>' : '') + '</span></div>' + (firm ? firmMore(box) : warehouseMore(box) ) );
}
// some figures side by side, each under its name: [words, figure, classes]
const panelCells = (cells)=> '<div class="panel-cells">' + cells.map( ([words, figure, classes=''])=> '<span class="' + classes + '"><small>' + words + '</small>' + figure + '</span>').join('') + '</div>';
const amountOfGood = (amount, good)=> amount + ' ' + (amount == 1 && ['tools', 'books'].includes(good) ? good.slice(0, -1) : good); // 1 tool
// a firm: its trade's picture with a bar for how full its shelf is, and above it what it makes, faded while there's none on the shelf
function firmPicture(firm) {
	let full = Math.max(...firm.products().map(good => firm.inventory[good] / firm.shelf(good) ) );
	return '<span class="cart-with firm-picture"><span class="cart-body">' + getSprite(firm.type(), 'md') + '<span class="firm-shelf"><span style="width: ' + Math.round(Math.min(1, full) * 100) + '%"></span></span></span>' +
		'<span class="cart-goods">' + firm.products().map(good => '<span' + (firm.inventory[good] > 0 ? '' : ' class="faded"') + '>' + getSprite(good, 'xs') + '</span>').join('') + '</span></span>';
}
// in its panel, when it's full: the same words as for a chain's last warehouse
function stoppedWords(firm) {
	let stop = fullStop(firm);
	return !stop ? '' : '<span' + (stop.calm ? '' : ' class="loss"') + '><i class="fas fa-pause"></i> Production ' + (stop.calm ? 'is resting' : 'stopped') + '.</span> ';
}
function firmStateWords(firm) {
	let waits = firm.waitsFor(), goes = waits && firm.holding.openLines().find(line => line.from == firm && line.good == waits.good);
	return !waits ? 'Working' : {rent: 'The rent has run out', off: 'Switched off', full: 'Full: its ' + waits.good + (goes ? ' waits for room at ' + goes.to.name() : ' has no line to go along'), input: 'Waiting for ' + waits.good, coming: 'Waiting for ' + waits.good + ', on the way', price: 'Waiting for workers: set what you\'ll pay',
		money: 'The holding can\'t pay for workers', hands: 'Nobody works for what you pay'}[waits.why];
}
// Its goods to send along a line, a button each. A free warehouse can be for anything the firms use
function sendButtons(box, goods, off) {
	return goods.map(good => '<button class="btn btn-sm btn-outline-dark box-send" data-good="' + good + '"' + off + '>' + getSprite(good, 'xs') + ' Send ' + good + ' to&hellip;</button>').join(' ');
}
// the holding's one price for work, from any box that hires, and from a chain's last warehouse, where its costs are summed up
// hires: does this box itself? Then it can have its own price
function hireButton(box, hires=true) {
	let {holding} = box, price = holding.hiring.price(), own = hires && box.hiring.own(), off = holding.isHere() ? '' : ' disabled', button = (words, dark, forIt)=> '<button class="btn btn-sm firm-hire ' + (dark ? 'btn-dark' : 'btn-outline-dark') + '"' + (forIt ? ' data-own="1"' : '') + off + '>' + words + '</button>';
	return own ? button('It pays workers up to ' + coins(own), false, true) : button(price ? 'Pay workers up to ' + coins(price) : 'Set what you\'ll pay workers', !price) + (hires && price ? ' ' + button('Its own price for workers', false, true) : '');
}
// A chain that also sells what it has over earns more: 29 gold a year for a farm, mill and baker in test games, and 21 without
function spareWords(firm) {
	return firm.products().filter(good => onlyTakers(firm, good) ).map(good => {
		let takers = onlyTakers(firm, good), names = takers.map(box => box.name() ).join(' and ');
		return '<div class="spare"><small>All its ' + good + ' goes to ' + names + ', so it stops when ' + (takers.length > 1 ? 'those have' : names + ' has') + ' enough. A warehouse could sell the rest: send it some ' + good + ' too, and give ' + names + ' a high priority. (WIP)</small></div>';
	}).join('');
}
function firmMore(firm) {
	let off = firm.holding.isHere() ? '' : ' disabled', amounts = (list)=> list.map( ([good, amount])=> '<span class="box-amount">' + getSprite(good, 'xs') + ' ' + amountOfGood(whole(amount), good) + '</span>').join(' ');
	let has = firm.inputs().concat('labor', firm.products() ).filter(good => firm.inventory[good] > 0).map(good => [good, firm.inventory[good]]);
	let thrown = firm.products().filter(good => firm.throwsOut(good) );
	return '<div class="panel-more">' + panelCells([['A run uses', amounts(Object.entries(firm.produceCost) )], ['and makes about, in ' + getSeasonName(currentSeason), amounts(firm.products().map(good => [good, expectedOutput(firm, good)]) )],
			['It has', amounts(has) || 'nothing yet'], ['It worked on', partWords(firm.days.filter(day => day).length / firm.days.length, firm.days.length)] ]) + (thrown.length ? '<small>Nothing takes its ' + thrown.join(' or its ') + ', so it throws out what it has no room for. (WIP)</small>' : '') + spareWords(firm) + priorityButtons(firm, off) + '</div>' +
		'<div class="box-buttons">' + sendButtons(firm, firm.products(), off) + ' ' + hireButton(firm) +
		' ' + onButton(firm, off) + '</div>';
}
// and on the small box, what the chain costs in all, for one of its good, so it can be held against a price (the author, 2026-12-24).
// Red when it's more than it sells for
function chainCost(warehouse) {
	let outlook = outlookOf(warehouse);
	return outlook ? '<small class="chain-cost' + (outlook.gain < 0 ? ' loss' : '') + '">costs ' + coins(outlook.cost / outlook.amount, 2) + '</small>' : '';
}
// at the end of a chain: what it should make, and what that costs (the author, 2026-12-24)
function outlookWords(warehouse) {
	let outlook = outlookOf(warehouse);
	if(!outlook) return '';
	let {amount, parts, cost, sells, kept, gain} = outlook, {sell} = warehouse.orders;
	let others = [WINTER, SPRING, SUMMER, FALL].filter(season => season != currentSeason).map(season => [season, outlookOf(warehouse, season).gain]), varies = others.some( ([season, other])=> Math.abs(other - gain) > 0.02 * cost);
	return '<div class="outlook"><small>Expected for ' + amount + ' ' + warehouse.good + (varies ? ' made in ' + getSeasonName(currentSeason) : '') + ' (WIP)</small>' +
		panelCells(Object.keys(parts).sort( (a, b)=> parts[b] - parts[a]).map(good => [capitalize(good), coins(parts[good], 2)]).concat([
			['Costs in all', '<b>' + coins(cost, 2) + '</b>', 'outlook-sum'], ['For each', '<b>' + coins(cost / amount, 2) + '</b>'],
			['Sells for' + (sell && !sell.times ? '' : ', usually') + (kept < 1 ? ', after the market tax' : ''), coins(sells, 2)], [gain < 0 ? 'Loses' : 'Makes', gainOrLoss(gain), 'outlook-sum'] ]) ) +
		(varies ? '<div><small>' + capitalize(others.map( ([season, other])=> getSeasonName(season) + ' ' + gainOrLoss(other) ).join(', ') ) + '</small></div>' : '') + yearWords(warehouse) + dearestWords(warehouse) +
		'<button class="btn btn-sm btn-outline-dark show-steps" aria-expanded="' + stepsShown + '"><i class="fas fa-chevron-' + (stepsShown ? 'down' : 'right') + '"></i> Step by step</button>' + (stepsShown ? stepsTable(warehouse) : '') + '</div>';
}
// Which price to be choosy about: the one that makes up the most of the cost (the author, 2026-12-25: a hint, and a way to see it). Its chart shows the most it's worth
function dearestWords(warehouse) {
	let part = dearestPart(warehouse);
	if(!part) return '';
	let {box, good, share} = part;
	return '<div class="dearest"><small>' + (share >= 0.5 ? 'Most' : 'The biggest part') + ' of the cost is ' + box.name() + '\'s ' + (good == 'labor' ? 'workers' : good) + ' (' + Math.round(share * 100) + '%), so that\'s the price to be choosy about. (WIP)</small> ' +
		'<button class="btn btn-sm btn-outline-dark see-price">See what it\'s worth</button></div>';
}
function seeDearest() {
	let {box, good} = dearestPart(chosenBox);
	if(good == 'labor') [hiringFor, chosenGood] = [box, good];
	else pickWarehouse(box.number - 1);
	showChart();
}
// over a whole year: what one costs to make, on average, and what it has sold for here (the author, 2026-12-25)
function yearWords(warehouse) {
	let costs = [WINTER, SPRING, SUMMER, FALL].map(season => { let {cost, amount} = outlookOf(warehouse, season); return cost / amount; }), prices = yearPrices(warehouse.village, warehouse.good);
	return '<div><small>Over a year, each costs ' + coins(costs.reduce( (sum, cost)=> sum + cost, 0) / costs.length, 2) + ' on average' +
		(prices ? ' and sells for ' + coins(prices.average, 2) + ', from ' + coins(prices.least, 2) + ' to ' + coins(prices.most, 2) : '') + '. (WIP)</small></div>';
}
let stepsShown = false;
// what each box on the way adds to the cost of one, and what that makes so far (the author, 2026-12-25)
function stepsTable(warehouse) {
	let sum = 0, rows = costSteps(warehouse, warehouse.good).filter( ({adds})=> Object.keys(adds).length > 0).map( ({box, adds})=> {
		let more = Object.values(adds).reduce( (all, cost)=> all + cost, 0);
		sum += more;
		return '<tr><td>' + box.name() + '</td><td>' + Object.keys(adds).filter(good => adds[good] >= 0.05).sort( (a, b)=> adds[b] - adds[a]).map(good => '<span class="box-amount">' + getSprite(good, 'xs') + ' ' + coins(adds[good], 2) + '</span>').join(' ') + '</td><td><b>' + coins(sum, 2) + '</b></td></tr>';
	});
	return '<table class="steps-table"><tr><th>For one ' + goodOne(warehouse.good) + '</th><th>Pays for</th><th>So far</th></tr>' + rows.join('') + '</table>';
}
const goodOne = (good)=> ['tools', 'books'].includes(good) ? good.slice(0, -1) : good;

// ---- the records of a chain's years, the best first (the author, 2026-12-25: "keep track of your best and worst years, like with trades") ----
const openYears = new Set(); // the records they've tapped open
const YEARS_SHOWN = 3;       // the best ones, and as many of the worst, until they ask for all
let allYears = false;
// [{warehouse, year}]: those going on first, and then the full ones, the best first
function shownYears(holding) {
	let going = holding.warehouses.filter(warehouse => warehouse.year).map(warehouse => ({warehouse, year: warehouse.year}) );
	return going.concat(holding.warehouses.reduce( (all, warehouse)=> all.concat(warehouse.years.map(year => ({warehouse, year}) ) ), []).sort( (a, b)=> yearMade(b.year) - yearMade(a.year) ) );
}
const planPrice = (price)=> !price ? 'no price' : Array.isArray(price) ? 'in ' + price.map(timeOfYear).join(' and ') : 'at ' + coins(price);
function drawYears(holding) {
	let all = shownYears(holding), going = all.filter( ({year})=> !year.end), full = all.filter( ({year})=> year.end), few = full.length > 2 * YEARS_SHOWN && !allYears;
	let row = ({warehouse, year})=> {
		let open = openYears.has(year), rank = full.findIndex(other => other.year == year), {sell, buys, pay, own, off} = year.plan;
		let mark = !year.end || full.length < 2 ? '' : rank == 0 ? ' <span class="best-trip"><i class="fas fa-star"></i> Best</span>' : rank == full.length - 1 ? ' <span class="worst-year">Worst</span>' : '';
		return '<button class="read-row trip-row year-row" data-warehouse="' + warehouse.number + '" data-year="' + year.start + '" aria-expanded="' + open + '"><i class="fas fa-chevron-' + (open ? 'down' : 'right') + '"></i>' + getSprite(year.good, 'xs') +
			' <b>' + (year.end ? '' : 'This year so far ') + '</b>' + gainOrLoss(yearMade(year) ) + mark + '<small>' + warehouse.name() + ', from ' + dateOf(year.start) + ', worked on ' + Math.round(100 * year.worked / Math.max(1, year.days) ) + '% of days</small></button>' + (!open ? '' : '<div class="trip-card">' +
			panelCells([['Sold', amountOfGood(year.sold, year.good)], ['For', coins(year.money, 2)], ['Costs', coins(year.cost, 2)] ].concat(year.lost >= 0.05 ? [['Wasted work', coins(year.lost, 2)]] : [], year.sold > 0 ? [['Each cost', coins(year.cost / year.sold, 2)], ['Each sold for', coins(year.money / year.sold, 2)]] : [], [['Made', gainOrLoss(yearMade(year) ), 'outlook-sum']]) ) +
			'<small>' + capitalizeFirst(year.trades.join(', ') ) + '. ' + (sell ? 'It sold ' + year.good + ' ' + planPrice(sell) : 'It had no price for its ' + year.good) + Object.keys(buys).map(good => ', bought ' + good + ' ' + planPrice(buys[good]) ).join('') + (pay ? ', and paid workers up to ' + coins(pay) : '') + '.' +
				(Object.keys(own).length ? ' With their own price for workers: ' + Object.keys(own).map(name => name + ' at ' + coins(own[name]) ).join(', ') + '.' : '') + (off.length ? ' Switched off: ' + off.join(', ') + '.' : '') +
				(year.changes ? ' You changed the plan ' + (year.changes == 1 ? 'once' : year.changes + ' times') + (year.end ? ', and these were the last prices.' : '.') : '') + ' (WIP)</small></div>');
	};
	let shown = few ? full.slice(0, YEARS_SHOWN).concat(full.slice(-YEARS_SHOWN) ) : full;
	setHTML($('#holding-years'), !all.length ? 'Once firms bring goods to a warehouse that sells them, each full year is kept here. (WIP)' : going.concat(shown).map(row).join('') + (!full.length ? '<small>A year is kept once it\'s full. Another chain starts a new one, and another price doesn\'t. (WIP)</small>' : '') +
		(full.length > 2 * YEARS_SHOWN ? '<button class="btn btn-sm btn-outline-dark all-years">' + (allYears ? 'Only the best and the worst' : 'Show all ' + full.length + ' years') + '</button>' : '') );
}
// ---- how much a chain works (the author, 2026-12-25) ----
const partWords = (part, days)=> days ? Math.round(part * 100) + '% of ' + (days < DAYS_KEPT ? 'days so far' : 'the last year') : 'no day yet';
// why it stands still, and that it's as it should be if it's only waiting for a better price or the right time: working little is how they earn the
// most, so nothing here should sound like a firm ought to work more (the author, 2026-12-25)
function stopWords({box, why, good, calm}) {
	let name = box.name(), order = box instanceof Warehouse && box.orders[box.side()], sells = box instanceof Warehouse && box.side() == 'sell', now = good && box.village.priceOf(good), old = good && priceReport(box.village, good), at = old && old.stale ? 'last sold for ' + coins(now) : 'is at ' + coins(now);
	return ({
		order: name + (sells ? ' is full and has no price to sell at' : ' has no order to buy ' + good),
		time: name + (sells ? ' is full, and sells in ' : ' buys ' + good + ' in ') + (order && order.times ? timeOfYear(order.times[0]) : ''),
		low: !order ? '' : sells ? name + ' is full. It asks ' + coins(order.price) + ', and ' + good + ' ' + at : name + ' pays ' + coins(order.price) + ' for ' + good + ', and it ' + at, // all of these are put in words, whichever it is, so without an order too
		buyers: sells ? name + ' is full, and waits for buyers' : 'nobody sells ' + good + ' to ' + name + ' now',
		rent: 'The rent for the land has run out', off: name + ' is switched off', noline: name + ' needs a line that brings it ' + good, loop: name + ' needs ' + good + ', and that\'s made with what it makes itself. Bring in the first ' + good + ' from a warehouse', full: name + '\'s ' + good + ' has no line to go along',
		price: name + ' needs workers: set what you\'ll pay', money: 'the holding can\'t pay for workers', hands: 'nobody works for what you pay now',
	}[why] || '') + '.' + (calm && why != 'off' ? ' That\'s normal: your firms rest until it pays to work.' : why == 'low' ? ' It hasn\'t been ' + (sells ? 'that dear' : 'that cheap') + ' here in the last year.' : '');
}
function uptimeWords(warehouse) {
	let uptime = uptimeOf(warehouse);
	if(!uptime) return '';
	let {part, last, stop} = uptime, days = Math.max(...firmsBehind(warehouse).map(firm => firm.days.length) );
	return '<div class="uptime"><b>' + (!(last > 0) ? 'Production hasn\'t started' : stop ? '<i class="fas fa-pause"></i> Production ' + (stop.calm ? 'is resting' : 'stopped') : '<i class="fas fa-play"></i> Production is going') + '</b>' + (days ? ' <small>Its firms worked on ' + partWords(part, days) + '.</small>' : '') +
		(stop ? '<div' + (stop.calm ? '' : ' class="loss"') + '><small>' + capitalizeFirst(stopWords(stop) ) + ' (WIP)</small></div>' : '') + '</div>';
}
// on the small box: grey while it's only resting, red when it needs the player
function stopMark(box) { // and on a firm that's full
	let uptime = box instanceof Warehouse && uptimeOf(box), stop = uptime ? uptime.stop : box instanceof Warehouse ? null : fullStop(box);
	return stop ? '<i class="fas fa-pause stop-mark' + (stop.calm ? '' : ' loss') + '" title="Production ' + (stop.calm ? 'is resting' : 'stopped') + '"></i>' : '';
}
// ---- what a warehouse is for ----
// Shown right in the panel, and an empty one can be changed there. The goods the firms here use or make come first
function goodsToChoose(warehouse) {
	let {owner, holding, village} = warehouse, all = Object.keys(village.marketPrices).filter(good => !CANT_CARRY.includes(good) && isOpen(owner, 'goods', good) && !warehouse.whyNot(good) );
	let ours = holding.firms.reduce( (goods, firm)=> goods.concat(firm.inputs(), firm.products() ), []);
	return all.filter(good => ours.includes(good) ).concat(all.filter(good => !ours.includes(good) ) );
}
function warehouseGoodWords(warehouse, off) {
	let {good} = warehouse;
	if(warehouse.amount() > 0) return '<div><small>Once it\'s empty, you can use it for another good. (WIP)</small></div>';
	return '<div class="warehouse-good">' + (good ? 'It\'s for ' + getSprite(good, 'xs') + ' <b>' + good + '</b>' : 'It\'s free for any good') + ' <button class="btn btn-sm btn-outline-dark warehouse-choose" aria-expanded="' + choosingGood + '"' + off + '>' +
		(choosingGood ? 'Never mind' : good ? 'Change' : 'Choose') + '</button></div>' + (!choosingGood ? '' : '<div class="box-buttons goods-to-choose">' + goodsToChoose(warehouse).filter(other => other != good).map(other =>
			'<button class="btn btn-sm btn-outline-dark warehouse-for" data-good="' + other + '"' + off + '>' + getSprite(other, 'xs') + ' ' + other + '</button>').join('') + '</div>');
}
// one that only passes goods on from a line to a line needs none
function noOrderWords(warehouse) {
	let lines = warehouse.holding.openLines(), comes = lines.some(line => line.to == warehouse), goes = lines.some(line => line.from == warehouse);
	return comes && goes ? 'No order. It passes its ' + warehouse.good + ' on.' : comes || goes ? '<span class="loss">It needs a price to ' + warehouse.side() + ' ' + warehouse.good + ' at. (WIP)</span>' : 'No order';
}
// its orders, and what can be done with it
function warehouseMore(warehouse) {
	let {buy, sell} = warehouse.orders, off = warehouse.holding.isHere() ? '' : ' disabled';
	let side = warehouse.side(), order = buy || sell, stop = (words, at)=> '<div>' + words + '<button class="btn btn-sm btn-outline-dark warehouse-stop" data-side="' + side + '"' + (at ? ' data-at="' + at + '"' : '') + off + '>Stop</button></div>';
	let toPrices = (words, look)=> '<button class="btn btn-sm warehouse-prices ' + look + '" title="Change it on the Market tab"' + off + '>' + words + '</button>'; // the price itself, if it has one
	let lines = !order ? [] : order.times ? order.times.map( (at, i)=> stop('<span>' + timeWords(side, at, warehouse.good) + (i == 0 && order.until ? ' <small>(now)</small>' : '') + '</span>', at) ) : [stop(toPrices('<i class="fas fa-pen"></i> ' + priceWords(side, order.price, warehouse.good), 'btn-outline-dark') )];
	if(buy && warehouse.room() > 0 && warehouse.waitsFor() != 'money' && warehouse.holding.money < buy.price) lines.push('<div class="loss">The holding doesn\'t have the money to buy more. (WIP)</div>');
	let waits = warehouse.waitsFor();
	if(waits) lines.push('<div><span class="loss">' + {price: 'It needs workers to carry in what it buys.', money: 'The holding can\'t pay for workers.', hands: 'Nobody carries for what you pay.'}[waits] + ' (WIP)</span>' +
		'</div>');
	let sends = warehouse.good ? [warehouse.good] : [...new Set(warehouse.holding.firms.reduce( (all, firm)=> all.concat(firm.inputs() ), []) )];
	return '<div class="panel-more"><div class="warehouse-orders">' + (lines.join('') || (changedNote ? '<span class="loss">' + changedNote + '</span>' : noOrderWords(warehouse) ) ) + '</div>' +
		(order && !order.times ? '' : '<div class="set-price">' + toPrices(order ? 'Add a time or change it' : 'Set a price', order ? 'btn-outline-dark' : 'btn-dark') + '</div>') +
		(off ? '<div><small>You have to be in ' + warehouse.village.name + ' to change its price. (WIP)</small></div>' : '') + warehouseGoodWords(warehouse, off) + uptimeWords(warehouse) + outlookWords(warehouse) + priorityButtons(warehouse, off) + '</div>' +
		'<div class="box-buttons">' + sendButtons(warehouse, sends, off) + (buy || outlookOf(warehouse) ? ' ' + hireButton(warehouse, !!buy) : '') + ' ' + onButton(warehouse, off) + '</div>';
}
