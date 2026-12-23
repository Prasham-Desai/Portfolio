# Prasham Desai — The Architect of Play

Portfolio site with a playable demo (A* pathfinding on a Three.js greybox level), case studies for 16 projects, and a résumé page.

## Stack

- React 18 and React Router 6 (hash routing), built with Create React App
- GSAP (ScrollTrigger, SplitText) for motion, Lenis for desktop smooth scrolling
- Three.js, loaded lazily for the chrome hero scene (`src/lib/heroScene.js`) and the pathfinding demo
- EmailJS for the contact form
- Self-hosted Google Fonts: Bricolage Grotesque, Figtree
- Deployed to Cloudflare as static assets (`wrangler.toml`)

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # output in build/
```

## Edit content

| What | Where |
| --- | --- |
| Name, links, roles, history | `src/data/profile.js` |
| Projects and case studies | `src/data/projects.js` |
| Skill groups | `src/data/skills.js` |
| Résumé project bullets | `src/pages/Resume.jsx` |
| Résumé PDF | `public/Prasham_Desai_Resume.pdf` |
| Colours and type | top of `src/styles/globals.css` |
| Featured projects and their shots | top of `src/components/Projects.jsx` |

## Images

Put originals in `src/assets/` (banners, icons, `screenshots/<Game>/`). The site serves
the smaller copies in `src/media/`. To regenerate them after adding artwork:

```bash
pip install Pillow
python scripts/optimize-media.py
```

For a new project, add it to the `PROJECTS` table in that script and to `src/data/projects.js`.

## Accessibility and performance notes

- With "reduce motion" turned on, there is no smooth scrolling or entrance animation, and the level renders still frames.
- Without WebGL the hero shows a drawn grid; all content stays available.
- The level stops rendering when off screen or when the tab is hidden.

Colours live in `src/styles/skin.css`; the light each game adds is in `src/data/gameThemes.js`.
