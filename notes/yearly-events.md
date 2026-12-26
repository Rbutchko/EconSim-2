# Weather and other yearly events (2026-12-25)

`YEAR_EVENTS` in `js/events.js`, words in `story/events.txt`. The author's list, with more events that aren't about wheat.
Measured with `node tools/events.js 6`: the same 6 worlds with and without each event in year 5, at the full strength of the seasons. ×1.50 is half as dear again.

| Event | When | What it changes | Prices while it lasts |
| --- | --- | --- | --- |
| Warm winter | winter | wheat grows nearly as in spring | wheat ×0.7, flour ×0.8 |
| Snow | winter | without warm clothes a household loses half its work, not a fifth, and uses twice as many | clothes ×1.7 to 1.9 in Crestwood and Red Rock, wool ×1.9, labor ×1.2 to 1.35 |
| Good lambing | spring | ranches make half as much again | wool ×0.3 to 0.6, skins ×0.7 |
| High river | spring | 30% more flour, 40% less ore | ore ×1.55, metal ×1.3, flour ×0.85 |
| Dry summer | summer | 40% less wheat, 30% less ore | wheat ×1.4, ore ×1.3, and bread ×1.3 the season after |
| Wet summer | summer | 40% more wheat | wheat ×0.7, and still ×0.75 in the fall |
| Wet fall | fall | 40% less wheat, 25% less lumber | lumber ×1.3 to 1.6, wheat ×1.5, bread ×1.4 the season after |
| Warm fall | fall | everything is made as in summer, with the extra hands at harvest | wheat ×0.35 to 0.45, bread ×0.65 in Riverside |
| Sick herds | fall | ranches make a third less | wool ×2.5 to 4, clothes, skins and leather ×1.4 |
| Windstorm | fall | 70% more lumber | lumber ×0.6 |
| Deer | fall | hunters bring in 80% more | skins ×0.55 in Red Rock, meat ×0.85 |
| Rich vein | any, one village | mines make 70% more | ore ×0.6, metal ×0.8 |
| Mill accident | any, one village, 45 ticks | the village's mills make half | flour ×1.55, bread ×1.35 |
| Bakery fire | any, one village, 45 ticks | the village's bakers make half | bread ×1.5 |
| Wedding | any, Riverside, 45 ticks | the Howards buy up ale and meat, and some clothes | ale ×2.5, meat ×1.9 |

- **All of them are big enough to trade on.** The vein, the accidents, the fire and the wedding leave the other villages' prices alone, so they open a trade between towns.
- **How often:** 0.96 a year over 400 worlds: a third of the years have none, 42% have one, a quarter two or more. The first can come in spring of year 3.
- **What didn't work at first:** snow that only cost work did nothing for clothes, so households also use up more of them. The wedding's guests were too few to notice.
  A lumber cut of 40% in a wet fall made it ×3.75 in Riverside, with tools dear for two seasons.
- **Dying villages, 30 years:** with the full seasons 3 of 32 worlds lost Red Rock, and 0 of 16 without events. With `SEASON_STRENGTH` at 0.75, 0 of 32 with events and 1 of 16 without.
  All of them starved in the year after a blight, which now sometimes comes on top of a bad year. About as many households live in every village, with events or without.
- **The player's own firms:** a farm, mill and baker made 24 gold a year without events (8 worlds, 3 years), 54 with a bakery fire in Riverside every year, 46 with a mill accident
  every year, and 36 with a dry summer every year. A ranch loses by a good lambing year: 5 gold without, a loss of 12 with one every year. With events as they come it's about the same as without.
- **Not tested:** a player who trades on what Jones says, and what many players would do to it.
