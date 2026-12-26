# The story's words

Every word of EconSim's story lives in this folder, as plain text: the game reads these files as it starts. What a piece does
(what a letter costs, what a choice needs, where it leads) stays in the code in `js/`, so you can change the words here without
breaking anything.

| File | What's in it | What it does is in |
| --- | --- | --- |
| `letters.txt` | the opening, and the letters home | `js/letters.js` |
| `scenes.txt` | arriving somewhere, or leaving it | `js/scenes.js` |
| `road.txt` | what happens on the road, with choices | `js/road.js` |
| `people.txt` | the people you visit, what they tell and say | `js/people.js` |
| `descriptions.txt` | the longer texts about goods, trades and topics | `js/descriptions.js` |
| `disasters.txt` | rumors, news and thanks for blights, collapses and fires | `js/disasters.js` |
| `events.txt` | the weather, and what else changes a season: above the graph, and what Jones sees coming | `js/events.js` |
| `hall.txt` | the merchant hall in Riverside: the people who come with offers, and the buttons | `js/hall.js` |

## Where to edit

- **On your phone:** open the repository on github.com, go into `story`, open a file and tap the pencil. Change what you like, then
  tap **Commit changes**. The live demo shows it a minute or two later (reload the page).
- **On your computer:** open the file in any text editor, in your copy of the repository, save, and commit and push as usual.
  Run `git pull` first if you've edited on your phone since, so the two don't clash. Test with `npx http-server -p 8000 -c-1`
  and Ctrl+F5, as always. Opening `index.html` straight from the folder won't work: the game can't read the story files that way.

## How a file is written

```
# letter 3
title: Blue Skies and Green Grass
hint: Miners work up an appetite.

Dear Mom and Dad,

Life as a wheat merchant isn't bad, you know?

## night
...
```

- `# name` starts a piece: a letter, a moment, a person. The name is how the game finds it, so leave it as it is.
- `## name` starts a part of the piece above it, like something a person tells. `## night` is what a letter or scene says at
  night, with its own `title:` line if you like. Left empty, the day version shows at night too.
- Short lines like `title:`, `hint:`, `about:` or `unlocks:` (how the game tells the player what's new) go straight under the heading.
- Then an empty line, and the text itself. An empty line starts a new paragraph.
- `> words` is a choice the player can pick, in the same order as in the code.
- A whole line in `[square brackets]` is a note. The game skips it, so use it for anything you want to remember or ask for.
- A number you write stays as you write it, also when the game counts in twelves. Words like "a dozen" work either way.
- `{name}` becomes the player's name, `{village}` the village's. `(WIP)` marks words Claude wrote for you to rewrite or approve.

## Writing something new, and branches

Write it here like the rest: a new letter, a new moment with its `>` choices, a new person. Say in a `[note]` what it should
need, open or lead to, and Claude connects it in the code. Until then the game simply leaves it out, and the browser's console
(and `npm run story`) lists it as not in the game yet. Nothing breaks.

For a branch, give each outcome its own `#` piece and say in the choice's note where it leads:

```
# millerTest
title: The Miller's Test

He sets two sacks on the counter. "Which one's the better flour?"

> Point to the finer one
  [leads to millerPleased, if they've read about flour]
> Shrug
  [leads to millerScoffs]

# millerPleased
...
```

A story for the inn in Crestwood is simpler still: write it in `people.txt` under `# The inn`, as `## story` and its name. It's in the
game at once, with a button of its own. With a line `later: yes` under the heading it's kept for later instead: once the
player has heard all the first ones, one of the later ones turns up every half year, picked at random. A line `leave: words` changes
what its button to leave says.

The notes under the choices in `road.txt` already say what each one needs and where it leads today.
