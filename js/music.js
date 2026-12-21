// Background music: the author's melody, played softly in the browser itself (the Web Audio API), so there are no sound files.
// A soft piano with a gentle shimmer, a low drone under it, and a little echo.
// It plays now and then, in quiet moments: once through, then a long silence, and only while no message is open or waiting.
// It's off until the first time the player leaves Riverside (see cueMusic), or until they turn it on with the button in the top bar
// (browsers don't allow sound before a click anyway, and leaving takes one).
//
// The tune, bar by bar: each note is "beat name length", beats counted from 0 in a bar of 4, lengths in beats. A note marked
// "fade" after its length dies away over that length instead of being held, as the last chord does.
// From the author's recording and its sheet music (songscription.ai). Tied notes are one long note. The author's slip in
// bar 11 (a bar in 3/4, off the tune) is left out, and bar 12 is played as that bar goes elsewhere. The last bar, a D chord
// to end on, was added. To change a note, edit it here
const TUNE = [
	// 1-9
	'0.5 F#4 1.5, 2.5 F#4 1, 3.5 G3 1, 0 D3 1, 1 A3 1, 2 D3 1, 3 A3 1',
	'0.5 D4 1.5, 2.5 D4 1.5, 0 G2 1, 1 B2 1, 2 G2 1, 3 B2 1',
	'0.5 F#4 1.5, 2.5 F#4 1, 3.5 G3 1, 0 D3 1, 1 A3 1, 2 D3 1, 3 A3 1',
	'0.5 D4 1.5, 2.5 D4 1.5, 0 G2 1, 1 B2 1, 2 G2 1, 3 B2 1',
	'0.5 C#4 1.5, 2.5 C#4 1, 3.5 D3 1, 0 A2 1, 1 E3 1, 2 A2 1, 3 E3 1',
	'0.5 D4 1.5, 2.5 D4 1.5, 0 G2 1, 1 B2 1, 2 G2 1, 3 B2 1',
	'0.5 C#4 1.5, 2.5 C#4 1, 3.5 D3 1, 0 A2 1, 1 E3 1, 2 A2 1, 3 E3 1',
	'0.5 D4 1, 1.5 D4 1, 2.5 D4 0.5, 3 D4 1, 0 G2 1, 1 G2 1, 2 G2 2',
	'0.5 F#4 1, 1.5 F#4 1, 2.5 F#4 1, 3.5 G4 1, 0 D3 1, 1 A3 1, 2 D3 1, 3 A3 1',
	// 10, 12-18. Bar 10 starts with a D4, as bar 12 does: the sheet music had the G4 before it held over it, so it went missing
	'0.5 D4 1, 1.5 G4 1, 2.5 D4 1, 3.5 D4 0.5, 0 G2 1, 1 B2 1, 2 G2 1, 3 B2 1',
	'0.5 F#4 1.5, 2.5 F#4 1, 3.5 G4 1, 0 D3 1, 1 A3 1, 2 D3 1, 3 A3 1',
	'0.5 D4 1, 1.5 G4 1, 2.5 D4 1, 3.5 D4 0.5, 0 G2 1, 1 B2 1, 2 G2 1, 3 B2 1',
	'0.5 C#4 1, 1.5 C#4 1, 2.5 C#4 1, 3.5 D4 1, 0 A2 1, 1 E3 1, 2 A2 1, 3 E3 1',
	'0.5 D4 1, 1.5 D4 1, 2.5 D4 1, 3.5 D4 0.5, 0 G2 1, 1 B2 1, 2 G2 1, 3 B2 1',
	'0.5 C#4 1, 1.5 C#4 1, 2.5 C#4 1, 3.5 D4 1, 0 A2 1, 1 E3 1, 2 A2 1, 3 E3 1',
	'0.5 D4 1, 1.5 D4 1, 2.5 D4 0.5, 3 D4 1, 0 G2 1, 1 G2 1, 2 G2 2',
	'0.5 F#4 1, 1.5 E4 1, 2.5 D4 1, 3.5 D4 1, 0 D3 1, 1 D3 1, 2 D3 1, 3 A3 1',
	// 19-26
	'0.5 G4 1, 1.5 E4 1, 2.5 D4 1, 3.5 D4 1, 0 G2 1, 1 G2 1, 2 G2 1, 3 G3 1',
	'0.5 F#4 1, 1.5 E4 1, 2.5 D4 1, 3.5 D4 1, 3.5 G3 1, 0 D3 1, 1 D3 1, 2 D3 1, 3 A3 1',
	'0.5 G4 1, 1.5 E4 1, 2.5 D4 1, 3.5 D4 2, 0 G2 1, 1 G2 1, 2 G2 1, 3 G3 1',
	'1.5 D4 2, 3.5 B3 2, 0 B2 0.5, 0.5 D3 0.5, 1 G3 1, 2 B2 0.5, 2.5 D3 0.5, 3 G3 1',
	'1.5 C#4 2, 3.5 D4 2, 0 A2 0.5, 0.5 E3 0.5, 1 A3 1, 2 A2 0.5, 2.5 E3 0.5, 3 A3 0.5, 3.5 C#4 0.5',
	'1.5 D4 2, 3.5 C#4 0.5, 0 G2 0.5, 0.5 D3 0.5, 1 G3 0.5, 1.5 B3 0.5, 2 G2 0.5, 2.5 D3 0.5, 3 G3 0.5, 3.5 B3 0.5',
	'0.5 C#4 1, 1.5 C#4 1, 2.5 C#4 0.5, 3 D4 1, 0 A2 0.5, 0.5 E3 0.5, 1 A3 1, 2 A2 2',
	'0.5 F#4 1, 1.5 F#4 1, 2.5 F#4 1, 3.5 G4 1, 0 D3 1, 1 A3 1, 2 D3 1, 3 A3 0.5, 3.5 G3 0.5',
	// 27-34, and the ending
	'0.5 D4 1, 1.5 G4 1, 2.5 D4 1, 3.5 D4 1, 0 G2 1, 1 B2 1, 2 G2 1, 3 B2 1',
	'0.5 F#4 1, 1.5 F#4 1, 2.5 F#4 1, 3.5 G4 1, 0 D3 1, 1 A3 1, 2 D3 1, 3 A3 0.5, 3.5 G3 0.5',
	'0.5 D4 1, 1.5 G4 1, 2.5 D4 1, 3.5 D4 1, 0 G2 1, 1 B2 1, 2 G2 1, 3 B2 1',
	'0.5 D4 1, 1.5 D4 1, 2.5 D4 1, 3.5 D4 1, 0 B2 1, 1 D3 1, 2 B2 1, 3 D3 0.5, 3.5 B3 0.5',
	'0.5 C#4 1, 1.5 C#4 1, 2.5 C#4 1, 3.5 D4 1, 0 A2 1, 1 E3 1, 2 A2 1, 3 E3 0.5, 3.5 C#4 0.5',
	'0.5 D4 1, 1.5 G4 1, 2.5 D4 1, 3.5 D4 1, 0 G2 1, 1 B2 1, 2 G2 1, 3 B2 0.5, 3.5 B3 0.5',
	'0.5 C#4 1, 1.5 C#4 1, 2.5 C#4 0.5, 3 D4 0.5, 3.5 D4 2.5, 0 A2 1, 1 E3 1, 2 A2 2',
	'2.5 F#4 1, 3.5 E4 0.25, 3.75 F#4 0.25, 0 A2 2, 2 D3 1, 3 D3 1',
	'0 D3 2 fade, 0 A3 2 fade, 0 F#4 2 fade'
];
const TEMPO = 60;         // beats a minute: well below the recording's 80, so it drifts by slowly
const REST_BARS = 1;      // a quiet bar at the end, with only the drone fading
const SILENCE = [90, 240]; // seconds of silence between one time and the next, at random in between: so it stays a treat
const DRONE = ['D2', 'A2']; // the low hum under it all
const MUSIC_VOLUME = 0.2; // was 0.3: a little loud at full volume
// Each time it's turned on it starts soft, not silent, and grows slowly: full only when the melody comes round the third time
// (bar 19, after 18 bars: 72 seconds). It follows a curve (FADE_CURVE), because ears hear loudness that way: an even rise sounds
// loud almost at once
const MUSIC_FADE_START = 0.2; // of full volume, at the first note
const MUSIC_FADE_IN_BARS = 18;
const FADE_CURVE = 1.5; // the higher, the longer it stays soft: halfway (bar 9) it's at about 48% of full

const LOOKAHEAD = 2; // seconds: notes are made only this long before they sound, so there are only a few at a time

let music = null; // {context, out, playing, nextTime: when it may play again, pass, timer, queue: notes not made yet}, once the player has turned it on

// the frequency of a note like "F#4"
function noteFrequency(name) {
	let [, letter, sharp, octave] = name.match(/([A-G])(#?)(\d)/);
	let step = {C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2}[letter] + (sharp ? 1 : 0) + (octave - 4) * 12;
	return 440 * Math.pow(2, step / 12);
}

// the tune as a list of {beat, note, length}, from the start of one time through
const tuneNotes = ()=> TUNE.flatMap( (bar, i)=> bar.split(',').map(note => {
	let [beat, name, length, fade] = note.trim().split(' ');
	return {beat: i * 4 + +beat, name, length: +length, fade: fade == 'fade'};
}) );

function startMusic() {
	if(!music) {
		// latencyHint 'playback': music needs no quick response, so the browser can keep a bigger buffer of sound ready.
		// With the default (as quick as possible) the sound broke up into static when the page was busy
		let context = new (window.AudioContext || window.webkitAudioContext)({latencyHint: 'playback'});
		let out = context.createGain(), body = context.createBiquadFilter(), echo = context.createConvolver(), wet = context.createGain();
		// a little wooden warmth, once for everything (it used to be one filter per note)
		body.type = 'peaking'; body.frequency.value = 280; body.Q.value = 1.2; body.gain.value = 4;
		// a limiter last of all: when many notes ring together, it keeps them from going over the top and crackling
		let limiter = context.createDynamicsCompressor();
		limiter.threshold.value = -6; limiter.knee.value = 3; limiter.ratio.value = 20; limiter.attack.value = 0.003; limiter.release.value = 0.25;
		echo.buffer = echoOf(context, 2.6);
		wet.gain.value = 0.35;
		out.connect(body);
		body.connect(limiter);
		body.connect(echo).connect(wet).connect(limiter);
		limiter.connect(context.destination);
		out.gain.value = 0; // silent until it fades in (a new gain starts at full)
		music = {context, out, nextTime: 0, pass: 0, timer: null, queue: []};
		setInterval(makeNotes, 500); // also while it's off: then the clock stands still, and so do the notes
	}
	music.context.resume();
	let now = music.context.currentTime, gain = music.out.gain;
	gain.cancelScheduledValues(now);
	gain.setValueAtTime(gain.value, now);
	// the curve in short straight steps (stopping can cancel steps, but not a curve that's under way)
	let from = Math.max(gain.value, MUSIC_VOLUME * MUSIC_FADE_START), length = MUSIC_FADE_IN_BARS * 4 * 60 / TEMPO, steps = 36;
	gain.linearRampToValueAtTime(from, now + 1); // the first note comes about a second after it's turned on
	now += 1;
	for(let i = 1; i <= steps; i++)
		gain.linearRampToValueAtTime(from + (MUSIC_VOLUME - from) * Math.pow(i / steps, FADE_CURVE), now + length * i / steps);
	music.playing = true;
	// the first time soon after it's turned on, so the player hears it; or, turned back on halfway through, the rest of that time through
	music.nextTime = Math.max(music.context.currentTime + 1, music.passEnds || 0);
	clearInterval(music.timer);
	music.timer = setInterval( ()=> { if(music.playing && music.context.currentTime >= music.nextTime && quietNow() ) playPass(); }, 2000);
}

function stopMusic() {
	if(!music) return;
	music.playing = false;
	clearInterval(music.timer);
	let now = music.context.currentTime, gain = music.out.gain;
	gain.cancelScheduledValues(now); // also a fade-in still under way
	gain.setValueAtTime(gain.value, now);
	gain.setTargetAtTime(0, now, 0.4);
	setTimeout( ()=> { if(!music.playing) music.context.suspend(); }, 2000);
}

// nothing to read or decide: no message open or waiting
const quietNow = ()=> !reading && !(player && player.unread && player.unread.length);

// one time through the tune, and the bar after it, starting now. Every other time, a soft recorder joins the high notes
function playPass() {
	let beat = 60 / TEMPO, start = music.context.currentTime + 0.2, bars = TUNE.length + REST_BARS, recorder = music.pass % 2 == 1;
	// not made now, all at once: makeNotes makes each one shortly before it sounds
	for(let note of tuneNotes() ) {
		let at = start + note.beat * beat, freq = noteFrequency(note.name);
		music.queue.push({at, make: ()=> pluck(freq, at, note.length * beat, freq < 150 ? 0.35 : 0.4, note.fade)});
		if(recorder && freq > 250) music.queue.push({at, make: ()=> blow(freq * 2, at, Math.min(note.length, 1.5) * beat)});
	}
	music.queue.sort( (a, b)=> a.at - b.at);
	makeNotes();
	for(let name of DRONE) hum(noteFrequency(name), start, bars * 4 * beat);
	music.passEnds = start + bars * 4 * beat;
	let [least, most] = SILENCE;
	music.nextTime = start + bars * 4 * beat + least + Math.random() * (most - least);
	music.pass++;
}

// the notes about to sound
function makeNotes() {
	let until = music.context.currentTime + LOOKAHEAD;
	while(music.queue.length && music.queue[0].at < until)
		music.queue.shift().make();
}

// a soft piano: a rounded tone that's bright at first and mellows as it fades. Each note sounds twice, the second a
// hair out of tune (an octave up for the low notes), which gives it a gentle shimmer, and a little wooden warmth.
// A note stops soon after its length, as a key that's let go on a piano with no pedal: when it rang a second longer, the last
// notes went on under the next chord and clashed with it (an A under a G, a C# under a D)
const RELEASE = 0.25; // seconds to die away after its length (the echo carries it a little further)
function pluck(freq, at, length, volume, fade=false) {
	let {context, out} = music, ring = length + RELEASE;
	let gain = context.createGain(), tone = context.createBiquadFilter();
	tone.type = 'lowpass';
	tone.frequency.setValueAtTime(Math.min(freq * 5, 2500), at);
	tone.frequency.exponentialRampToValueAtTime(Math.max(freq * 1.5, 300), at + ring);
	gain.gain.setValueAtTime(0.0001, at);
	gain.gain.exponentialRampToValueAtTime(volume, at + 0.02); // a soft start, not a click
	if(fade) // dying away over its whole length, quickly at first, so it ends softly instead of being cut off
		gain.gain.setTargetAtTime(0.0001, at + 0.02, length / 4);
	else {
		if(length > 0.7) gain.gain.exponentialRampToValueAtTime(volume * 0.35, at + 0.6);
		gain.gain.exponentialRampToValueAtTime(volume * (length > 0.7 ? 0.2 : 0.3), at + length); // fading while it's held
		gain.gain.exponentialRampToValueAtTime(0.0001, at + ring); // let go
	}
	tone.connect(gain).connect(out); // the wooden warmth is added once for all notes, see startMusic
	for(let [type, times, level] of [['triangle', 1, 1], ['sine', 2, 0.2], ['triangle', freq < 150 ? 2 : 1.001, 0.4]]) {
		let osc = context.createOscillator(), mix = context.createGain();
		osc.type = type;
		osc.frequency.value = freq * times;
		mix.gain.value = level;
		osc.connect(mix).connect(tone);
		osc.start(at);
		osc.stop(at + ring + 0.1);
	}
}

// a soft recorder: breathy, with a slow swell and a little wavering
function blow(freq, at, length) {
	let {context, out} = music;
	let osc = context.createOscillator(), gain = context.createGain(), wobble = context.createOscillator(), depth = context.createGain();
	osc.type = 'sine';
	osc.frequency.value = freq;
	wobble.frequency.value = 5;
	depth.gain.value = freq * 0.004;
	wobble.connect(depth).connect(osc.frequency);
	gain.gain.setValueAtTime(0.0001, at);
	gain.gain.linearRampToValueAtTime(0.07, at + 0.12);
	gain.gain.setValueAtTime(0.07, at + Math.max(length - 0.15, 0.12) );
	gain.gain.linearRampToValueAtTime(0.0001, at + length + 0.25);
	osc.connect(gain).connect(out);
	for(let o of [osc, wobble]) { o.start(at); o.stop(at + length + 0.3); }
}

// the drone: very quiet, swelling in and out over one time through
function hum(freq, at, length) {
	let {context, out} = music;
	let osc = context.createOscillator(), gain = context.createGain();
	osc.type = 'sine';
	osc.frequency.value = freq;
	gain.gain.setValueAtTime(0.0001, at);
	gain.gain.linearRampToValueAtTime(0.06, at + 3);
	gain.gain.setValueAtTime(0.06, at + length - 3);
	gain.gain.linearRampToValueAtTime(0.0001, at + length);
	osc.connect(gain).connect(out);
	osc.start(at);
	osc.stop(at + length + 0.1);
}

// the echo of a stone hall: noise that dies away
function echoOf(context, seconds) {
	let length = Math.floor(context.sampleRate * seconds), buffer = context.createBuffer(2, length, context.sampleRate);
	for(let channel = 0; channel < 2; channel++) {
		let data = buffer.getChannelData(channel);
		for(let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3);
	}
	return buffer;
}

// The music's first natural moment: a scene marked music: true (leaving Riverside) turns it on and plays it through right away,
// even while the scene is open. Not if the player has turned it off with the button: then it stays off
let musicTurnedOff = false;
const CUE_DELAY = 4; // seconds after the scene opens, so the player has started reading before the first note
function cueMusic(now=false) {
	if(!now) {
		// the sound is switched on now, while the click that opened the scene still counts (some browsers want that), and the first
		// note comes a few seconds later. Nothing plays in between: the scene is open, so it isn't a quiet moment
		if(!musicTurnedOff && !(music && music.playing) ) {
			startMusic();
			showMusicButton();
		}
		return setTimeout( ()=> cueMusic(true), CUE_DELAY * 1000);
	}
	if(musicTurnedOff || music && music.playing && music.context.currentTime < (music.passEnds || 0) ) return; // turned off meanwhile, or already playing
	if(!(music && music.playing) ) {
		startMusic();
		showMusicButton();
	}
	if(music.context.currentTime >= (music.passEnds || 0) ) // not over a time through that's still playing
		playPass();
}

function showMusicButton() {
	let on = !!music && music.playing;
	$('#music-btn').toggleClass('btn-dark', on).toggleClass('btn-outline-dark', !on).attr('title', on ? 'Music on: click to turn it off' : 'Music off: click to turn it on');
}

// ---- the chime ----
// A soft bell when nothing is left pending (noticeTurn in player-ui.js). Gentle, never urgent: it only lets the player know.
// Not for every trade that goes through, or players learn to ignore it. It has its own button, apart from the music, and plays
// whether the music is on or not
const CHIME_VOLUME = 0.05;
const CHIME_NOTES = [['A4', 0], ['E5', 0.16]]; // a rising fifth: the second note a moment after the first. low, for a duller sound
let chimesOff = false, chimeContext = null;
// browsers only allow sound after the player has clicked on the page, so the sound is made ready at the first click
const soundContext = ()=> (music && music.context) || chimeContext;
$(document).one('pointerdown keydown', ()=> { if(!soundContext() ) chimeContext = new (window.AudioContext || window.webkitAudioContext)(); });
function chime() {
	let context = soundContext();
	if(chimesOff || !context) return;
	context.resume();
	let now = context.currentTime + 0.05;
	for(let [name, after] of CHIME_NOTES) {
		let at = now + after, tone = context.createOscillator(), shine = context.createOscillator(), gain = context.createGain(), shineGain = context.createGain();
		tone.type = 'sine';
		tone.frequency.value = noteFrequency(name);
		shine.type = 'sine';
		shine.frequency.value = noteFrequency(name) * 2.76; // a bell's bright overtone, not a whole octave
		shineGain.gain.value = 0.04; // only a little: more would make it ring brighter
		gain.gain.setValueAtTime(0.0001, at);
		gain.gain.exponentialRampToValueAtTime(CHIME_VOLUME, at + 0.04); // a soft start, not a strike
		gain.gain.exponentialRampToValueAtTime(0.0001, at + 1.4);
		tone.connect(gain);
		shine.connect(shineGain).connect(gain);
		gain.connect(context.destination); // straight out: not through the music's volume, which is 0 while it's off
		for(let osc of [tone, shine]) {
			osc.start(at);
			osc.stop(at + 1.5);
		}
	}
}
function showChimeButton() {
	$('#chime-btn').toggleClass('btn-dark', !chimesOff).toggleClass('btn-outline-dark', chimesOff).attr('title', chimesOff ? 'Chimes off: click to turn them on' : 'Chimes on: click to turn them off')
		.find('i').toggleClass('fa-bell', !chimesOff).toggleClass('fa-bell-slash', chimesOff);
}

// the buttons in the top bar: on and off
function setUpMusic() {
	$('#chime-btn').click( ()=> {
		chimesOff = !chimesOff;
		showChimeButton();
		chime(); // so the player hears what they turned on
	});
	$('#music-btn').click( ()=> {
		let on = !(music && music.playing);
		musicTurnedOff = !on;
		on ? startMusic() : stopMusic();
		showMusicButton();
	});
}
$(setUpMusic);
