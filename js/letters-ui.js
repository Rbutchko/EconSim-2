// The page's side of the letters: sending the next one, what to do next, and hiding what isn't open yet. messages-ui.js shows their text.

let listHTML = '';   // the list of letters on the page now, so it's only redrawn when something changed
let sendSeen = null; // the letter the player has seen they can send, on the Letters tab, so its star goes
let goalsSeen = null; // how many of this letter's goals were done when last drawn, to mark the Letters tab when one gets done

const UNSIGNED = 'Your merchant (WIP)'; // for a player who gives no name

const describeQuests = (quests)=> quests.filter(quest => !quest.hidden).map(quest =>
	'<div class="' + (quest.done ? 'text-success' : '') + '"><i class="far ' + (quest.done ? 'fa-check-square' : 'fa-square') + '"></i> ' + quest.text + '</div>').join('');

function setupLetters() {
	$('#send-letter').click( ()=> {
		if(nextLetter(player).sign)
			openMessage(nextLetter(player) ); // it goes out when it's closed
		else
			sendLetter(player);
		drawAll();
	});
	$('#player-name').on('input', ()=> showText(nextLetter(player) ) ); // the name appears in the letter as it's typed
	$('#letter-list').on('click', '.read-again', (evt)=> openMessage(LETTERS[$(evt.currentTarget).data('letter')]) ); // anywhere on the row
	$('#letter-list').on('click', '.read-opening', ()=> openMessage(OPENING) );
	if(player.open)
		openMessage(OPENING);
}

// the bottom of a message: what to do next and what's new. Scenes have neither. Returns whether it's a letter that still has to be signed
function describeLetterEnd(letter) {
	let quests = describeQuests(questsOf(player, LETTERS.indexOf(letter) ) ); // only letters have them
	$('#letter-next').toggle(quests != '' || !!letter.hint );
	$('#letter-next-quests').html(quests);
	$('#letter-next-hint').html(letter.hint || '');
	let inWords = letter.opens ? letter.opens.inWords : letter.inWords;
	$('#letter-opens').html(inWords || '').toggle(!!inWords);
	let signing = letter == nextLetter(player); // others are read after they're sent
	$('#letter-sign').toggle(signing);
	return signing;
}

// closing the opening starts the game, and closing a letter that had to be signed sends it
function closeLetter(message) {
	if(message == OPENING && !player.begun) {
		startTrading(player);
		// once: where the story's goals and hints are from now on. The Letters tab keeps a star until it's first opened
		player.finished.push({note: '<i class="fas fa-envelope"></i> You can find instructions and hints for the story on the Letters tab.', letters: true});
	}
	else if(message && message == nextLetter(player) ) {
		player.name = $('#player-name').val().trim();
		sendLetter(player);
	}
}

// the Holdings tab is about the fallow field by Riverside's canal, so with the story on it shows only while the cart is in Riverside
const holdingsHere = ()=> !player.open || player.unlocked || (!!player.village && player.village.name == 'Riverside');

function drawLetters() {
	$('.nav-tabs .nav-link').each( (i, tab)=> {
		let name = $(tab).attr('aria-controls');
		if(player.newTabs && $(tab).hasClass('active') )
			player.newTabs = player.newTabs.filter(other => other != name);
		let shown = isOpen(player, 'tabs', name) && (name != 'holdings' || holdingsHere() );
		$(tab).parent().toggle(shown);
		if(!shown && $(tab).hasClass('active') ) // it was open when the cart left Riverside
			$('#market-tab').tab('show');
		$(tab).toggleClass('new-tab', !!player.newTabs && player.newTabs.includes(name) );
	});
	$('#story-letters').toggle(!!player.open); // hidden without the story
	// One thing at a time: first the last letter has to be read, then its quests done, and only then the next one shows up
	let waiting = !!player.open && player.unread.some(isLetter);
	$('#letter-offer').toggle(!!player.open && !waiting);
	if(!player.open) return;

	let last = player.lettersSent.length - 1, quests = questsOf(player, last);
	let questsDone = quests.every(quest => quest.done);
	let letter = questsDone ? nextLetter(player) : undefined;
	// What to do next is on the Letters tab, and at the bottom of each letter. Nothing above the tabs: the Letters tab has a star
	// until it's first opened, a dot when a goal is done, and a star when the next letter can be sent. (If players get lost, see
	// the todo: what to do next above the tabs for a while after the first letter)
	let onLetters = $('#letters').hasClass('active');
	if(onLetters) player.sawLetters = true;
	$('#letters-tab').toggleClass('letters-unseen', player.begun && !player.sawLetters && !onLetters);
	let sendable = !waiting && !!letter && canSend(player, letter);
	if(sendable && onLetters) sendSeen = letter.title;
	$('#letters-tab').toggleClass('letter-ready', sendable && sendSeen != letter.title).attr('title', sendable ? 'You can send your next letter home' : null);
	let done = quests.filter(quest => quest.done).length + ':' + last;
	if(goalsSeen !== null && done != goalsSeen && quests.some(quest => quest.done) && !onLetters)
		$('#letters-tab').addClass('goal-done');
	if(onLetters) $('#letters-tab').removeClass('goal-done');
	goalsSeen = done;
	if($('#letters-tab').is('.letter-ready, .letters-unseen') ) $('#letters-tab').removeClass('goal-done'); // one mark is enough
	if($('#letters-tab').hasClass('letter-ready') ) $('#letters-tab').removeClass('letters-unseen');
	$('#letter-quests').html(describeQuests(quests) );
	let side = sideQuests(player);
	$('#side-quests').toggle(side.length > 0).html('<div class="small text-muted mt-2">On the side (WIP)</div>' + describeQuests(side) );
	// the opening has no quests, so its hint stays until the first letter
	// with a second cart, a letter's 'cart hint' takes the place of its hint (the carter in people.js)
	$('#letter-hint').html( (last < 0 ? OPENING.hint : player.carts.length > 1 && LETTERS[last].carthint || !quests.some(quest => quest.done) && LETTERS[last].hint) || '');
	$('#letter-after').toggle(!questsDone && !!nextLetter(player) );
	$('#letter-money').toggle(!!letter);
	$('#send-letter').toggle(!!letter);
	if(letter) {
		let money = player.inventory.money, needed = letterCost(player);
		$('#letter-offer-title').html('Your next letter home: ' + titleOf(player, letter));
		$('#letter-progress').css('width', Math.min(100, money / needed * 100) + '%');
		// all of it goes home. It may leave them with next to nothing, so that's said before they send it
		$('#letter-price').html( (money >= needed ? 'You have enough money to send it. You\'d have ' + coins(money - needed, 2, true) + ' left. (WIP)'
			: coins(money, 2, true) + ' of ' + coins(needed) )
			+ (canSendHere(player, letter) ? '' : '<br>You can only send this one from ' + letter.sendFrom + '. (WIP)') );
		setHTML($('#send-letter'), 'Send with ' + coins(needed) ).prop('disabled', !canSend(player, letter) );
	}
	else // busy with the quests, or the story has no more letters yet
		$('#letter-offer-title').html(questsDone ? 'You\'ve done all there is to do for now. The story will go on. (WIP)' : 'What to do next');

	let tmpHTML = LETTERS.slice(0, player.lettersSent.length).map( (sent, i)=>
		'<button class="read-row read-again" data-letter="' + i + '"><i class="fas fa-chevron-right"></i><b>' + titleOf(player, sent) + '</b>' +
		'<div class="small mt-1">' + (player.unread.includes(sent) ? '' : describeQuests(questsOf(player, i) ) ) + '</div></button>').reverse().join('') + '<button class="read-row read-opening"><i class="fas fa-chevron-right"></i><b>' + OPENING.title + '</b></button>';
	if(tmpHTML == listHTML) return;
	listHTML = tmpHTML;
	$('#letter-list').html(tmpHTML);
}
