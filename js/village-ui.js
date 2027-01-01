// The Village tab: the people to visit, and how the village on screen is doing, laid out like the Market. A list of subjects, each with a small graph and a tag, and above
// it the one that's picked: its words, then its graph. What each subject says is in village-subjects.js, and the graphs are in village-graphs.js.
// The records are only written up now and then, so there's time to read them. For testing, it also shows where all goods and money are.

// for testing: the whole page works in every village at once
const seesEverything = ()=> !player.open || player.unlocked;

const RECORDS_EVERY = 15; // ticks between two write-ups

let chosenSubject = 'worker';
const foldedSubjects = new Set(['trades']); // groups of subjects that are folded away. The trades only if there are many, see FEW_TRADES

function setupVillageTab() {
	for(let type of TRADES) {
		let firm = villages.reduce( (found, village)=> found || village.firms().find(firm => firm.type() == type), undefined);
		if(!firm) continue; // died out everywhere
		recipes[type] = {uses: type == 'pop' ? [] : goodsIn(firm.plainCost || firm.produceCost).filter(good => good != 'labor' && (good != 'tools' || type == 'steelsmith') ), makes: Object.keys(firm.producedGoods)};
	}
	$('#village-records').on('click', '[data-subject]', (evt)=> pickSubject($(evt.currentTarget).data('subject') ) );
	$('#subject-list').on('click', '.fold-btn', (evt)=> {
		let group = $(evt.currentTarget).data('group');
		if(!foldedSubjects.delete(group) ) foldedSubjects.add(group);
		drawSubjects();
	});
	$('#subject').on('click', '.policy', (evt)=> {
		chosenPolicy = $(evt.currentTarget).data('policy');
		drawSubject();
	});
	$('#subject-before, #subject-after').click( (evt)=> { // the one above or below it in the list, and round again
		let all = allSubjects(), step = evt.currentTarget.id == 'subject-after' ? 1 : -1;
		pickSubject(all[(all.indexOf(chosenSubject) + step + all.length) % all.length]);
	});
	$('#people-list').on('click', '.person-card', (evt)=> {
		let which = $(evt.currentTarget).data('person');
		openMessage(which == 'hall' ? hallVisit(player) : visitTo(which == 'families' ? FAMILIES : PEOPLE[which]) );
	});
	$(window).resize( ()=> {
		if($('#village').hasClass('active') && records && $('#subject-graph').width() != graphWidth) drawSubject();
	});
}

function pickSubject(id) {
	chosenSubject = id;
	chosenPolicy = null;
	foldedSubjects.delete(subjectOf(id).group);
	drawSubject();
	drawSubjects();
	let box = $('#subject')[0]; // picked from far down the list, its graph is off the screen
	if(box.getBoundingClientRect().top < 0) box.scrollIntoView();
}

// ---- the men at arms, and what keeps the nobles from having more ---- (WIP, claude's words)
function armyWords() {
	let {serving, canPay, willing, masters, nobles} = records.army;
	let more = canPay - serving, who = nobles == 1 ? 'noble' : 'nobles';
	let short = more == willing ? '' : willing < more ? 'men' : 'coin';
	let text;
	if(short == 'men')
		text = '<b>Short of ' + (masters ? 'men' : 'arms') + '.</b> The ' + who + ' could pay ' + more + ' more, but ' + (willing ? 'only ' + willing + ' more would serve' : 'nobody else would serve') + '. ' +
			(masters ? (masters == 1 ? '1 family with a shop owns' : masters + ' families with a shop own') + ' arms too, but they stay in it, and only artisans\' sons serve' : 'Nobody else owns a full set of arms') + '.';
	else if(short == 'coin')
		text = '<b>Short of coin.</b> ' + willing + ' more ' + (willing == 1 ? 'family is' : 'families are') + ' armed and willing, but the ' + who + ' can pay ' + (more ? 'only ' + more + ' of them' : 'no more men') + '.';
	else
		text = more ? '<b>Growing.</b> The ' + who + ' can pay ' + more + ' more, and as many are armed and willing.'
			: '<b>Short of coin and arms.</b> The ' + who + ' can pay no more men, and nobody else is armed and willing.';
	return {text, tag: short ? 'short of ' + (short == 'men' && !masters ? 'arms' : short) : more ? 'growing' : 'short of coin', tone: short || !more ? 'bad' : 'good'};
}

// ---- how far the town is industrialized ---- (WIP, claude's words)
// whether the town has a steelsmith and what steel costs, or what's missing. By the rules the families and the nobles go by, see steelReport
function steelWords({makers, forSale, set, would, could, needed, mostly, mill}) {
	let price = set === null ? '' : coins(set, 2), shops = (count)=> (count || 'no') + (count == 1 ? ' shop' : ' shops'), more = (count)=> count + (count == 1 ? ' more shop' : ' more shops');
	let short = (could ? 'only ' + could + (could == 1 ? ' has' : ' have') : would == 1 ? 'it doesn\'t have' : 'none of them has') + ' the money';
	if(makers) {
		let text = '<b>' + (makers == 1 ? 'One steelsmith' : makers + ' steelsmiths') + '.</b> ';
		if(set === null) return text + 'No steel has been for sale yet.';
		text += forSale ? 'A set of tools costs ' + price + ' today. ' : 'No steel is for sale right now. The last was ' + price + ' a set. ';
		return text + (would == 0 ? 'It wouldn\'t pay for any other shop.' : could == would ? more(would) + ' would buy one.' : 'It would pay for ' + more(would) + ', but ' + short + '.');
	}
	if(set === null) return '<b>No steelsmith.</b> Not everything it needs has been sold here, so nobody can tell what steel would cost.';
	let text = (why)=> '<b>No steelsmith' + why + '</b> A set of tools would cost ' + price, takes = ' It takes ' + needed + ' before a noble opens a steel mill.';
	if(could >= needed) return text(', but there could be.') + ', and ' + shops(could) + ' would buy one. If it stays that way, a noble will open a steel mill.';
	if(would >= needed) return text(': too few have the money.') + '. It would pay for ' + shops(would) + ', but ' + short + '.' + takes;
	return text(': steel would be too dear.') + ', and ' + shops(could) + ' would buy one.' + takes + ' Cheaper ' + mostly.join(' and ') + (mill ? ', or more shops to share the mill,' : '') + ' would help.';
}

function canSeeRecords() {
	return seesEverything() || (viewed == player.village && isOpen(player, 'records', viewed.name) );
}

let drawnFor = ''; // what the page was last drawn for, so taps aren't lost and a finger's place on the graph stays, until the next write-up
let graphWidth = 0;

function drawVillageTab() {
	if(!$('#village').hasClass('active') ) return;
	drawPeople();
	let canSee = canSeeRecords();
	$('#village-records').toggle(canSee);
	$('#village-testing').toggle(canSee && seesEverything() );
	$('#village-note').toggle(!canSee);
	if(!canSee) {
		records = null;
		let open = villages.filter(village => isOpen(player, 'records', village.name) ).map(village => village.name);
		$('#village-note').html(open.length ? 'You can only look at the records in ' + open.join(' or ') + ', while you\'re there.' : '');
		return;
	}
	if(!records || records.village != viewed.name || ticks - records.tick >= RECORDS_EVERY) {
		records = writeUp(viewed);
		if(seesEverything() ) Object.assign(records, {goods: goodsReport(viewed), money: moneyReport(viewed)});
	}
	drawEvents($('#village-events') );
	let now = [records.village, records.tick, seesEverything(), player.open && player.open.goods.length].join();
	if(now == drawnFor && $('#subject-graph').width() == graphWidth) return;
	drawnFor = now;
	if(openTrades && tradesHere().length <= FEW_TRADES) foldedSubjects.delete('trades');
	openTrades = false;
	drawSubject();
	drawSubjects();
	if(seesEverything() ) drawTestingTables();
}
const FEW_TRADES = 8; // no more than this many are in view from the start: early on, the trades a player knows are what the letters ask about
let openTrades = true;   // until the records have been on the page once

// the one that's picked: its words, its graph, and what each color or line stands for. A time a finger points at is told there too (village-graphs.js)
function drawSubject() {
	if(!allSubjects().includes(chosenSubject) ) chosenSubject = isTrade(chosenSubject) ? 'web' : 'families';
	let subject = subjectOf(chosenSubject), look = subject.look(), title = (look.full || (look.name ? look.name : subject.name + ' in ' + records.village) ) + ': ' + look.title;
	$('#subject-title').html(getSprite(subject.icon) + ' ' + title);
	$('#subject-strip').html( (look.value ? '<b>' + arrowOf(look.way) + look.value + '</b> ' : '') + toneTag(look) + (look.since ? ' <span class="since">' + look.since + '</span>' : '') );
	$('#subject-words').html(look.words + ' <small>(WIP)</small>');
	$('#subject-lines').html( (look.lines || []).map(line => '<p>' + line + '</p>').join('') );
	$('#subject-links').html(isTrade(chosenSubject) ? linksOf(chosenSubject) : '');
	$('#subject-key').empty();
	graphWidth = $('#subject-graph').empty().width();
	if(look.graph && graphWidth > 50) drawGraph($('#subject-graph'), look.graph, title);
	$('#subject-lines').toggle($('#subject-lines').html() != '');
}
const arrowOf = (way)=> TREND_ARROWS[way > 0 ? 'rising' : way < 0 ? 'falling' : 'steady'] + ' ';
const toneTag = ({tag, tone})=> '<span class="level' + (tone ? ' level-' + tone : '') + '">' + tag + '</span>';

// who a trade deals with, as buttons that open them
function linksOf(type) {
	let deals = dealsHere(), from = deals.filter(({to})=> to == type).map(({from})=> from), to = deals.filter(({from})=> from == type).map(({to})=> to);
	let buttons = (types)=> [...new Set(types)].map(other => '<button data-subject="' + (other == 'all' ? 'web' : WEB_GOES_TO[other] || other) + '">' + (other == 'all' ? '' : getSprite(other, 'xs') ) + ' ' + tradeName(other) + '</button>').join('');
	return (from.length ? '<span>They buy from</span>' + buttons(from) : '') + (to.length ? '<span>They sell to</span>' + buttons(to) : '') + '<span></span><button data-subject="web">See every trade and its lines</button>';
}

// the list, in groups that fold like the Market's. A row opens its subject
function drawSubjects() {
	$('#records-note').html(records.village + ', written up in ' + dateOf(records.tick) + ', and again every ' + RECORDS_EVERY + ' ticks. Tap a row to see more about it.');
	$('#subject-list').html(Object.keys(SUBJECT_GROUPS).map(group => {
		let subjects = subjectsIn(group), folded = foldedSubjects.has(group);
		if(!subjects.length) return '';
		let inside = !folded ? '' : group == 'trades' ? SUBJECTS.web.look().tag + ', ' + (subjects.length - 1) + ' in all' : subjects.map(id => subjectOf(id).name.toLowerCase() ).join(', ');
		return '<div class="subject-group' + (folded ? ' folded' : '') + '"><button class="fold-btn" data-group="' + group + '" aria-expanded="' + !folded + '"><i class="fas fa-chevron-down"></i> ' + SUBJECT_GROUPS[group] + '<span class="folded-goods">' + inside + '</span></button></div>' +
			(folded ? '' : subjects.map(subjectRow).join('') );
	}).join('') );
}
function subjectRow(id) {
	let {icon, name, look} = subjectOf(id), {value, way, spark, tag, tone} = look.call(subjectOf(id) );
	return '<button class="subject-row' + (id == chosenSubject ? ' chosen' : '') + '" data-subject="' + id + '" aria-pressed="' + (id == chosenSubject) + '">' + getSprite(icon) + '<span class="name">' + name + '</span>' +
		'<span class="spark">' + (spark ? smallGraph(spark) : '') + '</span>' + (value ? '<span class="value">' + arrowOf(way) + value + '</span>' : '') + '<span class="tag' + (value ? '' : ' wide') + '">' + toneTag({tag, tone}) + '</span></button>';
}
// about the last year of it
function smallGraph(numbers) {
	let last = numbers.slice(-1 - YEAR_LENGTH / LIVES_EVERY).map( (price, i)=> ({tick: i, price}) ).filter(({price})=> price !== null);
	return sparkline(last.length ? [last] : [], 0, YEAR_LENGTH / LIVES_EVERY, window.innerWidth < 380 ? 36 : 48, 24); // as wide as its column in styles.css
}

let peopleHTML = ''; // who's on the page now, so clicks aren't lost when a tick passes

function drawPeople() {
	$('#village-people').toggle(PEOPLE.some(person => isOpen(player, 'people', person.name) ) || atHall(player) ); // the merchant hall is open from the start
	let people = player.village ? peopleIn(player, player.village) : [];
	let card = (person, which)=> '<button class="person-card' + (person.families ? ' families' : '') + '" data-person="' + which + '">' + getSprite(person.trade, 'md') +
		'<span><b>' + person.name + '</b><br><small>' + (person.families ? person.about : aboutOf(player, person) ) + '</small></span></button>';
	let sign = player.village ? signOf(player, player.village) : '';
	$('#village-trouble').toggle(sign != '').html('<i class="fas fa-exclamation-triangle"></i> ' + sign);
	let tmpHTML = hallCard(player) + people.map(person => card(person, PEOPLE.indexOf(person) ) ).join('') + (player.village && familiesIn(player, player.village) ? card(FAMILIES, 'families') : '') ||
		(player.village ? 'You don\'t know anyone in ' + player.village.name + ' yet.' : 'You\'re on the road.');
	if(tmpHTML == peopleHTML) return;
	peopleHTML = tmpHTML;
	$('#people-list').html(tmpHTML);
}

function drawTestingTables() {
	$('#goods-held').html('<tr><th>Good</th><th class="num">To sell</th><th class="num">To use in a trade</th><th class="num">In homes</th><th class="num">Total</th><th class="num">Lasts</th></tr>' +
		records.goods.map(held => '<tr><td>' + getSprite(held.good, 'xs') + ' ' + capitalize(held.good) + '</td>' +
			['makers', 'users', 'homes', 'total'].map(group => '<td class="num">' + whole(held[group]) + '</td>').join('') +
			'<td class="num">' + (held.marketDays === null ? '&ndash;' : round(held.marketDays, 1) + ' market days') + '</td></tr>').join('') );
	$('#money-held').html('<tr><th>Who</th><th class="num">How many</th><th class="num">Money</th><th class="num">Each</th><th>Share</th></tr>' +
		records.money.map(group => '<tr><td>' + (CLASS_LOOKS[group.name] && group.name != 'noble' ? '<i class="class-color" style="background: ' + CLASS_LOOKS[group.name].color + '"></i> ' + CLASS_LOOKS[group.name].name : getSprite(group.name, 'xs') + ' ' + tradeName(group.name) ) + '</td><td class="num">' + group.count + '</td>' +
			'<td class="num">' + coins(group.money, 2) + '</td><td class="num">' + coins(group.money / group.count, 2) + '</td>' +
			'<td><div class="share-bar" style="width: ' + Math.round(group.share * 150) + 'px"></div> ' + Math.round(group.share * 100) + '%</td></tr>').join('') );
}

// for testing: opens all villages, goods and tabs (the story goes on as usual), gives the player 5 gold, to get through quests quickly, or opens a holding of their own (holdings.js)
function setupUnlockButton() {
	$('#testing-bar').toggle(!!player.open);
	$('#unlock-all').click( ()=> {
		player.open = {villages: EVERYTHING, goods: EVERYTHING, tabs: EVERYTHING, records: EVERYTHING, people: EVERYTHING, places: EVERYTHING, abilities: EVERYTHING};
		for(let kind in SUPPLIES)
			player.takeAlong(SUPPLIES[kind].good, Math.max(0, (SUPPLIES[kind].enough || 10) - player.carried(SUPPLIES[kind].good) ) );
		player.addFeed(player.feedRoom() );
		player.unlocked = true;
		$('#unlock-all').hide();
		drawAll();
	});
	$('#test-money').click( ()=> {
		player.inventory.money += 5 * GOLD;
		drawAll();
	});
	$('#unlock-firms').click(unlockHolding);
	// an event, right now: where the player is, if it comes to one village only
	$('#test-event').html('<select class="custom-select custom-select-sm w-auto" aria-label="For testing: start an event"><option value="">For testing: start an event</option>' +
		Object.keys(YEAR_EVENTS).map(kind => '<option value="' + kind + '">' + capitalize(kind) + '</option>').join('') + '</select>');
	$('#test-event select').change( (evt)=> {
		let kind = $(evt.target).val(), {place, villages: only} = YEAR_EVENTS[kind] || {};
		if(!kind) return;
		startEvent(kind, !place ? null : only ? villages.find(village => only.includes(village.name) ) : player.village || viewed);
		$(evt.target).val('');
		$('#market-tab').tab('show');
		drawAll();
	});
}
