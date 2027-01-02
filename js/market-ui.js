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

const SAME_PRESS = 300; // milliseconds: pressed again this quickly, it's a double click, the same press. Slower, it cancels
let lastPress = {};     // good -> when its trade button was last pressed


// what's on the Market: every good, and with firms of their own here, work
const marketGoods = ()=> player.goods().concat('labor');
const onMarket = (good)=> good == 'labor' ? !!hiringHere() : isOpen(player, 'goods', good);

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

	for(let good of marketGoods() ) {
		let row = $('#market-' + good);
		row.click( ()=> {
			chosenGood = good;
			drawMarketTable();
		});
		row.find('.trade-btn').click( (evt)=> {
			evt.stopPropagation();
			pressTrade(good);
		});
	}
	// the strip at the top of the chart, for the chosen good (the author, 2026-12-21): its trade button, or with plans, Cancel plans
	// and Sell now (or Buy now)
	$('#good-strip .strip-trade').click( ()=> pressTrade(chosenGood) );
	$('#good-strip .strip-on').click(pressSwitchOn); // for a warehouse (holdings-ui.js)
	$('#good-strip .strip-turn').click(pressTurn);
	$('#good-strip .strip-cancel').click( ()=> {
		cancelPlans(chosenGood);
		player.calledOff();
		resetTradeTable();
		drawPlayerUI();
	});
	$('#good-strip .strip-now').click( ()=> {
		let good = chosenGood, side = player.sideFor(good);
		if(Date.now() - (lastPress[good] || 0) < SAME_PRESS) return;
		lastPress[good] = Date.now();
		dropNextPlan(good, side);
		if(ourOrder(good) ) player.setOrder(good, 'buy', 0); // whatever else was going on for these carts
		player.easyOrder(good, side);
		resetTradeTable();
		drawPlayerUI();
	});
}

// a good's trade button, on its row or in the strip: sell what the carts picked hold, otherwise buy as much as fits; or cancel
function pressTrade(good) {
	// a double click is one press, so it doesn't call the trade straight off again. A second press after that cancels,
	// for a quick change of mind (the author, 2026-12-21)
	if(Date.now() - (lastPress[good] || 0) < SAME_PRESS) return;
	lastPress[good] = Date.now();
	if(good == 'labor') return pressHiring();
	if(warehouseHere() ) return pressWarehouse(warehouseHere(), good);
	if(player.orders[good] || player.plans[good]) {
		if(player.orders[good]) player.setOrder(good, 'buy', 0); // cancel
		else { delete player.plans[good]; delete player.laterPlans[good]; } // cancel the plans, later years' too
		player.calledOff();
	}
	else
		player.easyOrder(good, player.sideFor(good) ); // for the carts picked at now on the chart (the cart picker in map-ui.js)
	resetTradeTable();
	drawPlayerUI();
}
// the plans of the carts picked for this good, this year's and later years', and the trade one of them has started
function cancelPlans(good) {
	let order = ourOrder(good);
	if(order && (order.planned || order.fromPlan) ) player.setOrder(good, order.side, 0);
	delete player.plans[good];
	delete player.laterPlans[good];
}
// Sell now (or Buy now) takes the place of the next plan on that side only, and the rest go on as planned (the author, 2026-12-21):
// this year's plan on that side, or else the soonest one in a later year
function dropNextPlan(good, side) {
	let order = ourOrder(good);
	if(order && order.side == side && (order.planned || order.fromPlan) ) return; // the next one is already going on: it's the one replaced
	let plans = player.plans[good];
	if(plans && plans[side]) {
		delete plans[side];
		if(!plans.buy && !plans.sell) delete player.plans[good];
		return;
	}
	let later = (player.laterPlans[good] || []).find(plan => plan.side == side);
	if(!later) return;
	player.laterPlans[good] = player.laterPlans[good].filter(plan => plan != later);
	if(!player.laterPlans[good].length) delete player.laterPlans[good];
}
// is there a plan for this good, for the carts picked, or a trade one of them started?
const hasPlans = (good)=> !!(player.plans[good] || player.laterPlans[good] || (ourOrder(good) && (ourOrder(good).planned || ourOrder(good).fromPlan) ) );

function drawGoodStrip(good) {
	let strip = $('#good-strip'), here = viewed == player.village, report = priceReport(viewed, good, seenUntil(viewed) );
	setHTML(strip.find('.strip-price'), report ? priceNow(report) : '&ndash;');
	setHTML(strip.find('.strip-tag'), report ? levelTag(report, good) : '');
	let warehouse = here && warehouseHere();
	drawSwitchOn(strip.find('.strip-on'), good == 'labor' ? null : warehouse);
	if(good != 'labor') hiringFor = null;
	good == 'labor' ? drawHiringFor(strip.find('.strip-turn'), here) : drawTurn(strip.find('.strip-turn'), warehouse);
	let planned = here && !traderHere(good) && hasPlans(good), side = player.sideFor(good);
	strip.find('.strip-trade').toggle(!planned);
	if(!planned) drawTradeButton(strip.find('.strip-trade'), good, here);
	strip.find('.strip-cancel').toggle(planned);
	setHTML(strip.find('.strip-now').toggle(planned && !!viewed.marketPrices[good]), side == 'sell' ? 'Sell now' : 'Buy now')
		.toggleClass('btn-success', side == 'sell').toggleClass('btn-dark', side == 'buy');
}

// a price nobody has paid lately is an old one: grey, with what it is beside it in place of cheap or dear (the author's words, 2026-12-26)
const unsoldWords = (good)=> good == 'labor' ? 'none hired lately' : 'none sold lately';
const lastPaid = (report)=> report.soldAt > ticks - YEAR_LENGTH ? timeOfYear(report.soldAt) : dateOf(report.soldAt);
const priceNow = (report)=> report.stale ? '<span class="old-price" title="The last price anyone paid' + (report.soldAt === undefined ? '' : ', in ' + lastPaid(report) ) + '">' + coins(report.price) + '</span>'
	: TREND_ARROWS[report.trend] + ' ' + coins(report.price);
const levelTag = (report, good)=> report.stale ? '<span class="level level-unsold">' + unsoldWords(good) + '</span>'
	: '<span class="level level-' + report.level + '" title="Usually about ' + coinsText(report.usual) + '">' + report.level + '</span>';

const TREND_ARROWS = {'rising': '<i class="fas fa-arrow-up"></i>', 'falling': '<i class="fas fa-arrow-down"></i>', 'steady': ''};

function drawMarketTable() {
	if(!$('#market').hasClass('active') ) return;
	if(!onMarket(chosenGood) && chosenGood == 'labor') chosenGood = 'wheat'; // they've left the village their firms are in
	let here = viewed == player.village;
	let wait = viewed.ticksToMarket() + 1;
	$('#market-note').html( (player.notice ? '<b>' + player.notice + '</b><br>' : '') + (here && (player.carts.length > 1 || warehouseHere() ) ? pickedInWords() + ' ' : '') + (here ? 'Market in ' + viewed.name + ' in ' + wait + (wait == 1 ? ' tick' : ' ticks') + '. Click a good to see more about it.'
		: 'Prices in ' + viewed.name + (seenUntil(viewed) == ticks ? ' today. ' : ' from ' + (ticks - seenUntil(viewed) ) + (ticks - seenUntil(viewed) == 1 ? ' tick ago. ' : ' ticks ago. ') ) +
			whereIsCart() ) );

	Object.keys(GOOD_GROUPS).forEach( (group, i)=> {
		let goods = GOOD_GROUPS[group].filter(onMarket), folded = foldedGroups.has(group);
		let row = $('#market-table .good-group').eq(i).toggle(goods.length > 0).toggleClass('folded', folded);
		row.find('.fold-btn').attr('aria-expanded', !folded);
		// what's inside, so nothing in the cart is forgotten
		row.find('.folded-goods').html(!folded ? '' : goods.map(good => getSprite(good, 'xs') + ' ' + (player.inventory[good] > 0 ? '<b>' + player.inventory[good] + ' ' + good + ' in cart</b>' : good) ).join(' &nbsp; ') );
	});
	let warehouse = here && warehouseHere();
	setHTML($('#market-table th.in-cart'), warehouse ? 'Stored' : 'In cart');
	let isFolded = (good)=> [...foldedGroups].some(group => GOOD_GROUPS[group].includes(good) );
	for(let good of marketGoods() ) {
		let row = $('#market-' + good);
		row.toggle(onMarket(good) && !isFolded(good) );
		let report = priceReport(viewed, good, seenUntil(viewed) );
		row.toggleClass('chosen', good == chosenGood);
		let cargo = player.cargo[good];
		setHTML(row.find('.in-cart'), good == 'labor' ? '' : warehouse ? warehouseHolds(warehouse, good) : cargo ? cargo.amount + ' <small>(paid ' + coins(cargo.cost / cargo.amount) + ' each)</small>' : '');
		drawTradeButton(row.find('.trade-btn'), good, here);
		if(!report) {
			setHTML(row.find('.price'), '&ndash;');
			row.find('.tag, .spark').each( (i, cell)=> { setHTML($(cell), ''); }); // not the last village's
			continue;
		}
		setHTML(row.find('.price'), priceNow(report) );
		setHTML(row.find('.tag'), levelTag(report, good) );
		setHTML(row.find('.spark'), sparkline(salesOf(viewed, good, ticks - YEAR_LENGTH, seenUntil(viewed) ), ticks - YEAR_LENGTH, ticks) );
	}
	drawGoodDetail();
}

// so nobody sells at a loss without knowing it: what selling all of it at about this price would gain, as "up 12g" or "down 3s",
// on a line of its own under the button's text. Nothing with none in the cart
// amount: how much would be sold, all of it unless it's said
function likelyGain(good, price, amount=player.inventory[good]) {
	let cargo = player.cargo[good];
	if(!cargo || !(player.inventory[good] > 0) || !price || !(amount > 0) ) return '';
	return gainWords(amount * price * EASY_SELL * keptFrom(viewed, good) - cargo.cost * amount / cargo.amount);
}
// what the town takes of a sale (politics.js). Nothing for a good that isn't taxed
const taxWords = (village, good)=> isTaxed(good) ? ['Whoever sells ' + good + ' here pays the nobles ' + Math.round(village.taxRate * 100) + '% of the price. (WIP)'] : [];
function gainWords(gain) {
	return '<br><small class="likely ' + (gain < 0 ? 'loss' : 'gain') + '">' + (gain < 0 ? 'down ' : 'up ') + coins(Math.abs(gain), 2) + '</small>';
}

// ---- trades planned on the chart: a faint dashed guide line shows the plan before it's set.
// With a mouse, moving over the chart: side to side is a time (a vertical line), up and down a price (a horizontal one),
// and a click sets it. Anywhere, also a phone: drag in from the bottom edge for a time, or from the side for a price.
// The guide holds on to the moment and price it marks, so it moves with the chart as time goes on.
// Each good can have a buy plan and a sell plan; which one a new line is for, see sideForNew
// A line that's set can be dragged to move it, with a mouse or a finger, and a click on it takes it away (the author, 2026-12-26)
let justSet = null;       // {x, y}: where the last click on the chart was, till the mouse moves off
let lineSet = null;       // {side, until}: a line just set, shown so for a moment
const MOVE_OFF = 20;      // pixels
const SHOW_SET = 1500;    // milliseconds
let flashing = [];        // plans that just started, finished or moved on: {good, side, at or price, started, done, moved, until}
const SHOW_FLASH = 3000;  // milliseconds
let guide = null; // {kind: 'time' or 'price', tick, price, dragging, moving}: shown, not set yet. moving: {side, at}, the plan it's dragged away from
let grab = null;  // a plan's line or label pressed, not dragged yet: {side, at, kind, tag, x, y, byX, byY, pointer, mouse}
const HOLD = 250;         // milliseconds a finger rests on a line before it's dragged: quicker, up or down, it scrolls the page
const DRAG_START = 6;     // pixels
let mouseDrift = {x: 0, y: 0, last: null}; // how the mouse has been moving lately, to tell which line it means

function setupChartPlans() {
	let wrap = $('#chart-wrap');
	wrap.on('pointermove', (evt)=> {
		if(evt.originalEvent.pointerType != 'mouse' || (guide && guide.dragging) || !canPlan() ) return;
		if($(evt.target).closest('#cart-menu, .now-carts').length) return clearGuide(); // over the cart picker: no plan line under it
		let point = chartPoint(evt), last = mouseDrift.last;
		mouseDrift.last = point;
		if(!point.inside) return clearGuide();
		// just after a click, no guide until the mouse has moved off: the line set there shows instead, and a second click
		// right away doesn't take it back
		if(justSet && Math.abs(point.x - justSet.x) + Math.abs(point.y - justSet.y) < MOVE_OFF) return;
		justSet = null;
		if(last) { // how it's been moving for a while, not just this instant
			mouseDrift.x = mouseDrift.x * 0.85 + Math.abs(point.x - last.x);
			mouseDrift.y = mouseDrift.y * 0.85 + Math.abs(point.y - last.y);
		}
		// it changes its mind only on a clear turn: one way twice as much as the other
		let kind = guide ? guide.kind : mouseDrift.x > mouseDrift.y ? 'time' : 'price';
		if(mouseDrift.x > 2 * mouseDrift.y + 3) kind = 'time';
		if(mouseDrift.y > 2 * mouseDrift.x + 3) kind = 'price';
		if(viewYear > 0) kind = 'time'; // a later year has times only (later-years.js)
		if(chosenGood == 'labor') kind = 'price'; // and hiring prices only
		guide = {kind, tick: point.tick, price: point.price};
		drawGuide();
	});
	wrap.on('pointerleave', (evt)=> { if(evt.originalEvent.pointerType == 'mouse' && !(guide && guide.dragging) ) clearGuide(); });
	// A line that's set, pressed: dragged, it moves. byX, byY: from the finger to the line, so it doesn't jump. A mouse starts dragging as it
	// moves, a finger once it has rested on the line, or right away along the chart for a time, since the page doesn't scroll that way
	wrap.on('pointerdown', (evt)=> {
		grab = null;
		if(!canPlan() || (guide && guide.dragging) || $(evt.target).closest('.chart-edge, .now-carts, #cart-menu').length) return;
		let tag = $(evt.target).closest('.plan-tag'), mouse = evt.originalEvent.pointerType == 'mouse', point = chartPoint(evt), area = chartLayout().getChartAreaBoundingBox();
		if(!tag.length && !(mouse && point.inside) && !$(evt.target).closest('.plan-grab').length) return;
		let line = tag.length ? {side: tag.data('side'), at: tag.data('at')} : lineNear(chosenGood, point);
		if(!line) return;
		let place = tag.closest('.plan-line').hasClass('waiting-later') ? null : linePlace(chosenGood, line, area);
		grab = Object.assign(line, {tag: tag.length > 0, mouse, x: evt.clientX, y: evt.clientY, pointer: evt.originalEvent.pointerId});
		if(!place) return; // one with no place of its own here: only its label, to take it away
		let box = document.getElementById('good-chart').getBoundingClientRect();
		Object.assign(grab, {kind: place.x === undefined ? 'price' : 'time', byX: place.x === undefined ? 0 : box.left + place.x - evt.clientX, byY: place.y === undefined ? 0 : box.top + place.y - evt.clientY});
		wrap[0].setPointerCapture(grab.pointer); // as for the edges
		let held = grab;
		if(!mouse) setTimeout( ()=> { if(grab == held) startMoving(evt); }, HOLD);
	});
	let startMoving = (evt)=> {
		let point = lineAt(grab, evt);
		guide = {kind: grab.kind, tick: point.tick, price: point.price, dragging: true, pointer: grab.pointer, moving: grab, still: true};
		grab = null;
		drawPlans(chosenGood); // the line is the guide now
	};
	wrap.on('pointermove', (evt)=> {
		if(!grab || !grab.kind || grab.pointer !== evt.originalEvent.pointerId) return;
		let x = Math.abs(evt.clientX - grab.x), y = Math.abs(evt.clientY - grab.y);
		if(Math.max(x, y) < DRAG_START) return;
		if(grab.mouse || (grab.kind == 'time' && x > y) ) startMoving(evt);
		else grab = null; // a finger on its way to scroll the page
	});
	wrap.on('contextmenu', (evt)=> { if( (grab && !grab.mouse) || (guide && guide.moving) ) evt.preventDefault(); }); // a finger held down
	// a click, made of pressing and letting go. Not the browser's click: the chart is drawn anew every tick, and a click whose
	// press and release land on different drawings never comes, which at a fast speed is most of them
	let pressedAt = null;
	wrap.on('pointerdown', (evt)=> {
		pressedAt = evt.originalEvent.pointerType == 'mouse' && !$(evt.target).closest('.chart-edge, .now-carts, #cart-menu').length ? {x: evt.clientX, y: evt.clientY} : null;
	});
	wrap.on('pointerup', (evt)=> {
		let press = pressedAt;
		pressedAt = null;
		if(!press || Math.abs(evt.clientX - press.x) + Math.abs(evt.clientY - press.y) > 8 || !guide || guide.dragging || !canPlan() ) return;
		setGuide(evt);
	});
	// the edges: pulled from like a ruler. The drag is held by the chart's wrapper, not the edge: the edges are drawn anew every
	// tick, and a drag held by an edge that's gone never hears it let go, which on a phone was most drags (the author, 2026-12-21)
	wrap.on('pointerdown', '.chart-edge', (evt)=> {
		if(!canPlan() ) return;
		evt.preventDefault();
		wrap[0].setPointerCapture(evt.originalEvent.pointerId);
		let point = chartPoint(evt);
		guide = {kind: $(evt.currentTarget).data('kind'), tick: point.tick, price: point.price, dragging: true, pointer: evt.originalEvent.pointerId};
		drawGuide();
	});
	let dragged = (evt)=> guide && guide.dragging && guide.pointer === evt.originalEvent.pointerId;
	let dragTo = (evt)=> {
		let point = guide.moving ? lineAt(guide.moving, evt) : chartPoint(evt);
		if(guide.moving && Math.abs(evt.clientX - guide.moving.x) + Math.abs(evt.clientY - guide.moving.y) >= DRAG_START) guide.still = false;
		Object.assign(guide, {tick: point.tick, price: point.price, out: !guide.still && !chartPoint(evt).inside});
	};
	wrap.on('pointermove', (evt)=> {
		if(!dragged(evt) ) return;
		dragTo(evt);
		drawGuide();
	});
	wrap.on('pointerup', (evt)=> {
		if(!dragged(evt) ) return;
		dragTo(evt); // where it was let go
		if(guide.out || guide.still) letGo(); // off the chart, or a line held and not moved: nothing
		else setGuide(evt);
	});
	let letGo = ()=> {
		let back = guide.moving;
		clearGuide();
		if(back) drawPlans(chosenGood); // back where it was
	};
	wrap.on('pointercancel', (evt)=> {
		grab = null;
		if(dragged(evt) ) letGo();
	});
	// A tap on a plan's label removes it. With a mouse a click does what the guide says, also over writing, so a trade can be set
	// there too (the author, 2026-12-26). Only a label off the chart, where there's no guide, is clicked itself
	wrap.on('pointerup', (evt)=> { // pointerup, not click, for the same reason
		let tapped = grab;
		grab = null;
		if(!tapped || !tapped.tag || tapped.pointer !== evt.originalEvent.pointerId || (tapped.mouse && chartPoint(evt).inside) ) return;
		tapped.at && !traderHere(chosenGood) ? removeLater(chosenGood, tapped.at) : removePlan(chosenGood, tapped.side, tapped.at); // a time on the label is a later year's plan, or one of a warehouse's
	});
}

// the line of a plan that's set, nearest to a place on the chart: {side, at}, or nothing near
function lineNear(good, point) {
	if(viewYear > 0) {
		let side = nearLaterLine(good, point);
		return side && {side, at: laterInYear(good, viewYear)[side].at};
	}
	let side = nearLine(good, point);
	return side && {side, at: timeNear(good, side, point)};
}
// where it's drawn, {x} for a time or {y} for a price, in pixels. at: a later year's plan, or one of a warehouse's times
function linePlace(good, {side, at}, area) {
	let layout = chartLayout(), plan = viewYear > 0 ? {at} : plansOf(good)[side], inside = (value, from, size)=> Math.min(Math.max(value, from), from + size);
	if(viewYear > 0) return {x: inside(laterX(layout, at, viewYear), area.left, area.width)};
	if(!plan || !(plan.at || plan.price) ) return null;
	return plan.at ? {x: inside(planX(layout, at || plan.at), area.left, area.width)} : {y: inside(layout.getYLocation(plan.price), area.top, area.height)};
}
// the place on the chart of a line being dragged, with the pointer a little off it
const lineAt = (held, evt)=> chartPoint({clientX: evt.clientX + held.byX, clientY: evt.clientY + held.byY});
// is this the plan being dragged? It's shown as the guide then
const isMoving = (side, at)=> !!(guide && guide.moving && guide.moving.side == side && (at === undefined || guide.moving.at === undefined || guide.moving.at == at) );

// Room for a finger along a line, to take hold of it. It's drawn anew every tick, and the finger stays with the one it touched, so each has its
// own listener that keeps the page from scrolling once the line is being dragged
function drawGrab(plans, line, area) {
	let time = line.hasClass('plan-time'), at = line.position(), left = Math.max(at.left, area.left);
	let zone = $('<div class="plan-grab">').addClass(time ? 'grab-time' : 'grab-price')
		.css(time ? {left: Math.max(area.left, at.left - GRAB_ROOM + 1), width: Math.min(2 * GRAB_ROOM, Math.max(0, plans.width() - at.left + GRAB_ROOM - 1) ), top: area.top, height: area.height} // not past the edge of the page
			: {left, width: Math.max(0, at.left + line.outerWidth() - left), top: at.top - GRAB_ROOM + 1, height: 2 * GRAB_ROOM}).prependTo(plans);
	for(let part of [zone[0], line.children('span')[0] ])
		if(part) part.addEventListener('touchmove', (evt)=> { if(guide && guide.dragging && evt.cancelable) evt.preventDefault(); }, {passive: false});
}
const GRAB_ROOM = 18; // pixels, on each side

// the chart is drawn anew every tick, but not while it's paused: a phone turned on its side then still needs one that fits
function setupChartSize() {
	let size = ()=> window.innerWidth + ' ' + $('#good-chart').height(), drawn = size();
	$(window).on('resize', ()=> {
		if(size() == drawn || (guide && guide.dragging) ) return;
		drawn = size();
		drawMarketTable();
	});
}

// a plan taken away, or the order it has become. at: which one, for a warehouse with several times
function removePlan(good, side, at) {
	if(traderHere(good) ) {
		traderHere(good).clearOrder(side, at);
		return drawAll();
	}
	let plans = player.plans[good] || {};
	if(ourOrder(good) && ourOrder(good).side == side) player.setOrder(good, side, 0);
	else delete plans[side];
	if(!plans.buy && !plans.sell) delete player.plans[good];
	player.calledOff();
	player.runPlans();
	resetTradeTable();
	drawAll();
}

const plansOpen = ()=> isOpen(player, 'abilities', 'plans'); // the first letter opens them
const canPlan = ()=> goodChart && viewed == player.village && (plansOpen() || !!traderHere() );
const chartLayout = ()=> goodChart.getChartLayoutInterface();

// (jQuery 1.12 leaves pointerType and pointerId on evt.originalEvent)
// where a pointer is on the chart, as a tick and a price, kept inside the chart's area
function chartPoint(evt) {
	let layout = goodChart.getChartLayoutInterface(), area = layout.getChartAreaBoundingBox();
	let box = document.getElementById('good-chart').getBoundingClientRect();
	let x = evt.clientX - box.left, y = evt.clientY - box.top;
	let inside = x >= area.left && x <= area.left + area.width && y >= area.top && y <= area.top + area.height;
	x = Math.min(Math.max(x, area.left), area.left + area.width);
	y = Math.min(Math.max(y, area.top), area.top + area.height);
	return {x, y, inside, tick: layout.getHAxisValue(x), price: Math.max(round(layout.getVAxisValue(y), 2), MIN_PRICE)};
}

function clearGuide() {
	guide = null;
	mouseDrift = {x: 0, y: 0, last: null};
	drawGuide();
}

function setGuide(evt) {
	if(viewYear > 0) return setLaterGuide(evt, guide);
	let plan = guide, value = plan.kind == 'time' ? {at: nextTimeAt(plan.tick)} : {price: plan.price};
	clearGuide();
	justSet = chartPoint(evt); // where it was let go
	if(plan.moving) return movePlan(chosenGood, plan.moving, value);
	let near = plan.dragging ? undefined : nearLine(chosenGood, plan);
	if(near) return removePlan(chosenGood, near, timeNear(chosenGood, near, plan) ); // a click on a line takes it away
	let side = sideForNew(chosenGood, value);
	if(cantPlan(chosenGood, side, value) ) return drawAll(); // the guide said why
	planTrade(chosenGood, side, value);
	showSet(side);
}
function showSet(side) {
	lineSet = {side, until: Date.now() + SHOW_SET};
	setTimeout( ()=> drawPlans(chosenGood), SHOW_SET + 50); // back to how it looks
	drawAll();
}
// a plan dragged to another time or price. If it can't be there, or it's gone by now (its time came), nothing changes
function movePlan(good, {side, at}, value) {
	if(!plansOf(good)[side] || cantPlan(good, side, value) ) return drawAll();
	if(traderHere(good) && at) traderHere(good).clearOrder(side, at); // one of a warehouse's times: a new one would go beside it
	planTrade(good, side, value);
	showSet(side);
}

// the next tick at that place on the chart: the same time of year, after now
function nextTimeAt(x) {
	let at = Math.round(x + YEAR_LENGTH); // the chart shows the last year, so a place on it is a year ago
	while(at <= ticks) at += YEAR_LENGTH;
	return at;
}


const SIDES = ['buy', 'sell'];
const otherSide = (side)=> side == 'buy' ? 'sell' : 'buy';
// the good is named, so it's plain which one the chart is for. No count of ticks: where the line is says when
const priceWords = (side, price, good)=> good == 'labor' ? 'Hire at ' + coins(price) + ' or less' : (side == 'sell' ? 'Sell ' : 'Buy ') + good + ' at ' + coins(price) + (side == 'sell' ? ' or more' : ' or less');
const timeWords = (side, at, good)=> (side == 'sell' ? 'Sell ' : 'Buy ') + good + ' in ' + timeOfYear(at);

// why a buying plan couldn't happen, or nothing if it could: no room in the cart, or no money for even one.
// A plan for a time counts on what's being sold, or planned to be sold by then, to make room and money: sell wheat in fall, buy ore after
function cantPlan(good, side, value) {
	if(traderHere(good) ) return cantOrder(traderHere(good), good);
	let order = timeOrder(good, side, value);
	if(order) return order;
	if(player.laterPlans[good]) { // with plans for later years, they all have to take turns, buy and sell (later-years.js)
		let chain = chainProblem(good, {side, k: 0, value});
		if(chain) return chain;
	}
	if(value.at && !viewed.marketPrices[good]) return 'Pick a price instead: no ' + good + ' sold here yet (WIP)'; // at a time, it goes at the market price
	if(side != 'buy') return '';
	let staying = value.at ? goodsStaying(good, value.at) : player.goods().filter(other => other != good && player.inventory[other] > 0);
	// this good itself: a buy waits for its turn, after a sale of it that's going on or planned (before this time, for a time)
	let sell = plansOf(good).sell, soldFirst = sell && (!value.at || !sell.at || sell.at <= value.at);
	if(player.inventory[good] > 0 && !soldFirst) staying.unshift(good);
	// one good to a cart: a cart will have room if it's empty by then, or holds this good with room to spare
	let carts = player.planCarts(good);
	let free = carts.some(i => { let cart = player.carts[i];
		return !cart.good || (cart.good == good ? !staying.includes(good) || player.cartRoom(i, good) > 0 : !staying.includes(cart.good) ); });
	if(!free) {
		let full = [...new Set(carts.map(i => player.carts[i].good).filter(other => other) )];
		return 'No room for ' + good + (value.at ? ' then' : '') + ': ' + (carts.length > 1 ? 'those carts are' : 'your cart is') + ' full' + (full.length ? ' of ' + full.join(' and ') : '');
	}
	if(value.at) return ''; // the money may come from what's sold first. If it doesn't, the player is told when the time comes
	let price = value.price || viewed.marketPrices[good];
	return player.inventory.money < price ? 'No money for any ' + good + (value.price ? ' at ' + coins(price) : ' now') : '';
}

// the other goods in the cart that will still be there at a time: not being sold, nor planned to be sold by then
const goodsStaying = (good, at)=> player.goods().filter(other => other != good && player.inventory[other] > 0
	&& !(player.orders[other] && player.orders[other].side == 'sell') && !(player.plans[other] && player.plans[other].sell && player.plans[other].sell.at <= at) );

// times on the two sides have to come in the order they'll happen: first whose turn it is now (buying, with an empty cart),
// then the other. So no sell time before the buy time, and no buy time before the sell time with a full cart. Why not, or nothing
function timeOrder(good, side, value) {
	if(!value.at) return '';
	let have = plansOf(good), first = activeSide(good), other = have[otherSide(side)];
	if(!other || !other.at) return '';
	if(side != first && value.at <= other.at)
		return (side == 'sell' ? 'Sell' : 'Buy') + ' after you ' + otherSide(side) + ': that\'s planned for ' + timeOfYear(other.at);
	if(side == first && value.at >= other.at)
		return (side == 'sell' ? 'Sell' : 'Buy') + ' before you ' + otherSide(side) + ': that\'s planned for ' + timeOfYear(other.at);
	return '';
}

// a good's plans on each side, with the trade going on now, if any: {at} or {price}, and order: true for the trade going on
// (a one-click trade has neither a time nor a price to show)
function plansOf(good) {
	if(traderHere(good) ) return warehousePlans(traderHere(good), good);
	let have = Object.assign({}, player.plans[good]), order = ourOrder(good);
	if(order) have[order.side] = order.planned ? {price: order.price, order: true} : {order: true};
	return have;
}

// whose turn it is: the trade going on, or else buying with none in the cart and selling with some
const activeSide = (good)=> ourOrder(good) ? ourOrder(good).side : player.sideFor(good, player.planCarts() );
// the trade of this good going on for the carts picked, if there is one: another cart's isn't shown with their plans
const ourOrder = (good)=> player.othersTrading(good, player.picked) ? null : player.orders[good];

// which side a new line is for: buy first and sell later, buy low and sell high. With no plans, as the cart says;
// with one, the other side; with both, it moves the one of the same kind nearest to it
function sideForNew(good, value) {
	if(traderHere(good) ) return good == 'labor' ? 'buy' : traderHere(good).side();
	let have = plansOf(good), sides = SIDES.filter(side => have[side]);
	if(sides.length == 0) return activeSide(good);
	if(sides.length == 1) return otherSide(sides[0]);
	let kind = value.at ? 'at' : 'price', same = sides.filter(side => have[side][kind]);
	if(same.length == 0) return sides.find(side => !have[side].order) || activeSide(good);
	return same.sort( (a, b)=> Math.abs(have[a][kind] - value[kind]) - Math.abs(have[b][kind] - value[kind]) )[0];
}

// a plan on one side, in place of what was there. A trade going on on the other side goes on: buying now, to sell in spring
function planTrade(good, side, value) {
	if(traderHere(good) ) return traderHere(good).setOrder(good, side, value.price, value.at);
	if(ourOrder(good) && ourOrder(good).side == side)
		player.setOrder(good, side, 0);
	player.plans[good] = Object.assign(player.plans[good] || {}, {[side]: value}); // the plans of the carts picked (player.js)
	player.runPlans();
	resetTradeTable();
}

// How far a price line reaches, {left, width}: a price can only be met while it's that side's turn. With a time planned for the
// other side, a price whose turn it is now has to be met before that time, so it ends there; one waiting for that trade begins there.
// Otherwise it goes across the whole chart
function priceSpan(good, side, layout, area) {
	let other = plansOf(good)[otherSide(side)], right = area.left + area.width;
	if(!other || !other.at || traderHere(good) ) return {left: area.left, width: area.width}; // a warehouse's price counts all the time
	let x = Math.min(Math.max(planX(layout, other.at), area.left), right);
	return side == activeSide(good) ? {left: area.left, width: x - area.left} : {left: x, width: right - x};
}

// x on the chart for a tick: a plan's time is shown a year back, where that time of year was
function planX(layout, tick) {
	return layout.getXLocation(tick - YEAR_LENGTH);
}

// a dashed line over the chart, with its label; a label near the right edge goes on the line's left
// A line that would be off the chart (a price above what it shows) is kept at its edge, so every plan can be seen and clicked
function chartLine(into, area, classes, css, label) {
	css = Object.assign({}, css, {left: Math.min(Math.max(css.left, area.left), area.left + area.width), top: Math.min(Math.max(css.top, area.top), area.top + area.height)});
	let line = $('<div class="plan-line ' + classes + '">').css(css).append(label ? $('<span>').html(label) : null).appendTo(into)
		.toggleClass('label-left', css.left > area.left + area.width * 0.6);
	if(label && !line.hasClass('plan-now') ) keepInside(line, into);
	return line;
}
// A label stays inside the chart: moved over, and on two lines if it's too long. One that stuck out on a phone made the whole page
// wider than the screen, so everything on it shrank and the graph no longer reached the edge (the author had to zoom in, 2026-12-26)
function keepInside(line, into) {
	let label = line.children('span'), room = into.width();
	if(!(room > 0) ) return; // on a hidden tab
	label.css('max-width', room - 8);
	let from = line.position().left + label.position().left, to = Math.max(2, Math.min(from, room - label.outerWidth() - 5) ); // (a time's line is 2 pixels wide itself)
	if(Math.abs(to - from) > 0.5) label.css({left: label.position().left + to - from, right: 'auto'});
	if(!line.hasClass('plan-time') || line.hasClass('plan-other') ) return;
	// two times' labels in the same place: this one goes above
	let box = (other)=> other.getBoundingClientRect(), others = line.prevAll('.plan-time').not('.plan-other').children('span').get();
	let covers = (other)=> box(other).left < box(label[0]).right && box(label[0]).left < box(other).right && box(other).top < box(label[0]).bottom && box(label[0]).top < box(other).bottom;
	for(let i = 1; i < 4 && others.some(covers); i++) label.css('bottom', 2 + i * 23);
}

// a buy loads the cart and a sale unloads it: a small cart with an arrow going in or coming out, on each plan line
const loading = (side)=> { if(chosenGood == 'labor') return ''; let into = warehouseHere() ? 'warehouse' : 'cart', arrow = side == 'buy' ? 'in' : 'out';
	return '<span title="' + (side == 'buy' ? 'Loading the ' : 'Unloading the ') + into + '">' + (into == 'cart' ? cartIcon(0, arrow) : warehouseIcon(0, arrow) ) + '</span> '; };

// over the chart: now, the plans set, colored like the buy and sell buttons, and the edges to drag from
function drawPlans(good) {
	let plans = $('#chart-plans').empty();
	$('#cart-menu').hide(); // shown again under the carts at now, if it's open
	let here = viewed == player.village, warehouse = here && traderHere(good); // or whoever hires for their firms, with a price of the same kind
	$('#chart-hint').toggle(plansOpen() || !!warehouse).css('visibility', here ? '' : 'hidden'); // away from the cart it keeps its room, so the table below doesn't jump
	$('#chart-others').toggle(here);
	if(!goodChart) return;
	let layout = goodChart.getChartLayoutInterface(), area = layout.getChartAreaBoundingBox(), chartHeight = $('#good-chart').height();
	drawPriceLines(layout, area);
	drawVillageNames(area);
	drawSeasons(plans, layout, area);
	// now, with the cart as it is: how full, and with what. On another village's chart, also where it is. Its label sits above the
	// chart, so it doesn't cover the latest prices
	drawUnsold(plans, layout, area, good);
	if(viewYear > 0) { // a year or two from now: no now, and only the plans for that year (later-years.js)
		if(here) drawLaterPlans(good, plans, layout, area, chartHeight);
		return drawGuide();
	}
	chartLine(plans, area, 'plan-now', {left: layout.getXLocation(ticks), top: area.top, height: area.height},
		'<span class="now-words"><span class="now-word">now</span>' + (here ? '' : '<small class="cart-where">' + (player.village ? 'in ' + player.village.name : 'on the road') + '</small>') + '</span>' + (good == 'labor' ? '' : here && canPickCarts() // with more than one, or with warehouses here, the ones picked, as a button that opens the cart picker (map-ui.js)
			? '<button class="now-carts" aria-expanded="' + cartMenuOpen + '" title="Pick what to plan and trade for">' + (warehouse ? oneWarehouse(warehouse, 'empty', 'now') : cartWithGoods(player, 'empty', player.picked, 'now') ) + '<i class="fas fa-caret-' + (cartMenuOpen ? 'up' : 'down') + '"></i></button>'
			: cartWithGoods(player, 'empty', here ? player.picked : player.allCarts() ) ) );
	drawCartMenu();
	if(here) {
		// both sides: whose turn it is drawn solid, the other faint, waiting
		let have = plansOf(good), active = warehouse ? null : activeSide(good); // a warehouse's two prices both count all the time
		if(warehouse) drawBreakEven(good, warehouse, plans, layout, area); // under its order
		for(let side of SIDES) {
			let plan = have[side];
			if(!plan || !(plan.at || plan.price) ) continue;
			let set = lineSet && lineSet.side == side && Date.now() < lineSet.until; // just set: bold, with a check
			let classes = 'plan-' + side + (side == active || warehouse ? '' : ' waiting') + (set ? ' just-set' : '');
			let several = plan.times && plan.times.length > 1; // a warehouse's times: a line each, with short labels, one under the other, so they can all be read
			(plan.times || [plan.at]).slice().sort( (a, b)=> planX(layout, a) - planX(layout, b) ).forEach( (at, i)=> {
				let label = (set && !several ? '<i class="fas fa-check"></i> Set: ' : '') + loading(side) + (several ? capitalize(timeOfYear(at) ) : at ? timeWords(side, at, good) : priceWords(side, plan.price, good) );
				let line = at
					? chartLine(plans, area, 'plan-time ' + classes, {left: planX(layout, at), top: area.top, height: area.height}, label)
					: chartLine(plans, area, 'plan-price ' + classes, Object.assign({top: layout.getYLocation(plan.price)}, priceSpan(good, side, layout, area) ), label);
				line.children('span').addClass('plan-tag').attr('data-side', side);
				if(plan.times) line.children('span').attr('data-at', at).css(several ? {bottom: 'auto', top: i % 4 * 22} : {});
				line.toggleClass('moving', isMoving(side, plan.times && at) );
				drawGrab(plans, line, area);
			});
		}
		if(warehouse)
			setHTML($('#chart-others'), good == 'labor' ? hiringInWords(warehouse) : warehouseInWords(warehouse) );
		else {
			drawWaitingLater(good, plans, layout, area);
			drawOtherPlans(plans, layout, area, good);
			drawFlashes(plans, layout, area, good);
			if(!plansOpen() ) return drawGuide(); // no edges to drag from yet
		}
		if(good != 'labor') drawTimeEdge(plans, area, chartHeight);
		// its handle is between the top two prices, clear of both
		$('<div class="chart-edge edge-price" data-kind="price" title="Drag to plan a price"><b>&#8661;</b></div>')
			.css({left: 0, width: area.left, top: area.top, height: area.height}).appendTo(plans)
			.children('b').css('top', (layout.getYLocation(priceLines[priceLines.length-1].v) + layout.getYLocation(priceLines[priceLines.length-2].v) ) / 2 - area.top);
	}
	drawGuide();
}

// the bottom edge, to drag a time from. Its handle is at the right end, or while the season's name is there, between two of the others
function drawTimeEdge(plans, area, chartHeight) {
	let edge = $('<div class="chart-edge edge-time" data-kind="time" title="Drag to plan a time"><b>&#8660;</b></div>')
		.css({left: area.left, width: area.width, top: area.top + area.height, height: chartHeight - area.top - area.height}).appendTo(plans);
	let handle = edge.children('b'), names = plans.children('.season-name-at').get().map(name => ({left: name.offsetLeft, right: name.offsetLeft + name.offsetWidth}) ); // the latest first
	if(names.length > 2 && names[0].right > area.left + area.width - handle.outerWidth() - 2)
		handle.css({left: (names[2].right + names[1].left - handle.outerWidth() ) / 2 - area.left, right: 'auto'});
}

// A plan that just started, finished, or moved to next year flashes on the chart for a few seconds, so it's plain something happened
function flashPlan(plan) {
	flashing.push(Object.assign({until: Date.now() + SHOW_FLASH}, plan) );
	setTimeout( ()=> { flashing = flashing.filter(flash => flash.until > Date.now() ); drawPlans(chosenGood); }, SHOW_FLASH + 50);
}
function drawFlashes(plans, layout, area, good) {
	for(let flash of flashing.filter(flash => flash.until > Date.now() ) ) {
		let what = flash.moved ? 'Moved to next year' : flash.done ? (flash.side == 'sell' ? 'Sold' : 'Bought') : flash.started ? (flash.side == 'sell' ? 'Selling now' : 'Buying now') : 'Couldn\'t ' + flash.side;
		let label = '<i class="fas fa-' + (flash.started === false ? 'times' : 'check') + '"></i> ' + what + (flash.good == good ? '' : ': ' + flash.good);
		let classes = 'plan-flash plan-' + (flash.good == good ? flash.side : 'other');
		if(flash.at)
			chartLine(plans, area, 'plan-time ' + classes, {left: planX(layout, flash.at), top: area.top, height: area.height}, label);
		else if(flash.good == good) // another good's price isn't on this scale
			chartLine(plans, area, 'plan-price ' + classes, {top: layout.getYLocation(flash.price), left: area.left, width: area.width}, label);
	}
}

// Plans for the other goods: one good at a time on each chart, but the cart is shared, so it helps to see when the others
// happen. Their times as plain marks, labeled at the top; their prices can't be shown on this good's scale, so they're named below
function drawOtherPlans(plans, layout, area, good) {
	let prices = [];
	for(let other of Object.keys(player.plans).concat(Object.keys(player.orders).filter(other => ourOrder(other) ) ) ) {
		if(other == good || prices.includes(other) ) continue;
		let have = plansOf(other);
		for(let side of SIDES) {
			let plan = have[side];
			if(plan && plan.at)
				chartLine(plans, area, 'plan-time plan-other', {left: planX(layout, plan.at), top: area.top, height: area.height},
					loading(side) + getSprite(other, 'xs') + ' ' + (side == 'sell' ? 'Sell ' : 'Buy ') + other);
			else if(plan && plan.price && !prices.includes(other) )
				prices.push(other);
		}
	}
	setHTML($('#chart-others'), prices.length ? 'Also planned: ' + prices.map(other => SIDES.filter(side => plansOf(other)[side] && plansOf(other)[side].price)
		.map(side => priceWords(side, plansOf(other)[side].price, other) ).join(', ') ).join('; ') + '. Each is on its own good\'s chart.' : '');
}

// the guide line, not set yet: faint while hovering, stronger while dragged
function drawGuide() {
	if(viewYear > 0) return drawLaterGuide();
	let into = $('#chart-guide').empty();
	if(!guide || !goodChart || viewed != player.village) return;
	let layout = goodChart.getChartLayoutInterface(), area = layout.getChartAreaBoundingBox();
	let near = guide.dragging ? undefined : nearLine(chosenGood, guide), at = near && timeNear(chosenGood, near, guide), value = at ? {at} : near ? plansOf(chosenGood)[near] // the line it would take away, shown there
		: guide.kind == 'time' ? {at: nextTimeAt(guide.tick)} : {price: guide.price};
	let side = near || (guide.moving ? guide.moving.side : sideForNew(chosenGood, value) ); // its color says which
	let cant = near ? '' : cantPlan(chosenGood, side, value);
	let classes = 'plan-guide plan-' + (cant ? 'cant' : side) + (guide.dragging ? ' dragging' : '') + (guide.out ? ' out' : '') + (near ? ' removing' : '');
	let label = guide.out ? (guide.moving ? 'Let go here to put it back' : 'Let go here to cancel') : near ? 'Click to remove, or drag to move'
		: cant || (value.at ? timeWords(side, value.at, chosenGood) : priceWords(side, value.price, chosenGood) );
	if(value.at)
		chartLine(into, area, classes + ' plan-time', {left: planX(layout, value.at), top: area.top, height: area.height}, label);
	else
		chartLine(into, area, classes + ' plan-price', Object.assign({top: layout.getYLocation(value.price)}, priceSpan(chosenGood, side, layout, area) ), label);
}

// the plan line a pointer on the chart ({tick, price}) is taken to be on: the side it's for, or undefined.
// Generous, since nobody clicks for a new plan right next to one they have: a click near any line, either way across, takes it away, and a drag
// from there moves it. A line dragged in from an edge is set wherever it's let go, also near another or over its label (the author, 2026-12-26)
const NEAR_A_LINE = 22; // pixels
function nearLine(good, point) {
	let have = plansOf(good), layout = chartLayout(), area = layout.getChartAreaBoundingBox();
	let x = layout.getXLocation(point.tick), y = layout.getYLocation(point.price);
	let distance = (side)=> {
		let plan = have[side];
		if(!plan) return Infinity;
		if(plan.at) return Math.abs(planX(layout, timeNear(good, side, point) || plan.at) - nextTimeX(layout, point.tick) );
		let span = priceSpan(good, side, layout, area);
		return x < span.left - NEAR_A_LINE || x > span.left + span.width + NEAR_A_LINE ? Infinity : Math.abs(Math.min(Math.max(layout.getYLocation(plan.price), area.top), area.top + area.height) - y); // off the chart, it's drawn at its edge
	};
	let closest = SIDES.filter(side => distance(side) < NEAR_A_LINE).sort( (a, b)=> distance(a) - distance(b) );
	return closest[0];
}
// of a warehouse's times for a side, the one nearest to a place on the chart. Without any, undefined
function timeNear(good, side, point) {
	let layout = chartLayout(), far = (at)=> Math.abs(planX(layout, at) - nextTimeX(layout, point.tick) );
	return (plansOf(good)[side].times || []).slice().sort( (a, b)=> far(a) - far(b) )[0];
}
// where a time line set from this place on the chart would be drawn
const nextTimeX = (layout, tick)=> planX(layout, nextTimeAt(tick) );

// why no more of this good can be bought for the carts picked. One good to a cart, so one with something else in it has no room,
// however little that is: then say what it holds (the author, 2026-12-22)
function noRoomWords(good) {
	let several = player.picked.length > 1, others = [...new Set(player.picked.map(i => player.carts[i] && player.carts[i].good).filter(other => other && other != good) )];
	if(!others.length) return several ? 'Carts are full' : 'Cart is full';
	return (several ? 'Carts hold ' : 'Cart holds ') + others.join(' and ');
}

// one button per good: sell it if it's in the cart, otherwise buy as much as fits; or cancel an order that's still open
function drawTradeButton(button, good, here) {
	if(good == 'labor') return drawHireButton(button);
	let order = player.orders[good], price = viewed.marketPrices[good];
	// a sell order that went through shows so until the next market, unless there's more of it in the cart by then
	let sold = here && !warehouseHere() && !order && player.soldAll[good] && ticks - player.soldAll[good].tick <= TRADE_INTERVAL && !(player.inventory[good] > 0) ? player.soldAll[good] : null;
	if(sold)
		return setHTML(button, '<i class="fas fa-check"></i> Sold ' + sold.amount + ' for ' + coins(sold.money, 2) ).prop('disabled', true)
			.removeClass('btn-dark btn-outline-dark btn-warning').addClass('btn-success sold');
	if(!here) // looking at another village's market: trade happens only where the cart is
		return setHTML(button, player.village ? 'Cart in ' + player.village.name : 'On the road').prop('disabled', true)
			.removeClass('btn-dark btn-success btn-warning sold').addClass('btn-outline-dark');
	if(warehouseHere() ) return drawWarehouseButton(button, warehouseHere(), good, price);
	let side = player.sideFor(good); // for the carts picked at now on the chart
	let amount = !here || !price ? 0 : side == 'sell' ? player.inCarts(good, player.cartsFor(good, 'sell') ) : player.canBuy(good, Math.max(price, MIN_PRICE) );
	if(here && !order && (player.plans[good] || player.laterPlans[good]) )
		return setHTML(button, 'Cancel the plans' + likelyGain(good, price) ).prop('disabled', false)
			.removeClass('btn-dark btn-outline-dark btn-success sold').addClass('btn-warning');
	let text = order ? 'Cancel ' + (order.side == 'sell' ? 'selling ' : 'buying ') + order.amount + (order.planned ? ' at ' + coins(order.price) + (order.side == 'sell' ? ' or more' : ' or less') : '') + likelyGain(good, order.planned ? order.price / EASY_SELL : price, order.side == 'sell' ? order.amount : 0)
		: !here ? '&ndash;' : amount > 0 ? (side == 'sell' ? 'Sell ' : 'Buy ') + amount + ' <span class="btn-price"><span class="btn-about">for about </span>' + coins(amount * price * (side == 'sell' ? EASY_SELL * keptFrom(viewed, good) : 1), 2) + '</span>' + likelyGain(good, price, side == 'sell' ? amount : 0)
		: side == 'buy' && player.roomFor(good) == 0 ? noRoomWords(good) : !price ? (side == 'sell' && plansOpen() ? 'Pick a price on the graph (WIP)' : 'None sold here (WIP)') : 'Can\'t afford it';
	setHTML(button, text)
		.prop('disabled', !order && amount == 0)
		.toggleClass('btn-dark', !order && side == 'buy').toggleClass('btn-success', !order && side == 'sell').toggleClass('btn-warning', !!order) // yellow while it's going on
		.removeClass('btn-outline-dark sold');
}

// above the graph: what the player knows is going on and what Jones expects, each with the goods it makes more or less of (events.js)
function drawEvents(box=$('#market-events') ) { // the Village tab shows them too
	setHTML(box, eventsKnown(player).map(event => {
		let {title, now, expect, guests, comforts, accident, trades} = YEAR_EVENTS[event.name], coming = phaseOf(event) == 'coming';
		if(coming) return '<div class="market-event coming">Jones expects ' + textFor(expect, event) + '</div>';
		let goods = changedGoods(event).filter( ([good])=> good != 'labor' && isOpen(player, 'goods', good) ).map( ([good, share])=> '<span class="event-good ' + (share > 1 ? 'more' : 'less') + '" title="' +
			(share > 1 ? 'More ' : 'Less ') + good + (guests || comforts ? ' left to buy' : ' is made') + '">' + getSprite(good, 'xs') + '<i class="fas fa-arrow-' + (share > 1 ? 'up' : 'down') + '"></i></span>').join(' ');
		let spared = accident && player.holdings.some(holding => holding.village == viewed && holding.firms.some(firm => firm.type() in trades) );
		return '<div class="market-event"><b>' + (!isAt(event, viewed) ? 'In ' + event.village + ': ' : '') + title + '</b>, until ' + timeOfYear(event.ends - 1) + '. ' + textFor(now, event) + (spared ? ' Yours isn\'t touched. (WIP)' : '') + ' ' + goods + '</div>';
	}).join('') );
}

function drawGoodDetail() {
	drawEvents();
	let report = priceReport(viewed, chosenGood, seenUntil(viewed) );
	let title = capitalize(chosenGood) + ' in ' + viewed.name;
	if(report && report.stale)
		title += ': ' + unsoldWords(chosenGood) + ' <small class="d-block">' + (report.soldAt === undefined ? 'none at all yet' : 'the last for ' + coins(report.price) + ', in ' + lastPaid(report) ) + '</small>';
	else if(report)
		title += ': ' + (report.level == 'normal' ? 'about its usual price' : report.level) + (report.trend == 'steady' ? '' : ' and ' + report.trend) +
			' <small class="d-block">' + coins(report.price) + ', usually about ' + coins(report.usual) + '</small>';
	$('#good-title').html(getSprite(chosenGood) + ' ' + title);
	drawGoodStrip(chosenGood);
	$('#good-why').html(seenUntil(viewed) == ticks ? whyPrice(viewed, chosenGood).concat(taxWords(viewed, chosenGood) ).join(' ') : 'You\'d have to be in ' + viewed.name + ' to find out why.');
	drawYearBar();
	drawGoodChart(chosenGood, seenUntil);
}
