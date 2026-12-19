// Background music: the author's melody, played softly in the browser itself (the Web Audio API), so there are no sound files.
// A soft piano with a gentle shimmer, a low drone under it, and a little echo.
// It plays now and then, in quiet moments: once through, then a long silence, and only while no message is open or waiting.
// It's off until the player turns it on with the button in the top bar (browsers don't allow sound before a click anyway).
//
// The tune, bar by bar: each note is "beat name length", beats counted from 0 in a bar of 4, lengths in beats.
// From the author's recording and its sheet music (songscription.ai). Tied notes are one long note. The author's slip in
// bar 11 (a bar in 3/4, off the tune) is left out, and bar 12 is played as that bar goes elsewhere. The last bar, a held
// D chord to end on, was added. To change a note, edit it here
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
	'0.5 F#4 1, 1.5 F#4 1, 2.5 F#4 1, 3.5 G4 2, 0 D3 1, 1 A3 1, 2 D3 1, 3 A3 1',
	// 10, 12-18
	'1.5 G4 1, 2.5 D4 1, 3.5 D4 0.5, 0 G2 1, 1 B2 1, 2 G2 1, 3 B2 1',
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
	'0 D3 4, 0 A3 4, 0 F#4 4'
];
const TEMPO = 60;         // beats a minute: well below the recording's 80, so it drifts by slowly
const REST_BARS = 1;      // a quiet bar at the end, with only the drone fading
const SILENCE = [90, 240]; // seconds of silence between one time and the next, at random in between: so it stays a treat
const DRONE = ['D2', 'A2']; // the low hum under it all
const MUSIC_VOLUME = 0.3;

let music = null; // {context, out, playing, nextTime: when it may play again, pass, timer}, once the player has turned it on

// the frequency of a note like "F#4"
function noteFrequency(name) {
	let [, letter, sharp, octave] = name.match(/([A-G])(#?)(\d)/);
	let step = {C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2}[letter] + (sharp ? 1 : 0) + (octave - 4) * 12;
	return 440 * Math.pow(2, step / 12);
}

// the tune as a list of {beat, note, length}, from the start of one time through
const tuneNotes = ()=> TUNE.flatMap( (bar, i)=> bar.split(',').map(note => {
	let [beat, name, length] = note.trim().split(' ');
	return {beat: i * 4 + +beat, name, length: +length};
}) );

function startMusic() {
	if(!music) {
		let context = new (window.AudioContext || window.webkitAudioContext)();
		let out = context.createGain(), echo = context.createConvolver(), wet = context.createGain();
		echo.buffer = echoOf(context, 2.6);
		wet.gain.value = 0.35;
		out.connect(context.destination);
		out.connect(echo).connect(wet).connect(context.destination);
		music = {context, out, nextTime: 0, pass: 0, timer: null};
	}
	music.context.resume();
	music.out.gain.cancelScheduledValues(music.context.currentTime);
	music.out.gain.setTargetAtTime(MUSIC_VOLUME, music.context.currentTime, 0.5);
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
	music.out.gain.setTargetAtTime(0, music.context.currentTime, 0.4);
	setTimeout( ()=> { if(!music.playing) music.context.suspend(); }, 2000);
}

// nothing to read or decide: no message open or waiting
const quietNow = ()=> !reading && !(player && player.unread && player.unread.length);

// one time through the tune, and the bar after it, starting now. Every other time, a soft recorder joins the high notes
function playPass() {
	let beat = 60 / TEMPO, start = music.context.currentTime + 0.2, bars = TUNE.length + REST_BARS, recorder = music.pass % 2 == 1;
	for(let note of tuneNotes() ) {
		let at = start + note.beat * beat, freq = noteFrequency(note.name);
		pluck(freq, at, note.length * beat, freq < 150 ? 0.35 : 0.4);
		if(recorder && freq > 250) blow(freq * 2, at, Math.min(note.length, 1.5) * beat);
	}
	for(let name of DRONE) hum(noteFrequency(name), start, bars * 4 * beat);
	music.passEnds = start + bars * 4 * beat;
	let [least, most] = SILENCE;
	music.nextTime = start + bars * 4 * beat + least + Math.random() * (most - least);
	music.pass++;
}

// a soft piano: a rounded tone that's bright at first and mellows as it fades. Each note sounds twice, the second a
// hair out of tune (an octave up for the low notes), which gives it a gentle shimmer, and a little wooden warmth
function pluck(freq, at, length, volume) {
	let {context, out} = music, ring = Math.min(length + 1, freq < 150 ? 3.5 : 3);
	let gain = context.createGain(), tone = context.createBiquadFilter(), body = context.createBiquadFilter();
	tone.type = 'lowpass';
	tone.frequency.setValueAtTime(Math.min(freq * 5, 2500), at);
	tone.frequency.exponentialRampToValueAtTime(Math.max(freq * 1.5, 300), at + ring);
	body.type = 'peaking'; body.frequency.value = 280; body.Q.value = 1.2; body.gain.value = 4;
	gain.gain.setValueAtTime(0.0001, at);
	gain.gain.exponentialRampToValueAtTime(volume, at + 0.02); // a soft start, not a click
	gain.gain.exponentialRampToValueAtTime(volume * 0.35, at + 0.6);
	gain.gain.exponentialRampToValueAtTime(0.0001, at + ring);
	tone.connect(body).connect(gain).connect(out);
	for(let [type, times, level] of [['triangle', 1, 1], ['sine', 2, 0.2], ['triangle', freq < 150 ? 2 : 1.0025, 0.4]]) {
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

// the button in the top bar: on and off
function setUpMusic() {
	$('#music-btn').click( ()=> {
		let on = !(music && music.playing);
		on ? startMusic() : stopMusic();
		$('#music-btn').toggleClass('btn-dark', on).toggleClass('btn-outline-dark', !on).attr('title', on ? 'Music on: click to turn it off' : 'Music off: click to turn it on');
	});
}
$(setUpMusic);
