// The page's side of the scenes: a card above the market, and the ones seen so far on the Letters tab.

let shownScene;     // the scene on the page now
let scenesListed = 0; // how many are in the list

function describeScene(scene) {
	let more = descriptionsOf(scene).map(paragraphs).join('');
	return paragraphs(scene.text) + (more ? '<details><summary>Read more</summary>' + more + '</details>' : '');
}

function drawScenes() {
	if(!player.open || reading) return; // not without the story, and never on top of a letter

	let scene = currentScene(player);
	if(scene != shownScene) {
		shownScene = scene;
		$('#scene').html(!scene ? '' : '<div class="scene-card"><button class="close" aria-label="Close">&times;</button>' +
			'<h5>' + scene.title + '</h5>' + describeScene(scene) + '</div>');
		$('#scene .close').click( ()=> {
			player.scene = undefined;
			drawAll();
		});
	}
	if(player.scenesSeen.length != scenesListed) {
		scenesListed = player.scenesSeen.length;
		$('#scene-list').html(player.scenesSeen.map(seen => '<details class="scene-entry"><summary>' + seen.title + '</summary>' + describeScene(seen) + '</details>').reverse().join('') );
	}
}
