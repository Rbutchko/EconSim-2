// The season, how long it lasts, and where in the year that is
function drawSeason() {
	let name = getSeasonName(currentSeason), next = getSeasonName(currentSeason % 4 + 1), left = SEASON_LENGTH - ticks % SEASON_LENGTH;
	// in the top bar, and next to the graph
	$('.season-box').removeClass('winter spring summer fall soon').addClass(name + (left <= 20 ? ' soon' : '') )
		.html(getSprite(name, 'md') + '<div><b class="season-name">' + capitalize(name) + '</b> <small class="season-next">' + capitalize(next) + ' in ' + left + (left == 1 ? ' tick' : ' ticks') + '</small>' +
			'<div class="season-year" aria-hidden="true"><i class="winter"></i><i class="spring"></i><i class="summer"></i><i class="fall"></i>' +
			'<span class="season-marker" style="left: ' + ticks % YEAR_LENGTH / YEAR_LENGTH * 100 + '%"></span></div></div>');
}

// Show one village. From afar (canSee false) there's only what everyone knows and the prices last heard
function display(village, canSee=true) {
	$('.viewed-name').html(village.name);
	$('.ticks').html(ticks);
	$('.year').html(yearOf(ticks) );
	$('.time-of-year').html(timeOfYear(ticks) );
	drawSeason();
	$('.season').html(capitalize(getSeasonName(currentSeason) ) + ' ' + getSprite(getSeasonName(currentSeason), 'xs') );
	// the rest is slow to draw, so only do it when it's on screen (changing tabs draws it again, see ui.js)
	let showCards = $('#legacy-view').hasClass('active');
	if(!showCards && !$('#economy-overview').hasClass('active') ) return;

	let firms = village.firms();
	let tmpHTML = '';
	let firmsTryingToExpand = 0;

	for(let firm in firms) {
		if(firms[firm].expanding)
			firmsTryingToExpand++;
		if(!showCards || !canSee) continue;

		tmpHTML += '<div class="col-sm-6 col-md-4">'
		tmpHTML += 'Firm #' + firms[firm].firmNum + ' &mdash; ' + getSprite(firms[firm].type(), 'md') + capitalize(firms[firm].type() ) +
			(firms[firm].isSoldier ? ' ' + getSprite('soldier', 'md') + ' (man at arms)' : '') + ':<br>';
		tmpHTML += 'Bankrupt: ' + formatBool(firms[firm].bankrupt) + '<hr><b>Inventory</b><br>';
		for(let item in firms[firm].inventory) {
			if(!firms[firm].inventory[item]) continue;
			tmpHTML += getSprite(item, 'xs') + capitalize(item) + ': ' + Math.round(firms[firm].inventory[item]) + 
			'<div class="progressbar" style="width:' + Math.min(firms[firm].inventory[item]/10,200) + 'px;"></div>';
		}
		// tmpHTML += '<hr>Reserve:<br>';
		// for(let item in firms[firm].reserve) {
		// 	tmpHTML += item + ': ' + firms[firm].reserve[item] + 
		// 	'<div class="progressbar" style="width:' + Math.min(firms[firm].reserve[item]/10,200) + 'px;"></div>';
		// }

		tmpHTML += '<hr>Efficiency: ' + round(firms[firm].efficiency);
		tmpHTML += '<br>Trying to Expand: ' + formatBool(firms[firm].expanding);
		tmpHTML += '<br>Times Expanded: ' + firms[firm].timesExpanded;
		tmpHTML += '<hr>';
		for(let resource in firms[firm].sell)
			tmpHTML += capitalize(resource) + ' for sale: ' + firms[firm].forSale(resource) + ' at ' + round(firms[firm].sell[resource], 2) + '<br>';
		tmpHTML += 'Money To Save: ' + firms[firm].moneyToSave;
		tmpHTML += '</div>';
	}

	if(!canSee)
		tmpHTML = '<p class="col-12 text-center">You\'d have to be in ' + village.name + ' to see inside its firms.</p>';
	if(showCards)
		$('#display').html(tmpHTML);

	let news = player.news[village.name];
	let lastTick = canSee ? ticks : news ? news.tick : 0;
	let prices = canSee ? village.marketPrices : news ? news.prices : {};
	tmpHTML = canSee ? 'Prices: ' : 'Prices ' + (ticks - lastTick) + ' ticks ago: ';
	for(let resource in prices)
		tmpHTML += getSprite(resource) + capitalize(resource) + ' : ' + round(prices[resource]) + ' | ';
	$('.prices').html(tmpHTML);
	drawChart(village, lastTick);

	$('.firms').html(firms.length);
	$('.activity').html(canSee ? village.activity +
		' <i class="fas fa-arrow-' + (village.activity > village.prevActivity ? 'up' : 'down') + '"></i>' : '?');
	$('.expand').html(canSee ? firmsTryingToExpand + ' / ' + firms.length : '?');


	let totalInventory = {};
	let firmTypes = {};
	tmpHTML = '';
	for(let firm in firms) {
		if(!firms[firm]) continue;
		
		let inv = firms[firm].inventory;
		for(let item in inv) {
			if(!totalInventory[item])
				totalInventory[item] = 0;
			totalInventory[item] += inv[item];
		}
		if(!firmTypes[firms[firm].type()])
			firmTypes[firms[firm].type()] = 0;
		firmTypes[firms[firm].type()]++;
	}
	let totalResources = 0;
	for(let item in totalInventory) {
		tmpHTML += getSprite(item) + capitalize(item) + ': ' + Math.round(totalInventory[item]) + ' | ';
		totalResources += totalInventory[item];
	}
	tmpHTML += 'Total: ' + Math.round(totalResources);
	tmpHTML += '<br>Rents collected: ';
	for(let type in village.rentsCollected)
		tmpHTML += getSprite(type) + capitalize(type) + ': ' + Math.round(village.rentsCollected[type]) + ' | ';
	tmpHTML += 'Paid to the king: ' + Math.round(village.paidToKing) + ' | Nobles\' purses: ' + village.nobles.map(noble => Math.round(noble.inventory.money) ).join(', ') +
		' | ' + getSprite('soldier') + 'Men at arms: ' + village.menAtArms();
	if(!canSee)
		tmpHTML = 'You\'d have to be in ' + village.name + ' to know what\'s in its stores.';
	$('.total-resources').html(tmpHTML);
	tmpHTML = '';
	for(let type in firmTypes) {
		tmpHTML += getSprite(type) + capitalize(type) + ': ' + firmTypes[type] + ' | ';
	}
	$('.firm-types').html(tmpHTML);
}

const round = (num, places=3) => Number( (num).toFixed(places) );

// ---- money and dates as the player sees them ----
// The simulation counts money in plain numbers with fractions, so prices can move by a few percent whatever money is worth.
// The player sees coins: a copper is a tenth of that, a silver a hundred copper, and a gold a hundred silver
// (the author, 2026-12-26, to make copper matter more. Before, a silver was ten copper and a gold a hundred silver)
const COPPER_IN = 10; // coppers in one of the simulation's money: a silver is 10 of it, a gold 1000
const COIN_KINDS = [['gold', 10000], ['silver', 100], ['copper', 1]];

// an amount of money in coins, biggest first, leaving out any there are none of: [[count, 'gold'], ...]
// most: how many kinds of coin to show at most, the rest rounded off (prices show all three, sums are rounder).
// down: rounded down, for what the player has, so it never looks like more than it is
function coinParts(amount, most=3, down=false) {
	let copper = Math.abs(amount) * COPPER_IN;
	copper = down ? Math.floor(copper + 0.001) : Math.round(copper); // (0.001: 0.1 and the like aren't exact)
	let big = COIN_KINDS.findIndex( ([kind, worth])=> copper >= worth);
	if(big < 0) big = COIN_KINDS.length - 1;
	let smallest = COIN_KINDS[Math.min(big + most - 1, COIN_KINDS.length - 1)][1];
	copper = (down ? Math.floor(copper / smallest) : Math.round(copper / smallest) ) * smallest;
	let parts = [];
	for(let [kind, worth] of COIN_KINDS) {
		let count = Math.floor(copper / worth);
		copper -= count * worth;
		if(count || (kind == 'copper' && !parts.length) ) parts.push([count, kind]);
	}
	return parts;
}
// as HTML, each number with its coin: "2 (gold coin) 5 (silver coin)"
function coins(amount, most=3, down=false) {
	return '<span class="coins">' + (amount < 0 ? '&minus;' : '') + coinParts(amount, most, down).map( ([count, kind])=>
		count.toLocaleString('en-US') + '<i class="coin ' + kind + '" title="' + kind + '">' + kind[0] + '</i>').join(' ') + '</span>';
}
// as plain text, where HTML can't go (the chart): "2g 5s"
const coinsText = (amount, most=3)=> (amount < 0 ? '-' : '') + coinParts(amount, most).map( ([count, kind])=> count.toLocaleString('en-US') + kind[0]).join(' ');

// Much of the page is redrawn every tick. Rewriting something that hasn't changed can swallow a click that lands just then
// (the press goes down on the old words and comes up on the new ones), so for anything clickable only what changed is written
function setHTML(element, html) {
	if(element.data('drawn') !== html) element.data('drawn', html).html(html);
	return element;
}

// a time of year in words: "late spring"
function timeOfYear(tick) {
	let inYear = tick % YEAR_LENGTH, season = Math.floor(inYear / SEASON_LENGTH), third = Math.floor(inYear % SEASON_LENGTH / (SEASON_LENGTH / 3) );
	return ['early ', 'mid ', 'late '][third] + SEASON_CLASSES[season];
}
// a date: "late spring, year 2"
const dateOf = (tick)=> timeOfYear(tick) + ', year ' + yearOf(tick);

const capitalizeEach = (str)=> {
	let rtn = '';
	str = str.split(' ');
	for(let i=0; i<str.length; i++)
		rtn += capitalize(str[i]) + ' ';
	return rtn.slice(0,-1);
}
const capitalize = (str) => str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();

const formatBool = (bool)=> bool ? 'Yes' : 'No';


// The player's cart, drawn as a few lines: a box on two wheels with a shaft. In the color of the text around it.
// full: how full it is, 0 to 1, shown as a load inside the box. arrow: 'in' (loading, a buy) or 'out' (unloading, a sale), above it
let cartIcons = 0; // each drawing's clip needs its own id
// key: for a cart drawn again and again in the same place, so the drawing comes out the same and isn't redrawn (setHTML)
function cartIcon(full=0, arrow='', key='') {
	let id = 'cart-load-' + (key || cartIcons++), level = 14 - 9 * Math.min(Math.max(full, 0), 1);
	let arrows = {in: '<path d="M17 -7 V1 M13.5 -2.5 L17 1 L20.5 -2.5"/>', out: '<path d="M17 1 V-7 M13.5 -3.5 L17 -7 L20.5 -3.5"/>'};
	return '<svg class="cart-icon' + (arrow ? ' cart-' + arrow : '') + '" viewBox="0 ' + (arrow ? -8 : 2) + ' 32 ' + (arrow ? 30 : 20) + '" aria-hidden="true">' +
		'<clipPath id="' + id + '"><path d="M6 5 H28 L26 14 H8 Z"/></clipPath>' +
		(full > 0 ? '<rect class="cart-load" clip-path="url(#' + id + ')" x="5" y="' + level + '" width="24" height="' + (15 - level) + '"/>' : '') +
		'<g class="cart-lines"><path d="M6 5 H28 L26 14 H8 Z"/><path d="M7 9 L1 11.5"/>' +
		'<circle cx="12" cy="16.5" r="3.5"/><circle cx="22" cy="16.5" r="3.5"/><path d="M12 13 V20 M8.5 16.5 H15.5 M22 13 V20 M18.5 16.5 H25.5"/>' +
		(arrow ? arrows[arrow] : '') + '</g></svg>';
}
// a cart and what's in it: its good's icon just above it (one good to a cart). empty: words for an empty cart, under it
// key: as for cartIcon
function oneCart(player, i, empty='', key='') {
	let cart = player.carts[i], full = cart.good ? cart.amount * weightOf(cart.good) / CART_SIZE : 0;
	// with more than one cart, a little clock over one that has plans of its own (cartBusy in player.js)
	let busy = player.carts.length > 1 && player.cartBusy(i) ? '<i class="fas fa-clock cart-plans-badge" title="Has its own plans"></i>' : '';
	return '<span class="cart-with"><span class="cart-body">' + cartIcon(full, '', key && key + '-' + i) + busy + '</span>' +
		(cart.good ? '<span class="cart-goods">' + getSprite(cart.good, 'xs') + '</span>' : empty ? '<span class="cart-empty">' + empty + '</span>' : '') + '</span>';
}
// the carts picked (the ones the Market's buttons are for), or the ones given, side by side
function cartWithGoods(player, empty='', carts=player.picked, key='') {
	return carts.filter(i => i < player.carts.length).map(i => oneCart(player, i, empty, key) ).join('');
}
