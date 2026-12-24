// Browser wiring: timer, buttons, key listeners. The simulation itself is in main.js.
let paused = false;
let viewed; // the village on screen: where the player is, or on the road, the one they left. When testing, any they click

let storyLoaded; // the words of the story, read from the story folder while the world warms up (story.js)

window.onload = ()=> {
	storyLoaded = loadStory();
	storyLoaded.catch( ()=> {} ); // told once the world is ready, below
	start(undefined, THREE_VILLAGES);
	warmUp();
};

// in short bursts, so the page can show how far along it is
function warmUp() {
	for(let i=0; i<20 && ticks < PLAYER_ARRIVES; i++)
		step();
	$('#loading').html('Two years pass before you arrive&hellip; ' + Math.round(ticks / PLAYER_ARRIVES * 100) + '%');
	if(ticks < PLAYER_ARRIVES)
		window.setTimeout(warmUp, 0);
	else
		storyLoaded.then(startPlaying, (error)=> {
			console.error(error);
			$('#loading').html('The story files couldn\'t be read (' + error.message + '). Open the game through a web server, like npx http-server, and not straight from the folder.');
		});
}

function startPlaying() {
	$('#loading').remove();
	$('#game').show();
	setupPlayer();
	if(!location.search.includes('skipstory') ) // add ?skipstory to the address to have everything from the start
		beginStory(player);
	viewed = player.village;

	setupMessages();
	setupLetters();
	setupVillageTab();
	setupCharacter();
	setupHoldings();
	setupUnlockButton();
	setupMap();
	setupCartPicker();
	setupMarketTable();
	setupChartPlans();
	setupYearBar();
	setupTradeTable();
	$('a[data-toggle="tab"]').on('shown.bs.tab', drawAll); // charts can't size themselves on a hidden tab
	drawAll();

	$('#speed').change( ()=> scheduleTick() );
	scheduleTick();
	$('#pause-btn').click( ()=> {
		paused = !paused;
		if(paused)
			$('#pause-btn').html('Resume <i class="fas fa-play"></i>');
		else
			$('#pause-btn').html('Pause <i class="fas fa-pause"></i>');
	});
	$('#tick-btn').click( ()=> {
		tick(true);
	});
}

document.onkeydown = (evt)=> {
	evt = evt || window.event;
	if(reading) return;
	if(openedWarehouse) { // Esc closes its popup, and doesn't pause
		if(evt.keyCode == 27) $('#warehouse-popup').modal('hide');
		return;
	}
	if(evt.keyCode == 27) { // esc
		$('#pause-btn').click();
	}
	if(evt.keyCode == 84 && !$(evt.target).is('input, select') ) { // t
		tick(true);
	}
};

// How long a tick lasts. It only changes how fast the game is to watch, nothing in the simulation.
// The same on the road as in a village: in a shared world the clock can't run faster for one player
let nextTick;
// how long a tick lasts now, in milliseconds
const tickLength = ()=> Number($('#speed').val() );

function scheduleTick() {
	let speed = tickLength();
	window.clearTimeout(nextTick);
	nextTick = window.setTimeout( ()=> {
		// a mistake somewhere in a tick mustn't stop the clock for good: it's told in the browser's console, and time goes on
		try { tick(); }
		catch(error) { console.error('Something went wrong in tick ' + ticks + ':', error); }
		scheduleTick();
	}, speed);
}

function tick(overridePause=false) {
	if(!player || (reading && !player.begun) || (paused && !overridePause) ) return; // only the opening stops the clock
	let wasTraveling = player.village === null;
	step();
	if(wasTraveling && player.village) {
		viewed = player.village;
		// most likely they've come to sell what they carry, so the chart shows that
		let carried = player.goods().filter(good => player.inventory[good] > 0 && isOpen(player, 'goods', good) );
		if(carried.length && !carried.includes(chosenGood) )
			chosenGood = carried.sort( (a, b)=> player.inventory[b] - player.inventory[a] )[0];
		resetTradeTable();
		if($('#map').hasClass('active') ) // they were watching the road
			$('#market-tab').tab('show');
	}
	if(!wasTraveling && player.village === null) // set off by itself, once the trades were done
		resetTradeTable();
	drawAll();
}

function drawAll() {
	display(viewed, viewed == player.village || seesEverything() );
	drawPlayerUI();
}
