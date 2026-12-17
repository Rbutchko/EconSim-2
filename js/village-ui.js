// The Village tab: the trades of the village on screen, and for testing, where all its goods and money are.
// In the story, a letter opens it for one village at a time. The tables are built once and then only updated, so clicks aren't lost when a tick passes.

const NAMES = {'pop': 'Households', 'noble': 'The noble', 'soldier': 'Men at arms'};
const tradeName = (type)=> NAMES[type] || capitalize(plural(type) );
const whole = (amount)=> Math.round(amount).toLocaleString('en-US');

// for testing: the whole page works in every village at once
const seesEverything = ()=> !player.open || player.unlocked;

function setupVillageTab() {
	$('#trades-table').html('<thead><tr><th></th><th>Trade</th><th class="num">How many</th><th>Makes</th><th>Unsold</th><th>How it\'s going</th></tr></thead>' +
		TRADES.map(type => '<tbody id="trade-of-' + type + '"><tr class="trade-row"><td>' + getSprite(type) + '</td><td>' + tradeName(type) + '</td>' +
			'<td class="num count"></td><td class="makes"></td><td class="unsold"></td><td class="state"></td></tr>' +
			'<tr class="trade-detail" style="display: none"><td></td><td colspan="5"></td></tr></tbody>').join('') );
	for(let type of TRADES) {
		$('#trade-of-' + type + ' .trade-row').click( ()=> {
			$('#trade-of-' + type + ' .trade-detail').toggle();
			drawVillageTab();
		});
	}
}

function drawVillageTab() {
	if(!$('#village').hasClass('active') ) return;
	let canSee = seesEverything() || (viewed == player.village && isOpen(player, 'records', viewed.name) );
	$('#village-title').html('The trades of ' + viewed.name);
	$('#village-note').html(canSee ? 'Click a trade to see what it holds.' : 'You can only look at the records in ' + villages.filter(village => isOpen(player, 'records', village.name) ).map(village => village.name).join(' or ') + ', while you\'re there.');
	$('#trades-table').toggle(canSee);
	$('#village-testing').toggle(canSee && seesEverything() );
	if(!canSee) return;

	for(let type of TRADES) {
		let report = tradeReport(viewed, type), part = $('#trade-of-' + type);
		let known = seesEverything() || type == 'pop' || report.makes.some(made => isOpen(player, 'goods', made.good) );
		part.toggle(known);
		if(!known) continue;

		part.find('.count').html(report.count + (report.cap ? ' <small>of ' + report.cap + '</small>' : '') );
		part.find('.makes').html(report.makes.map(made => getSprite(made.good, 'xs') + ' ' + made.good).join('<br>') || (type == 'mint' && report.count ? getSprite('money', 'xs') + ' money' : '') );
		part.find('.unsold').html(report.makes.map(made => made.level + ' <small>(' + whole(made.amount) + ')</small>').join('<br>') );
		part.find('.state').html(describeState(report) ).toggleClass('loss', report.count > 0 && report.stopped >= report.count*0.25);
		if(part.find('.trade-detail').css('display') != 'none')
			part.find('.trade-detail td').last().html(describeHoldings(report) );
	}
	if(seesEverything() )
		drawTestingTables();
}

function describeState(report) {
	if(report.count == 0) return 'None here';
	let parts = [];
	if(report.stopped)
		parts.push( (report.stopped == report.count ? 'All' : report.stopped) + ' stopped' + (report.reason ? ': ' + report.reason : '') );
	if(report.waiting)
		parts.push( (report.waiting == report.count ? 'All' : report.waiting) + ' waiting to sell what they have');
	return parts.join('<br>') || 'Working';
}

function describeHoldings(report) {
	let goods = Object.keys(report.holds).filter(good => report.holds[good] >= 1);
	return 'Altogether they hold ' + (goods.map(good => '<span class="held">' + getSprite(good, 'xs') + ' ' + whole(report.holds[good]) + ' ' + good + '</span>').join(' ') || 'nothing') +
		(report.count ? '<br><small>About ' + whole(report.holds.money / report.count) + ' money each.</small>' : '');
}

function drawTestingTables() {
	$('#goods-held').html('<tr><th>Good</th><th class="num">To sell</th><th class="num">To use in a trade</th><th class="num">In homes</th><th class="num">Total</th><th class="num">Lasts</th></tr>' +
		goodsReport(viewed).map(held => '<tr><td>' + getSprite(held.good, 'xs') + ' ' + capitalize(held.good) + '</td>' +
			['makers', 'users', 'homes', 'total'].map(group => '<td class="num">' + whole(held[group]) + '</td>').join('') +
			'<td class="num">' + (held.marketDays === null ? '&ndash;' : round(held.marketDays, 1) + ' market days') + '</td></tr>').join('') );
	$('#money-held').html('<tr><th>Who</th><th class="num">How many</th><th class="num">Money</th><th class="num">Each</th><th>Share</th></tr>' +
		moneyReport(viewed).map(group => '<tr><td>' + getSprite(group.name, 'xs') + ' ' + tradeName(group.name) + '</td><td class="num">' + group.count + '</td>' +
			'<td class="num">' + whole(group.money) + '</td><td class="num">' + whole(group.money / group.count) + '</td>' +
			'<td><div class="share-bar" style="width: ' + Math.round(group.share * 150) + 'px"></div> ' + Math.round(group.share * 100) + '%</td></tr>').join('') );
}

// for testing: opens all villages, goods and tabs. The story goes on as usual
function setupUnlockButton() {
	$('#testing-bar').toggle(!!player.open);
	$('#unlock-all').click( ()=> {
		player.open = {villages: EVERYTHING, goods: EVERYTHING, tabs: EVERYTHING, records: EVERYTHING};
		player.unlocked = true;
		$('#testing-bar').hide();
		drawAll();
	});
}
