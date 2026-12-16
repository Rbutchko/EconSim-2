// Browser wiring: timer, buttons, key listeners. The simulation itself is in main.js.
let paused = false;

window.onload = ()=> {
	start();
	display(AIs);

	setupPlayer();
	drawPlayerUI();

	window.setInterval(tick, 1000);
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
};

document.onkeydown = (evt)=> {
	evt = evt || window.event;
	if(evt.keyCode == 27) { // esc
		$('#pause-btn').click();
	}
	if(evt.keyCode == 84) { // t
		tick(true);
	}
};

function tick(overridePause=false) {
	if(paused && !overridePause) return;
	step();
	display(AIs);
}
