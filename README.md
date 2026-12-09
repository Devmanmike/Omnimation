# omnimation

A browsable, GitHub-Pages-ready library for 3D animation files. Pick a `.glb`, play its clips, scrub the timeline, orbit the rig, and copy ready-to-run three.js code.

![library](https://img.shields.io/badge/clips-30-c6f45a) ![files](https://img.shields.io/badge/files-7-c6f45a) ![format](https://img.shields.io/badge/format-glTF%202.0-c6f45a)

## What it does

- **File library sidebar** — seven glTF files, 30 named clips, grouped and filterable.
- **Live 3D viewport** — three.js scene with orbit controls, studio lighting, shadow-catching floor.
- **Clip transport** — play/pause, previous/next clip, scrub with keyframe ticks, timecode, 0.5×/1×/2× speed, loop toggle.
- **Inspector** — real duration, track count and keyframe count read from the loaded file, plus a copyable embed snippet and CDN links.
- **Deep links** — `#/robot-expressive/Dance` opens straight to a clip.
- **Keyboard** — `space` play/pause, `←` `→` step clips, `/` focus the filter.

## Run locally

Any static server works:

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

No build step, no bundler. three.js and the model files load from CDNs at runtime.

## Deploy on GitHub Pages

1. Push this repository to GitHub (default branch `main`).
2. Go to **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. The included workflow at `.github/workflows/pages.yml` publishes the site on every push to `main`.

The site is plain static files, so the legacy "Deploy from a branch: `main` / `/ (root)`" option works too.

## Project structure

```
index.html          markup, import map, fonts
styles.css          design tokens and layout
app.js              library data, three.js scene, UI wiring
.github/workflows/  GitHub Pages deploy workflow
```

## Adding animation files

1. Drop the `.glb` next to the site (or host it anywhere with CORS).
2. Add an entry to `PACKS` in `app.js`:

```js
{
  id: 'my-model',
  name: 'MyModel',
  file: 'MyModel.glb',
  path: 'models/MyModel.glb',
  size: '1.2 MB', kb: 1200, meshes: 1, skins: 1, nodes: 60,
  note: 'Short description.',
  clips: [['Idle', 2.0], ['Walk', 1.1]],
}
```

3. If the model needs a nudge, add an entry to `TWEAKS` (rotation, height, camera distance).

`CDN` at the top of `app.js` is the base URL for asset paths — point it at your own bucket or repository.

## Assets and licensing

The seven sample files are not bundled here. They are loaded from the [three.js examples repository](https://github.com/mrdoob/three.js/tree/dev/examples/models/gltf) via jsDelivr so the library works without a build step. Check each asset's original license before commercial use — the code in this repository is your own to license as you like.
