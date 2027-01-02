// The graphs of the Village tab, over the last three years: what a subject (village-subjects.js) is made of, piled up, or a single number with a line for each town.
// Also the web of every trade. Drawn here as SVG and not by Google's charts, so they're there right away. A finger or the mouse on a graph tells of that time.

// The frame they share: years, winters, weather, and lines across at round numbers. Its x and y give the place of a tick and a number.
// low and high: the numbers it has to have room for. lines: about how many across. side: how a number is written beside it
// under: pixels of room below it
function yearsFrame(box, {height, under=22, low=0, high, lines=4, top=null, whole=false, side}) {
	let width = Math.round(box.width() ), from = records.log[0].tick, now = records.tick, step = top ? top / lines : roundStep( (high - low) * 1.02, lines);
	if(whole) step = Math.max(1, step);
	let highest = top || Math.max(step, Math.ceil(high * 1.02 / step) * step), lowest = Math.floor(low / step) * step;
	let widest = Math.max(...[lowest, highest].map(number => side(number).replace(/&\w+;/, '-').length) ), area = {left: 16 + 7.5 * widest, right: width - 4, top: 16, bottom: height - under};
	let x = (tick)=> round(area.left + (tick - from) / Math.max(1, now - from) * (area.right - area.left), 1);
	let y = (number)=> round(area.bottom - (number - lowest) / (highest - lowest) * (area.bottom - area.top), 1);
	let back = '', front = '';
	for(let year = Math.floor(from / YEAR_LENGTH) * YEAR_LENGTH; year < now; year += YEAR_LENGTH) { // the year starts with winter
		let start = Math.max(from, year), end = Math.min(now, year + SEASON_LENGTH);
		if(end > start) back += '<rect class="winter" x="' + x(start) + '" y="' + area.top + '" width="' + round(x(end) - x(start), 1) + '" height="' + (area.bottom - area.top) + '"/>';
	}
	for(let i = Math.round(lowest / step); i * step <= highest + step / 100; i++)
		back += '<line class="' + (i ? 'grid' : 'base') + '" x1="' + area.left + '" x2="' + area.right + '" y1="' + y(i * step) + '" y2="' + y(i * step) + '"/><text x="' + (area.left - 6) + '" y="' + (y(i * step) + 4) + '" text-anchor="end">' + side(i * step) + '</text>';
	for(let year = Math.ceil(from / YEAR_LENGTH) * YEAR_LENGTH; year <= now; year += YEAR_LENGTH)
		front += '<line class="year" x1="' + x(year) + '" x2="' + x(year) + '" y1="' + area.top + '" y2="' + (height - 20) + '"/>' + (x(year) < area.right - 44 ? '<text x="' + (x(year) + 4) + '" y="' + (height - 5) + '">Year ' + yearOf(year) + '</text>' : '');
	for(let event of eventsSeen() )
		front += '<rect class="weather" x="' + x(Math.max(from, event.starts) ) + '" y="6" width="' + Math.max(4, round(x(Math.min(now, event.ends) ) - x(Math.max(from, event.starts) ), 1) ) + '" height="6" rx="3"/>';

	// puts it on the page. key: (tick, is it now?) -> the words below it, as html
	let show = (drawing, label, key)=> {
		box.html('<svg class="years" width="' + width + '" height="' + height + '" role="img" aria-label="' + label + '">' + back + drawing + front + '<line class="cross" y1="' + area.top + '" y2="' + area.bottom + '" visibility="hidden"/></svg>');
		let counted = records.log.map(({tick})=> tick), tell = (tick, there)=> {
			$('#subject-key').html(key(tick, !there) );
			box.find('.cross').attr({x1: x(tick), x2: x(tick), visibility: there ? 'visible' : 'hidden'});
		};
		box.find('svg').on('pointerdown pointermove', (evt)=> {
			let at = evt.clientX - evt.currentTarget.getBoundingClientRect().left;
			tell(counted.reduce( (near, tick)=> Math.abs(x(tick) - at) < Math.abs(x(near) - at) ? tick : near), true);
		}).on('pointerleave', (evt)=> evt.originalEvent.pointerType == 'mouse' && tell(now, false) ); // what a finger pointed at stays, until the next write-up
		tell(now, false);
	};
	return {x, y, area, from, now, show};
}
// a round number that goes into `most` about `lines` times
function roundStep(most, lines) {
	let size = 10 ** Math.floor(Math.log10(most / lines) );
	return [1, 2, 2.5, 5, 10].map(times => times * size).find(step => most / step <= lines) || 10 * size;
}
// as tall as the screen has room for, so what's below it still shows
const graphHeight = (least=230, share=0.4)=> Math.max(least, Math.min(360, Math.round(window.innerHeight * share) ) );

// the weather and trouble there in those years, as far as the player knows: anyone can see the weather, and what came to one village they know if they were there
const eventsSeen = ()=> worldEvents.filter(event => event.ends > records.log[0].tick && event.starts <= records.tick && isAt(event, villageOnPage() ) &&
	(!event.village || seesEverything() || knowsOf(player, event) ) );
const eventTitle = ({name})=> (YEAR_EVENTS[name] || {}).title || DISASTERS[name].name;
// the first line of the words below: the time a finger points at, and what was going on then
function timeLine(tick, isNow, now) {
	let event = isNow ? undefined : eventsSeen().find(({starts, ends})=> tick >= starts && tick < ends);
	return '<li class="aside">' + (isNow ? now : capitalizeFirst(dateOf(tick) ) + (event ? ': ' + eventTitle(event) : '') ) + '</li>';
}

// ---- a subject's graph: what it's made of piled up, or a line for each town. See SUBJECTS for what it's drawn from ----
function drawGraph(box, {parts, number, numbers, unit, most, draw}, label) {
	if(draw) return draw(box, label);
	let drawn = parts ? parts.map(part => Object.assign({points: pointsFrom(records.log, part.number), until: Infinity}, part) ) : townLines(number);
	let high = parts ? Math.max(...drawn[0].points.map( (point, i)=> sumOf(drawn.map(({points})=> points[i].number) ) ) ) : Math.max(...[].concat(...drawn.map(({points})=> points.map(({number})=> number) ) ) );
	let {x, y, show} = yearsFrame(box, {height: graphHeight(), high: Math.max(high, 1e-6), top: most, side: numbers.side, whole: numbers.whole});
	let svg = '', path = (points)=> points.map( ([tick, number])=> x(tick) + ' ' + y(number) );
	if(parts) {
		let under = drawn[0].points.map(()=> 0);
		for(let {color, points} of drawn) {
			let over = points.map(({number}, i)=> under[i] + number), edge = (heights)=> path(heights.map( (height, i)=> [points[i].tick, height]) );
			svg += '<path class="area" fill="' + color + '" d="M' + edge(over).concat(edge(under).reverse() ).join('L') + 'Z"/>';
			under = over;
		}
	}
	else for(let {color, points} of drawn.slice().reverse() ) { // this town's on top
		let {tick, number} = lastOf(points);
		svg += '<path class="trend" stroke="' + color + '" d="M' + path(points.map(({tick, number})=> [tick, number]) ).join('L') + '"/><circle cx="' + x(tick) + '" cy="' + y(number) + '" r="4" fill="' + color + '" stroke="#fff" stroke-width="1.5"/>';
	}
	show(svg, label + ', over the last years', (tick, isNow)=> timeLine(tick, isNow, 'Now, and touch the graph for other times') +
		(parts ? drawn.slice().reverse() : drawn).map( ({name, color, about, points, until}, i)=> {
			let known = tick <= until, at = points.reduce( (near, point)=> Math.abs(point.tick - tick) < Math.abs(near.tick - tick) ? point : near);
			return '<li' + (known ? '' : ' class="unseen"') + '><i style="background: ' + color + '"></i><b>' + numbers.text(at.number) + '</b><span>' + name + (about ? ', <small>' + about + '</small>' : '') + (unit && i == 0 ? ' <small>(' + unit + ')</small>' : '') +
				(known ? '' : ' <small>(' + (isNow ? records.tick - until + ' ticks ago' : 'after your last visit') + ')</small>') + '</span></li>';
		}).join('') + '<li class="aside">Grey is winter.' + (eventsSeen().length ? ' Yellow marks weather or trouble.' : '') + '</li>');
}
const pointsFrom = (log, number)=> log.map(entry => ({tick: entry.tick, number: number(entry)}) ).filter(({number})=> number !== null && number !== undefined);

// this town's line first, and one for each other town whose records the player has seen, up to their last visit, as on the Market
function townLines(number) {
	let lineOf = (village, log, until)=> ({name: village.name, color: VILLAGE_COLORS[villages.indexOf(village)], points: pointsFrom(log, number), until});
	let here = villageOnPage(), others = villages.filter(village => village != here && seenUntil(village) > 0 && (seesEverything() || isOpen(player, 'records', village.name) ) );
	return [lineOf(here, records.log, Infinity)].concat(others.map(village => {
		let until = seenUntil(village);
		return lineOf(village, village.livesLog.filter(({tick})=> tick <= until), until == ticks ? Infinity : until);
	}) ).filter(({points})=> points.length);
}

// ---- the town's choice: how much support each policy has had, in points for less against ----
// The author, 2027-01-01: "are sure a graph isnt the bedt way to deliver political information?", and "Graph, and this is good to implement". What they chose, and the one that's tapped, stand out.
// The strip below says what the town kept to: a policy has to lead by MOMENTUM to win, so the top line isn't always the choice. One that never had more for it than against it
// isn't drawn until it's tapped
function drawSupport(box) {
	let standing = standingChoice(), shown = policyShown(), rival = strongestRival(), log = records.log.filter(({politics})=> politics.support);
	let drawn = Object.keys(POLICIES).filter(id => [standing, shown, rival].includes(id) || log.some(entry => supportFor(id, entry) >= 0.5) ), all = [].concat(...drawn.map(id => log.map(entry => supportFor(id, entry) ) ) );
	let height = graphHeight(250, 0.42), {x, y, area, from, now, show} = yearsFrame(box, {height, under: 44, low: Math.min(-1, ...all), high: Math.max(1, ...all), lines: 5, whole: true, side: signed});
	let stands = (id)=> id == standing || id == shown;
	let svg = '<rect class="below" x="' + area.left + '" y="' + y(0) + '" width="' + (area.right - area.left) + '" height="' + round(area.bottom - y(0), 1) + '"/>';
	for(let id of drawn.slice().sort( (a, b)=> stands(a) - stands(b) ) )
		svg += '<path class="trend support' + (stands(id) ? ' stands-out' : id == rival ? ' rival' : '') + '" stroke="' + POLICY_LOOKS[id].color + '" d="M' + log.map(entry => x(entry.tick) + ' ' + y(supportFor(id, entry) ) ).join('L') + '"/>';
	// the votes: a dot on the line of what won, and what they kept to after it
	let votes = records.decisions.map( ({year, choice})=> ({at: year * YEAR_LENGTH, choice}) ), kept = [];
	for(let {at, choice} of votes) {
		if(choice && at >= from) svg += '<circle cx="' + x(at) + '" cy="' + y(supportFor(choice, log.reduce( (near, entry)=> Math.abs(entry.tick - at) < Math.abs(near.tick - at) ? entry : near) ) ) + '" r="5" fill="#fff" stroke="' + POLICY_LOOKS[choice].color + '" stroke-width="3"/>';
		if(kept.length && lastOf(kept).choice == choice) continue;
		if(kept.length) lastOf(kept).to = at;
		kept.push({choice, from: at, to: now});
	}
	for(let time of kept) {
		let left = x(Math.max(from, time.from) ), width = x(time.to) - left, word = policyShort(time.choice);
		if(time.to <= from || width < 2) continue;
		svg += '<rect x="' + left + '" y="' + (area.bottom + 5) + '" width="' + round(width - 1, 1) + '" height="17" rx="4" fill="' + (time.choice ? POLICY_LOOKS[time.choice].color : '#8a8a8a') + '"/>' +
			(width > word.length * 6.3 + 8 ? '<text class="on-strip" x="' + round(left + width / 2, 1) + '" y="' + (area.bottom + 18) + '" text-anchor="middle">' + word + '</text>' : '');
	}
	svg += '<text class="side" x="' + (area.left + 5) + '" y="' + (y(0) - 5) + '">more for</text><text class="side" x="' + (area.left + 5) + '" y="' + (y(0) + 14) + '">more against</text>';
	show(svg, 'Support for each policy in ' + records.village + ', over the last years', (tick, isNow)=> {
		let entry = records.log.find(entry => entry.tick == tick), held = votes.filter(({at})=> at <= tick).pop();
		return timeLine(tick, isNow, 'Now. Tap one to see who wants it') + mostWanted(entry).map(id => '<li><button class="policy" data-policy="' + id + '" aria-pressed="' + (id == shown) + '"><i style="background: ' + POLICY_LOOKS[id].color + '"></i><b>' + signed(supportFor(id, entry) ) + '</b><span>' + policyName(id) +
			(held && id == held.choice ? ' <span class="chosen"><i class="fas fa-check"></i> ' + (isNow ? 'chosen' : 'kept to') + '</span>' : '') + '</span></button></li>').join('') +
			'<li class="aside">Points are the power for it, less the power against. A dot is a vote, and the strip shows what they kept to. Only war is carried out yet. (WIP)</li>';
	});
	$('#subject-lines').html('<b>' + policyName(shown) + '</b>' + reasonsFor(shown) + choicesMade() );
}
// who wants it and who doesn't, and why, for under the graph
function reasonsFor(id) {
	let {wants, votes, extra, closed} = policyNow(id);
	if(closed) return '';
	return '<ul>' + ([1, -1].map(sign => votersOf(id, sign).map(name => '<li><i style="background: ' + CLASS_LOOKS[name].color + '"></i><span><b>' + CLASS_LOOKS[name].name + (sign > 0 ? ' for' : ' against') +
		(Math.abs(votes[name]) >= 0.005 ? ', ' + signed(votes[name] * 100) : '') + ':</b> ' + WHY_WANTED[id][name].replace('{share}', inPercent(Math.abs(wants[name]) ) ) + '.</span></li>').join('') ).join('') + (extra >= 0.005 ? '<li><i></i><span><b>Everyone, ' + signed(extra * 100) + ':</b> they began this war, and it still stirs them, less every year. (WIP)</span></li>' : '') || '<li>Nobody here cares about it now.</li>') + '</ul>';
}
// what this town chose at the last votes, and the others whose records the player has seen
function choicesMade() {
	let years = records.decisions.map(({year})=> year), known = villages.filter(village => village == villageOnPage() || (seenUntil(village) > 0 && (seesEverything() || isOpen(player, 'records', village.name) ) ) );
	if(!years.length) return '';
	let row = (village)=> {
		let made = village.decisions.filter(({year})=> year * YEAR_LENGTH <= seenUntil(village) ), runs = [];
		for(let year of years) {
			let vote = made.find(decision => decision.year == year), word = vote ? policyShort(vote.choice) : '?';
			if(runs.length && lastOf(runs).word == word) lastOf(runs).years++;
			else runs.push({word, years: 1});
		}
		return '<div class="named">' + village.name + '</div>' + runs.map(({word, years})=> '<div style="grid-column: span ' + years + '">' + word + '</div>').join('');
	};
	return '<b class="choices-title">What ' + (known.length > 1 ? 'each town' : 'they') + ' chose, as the year ended</b><div class="choices" style="grid-template-columns: auto repeat(' + years.length + ', 1fr)"><div class="named"></div>' +
		years.map(year => '<div class="named">Year ' + year + '</div>').join('') + known.map(row).join('') + '</div>';
}

// ---- every trade, as a web: from the land on the left to the people who use things on the right ----
// A line runs from each trade to the ones that need what it makes, and is thicker the more of it is left to sell. A tap on a trade shows it

// where each stands: [column, row]. Rows with nothing to show are left out
const WEB = {
	'mill': [1, 0], 'baker': [2, 0], 'brewer': [3, 0],
	'farm': [0, 1], 'ranch': [1, 1], 'tailor': [3, 1], 'pop': [4, 1],
	'hunter': [1, 2], 'tanner': [2, 2], 'cobbler': [3, 2],
	'forester': [0, 3], 'fletcher': [1, 3], 'bookmaker': [3, 3], 'noble': [4, 3],
	'mine': [0, 4], 'refinery': [1, 4], 'smith': [2, 4], 'steelsmith': [3, 4], 'all': [4, 4],
	'coalmine': [0, 5], 'collier': [1, 5], 'mint': [2, 5], 'armorer': [3, 5]
};
const WEB_COLUMNS = 5, ROW_HEIGHT = 104, CARD_WIDTH = 150, CARD_HEIGHT = 86; // the card's size is also in styles.css
const LINE_CLASS = {'almost none': 'line-none', 'running low': 'line-low', 'enough': 'line-enough', 'plenty': 'line-plenty'};
const WEB_GOES_TO = {'pop': 'families', 'noble': 'noble'}; // the subject a card that isn't a trade opens

function drawWeb(box) {
	let trades = tradesHere(), deals = dealsHere(), shown = Object.keys(WEB).filter(type => type == 'pop' || trades.includes(type) || deals.some(({to})=> to == type) );
	let rows = [...new Set(shown.map(type => WEB[type][1]) )].sort( (a, b)=> a - b);
	let width = Math.max(box.width() - 20, WEB_COLUMNS * (CARD_WIDTH + 22) - 22), height = rows.length * ROW_HEIGHT, gap = (width - CARD_WIDTH) / (WEB_COLUMNS - 1);
	let place = (type)=> ({x: Math.round(WEB[type][0] * gap), y: rows.indexOf(WEB[type][1]) * ROW_HEIGHT + 6});
	box.html('<div class="web-frame"><div class="trade-web" style="width: ' + width + 'px; height: ' + height + 'px"><svg width="' + width + '" height="' + height + '" aria-hidden="true">' +
		deals.map( ({from, to, level})=> webLine(place(from), place(to), LINE_CLASS[level]) ).join('') + '</svg>' + shown.map(type => webCard(type, place(type) ) ).join('') + '</div></div>');
	$('#subject-key').html('<li class="aside">Lines lead from a trade to those who need what it makes. How much is left to sell:</li><li class="web-key">' +
		[['none', 'almost none'], ['low', 'running low'], ['enough', 'enough'], ['plenty', 'plenty']].map( ([line, word])=> '<span><i class="line-' + line + '"></i> ' + word + '</span>').join(' ') + '</li>');
}
function webLine(from, to, className) {
	let path;
	if(to.x > from.x) { // to a later column: from the right side to the left side
		let x1 = from.x + CARD_WIDTH, y1 = from.y + CARD_HEIGHT/2, x2 = to.x, y2 = to.y + CARD_HEIGHT/2, bend = (x2 - x1) / 2;
		path = 'M' + x1 + ' ' + y1 + ' C' + (x1 + bend) + ' ' + y1 + ' ' + (x2 - bend) + ' ' + y2 + ' ' + x2 + ' ' + y2;
	}
	else { // in the same column: straight up or down
		let up = to.y < from.y, x = from.x + CARD_WIDTH/2;
		path = 'M' + x + ' ' + (from.y + (up ? 0 : CARD_HEIGHT) ) + ' L' + x + ' ' + (to.y + (up ? CARD_HEIGHT : 0) );
	}
	return '<path class="web-line ' + className + '" d="' + path.replace(/\d+\.\d+/g, Math.round) + '"></path>';
}
function webCard(type, at) {
	let trade = type in OTHER_CARDS ? null : type, state = trade ? tradeState(type) : null, made = trade ? goodsMade(type) : [], opens = trade || WEB_GOES_TO[type], tag = opens ? 'button' : 'div';
	return '<' + tag + ' class="trade-card ' + (state ? state.look : '') + '"' + (opens ? ' data-subject="' + opens + '"' : '') + ' style="left: ' + at.x + 'px; top: ' + at.y + 'px">' +
		(type == 'all' ? '' : getSprite(type) ) + '<b>' + tradeName(type) + '</b>' + (trade ? ' <small>' + shopCount(shopsAt(today(), type) ) + '</small>' : type == 'pop' ? ' <small>' + allFamilies(today() ) + '</small>' : '') +
		made.slice(0, 3).map(({good, level})=> '<span class="stock">' + good + ': ' + level + '</span>').join('') +
		(made.length < 3 ? '<span class="trade-state">' + (state ? state.tag : OTHER_CARDS[type]) + '</span>' : '') + '</' + tag + '>';
}
const OTHER_CARDS = {'pop': 'work for them all', 'noble': 'live on rents', 'all': 'use tools'};
