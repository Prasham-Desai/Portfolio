# Prasham Desai — The Architect of Play

Portfolio site that plays like a game menu: a title screen on a moonlit lake, a skill tree, a character screen, a mountain path of past roles, and a small stealth game. Case studies for 16 projects, and a résumé page.

## Stack

- React 18 and React Router 6 (hash routing), built with Create React App
- A hand-written WebGL2 backdrop: depth parallax, water that ripples under the pointer, mist, stars, and the transitions between places (`src/lib/world.js`). The loading moon (`moon.js`) and the ink that opens a game (`curtain.js`) are shaders too
- Smooth from the first click: while the moon fills, `src/lib/warm.js` draws every screen once, unseen, so the browser compiles its graphics programs before they are needed. The five skill trees are 3D renders, fetched ahead (`treeScene.js`), and large pictures reach the graphics chip in strips.
- Three.js, loaded lazily, for the game on `/play`: rules and camera in `src/lib/garden.js`, the walled garden in `gardenBuild.js`, the forest round it in `gardenOutside.js`, the pond in `gardenPond.js`, and shared shapes and materials in `gardenKit.js`
- Three.js again for "What I built" in the case studies: every system is a small working model you can play with. `src/lib/toys/stage.js` is the stage they share, and the other files there hold the models
- Web Audio for sound: recorded samples in `src/sfx/`, layered and mixed in `src/lib/sound.js`
- Kept smooth on slower computers by staying out of the way of the animations: long work runs a few milliseconds at a time (`src/lib/pieces.js`), 3D scenes are compiled and drawn once before anyone sees them (`prepare.js`), and the garden lays out the next nights behind its menus. Arrivals are played by the browser itself (`arrive.js`)
- GSAP for the other animations, Lenis for smooth scrolling on the long pages
- EmailJS for the contact form
- Self-hosted fonts: Cormorant SC (headings) and Alegreya Sans (text)
- Deployed to Cloudflare as static assets (`wrangler.toml`, which serves `build/`)

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # output in build/
```

## Where things are

| Folder | What |
| --- | --- |
| `src/screens/` | One file for each screen |
| `src/ui/` | Loader, cursor and selector, top bar, phone dock, options, transitions, icons. `case/` holds the moving parts of the case studies |
| `src/lib/` | Backdrop, game, skill tree drawing, sound, input, settings |
| `src/styles/` | `base` (colours, type, buttons), `interface`, `screens`, `pages`, `compact` (everything up to 900px wide) |
| `src/art/` | The rendered places in three sizes, their depth maps, the opening film, the skill trees (`tree/`), the game's models (`garden/`), and the case studies' little figures and props (`toys/`) |
| `src/sfx/` | Interface sounds, and an ambience for each place (`bed-*`) |

## Edit content

| What | Where |
| --- | --- |
| Name, links, roles, history | `src/data/profile.js` |
| Projects and case studies | `src/data/projects.js` |
| What each system's model says, and which picture shows it in the game | `src/data/builds.js` |
| Skill groups | `src/data/skills.js` |
| How skills connect, and where each was used | `src/data/skillTree.js` |
| Menu order and descriptions | `src/data/world.js` |
| Garden levels (drawn as text maps) | `src/data/gardens.js` |
| Résumé project bullets | `src/screens/Resume.jsx` |
| Résumé PDF | `public/Prasham_Desai_Resume.pdf` |
| Colours and fonts | top of `src/styles/base.css` |
| Each game's own colours | `src/data/gameThemes.js` |

## Project images

Put originals in `src/assets/` (banners, icons, `screenshots/<Game>/`). The site serves the smaller copies in `src/media/`. To regenerate them after adding artwork:

```bash
pip install Pillow
python scripts/optimize-media.py
```

For a new project, add it to the `PROJECTS` table in that script and to `src/data/projects.js`.

## The rendered world

The places are set and lit by code in Blender (5.x), using scanned rock, wood, plants and surfaces from Poly Haven. The downloads and the renders are large, so keep them in a folder outside the repository. Below, `<assets>` is that folder. Render one scene at a time: each takes several gigabytes of graphics memory.

```bash
python -I scripts/fetch-assets.py <assets>
blender -b --factory-startup -P scripts/traveller.py -- <human bundle.blend> <assets>/traveller.blend
blender -b --factory-startup -P scripts/world.py -- title out/title.png --assets <assets> --check
blender -b --factory-startup -P scripts/world.py -- title out/title.png --assets <assets> --size 3840x2160 --samples 160
blender -b --factory-startup -P scripts/world.py -- title depth/title.png --assets <assets> --size 960x540 --depth
python scripts/grade.py out graded --bloom 0.4
python scripts/export-art.py graded depth
```

- Scenes: `title`, `title-tall`, `night`, `path`, `path-tall`, `shore`, `grove`, `wall`. The `-tall` ones are upright, for phones.
- `--check` lists every prop that floats above or sinks into what it stands on, and renders nothing. Run it after moving anything.
- The night sky needs a moon map saved as `<assets>/moon.jpg`.
- The opening film is `title` with `--frames 300`, graded the same way and encoded at 60 frames per second to `src/art/title.mp4`. Its last frame is the still picture.
- If the mountain changes, copy the gate positions the script prints into `GATES` in `src/data/world.js`.

### The skill trees

Each tree is modelled around its own skills, so the branches always reach the stones. After changing a skill or a connection, make the trees again:

```bash
node scripts/tree-plans.mjs <work>/plans.json
blender -b --factory-startup -P scripts/trees.py -- <work>/plans.json <work>/trees --assets <assets>
python scripts/export-trees.py <work>/plans.json <work>/trees
```

`scripts/medallions.py` renders the metal rings round the skills.

### The game's models

```bash
blender -b --factory-startup -P scripts/garden-models.py -- props src/art/garden/props.glb --assets <assets>
blender -b --factory-startup -P scripts/garden-models.py -- people src/art/garden/people.glb --assets <assets> --body <Xbot.glb>
python -I scripts/garden-textures.py <assets>/tex src/art/garden
```

### The case studies' models

A new system needs an entry in `src/data/builds.js` and a model listed under its game in `src/lib/toys/index.js`. The figures and props come from two free packs. To pack them again, download the packs and run:

```bash
node scripts/toy-models.mjs <packs> src/art/toys
python -I scripts/toy-colours.py <original textures> src/art/toys
```

### Logo and sounds

`scripts/icons.py` draws the logo and every tab, bookmark and home-screen icon. `scripts/sounds.py` trims and levels the downloaded sounds into `src/sfx/`.

## Credits

- Scanned models, textures and skies: [Poly Haven](https://polyhaven.com) (CC0)
- Sounds: [Mixkit](https://mixkit.co)
- Moon map: [Solar System Scope](https://www.solarsystemscope.com/textures/) (CC BY 4.0)
- Tool logos: [Simple Icons](https://simpleicons.org). The marks belong to their owners
- The traveller's body: Blender's Human Base Meshes. The game figures' skeleton and movements: the Xbot character from the Three.js examples (Mixamo)
- The case studies' figures and props: [KayKit](https://kaylousberg.com) by Kay Lousberg and the [Kenney](https://kenney.nl) starter kits (both CC0)
- Fonts: Cormorant and Alegreya Sans, under the licence in `src/fonts/LICENSE.txt`

## Controls

| | Keyboard | Gamepad | Phone |
| --- | --- | --- | --- |
| Move, select, back | Arrows, Enter, Esc | D-pad, A, B | Tap |
| Previous or next tab | Q / E | LB / RB | Swipe |
| Options | O | Menu | Button at the top |
| Garden: walk, run | WASD or click, Shift | Stick, A | Joystick, hold Run |
| Garden: pebble, warden thoughts | Space, T | X, Y | Hold Pebble and slide to aim, eye button |
| Garden: snuff a warden's lamp from behind | E | B | Snuff button |

## Accessibility and performance notes

- With "reduce motion" on (in the system or in Options) there is no film, drift, parallax or entrance animation.
- Without WebGL the pictures are shown as they are, and the game says why it cannot start. All content stays available.
- The backdrop and the game stop drawing when the tab is hidden, and lower their resolution if a device struggles.
- Phones are designed for portrait; in landscape they ask to be turned. The garden is the other way round: phones and tablets play it in landscape, and it pauses while they are upright.
- On touch screens the backdrop is sized once from the whole screen (`src/lib/sky.js`), so it does not move when the browser's address bar slides away.
