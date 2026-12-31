// Messages: the letters (letters.js), scenes (scenes.js), what happens on the road (road.js) and visits to people (people.js),
// and how the player gets to read them.
// Most wait at the top of the page until the player clicks them. A scene marked now opens by itself when it happens.

let reading = false;  // is a message open? Time goes on all the same (the game will be shared one day), except for the opening
let lastOpened = null;
let cardHTML = '';    // what's at the top of the page now, so it's only redrawn when something changed
let scenesListed = 0; // how many are in the list on the Letters tab

const isLetter = (message)=> LETTERS.includes(message);
// letters move the story on, so they carry a wax seal. A scene can too, with important: true
const sealOf = (message)=> isLetter(message) || message.important ? '<span class="seal" title="Important to the story"><i class="fas fa-feather-alt"></i></span>' : '';
const paragraphs = (text)=> text.trim().split(/\n\s*\n/).map(paragraph => '<p>' + paragraph + '</p>').join('');

// sealed ones first, otherwise oldest first
const nextUnread = ()=> player.unread && (player.unread.find(sealOf) || player.unread[0]); // none without the story (?skipstory)

function setupMessages() {
	$('#message').on('click', '.message-card', ()=> openMessage(nextUnread()) );
	$('#next-message').click( ()=> openMessage(nextUnread()) );
	$('#scene-list').on('click', '.read-scene', (evt)=> openMessage(player.scenesSeen[$(evt.currentTarget).data('scene')]) ); // anywhere on the row
	$('#message-reader').on('hidden.bs.modal', ()=> {
		reading = player.reading = false; // and a trip waiting on it can go (leaveWhenDone in player.js)
		$('#trade-toasts').show(); // the notes, and any that came while it was open (tellFinished, from drawAll)
		if(isHappening(lastOpened) )
			finishMoment(player);
		closeLetter(lastOpened);
		lookForScenes(player);
		drawAll();
	});
}

// is this what the player has to deal with right now?
const isHappening = (message)=> !!message && !!player.happening && message == momentNow(player);

function drawMessages() {
	if(!player.open || reading) return; // not without the story
	if(player.happening)
		return openMessage(momentNow(player) );

	let urgent = player.unread.find(message => message.now);
	if(urgent) openMessage(urgent);

	let first = nextUnread(), more = player.unread.length - 1;
	let tmpHTML = !first ? '' : '<button class="message-card' + (sealOf(first) ? ' important' : '') + '">' + (sealOf(first) || '<i class="fas fa-eye message-icon"></i>') +
		'<span class="flex-grow-1"><b>' + titleOf(player, first) + '</b>' + (isLetter(first) ? ' <small>Sent home. Read it to see what\'s new</small>' : '') + '<br>' + blurb(first) + '</span>' +
		'<span class="message-open">' + (more > 0 ? '<small>and ' + more + ' more</small>' : '') + '<i class="fas fa-chevron-right"></i></span></button>'; // the whole card opens it
	if(tmpHTML != cardHTML) {
		cardHTML = tmpHTML;
		$('#message').html(tmpHTML);
	}

	let read = player.scenesSeen.filter(scene => !player.unread.includes(scene) );
	if(read.length != scenesListed) {
		scenesListed = read.length;
		$('#scene-list').html(read.map(scene => '<button class="read-row read-scene" data-scene="' + player.scenesSeen.indexOf(scene) + '"><b>' + scene.title + '</b><i class="fas fa-chevron-right"></i></button>').reverse().join('') );
	}
}

// the first words, without the greeting
function blurb(message, length=110) {
	let text = textOf(player, message).trim().replace(/^Dear [^\n]*\n\s*/, '').replace(/\s+/g, ' ');
	return text.length <= length ? text : text.slice(0, text.lastIndexOf(' ', length) ).replace(/[,.;:]$/, '') + '&hellip;';
}

function showText(message) {
	let name = player.name || $('#player-name').val().trim() || UNSIGNED;
	let record = isHappening(message) ? player.happening : message.record; // what happened then, for the words that depend on it
	let text = withOffer(textOf(player, message), record || {}); // seen at night, or a letter written then (scenes.js)
	$('#message-text').html(paragraphs(message.inserts ? fillIn(player, message) : text) );
	$('#message-text p').each( (i, paragraph)=> $(paragraph).text($(paragraph).text().replace('{name}', name) ) ); // as text, so a name can't be HTML
}

// at full size. Also for reading one again
function openMessage(message) {
	if(!message) return;
	reading = player.reading = true;
	$('#trade-toasts').hide(); // not over the text. Time goes on, so they come back when it's closed
	lastOpened = message;
	if(player.unread && player.unread.includes(message) ) { // without the story there are visits, but no letters or scenes
		keepQuiet(player); // it may have waited a while
		if(message.music) cueMusic(); // the first time it's read, not when read again
		player.unread = player.unread.filter(other => other != message);
	}
	$('#message-title').html(sealOf(message) + titleOf(player, message) );
	let art = message.art && byNight(message.art, (player.nightScenes || []).includes(message) ); // a scene seen at night keeps its night picture
	$('#message-art').html(!art ? '' : '<img src="' + loadArt(art) + '" alt="">' + (art.includes('WIP') ? '<small>Placeholder art (WIP)</small>' : '') );
	showText(message);
	let more = isLetter(message) || message.person ? '' : descriptionsOf(message).map(paragraphs).join(''); // on a visit, asked for instead
	$('#message-more').html(more ? '<details><summary>Read more</summary>' + more + '</details>' : '');
	let signing = describeLetterEnd(message);
	let choosing = drawChoices(message);
	let next = message.person || isHappening(message) ? null : nextUnread();
	$('#next-message').toggle(!!next && !signing).html(next ? 'Next: ' + titleOf(player, next) + ' <i class="fas fa-arrow-right"></i>' : '');
	$('#close-message').html(signing ? 'Send it home with ' + coins(letterCost(player) ) : message == OPENING && !player.begun ? 'Arrive in ' + player.village.name : 'Continue');
	$('#close-message').toggle(!choosing);
	$('#message-reader .modal-footer').toggle(!choosing);
	$('#message-reader .modal-body').scrollTop(0);
	$('#message-reader').modal('show');
}

// ---- choices ----
// What the player can do in a message: the choices of a moment on the road, or buying something from a person. Returns whether they have to choose
function drawChoices(message) {
	let buttons = $('#message-choices').empty();
	let add = (text, onClick, enabled=true)=> $('<button class="btn btn-outline-dark choice">').html(text).prop('disabled', !enabled).click(onClick).appendTo(buttons);
	if(message.hall) return drawHallChoices(message, add); // the merchant hall, hall-ui.js
	if(message.replies) { // a visit with scenes, like the inn (people.js)
		message.replies.forEach( (reply, i)=> {
			if(i == message.replies.length - 1 && message.start) addSupplies(message, add); // above the button to leave
			add(reply.say, ()=> reply.to ? openMessage(asVisit(message.person, sceneVisit(player, message.person, reply.to) ) ) : $('#message-reader').modal('hide') );
		});
		return true;
	}
	addSupplies(message, add);
	if(message.person && message.person.sellsCart) {
		let offer = cartOffer(player, message.person);
		if(!offer.sold)
			add('Buy the old cart for ' + coins(offer.price), ()=> {
				buyCart(player, message.person);
				openMessage(visitTo(message.person) );
				drawAll();
			}, player.inventory.money >= offer.price);
	}
	let loan = message.person && lendOffer(player, message.person);
	if(loan && player.holdings.some(holding => holding.village == player.village && holding.ranOut() ) ) // the year would go by with nothing done
		$('<div class="small text-muted w-100">').html('The rent on your land has run out, so nothing works until you pay it, and that goes for this too. (WIP)').appendTo(buttons);
	if(loan)
		add(message.person.lends.take.replace('{price}', coins(loan.price) ), ()=> {
			takeLoan(player, message.person);
			openMessage(asVisit(message.person, {text: message.person.leaving, story: true}) );
			drawAll();
		}, player.inventory.money >= loan.price);
	if(message.person && message.person.bank) {
		let words = message.person.bank, offer = bankOffer(player), again = ()=> { openMessage(visitTo(message.person) ); drawAll(); };
		if(offer)
			add(words.borrow.replace('{loan}', coins(offer.loan) ), ()=> { borrow(player); again(); });
		if(player.debt)
			for(let {amount, all} of bankPayments(player) ) // all of it, whatever it has grown to by the time they press it
				add(words[all ? 'all' : 'part'].replace('{amount}', coins(amount, 2) ), ()=> { payTheBank(player, all ? Infinity : amount); again(); }, player.inventory.money >= amount);
	}
	let talk = message.person && !message.story; // a story told today stands alone: their offers and requests wait for the next visit
	if(talk && hasFeedFor(player, message.person) ) {
		let offer = feedOffer(player), horses = player.carts.length > 1 ? 'horses' : 'horse';
		let button = add(offer.why ? {money: 'You can\'t afford any wheat for your ' + horses + ' (WIP)', stock: 'There\'s no wheat for sale here now (WIP)'}[offer.why]
			: 'Buy ' + offer.amount + ' wheat for your ' + horses + ': ' + coins(offer.cost) + ' (WIP)', ()=> {
				let bought = buyFeed(player);
				button.text(bought + ' wheat put away for your ' + horses + ' (WIP)').prop('disabled', true); // what they said stays as it is
				drawAll();
			}, offer.amount > 0);
	}
	if(talk && spotOffer(player, message.person) > 0)
		add(message.person.spots.take + ': ' + spotOffer(player, message.person), ()=> {
			takeSpot(player, message.person);
			openMessage(visitTo(message.person) );
		});
	if(talk && message.person.rumors)
		for(let disaster of canHelpWith(player) )
			add('Say you\'ll help ' + disaster.village.name + ' (WIP)', ()=> {
				takeOnRelief(player, disaster);
				openMessage(visitTo(message.person) );
			});
	let asked = talk && askFrom(player, message.person);
	if(asked)
		add(textFor(DISASTERS[asked.kind].asks.take, asked), ()=> {
			takeAsk(player, asked);
			openMessage(visitTo(message.person) );
		});
	let letter = talk && typeof letterOffer == 'function' && letterOffer(player, message.person); // the ore dispute's letter, hall.js
	if(letter) { // only with room for all they give, and they have it: until then it waits for the next visit
		let words = letter.ask.buttons;
		add(letter.can ? words.letter || 'Show the letter of introduction (WIP)' : !letter.room ? words.noroom || 'Show the letter of introduction: you need room for ' + letter.ask.gift.amount + ' ' + letter.ask.gift.good + ' (WIP)'
			: words.nostock || 'Show the letter of introduction: the mines don\'t have that much to spare now (WIP)', ()=> {
			showLetter(player, message.person);
			openMessage(Object.assign(visitTo(message.person), {text: letter.ask.letter || 'They take the letter. (WIP)'}) );
		}, letter.can);
	}
	if(message.person && message.person.families) {
		let disaster = familiesIn(player, player.village);
		let food = disaster ? ['bread', 'meat'].filter(good => (player.inventory[good] || 0) > 0) : [];
		for(let good of food)
			add('Give them your ' + good + ' (' + player.inventory[good] + ') (WIP)', ()=> {
				giveFood(player, good, player.inventory[good]);
				openMessage(visitTo(message.person) );
			});
		if(disaster && food.length == 0)
			add('You have no food in the cart to give (WIP)', ()=> {}, false);
		let relief = disaster && reliefFor(player, disaster);
		if(relief && relief.given > 0)
			$('<div class="small text-muted w-100">').html('You\'ve given ' + relief.given + ' so far. (WIP)').appendTo(buttons);
	}
	if(message.person && message.person.answers)
		for(let say of message.person.says) {
			let button = add(say, ()=> {
				$('<div class="asked">').html(paragraphs('<i>' + say + '</i>\n\n' + message.person.answers) ).appendTo('#message-more');
				button.remove();
			});
		}
	if(message.person) {
		// what they can be asked about, one answer at a time, in any order; then goodbye. Each answer stays on the page below what was said
		let topics = (message.goods || []).filter(good => GOOD_DESCRIPTIONS[good]).map(good => ({about: good, text: GOOD_DESCRIPTIONS[good]}) )
			.concat( (message.firms || []).filter(type => FIRM_DESCRIPTIONS[type]).map(type => ({about: ASK_ABOUT[type] || type, text: FIRM_DESCRIPTIONS[type]}) ),
				(message.topics || []).filter(topic => TOPIC_DESCRIPTIONS[topic]).map(topic => ({about: topic, text: TOPIC_DESCRIPTIONS[topic]}) ) );
		for(let topic of topics) {
			let ask = add('Ask about ' + topic.about, ()=> {
				$('<div class="asked">').html('<p class="asked-about">You ask about ' + topic.about + '.</p>' + paragraphs(topic.text) ).appendTo('#message-more');
				ask.remove();
			});
		}
		add('Say goodbye', ()=> $('#message-reader').modal('hide') );
		return true;
	}
	let choices = isHappening(message) ? choicesOf(player, message) : [];
	for(let choice of choices)
		add(withOffer(choice.say, player.happening), ()=> {
			finishMoment(player, choice);
			if(player.happening)
				return openMessage(momentNow(player) );
			lastOpened = null; // it's dealt with
			$('#message-reader').modal('hide');
		});
	return choices.length > 0;
}

// What a person sells for the player to have on them. If it could go in more than one place, there's one button to buy it, and that
// brings up the places (the author, 2026-12-24: first whether they want it, then where)
function addSupplies(message, add) {
	if(!message.person || !message.person.sells || !isOpen(player, 'tabs', 'character') ) return;
	let kind = message.person.sells, offer = supplyOffer(player, kind), food = kind == 'food';
	if(offer.why)
		return add({enough: 'You have all the ' + kind + ' you need', money: 'You can\'t afford any ' + kind, stock: 'There\'s no ' + kind + ' for sale here now (WIP)', room: 'You have no room on you for ' + kind + ' (WIP)'}[offer.why], null, false);
	let slots = player.slotsFor(SUPPLIES[kind].good).sort( (a, b)=> a - b), placeOf = (slot)=> 'your ' + SLOTS[slot].name.toLowerCase();
	let buy = (slot)=> {
		buySupplies(player, kind, slot);
		openMessage(visitTo(message.person) );
		drawAll();
	};
	if(slots.length == 1) {
		let {amount, cost} = supplyOffer(player, kind, slots[0]);
		return add('Buy ' + (food ? amount + ' bread for ' + placeOf(slots[0]) : kind == 'armor' ? 'a piece of armor to wear' : 'a set of tools for ' + placeOf(slots[0]) ) + ': ' + coins(cost), ()=> buy(slots[0]) );
	}
	add('Buy ' + (food ? 'bread: ' + coins(offer.price) + ' each' : 'a set of tools: ' + coins(offer.cost) ), ()=> {
		$('#message-choices').empty().append('<div class="w-100 mb-1">Where would you like ' + (food ? 'it' : 'them') + '? (WIP)</div>');
		for(let slot of slots) {
			let {amount, cost} = supplyOffer(player, kind, slot);
			add('In ' + placeOf(slot) + (food ? ': ' + amount + ' for ' + coins(cost) : ''), ()=> buy(slot) );
		}
		add('Never mind (WIP)', ()=> drawChoices(message) );
	});
}

// a visit to someone, as a message
const asVisit = (person, visit)=> Object.assign({person}, visit, {title: getSprite(person.trade, 'md') + ' ' + (visit.title || person.name)});
const visitTo = (person)=> asVisit(person, person.families ? {text: DISASTERS[familiesIn(player, player.village).kind].help} : visitOf(player, person, player.village) );
