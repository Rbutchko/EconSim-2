// Planning for later years (an experiment, the author's idea 2026-12-21): the arrows above a good's chart turn it to a year or
// two from now, to plan when to buy and sell then too, not just in the coming year. Whether it adds to the fun or takes too much
// away is to be seen. It's open as soon as plans are (the author, 2026-12-21).
// The chart then shows the last year's prices again, as a guide to what that time of year is like, tinted and dashed, with the
// year written across it, so it can't be taken for the coming year. Only times of year can be planned there: a price is
// planned on the coming year's chart. Each later year has at most one buy and one sell for each good, and all of a good's
// plans have to take turns, buy and sell. They wait in player.laterPlans until their year comes (moveUpLaterPlans in player.js)

const LATER_YEARS = 2;                  // how far ahead the chart turns
let viewYear = 0;                       // the year the chart shows: 0 the coming year, as always, 1 the year after, 2 the one after that

const laterYearsOpen = ()=> plansOpen();
const yearsWords = (k)=> k == 1 ? '1 year from now' : k + ' years from now';
// the chart for year k stands for the ticks (now + k years, now + k+1 years]: a place on it is k+1 years ahead of the past it shows
const laterX = (layout, at, k)=> layout.getXLocation(at - (k + 1) * YEAR_LENGTH);
const inYear = (at, k)=> at > ticks + k * YEAR_LENGTH && at <= ticks + (k + 1) * YEAR_LENGTH;
const planYear = (at)=> Math.max(0, Math.ceil( (at - ticks) / YEAR_LENGTH) - 1);
const whenWords = (at)=> timeOfYear(at) + (planYear(at) > 0 ? ', ' + yearsWords(planYear(at) ) : '');
const laterLabel = (side, at, good)=> timeWords(side, at, good) + ' <small class="plan-year">' + yearsWords(planYear(at) ) + '</small>';

// a good's later plans in year k, a side each: {buy, sell}
function laterInYear(good, k) {
	let have = {};
	for(let plan of player.laterPlans[good] || [])
		if(inYear(plan.at, k) && !have[plan.side]) have[plan.side] = plan;
	return have;
}

// ---- the bar above the chart ----
let normalHint = null; // the hint under the chart, as it is for the coming year

function setupYearBar() {
	normalHint = $('#chart-hint').html();
	$('#year-back').click( ()=> setViewYear(viewYear - 1) );
	$('#year-forward').click( ()=> setViewYear(viewYear + 1) );
	$('#year-now').click( ()=> setViewYear(0) );
}

function setViewYear(k) {
	viewYear = Math.min(Math.max(k, 0), LATER_YEARS);
	guide = null;
	drawAll();
}

// before the chart is drawn: shown only where the cart is, once it's open. Anywhere else the chart is the coming year
function drawYearBar() {
	let show = laterYearsOpen() && viewed == player.village;
	if(!show) viewYear = 0;
	let future = viewYear > 0;
	$('#year-bar').toggle(show).toggleClass('future', future);
	$('#chart-wrap').toggleClass('future', future);
	$('#good-why').toggle(!future); // what's moving the price now: no help a year or two ahead, and the bar takes its room
	setHTML($('#year-label'), future ? '<i class="fas fa-forward"></i> ' + yearsWords(viewYear) : 'This year');
	$('#year-back').prop('disabled', !future);
	let ahead = (player.laterPlans[chosenGood] || []).filter(plan => plan.at > ticks + (viewYear + 1) * YEAR_LENGTH).length;
	setHTML($('#year-forward').prop('disabled', viewYear >= LATER_YEARS),
		'<i class="fas fa-chevron-right"></i>' + (ahead ? ' <span class="badge plans-ahead" title="' + ahead + ' planned further ahead">' + ahead + '</span>' : '') );
	$('#year-now').toggle(future);
	$('#chart-hint').html(future ? 'Planning for <b>' + yearsWords(viewYear) + '</b>: drag in from the bottom of the chart for a time of year, or point and click with a mouse. ' +
		'The lines are last year\'s prices, as a guide. Prices are planned on this year\'s chart.' : normalHint);
}

// ---- all of a good's trades in order ----
// The trade going on and the coming year's plans, then the later ones, as {side, at, price}. A price has no time: it counts
// as soon if it's its turn now, and as late in the coming year if it waits for the other side.
// change: a new plan, {side, k, at} for a later year (in place of one on that side there), or {side, k: 0, value} for the coming year
function planChain(good, change) {
	let have = plansOf(good), active = activeSide(good), items = [];
	if(change && change.k == 0) have = Object.assign({}, have, {[change.side]: change.value});
	for(let side of SIDES) {
		let plan = have[side];
		if(plan) items.push({side, at: plan.at || (side == active ? ticks + 0.5 : ticks + YEAR_LENGTH), price: plan.price, now: !plan.at && !plan.price,
			isNew: !!(change && change.k == 0 && change.side == side)});
	}
	for(let plan of player.laterPlans[good] || [])
		if(!(change && change.k > 0 && plan.side == change.side && plan == laterInYear(good, change.k)[change.side]) ) items.push(plan);
	if(change && change.k > 0) items.push({side: change.side, at: change.at, isNew: true});
	return items.sort( (a, b)=> a.at - b.at);
}

// why a new plan breaks the turns, buy and sell, or nothing
function chainProblem(good, change) {
	let items = planChain(good, change), i = items.findIndex(item => item.isNew);
	if(i < 0) return '';
	let side = change.side, between = side == 'buy' ? 'sale' : 'buy';
	let when = (item)=> item.now ? 'now' : item.price ? 'at ' + coinsText(item.price) : 'in ' + whenWords(item.at);
	if(i == 0 && side != activeSide(good) )
		return side == 'buy' ? 'Sell the ' + good + ' in the cart first: plan a sale before this' : 'Buy ' + good + ' first: plan a buy before this';
	if(i > 0 && items[i-1].side == side)
		return 'Plan a ' + between + ' in between: you plan to ' + side + ' ' + good + ' before this, ' + when(items[i-1]);
	if(i < items.length - 1 && items[i+1].side == side)
		return 'Plan a ' + between + ' in between: you plan to ' + side + ' ' + good + ' after this, ' + when(items[i+1]);
	return '';
}

// which side a new line in year k is for: with one there, the other side; with both, the nearest; with none, after the trade before it
function sideForLater(good, at, k) {
	let have = laterInYear(good, k), sides = SIDES.filter(side => have[side]);
	if(sides.length == 1) return otherSide(sides[0]);
	if(sides.length == 2) return sides.sort( (a, b)=> Math.abs(have[a].at - at) - Math.abs(have[b].at - at) )[0];
	let before = planChain(good).filter(item => item.at < at).pop();
	return before ? otherSide(before.side) : activeSide(good);
}

function planLater(good, side, at, k) {
	let old = laterInYear(good, k)[side];
	player.laterPlans[good] = (player.laterPlans[good] || []).filter(plan => plan != old).concat([{side, at, carts: player.planCarts(good)}]).sort( (a, b)=> a.at - b.at);
	player.runPlans();
}

function removeLater(good, at) {
	player.laterPlans[good] = (player.laterPlans[good] || []).filter(plan => plan.at != at);
	if(!player.laterPlans[good].length) delete player.laterPlans[good];
	player.calledOff();
	drawAll();
}

// the later plan in the year shown that a pointer is taken to be on: its side, or undefined (see nearLine in market-ui.js)
function nearLaterLine(good, point) {
	if(!plansForPicked(good) ) return undefined; // another cart's plans, not shown: nothing to click on
	let have = laterInYear(good, viewYear), layout = chartLayout(), x = nextTimeX(layout, point.tick);
	let distance = (side)=> have[side] ? Math.abs(laterX(layout, have[side].at, viewYear) - x) : Infinity;
	return SIDES.filter(side => distance(side) < NEAR_A_LINE).sort( (a, b)=> distance(a) - distance(b) )[0];
}

// a click or a drag let go on a later year's chart
function setLaterGuide(evt, plan) {
	let good = chosenGood, k = viewYear, at = nextTimeAt(plan.tick) + k * YEAR_LENGTH;
	clearGuide();
	justSet = chartPoint(evt);
	let near = nearLaterLine(good, plan);
	if(near) return removeLater(good, laterInYear(good, k)[near].at);
	let side = sideForLater(good, at, k);
	if(!plansForPicked(good) || chainProblem(good, {side, k, at}) ) return drawAll(); // the guide said why
	planLater(good, side, at, k);
	lineSet = {side, until: Date.now() + SHOW_SET};
	setTimeout( ()=> drawPlans(chosenGood), SHOW_SET + 50);
	drawAll();
}

// over a later year's chart: the year written across it, the plans set in it, the other goods' plans then, and the bottom edge
function drawLaterPlans(good, plans, layout, area, chartHeight) {
	let k = viewYear;
	$('<div class="year-mark">').html('<span>' + yearsWords(k) + '</span>').css({left: area.left, top: area.top, width: area.width, height: area.height}).appendTo(plans);
	let have = laterInYear(good, k);
	for(let side of SIDES) {
		let plan = have[side];
		if(!plan) continue;
		let set = lineSet && lineSet.side == side && Date.now() < lineSet.until;
		let label = (set ? '<i class="fas fa-check"></i> Set: ' : '') + loading(side) + laterLabel(side, plan.at, good);
		chartLine(plans, area, 'plan-time plan-' + side + (set ? ' just-set' : ''), {left: laterX(layout, plan.at, k), top: area.top, height: area.height}, label)
			.children('span').addClass('plan-tag').attr({'data-side': side, 'data-at': plan.at, title: 'Click to remove it'});
	}
	for(let other in player.laterPlans) {
		if(other == good) continue;
		let otherHave = laterInYear(other, k);
		for(let side of SIDES)
			if(otherHave[side])
				chartLine(plans, area, 'plan-time plan-other', {left: laterX(layout, otherHave[side].at, k), top: area.top, height: area.height},
					loading(side) + getSprite(other, 'xs') + ' ' + (side == 'sell' ? 'Sell ' : 'Buy ') + other);
	}
	$('#chart-others').html('');
	$('<div class="chart-edge edge-time" data-kind="time" title="Drag to plan a time"><b>&#8660;</b></div>')
		.css({left: area.left, width: area.width, top: area.top + area.height, height: chartHeight - area.top - area.height}).appendTo(plans);
}

// on the coming year's chart: later plans whose time has come within it, but that wait for the one before them on their side
function drawWaitingLater(good, plans, layout, area) {
	for(let plan of player.laterPlans[good] || [])
		if(inYear(plan.at, 0) )
			chartLine(plans, area, 'plan-time plan-' + plan.side + ' waiting', {left: planX(layout, plan.at), top: area.top, height: area.height},
				loading(plan.side) + timeWords(plan.side, plan.at, good) + ' <small>(after the ' + (plan.side == 'buy' ? 'buy' : 'sale') + ' before it)</small>')
				.children('span').addClass('plan-tag').attr({'data-side': plan.side, 'data-at': plan.at, title: 'Click to remove it'});
}

// the guide line on a later year's chart: times only
function drawLaterGuide() {
	let into = $('#chart-guide').empty();
	if(!guide || !goodChart || viewed != player.village) return;
	let good = chosenGood, k = viewYear, layout = chartLayout(), area = layout.getChartAreaBoundingBox();
	let near = nearLaterLine(good, guide), at = near ? laterInYear(good, k)[near].at : nextTimeAt(guide.tick) + k * YEAR_LENGTH;
	let side = near || sideForLater(good, at, k);
	let cant = near ? '' : hiddenPlansWords(good) || chainProblem(good, {side, k, at});
	let classes = 'plan-guide plan-time plan-' + (cant ? 'cant' : side) + (guide.dragging ? ' dragging' : '') + (guide.out ? ' out' : '') + (near ? ' removing' : '');
	let label = guide.out ? 'Let go here to cancel' : near ? (guide.dragging ? 'Let go to remove this plan' : 'Click to remove this plan') : cant || laterLabel(side, at, good);
	chartLine(into, area, classes, {left: laterX(layout, at, k), top: area.top, height: area.height}, label);
}
