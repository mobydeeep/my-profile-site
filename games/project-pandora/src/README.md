# PROJECT PANDORA — source

`../index.html` is built from these files: `python3 build.py` (run inside this folder).

- `sim.js` — the world itself, no DOM: terrain, people, villages, technology, storyteller, chronicle, snapshots
- `art.js` — pixel art drawn in code: seasonal tiles, buildings, 4-direction people
- `ui.js` — camera, rendering, RPG windows, parallel-world saves
- `shell.html` — page, styles, title screen

Headless check: `node -e "const P=require('./sim.js');P.create(1);for(let i=0;i<144*24*30;i++)P.tick();console.log(P.alive().length)"`
