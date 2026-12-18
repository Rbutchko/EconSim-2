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

const capitalizeEach = (str)=> {
	let rtn = '';
	str = str.split(' ');
	for(let i=0; i<str.length; i++)
		rtn += capitalize(str[i]) + ' ';
	return rtn.slice(0,-1);
}
const capitalize = (str) => str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();

const formatBool = (bool)=> bool ? 'Yes' : 'No';
