# AMRO website

Homepage for AMRO (Marine | Environment), with an interactive WebGL2 3D hero.

## Stack

- Static site: one HTML page, hand-written CSS and vanilla JavaScript. No framework, no npm dependencies.
- 3D hero: a small custom WebGL2 engine (`src/amro-engine.js`) that renders the panorama, water, and five glTF models (`src/models/*.glb`).
- Section animations: custom scroll and reveal code (`src/amro-app.js`, `src/amro-sections.js`). No GSAP or Three.js is loaded.
- Fonts: Inter, self-hosted (SIL Open Font License).

## Layout

| Path | What it is |
|---|---|
| `src/index.html` | Page template (`{{css}}`, `{{js:…}}`, `{{img:…}}`, `{{bin:…}}`, `{{font:…}}` are filled by the build) |
| `src/amro-hero.css` | All styles |
| `src/amro-engine.js`, `src/amro-app.js`, `src/amro-sections.js` | 3D engine, hero behaviour, homepage sections |
| `src/img`, `src/models`, `src/fonts` | Images, 3D models, fonts |
| `build.py` | Builds `src/` into `public/` |
| `public/` | The built site. Committed, and served by Vercel as is |
| `vercel.json` | Vercel settings: no install or build step, output `public`, cache and security headers |

## Build and preview

Requires Python 3 (standard library only).

```bash
python3 build.py                 # rebuild public/ after editing src/
python3 -m http.server -d public 8080   # open http://localhost:8080
python3 build.py --preview       # also writes dist/amro-website-preview.html (one self-contained file)
```

Commit `public/` together with your `src/` changes: Vercel deploys `public/` without running a build.

## Vercel

- Framework preset: Other
- Root directory: `./`
- Install command: none
- Build command: none
- Output directory: `public`
- Environment variables: none
- Routing: single page, no rewrites needed

## Browser support

The 3D hero needs WebGL2 (current Chrome, Edge, Firefox, Safari 15+). Without it, a still poster is shown and the rest of the page works normally.
