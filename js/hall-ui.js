// The merchant hall on the page (the rules are in hall.js, the words in story/hall.txt). A card for it stands first among the
// people on Riverside's Village tab. Its screens open in the same window as a visit: arriving at the hall, hearing an offer,
// and the results. Time goes on while any of them is open.

// what the hall's card says under its name
function hallAbout(player) {
	let waiting = thinkingAbout(player);
	if(resultsWaiting(player).length) return 'A result is waiting for you (WIP)';
	if(waiting.length) return waiting[0].name + ' is waiting for your answer (WIP)';
	return 'Merchants come here with offers (WIP)';
}

// the card, first among the people. Only in Riverside, and from the start
function hallCard(player) {
	if(!atHall(player) ) return '';
	return '<button class="person-card hall-card" data-person="hall">' + getSprite(HALL.trade, 'md') +
		'<span><b>' + HALL.name + '</b><br><small>' + hallAbout(player) + '</small></span></button>';
}

const hallButton = (key, fallback)=> HALL_BUTTONS[key] || fallback;
// a name in the middle of a sentence: "the miller", but "Jones"
const midName = (name)=> name.replace(/^The /, 'the ');
const hallTitle = (sprite, name)=> getSprite(sprite, 'md') + ' ' + name;

// ---- arriving ----
function hallVisit(player) {
	let hall = hallOf(player), parts = [];
	for(let id of hall.missed.splice(0) ) { // they ran out of time while thinking: the person says so, once
		let ask = askById(id);
		parts.push(fillHall(ask.missed, {name: midName(ask.name)}) );
	}
	if(hall.said) parts.push(hall.said);
	hall.said = '';
	parts.push(HALL.text || '');
	for(let deal of dealsGoing(player) ) {
		let ask = askById(deal.id);
		parts.push('Under way: your deal with ' + midName(ask.name) + ' in ' + ask.good + ', until ' + hallTime(deal.end) + '. (WIP)');
	}
	return {person: HALL, hall: 'arrive', title: hallTitle(HALL.trade, HALL.name), text: parts.filter(part => part.trim() ).join('\n\n')};
}

// ---- an offer ----
function offerValues(offer) {
	let ask = offer.ask;
	return {name: midName(ask.name), good: ask.good, amount: ask.amount, stake: coinsText(offer.stake), share: Math.round( (ask.share || 0) * 100) + '%',
		start: offer.start == ANY_TIME ? '' : hallTime(offer.start), end: offer.end == ANY_TIME ? '' : hallTime(offer.end), owed: coinsText(offer.stake * (1 + (ask.share || 0) ) ), most: coinsText(offer.stake * 2)};
}
function offerMessage(player, ask) {
	let offer = hearOffer(player, ask);
	if(!offer) return hallVisit(player);
	return {person: HALL, hall: 'offer', ask, offer, title: hallTitle(ask.trade, ask.name), text: fillHall(ask.offer, offerValues(offer) )};
}

// A gentle countdown: when they need the answer by, in words, and the year with the window shaded and the marker moving
// through it, like the bar at the top of the page. No ticking number, no red, no sound (the author)
function countdownHTML(offer) {
	if(offer.start == ANY_TIME) return ''; // no hurry
	let ask = offer.ask, from = offer.start - windowLength(ask), share = (tick)=> tick % YEAR_LENGTH / YEAR_LENGTH * 100;
	let spans = [[share(from), share(offer.start) || 100]];
	if(spans[0][1] < spans[0][0]) spans = [[spans[0][0], 100], [0, spans[0][1]]]; // across the turn of the year
	return '<div id="hall-countdown"><p class="mb-1">' + ask.name + ' can wait for your answer until ' + hallTime(offer.start) + '. (WIP)</p>' +
		'<div class="season-year hall-year" aria-hidden="true"><i class="winter"></i><i class="spring"></i><i class="summer"></i><i class="fall"></i>' +
		spans.map( ([left, right])=> '<span class="hall-window" style="left: ' + left + '%; width: ' + (right - left) + '%"></span>').join('') +
		'<span class="season-marker" style="left: ' + share(ticks) + '%"></span></div></div>';
}
// while the offer is open, the marker moves on (from drawPlayerUI). If the time has run out, the hall says so
function drawHallLive() {
	if(!reading || !lastOpened || lastOpened.hall != 'offer') return;
	let offer = lastOpened.offer;
	if(openOffer(player, offer.ask) != offer.start) return openMessage(timedOut(player, offer.ask) );
	$('#hall-countdown .season-marker').css('left', ticks % YEAR_LENGTH / YEAR_LENGTH * 100 + '%');
}

// the time ran out while the offer was open: they say so, and a press goes back to the hall (the author, 2026-12-21)
function timedOut(player, ask) {
	let hall = hallOf(player);
	hall.missed = hall.missed.filter(id => id != ask.id); // said now, so not again on arriving
	return {person: HALL, hall: 'timeout', ask, title: hallTitle(ask.trade, ask.name), text: fillHall(ask.timeout, {name: midName(ask.name)}) };
}

// ---- results ----
function resultsMessage(player) {
	let parts = collectResults(player).map( ({deal, ask})=> {
		let gain = roundMoney(deal.payout - deal.stake), values = {name: midName(ask.name), good: ask.good};
		let line = gain >= 0 ? ask.gain : ask.loss;
		return [fillHall(line, values),
			'You put in ' + coinsText(deal.stake) + ' and got back ' + coinsText(deal.payout) + ': ' + (gain >= 0 ? 'a gain of ' + coinsText(gain) : 'a loss of ' + coinsText(-gain) ) + '. (WIP)',
			capitalize(ask.good) + ' went from ' + coinsText(deal.startPrice) + ' to ' + coinsText(deal.endPrice) + ' between ' + hallTime(deal.start) + ' and ' + hallTime(deal.end) + '. ' + deal.why].join('\n\n');
	});
	return {person: HALL, hall: 'results', title: hallTitle(HALL.trade, HALL.name), text: [HALL.results || ''].concat(parts).filter(part => part.trim() ).join('\n\n')};
}

// ---- the buttons, under each screen (from drawChoices in messages-ui.js) ----
function drawHallChoices(message, add) {
	let again = (next)=> openMessage(next);
	if(message.hall == 'offer') {
		let offer = message.offer, ask = message.ask, values = offerValues(offer), afford = player.inventory.money >= offer.stake;
		$('#message-more').html(countdownHTML(offer) );
		add(fillHall(afford ? hallButton('agree', 'Agree, and put in {stake}') : hallButton('cantafford', 'You don\'t have {stake} to put in'), values), ()=> {
			if(!agreeTo(player, ask) && openOffer(player, ask) === null) return again(timedOut(player, ask) ); // just too late
			again(hallVisit(player) );
		}, afford);
		add(fillHall(hallButton('wait', 'Ask {name} to wait while you think it over'), values), ()=> $('#message-reader').modal('hide') ); // the offer stays, until it starts
		add(fillHall(hallButton('decline', 'Turn it down'), values), ()=> {
			turnDown(player, ask);
			again(hallVisit(player) );
		});
		return true;
	}
	if(message.hall == 'timeout') {
		add(hallButton('back', 'Back to the hall'), ()=> again(hallVisit(player) ) );
		return true;
	}
	if(message.hall == 'results') {
		add(hallButton('back', 'Back to the hall'), ()=> again(hallVisit(player) ) );
		return true;
	}
	let waiting = waitingAsks(player);
	if(waiting.length)
		add(fillHall(waiting[0].hear || hallButton('hear', 'Hear an offer, from {name}'), {name: midName(waiting[0].name)}), ()=> again(offerMessage(player, waiting[0]) ) ); // a person can have their own words for it
	else
		add(hallButton('none', 'Nobody is waiting to see you'), ()=> {}, false);
	if(resultsWaiting(player).length)
		add(hallButton('results', 'Check on your decisions'), ()=> again(resultsMessage(player) ) );
	add(hallButton('leave', 'Leave the hall'), ()=> $('#message-reader').modal('hide') );
	return true;
}
