function display(firms) {
	let tmpHTML = '';

	let avgPrices = {};
	let firmsTryingToExpand = 0;

	for(let firm in firms) {
		if(!firms[firm]) continue;

		tmpHTML += '<div class="col-sm-6 col-md-4">'
		tmpHTML += 'Firm #' + firms[firm].firmNum + ' &mdash; ' + getSprite(firms[firm].type(), 'md') + capitalize(firms[firm].type() ) +
			(firms[firm].isSoldier ? ' ' + getSprite('soldier', 'md') + ' (man at arms)' : '') + ':<br>';
		tmpHTML += 'Bankrupt: ' + formatBool(firms[firm].bankrupt) + '<hr><b>Inventory</b><br>';
		for(let item in firms[firm].inventory) {
			tmpHTML += getSprite(item, 'xs') + capitalize(item) + ': ' + Math.round(firms[firm].inventory[item]) + 
			'<div class="progressbar" style="width:' + Math.min(firms[firm].inventory[item]/10,200) + 'px;"></div>';
		}
		// tmpHTML += '<hr>Reserve:<br>';
		// for(let item in firms[firm].reserve) {
		// 	tmpHTML += item + ': ' + firms[firm].reserve[item] + 
		// 	'<div class="progressbar" style="width:' + Math.min(firms[firm].reserve[item]/10,200) + 'px;"></div>';
		// }

		let tryingToExpand = firms[firm].expanding;
		if(tryingToExpand) {
			firmsTryingToExpand++;
		}
		tmpHTML += '<hr>Efficiency: ' + round(firms[firm].efficiency);
		tmpHTML += '<br>Trying to Expand: ' + formatBool(tryingToExpand);
		tmpHTML += '<br>Times Expanded: ' + firms[firm].timesExpanded;
		tmpHTML += '<hr>';
		for(let resource in firms[firm].sell)
			tmpHTML += capitalize(resource) + ' for sale: ' + firms[firm].forSale(resource) + ' at ' + round(firms[firm].sell[resource], 2) + '<br>';
		tmpHTML += 'Money To Save: ' + firms[firm].moneyToSave;
		tmpHTML += '</div>';

		// ----------------

		for(let sellResource in firms[firm].sell) {
			if(!avgPrices[sellResource]) {
				avgPrices[sellResource] = {};
				avgPrices[sellResource].count = 0;
				avgPrices[sellResource].sum = 0;
			}
			avgPrices[sellResource].sum += firms[firm].sell[sellResource];
			avgPrices[sellResource].count++;
		}
	}

	$('#display').html(tmpHTML);

	tmpHTML = 'Prices: ';
	for(let resource in avgPrices) {
		if(resource == 'money') continue;
		avgPrices[resource].price = round(avgPrices[resource].sum / avgPrices[resource].count);
		tmpHTML += getSprite(resource) + capitalize(resource) + ' : ' + avgPrices[resource].price + ' | ';
	}
	$('.prices').html(tmpHTML);
	drawChart(avgPrices);

	$('.ticks').html(ticks);
	$('.firms').html(liveFirms().length);
	$('.activity').html(activity +
		' <i class="fas fa-arrow-' + (activity > prevActivity ? 'up' : 'down') + '"></i>');
	$('.expand').html(firmsTryingToExpand + ' / ' + liveFirms().length);
	$('.season').html(capitalize(getSeasonName(currentSeason) ) + ' ' + getSprite(getSeasonName(currentSeason) ) );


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
	for(let village of villages) {
		tmpHTML += '<br>Rents collected: ';
		for(let type in village.rentsCollected)
			tmpHTML += getSprite(type) + capitalize(type) + ': ' + Math.round(village.rentsCollected[type]) + ' | ';
		tmpHTML += 'Paid to the king: ' + Math.round(village.paidToKing) + ' | Noble\'s purse: ' + Math.round(village.noble.inventory.money) +
			' | ' + getSprite('soldier') + 'Men at arms: ' + village.noble.soldiers.length;
	}
	$('.total-resources').html(tmpHTML);
	tmpHTML = '';
	for(let type in firmTypes) {
		tmpHTML += getSprite(type) + capitalize(type) + ': ' + firmTypes[type] + ' | ';
	}
	$('.firm-types').html(tmpHTML);

	// displayPlayer();
}

function displayPlayer() {
	if(!player) return;

	let tmpHTML = '';
	for(let resource in player[0].inventory)
		tmpHTML += resource + ': ' + player[0].inventory[resource] + ' | ';

	$('#player-display').html(tmpHTML);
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
