// The merchant hall on the page (the rules are in hall.js, the words in story/hall.txt). A card for it stands first among the
// people on Riverside's Village tab. Its screens open in the same window as a visit: arriving at the hall, hearing an offer,
// and the results. Time goes on while any of them is open.

// what the hall's card says under its name
function hallAbout(player) {
	let waiting = thinkingAbout(player);
	if(resultsWaiting(player).length) return hallLine('cardresult');
	let person = waiting.find(ask => !['event', 'dispute'].includes(ask.kind) );
	if(person) return hallLine('cardwaiting', {who: person.name});
	if(waiting.length) return hallLine('cardunsettled');
	return hallLine('cardnone');
}

// the card, first among the people. Only in Riverside, and from the start
function hallCard(player) {
	if(!atHall(player) ) return '';
	return '<button class="person-card hall-card" data-person="hall">' + getSprite(hallSprite(player), 'md') +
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
		if(ask.kind == 'event' || ask.kind == 'dispute') continue; // nothing to say until it comes back
		parts.push(hallLine(ask.kind == 'debt' ? 'underwayloan' : 'underwaydeal', {name: midName(ask.name), good: ask.good, end: hallTimeAhead(deal.end)}) );
	}
	if(hall.tale && hall.tale.lent) parts.push(askById('glassloan').underway); // no date on this one
	return {person: HALL, hall: 'arrive', title: hallTitle(hallSprite(player), HALL.name), text: parts.filter(part => part.trim() ).join('\n\n')};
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
	if(ask.kind == 'dispute' && askedOf(player, ask) ) return answerMessage(player, ask, askedOf(player, ask) ); // only time for the one
	return {person: HALL, hall: 'offer', ask, offer, title: hallTitle(ask.trade, ask.name), text: ask.terms || ask.returns ? taleText(player, ask) : fillHall(ask.offer, offerValues(offer) )};
}

// A gentle countdown: when they need the answer by, in words, and the year with the window shaded and the marker moving
// through it, like the bar at the top of the page. No ticking number, no red, no sound (the author)
function countdownHTML(offer) {
	if(offer.start == ANY_TIME) return ''; // no hurry
	let ask = offer.ask, from = offer.start - windowLength(ask), share = (tick)=> tick % YEAR_LENGTH / YEAR_LENGTH * 100;
	let spans = [[share(from), share(offer.start) || 100]];
	if(spans[0][1] < spans[0][0]) spans = [[spans[0][0], 100], [0, spans[0][1]]]; // across the turn of the year
	return '<div id="hall-countdown"><p class="mb-1">' + fillHall(ask.countdown || HALL_LINES.countdown, {who: ask.name, deadline: hallTimeAhead(offer.start)}) + '</p>' +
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

// the time ran out while the offer was open: they say so, and a press goes back to the hall (the author, 2026-12-21).
// Without a deadline it can only have been answered already, so there's nothing to say
function timedOut(player, ask) {
	if(!hasDeadline(ask) ) return hallVisit(player);
	let hall = hallOf(player);
	hall.missed = hall.missed.filter(id => id != ask.id); // said now, so not again on arriving
	return {person: HALL, hall: 'timeout', ask, title: hallTitle(ask.trade, ask.name), text: fillHall(ask.timeout, {name: midName(ask.name)}) };
}

// ---- results ----
function resultsMessage(player) {
	let results = collectResults(player);
	// the notes that a result waits at the hall have nothing more to say: those still to come, and those under this window
	player.finished = player.finished.filter(note => !note.hall);
	$('#trade-toasts .hall-note').remove();
	let parts = results.map( ({deal, ask})=> {
		let gain = roundMoney(deal.payout - deal.stake), values = {name: midName(ask.name), good: ask.good};
		let sums = {stake: coinsText(deal.stake), payout: coinsText(deal.payout), gain: coinsText(Math.abs(gain) ), Good: capitalize(ask.good || ''), good: ask.good,
			from: coinsText(deal.startPrice || 0), to: coinsText(deal.endPrice || 0), start: hallTime(deal.start), end: hallTime(deal.end)};
		if(deal.back) // a dispute's thanks, come back later
			return [fillHall(ask.later, values), hallLine('got', sums)].join('\n\n');
		if(deal.found) // what was under the raven's nest
			return [fillHall(ask.fall, values), hallLine('found', sums)].join('\n\n');
		if(deal.repaid) // a loan paid back, as it was lent
			return [fillHall(ask.repaid, values), hallLine('repaid', sums)].join('\n\n');
		let line = gain >= 0 ? ask.gain : ask.loss;
		return [fillHall(line, values),
			hallLine(gain >= 0 ? 'gain' : 'loss', sums),
			hallLine('moved', sums) + ' ' + deal.why].join('\n\n');
	});
	let stalled = results.stalled[0]; // one at a time: they put the player off, and the player answers
	if(stalled) parts.push(fillHall(stalled.ask.stall, {name: midName(stalled.ask.name)}) );
	return {person: HALL, hall: 'results', stalled, title: hallTitle(hallSprite(player), HALL.name), text: [HALL.results || ''].concat(parts).filter(part => part.trim() ).join('\n\n')};
}

// something happening at the hall, like the raven's nest: the others talk the newest merchant into it, so the one
// button goes along with it (the author, 2026-12-22: no choice to stay down)
function drawEventChoices(message, add) {
	let ask = message.ask, offer = message.offer, values = offerValues(offer);
	add(fillHall(ask.agreebutton || 'Go along with it (WIP)', values), ()=> {
		if(openOffer(player, ask) === null) return openMessage(timedOut(player, ask) );
		openMessage({person: HALL, hall: 'climb', ask, offer, title: message.title, text: fillHall(ask.up, values)});
	});
	return true;
}

// a dispute: one question, its answer, and where it can go from there
function answerMessage(player, ask, step) {
	let done = (hallOf(player).stepValues || {})[ask.id + ':' + step] || {}; // what the step did, like the envoy's fine
	return {person: HALL, hall: 'answer', ask, question: step, title: hallTitle(ask.trade, ask.name), text: fillHall(ask[step], Object.assign({name: midName(ask.name)}, coinTerms(termsOf(player, ask) ), coinValues(done) ) )};
}
// the amounts a step did, in coins, for its words
function coinValues(values) {
	let out = Object.assign({}, values);
	for(let key of ['money', 'cost', 'reward', 'refund', 'price', 'loan']) if(key in out) out[key] = coinsText(out[key]);
	return out;
}
// a step's button: one that goes on, or one that settles it
function addStep(ask, step, add) {
	let offer = ask.does && ask.does[step] && ask.does[step].handOver && handOverOffer(player, ask);
	if(offer && offer.amount < 1) // only with a full cart of ore
		return add(fillHall(ask.buttons.noore || 'You need a full cart of ' + ask.gift.good + ' to hand over (WIP)', offer), ()=> {}, false);
	if(!canTake(player, ask, step) ) { // not enough in the cart yet: it waits for another visit
		let uses = ask.does[step].uses;
		return add(fillHall(ask.buttons['no' + uses.good] || 'You need ' + uses.amount + ' ' + uses.good + ' in your cart (WIP)', uses), ()=> {}, false);
	}
	let terms = coinTerms(termsOf(player, ask) ); // the glassblower's prices
	if(!canPay(player, ask, step) ) // not enough money yet: it waits too
		return add(fillHall(ask.buttons.nomoney || 'You don\'t have the money (WIP)', terms), ()=> {}, false);
	add(fillHall(ask.buttons[step] || step + ' (WIP)', ask.terms ? terms : offer ? {amount: offer.amount, price: coinsText(offer.price)} : (ask.does && ask.does[step] && ask.does[step].uses) || {}), ()=> {
		if(openOffer(player, ask) === null) return openMessage(hallVisit(player) ); // settled already
		let at = takeStep(player, ask, step);
		if(at == step && !isLastStep(ask, step) && ask.does && ask.does[step]) doStep(player, ask, step); // it happens now, whatever comes next
		if(at != step || !isLastStep(ask, step) ) return openMessage(answerMessage(player, ask, at) );
		let values = coinValues(settle(player, ask, step) );
		let words = values.over && ask.refusetwice || ask[step] || ''; // the no that ends the glassblower's story has its own
		if(!words.trim() ) return openMessage(hallVisit(player) ); // a last step with nothing more to say: back to the hall
		openMessage({person: HALL, hall: 'timeout', ask, title: hallTitle(ask.trade, ask.name), text: fillHall(words, values)});
	});
}
// or leave it for now, to go and get what it takes: it waits as they left it (askedOf in hall.js)
const addLeave = (add)=> add(hallButton('leavefornow', 'Leave it for now'), ()=> openMessage(hallVisit(player) ) );
function drawDisputeChoices(message, add) {
	for(let question of message.ask.questions) addStep(message.ask, question, add);
	addLeave(add);
	return true;
}
function drawAnswerChoices(message, add) {
	for(let step of message.ask.steps[message.question] || []) addStep(message.ask, step, add);
	addLeave(add);
	return true;
}

// ---- the buttons, under each screen (from drawChoices in messages-ui.js) ----
function drawHallChoices(message, add) {
	let again = (next)=> openMessage(next);
	if(message.hall == 'offer') {
		let offer = message.offer, ask = message.ask, values = offerValues(offer), afford = canGive(player, offer);
		$('#message-more').html(['event', 'dispute'].includes(ask.kind) ? '' : countdownHTML(offer) ); // no answer to wait for
		if(ask.kind == 'dispute') // a question first
			return drawDisputeChoices(message, add);
		if(ask.kind == 'event') // not an offer: what happens if they go along with it
			return drawEventChoices(message, add);
		if(ask.kind == 'gift') { // give, or go on
			let can = canGift(player, ask);
			add(!can ? ask.nonebutton || 'You have no ' + ask.good + ' on you (WIP)' : fillHall(ask.agreebutton || 'Give it (WIP)', values), ()=> {
				if(openOffer(player, ask) === null) return again(timedOut(player, ask) );
				giveTo(player, ask);
				again(hallVisit(player) );
			}, can);
			add(fillHall(ask.declinebutton || hallButton('decline', 'Turn it down'), values), ()=> {
				turnDown(player, ask);
				again(hallVisit(player) );
			});
			if(!can) addLeave(add); // to come back with some
			return true;
		}
		if(afford || !ask.atOnce) // someone who needs it now gets a yes or no with what the player has: with nothing, only a no (the author)
			add(fillHall(afford ? ask.agreebutton || hallButton('agree', 'Agree, and put in {stake}') : hallButton('cantafford', 'You don\'t have {stake} to put in'), values), ()=> {
				if(!agreeTo(player, ask) ) {
					if(openOffer(player, ask) === null) return again(timedOut(player, ask) ); // just too late
					if(ask.atOnce) { // they've spent some since the page opened: he asks again, for a share of what's left
						delete hallOf(player).heard[ask.id];
						return again(offerMessage(player, ask) );
					}
				}
				again(hallVisit(player) );
			}, afford);
		if(!ask.atOnce)
			add(fillHall(hallButton('wait', 'Ask {name} to wait while you think it over'), values), ()=> $('#message-reader').modal('hide') ); // the offer stays, until it starts
		if(ask.why && suspicious(player) && !message.asked) // only with a reason to wonder (the author)
			add(fillHall(ask.whybutton || 'What\'s it for? (WIP)', values), ()=> again(Object.assign({}, message, {asked: true, text: message.text + '\n\n' + ask.why.trim()}) ) );
		add(fillHall(ask.declinebutton || hallButton('decline', 'Turn it down'), values), ()=> {
			turnDown(player, ask);
			again(hallVisit(player) );
		});
		return true;
	}
	if(message.hall == 'answer') return drawAnswerChoices(message, add);
	if(message.hall == 'climb') { // up the ladder, looking into the nest
		let ask = message.ask;
		add(ask.reachbutton || 'Reach for the gold (WIP)', ()=> {
			if(openOffer(player, ask) === null) return again(timedOut(player, ask) );
			reachForIt(player, ask);
			again(hallVisit(player) );
		});
		add(ask.downbutton || 'Go back down (WIP)', ()=> {
			if(openOffer(player, ask) === null) return again(timedOut(player, ask) );
			letItBe(player, ask);
			again(hallVisit(player) );
		});
		return true;
	}
	if(message.hall == 'timeout') {
		add(hallButton('back', 'Back to the hall'), ()=> again(hallVisit(player) ) );
		return true;
	}
	if(message.hall == 'results' && message.stalled) { // pressing them, or letting it go: what they say, then back to the hall
		let ask = message.stalled.ask, reply = (text)=> again({person: HALL, hall: 'timeout', ask, title: hallTitle(ask.trade, ask.name), text: fillHall(text, {name: midName(ask.name)}) });
		add(ask.pressbutton || 'Press the issue (WIP)', ()=> reply(ask.press) );
		add(ask.letgobutton || 'Let it go (WIP)', ()=> reply(ask.letgo) );
		return true;
	}
	if(message.hall == 'results') {
		add(hallButton('back', 'Back to the hall'), ()=> again(hallVisit(player) ) );
		return true;
	}
	let ask = waitingAsks(player)[0]; // one at a time: whoever was left waiting, or else whoever is first
	if(ask)
		add(fillHall(hearWords(player, ask) || hallButton('hear', 'Hear an offer, from {name}'), {name: midName(ask.name)}), ()=> again(offerMessage(player, ask) ) ); // a person can have their own words for it
	else
		add(hallButton('none', 'Nobody is waiting to see you'), ()=> {}, false);
	if(resultsWaiting(player).length)
		add(hallButton('results', 'Check on your decisions'), ()=> again(resultsMessage(player) ) );
	add(hallButton('leave', 'Leave the hall'), ()=> $('#message-reader').modal('hide') );
	return true;
}
