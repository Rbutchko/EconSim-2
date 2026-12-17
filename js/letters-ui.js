// The page's side of the letters: the one to send next, reading it, and hiding what isn't open yet.

let reading = false; // the game waits while a letter is open

const UNSIGNED = 'Your merchant'; // for a player who gives no name

const paragraphs = (text)=> text.trim().split(/\n\s*\n/).map(paragraph => '<p>' + paragraph + '</p>').join('');

function setupLetters() {
	$('#send-letter').click( ()=> {
		let letter = sendLetter(player);
		if(letter) readLetter(letter);
		drawAll();
	});
	$('#letter-list').on('click', '.read-again', (evt)=> readLetter(LETTERS[$(evt.target).data('letter')]) );
	$('#letter-reader').on('hidden.bs.modal', ()=> {
		reading = false;
		let letter = nextLetter(player);
		if(letter && letter.atStart) { // closing the first letter signs and sends it
			player.name = $('#player-name').val().trim();
			sendLetter(player);
			drawAll();
		}
	});
	if(nextLetter(player) && nextLetter(player).atStart)
		readLetter(nextLetter(player) );
}

function readLetter(letter) {
	reading = true;
	$('#letter-title').html(letter.title);
	$('#letter-text').html(paragraphs(letter.text) );
	$('#letter-text p').each( (i, paragraph)=> $(paragraph).text($(paragraph).text().replace('{name}', player.name || UNSIGNED) ) ); // as text, so a name can't be HTML
	$('#letter-opens').html(letter.opens.inWords);
	let sending = letter == nextLetter(player); // only the first letter is read before it's sent
	$('#letter-sign').toggle(sending);
	$('#close-letter').html(sending ? 'Send it home with ' + letter.price + ' coins' : 'Continue');
	$('#letter-reader').modal('show');
}

function drawLetters() {
	let letter = nextLetter(player);
	$('#letter-offer').toggle(!!letter);
	if(letter) {
		let money = player.inventory.money, needed = moneyNeeded(letter);
		$('#letter-offer-title').html(letter.title);
		$('#letter-hint').html(letter.hint || '');
		$('#letter-progress').css('width', Math.min(100, money / needed * 100) + '%');
		$('#letter-price').html(money >= needed ? 'You have enough money to send it.'
			: Math.floor(money) + ' of ' + needed + ' coins: ' + letter.price + ' to send home, and ' + letter.keep + ' to keep trading with.');
		$('#letter-quests').html(questsOf(player, letter).map(quest =>
			'<div class="' + (quest.done ? 'text-success' : '') + '"><i class="far ' + (quest.done ? 'fa-check-square' : 'fa-square') + '"></i> ' + quest.text + '</div>').join('') );
		$('#send-letter').html('Send with ' + letter.price + ' coins').prop('disabled', !canSend(player, letter) );
	}

	$('.nav-tabs .nav-link').each( (i, tab)=> {
		$(tab).parent().toggle(isOpen(player, 'tabs', $(tab).attr('aria-controls') ) );
	});

	let tmpHTML = LETTERS.slice(0, player.lettersRead || 0).map( (read, i)=>
		'<p><button class="btn btn-sm btn-dark read-again" data-letter="' + i + '">Read again</button> <b>' + read.title + '</b></p>').join('');
	$('#letter-list').html(tmpHTML || 'None yet.');
}
