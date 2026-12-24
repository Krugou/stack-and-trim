# Agent instructions

Stack & Trim is a Vite + TypeScript + Canvas 2D game, deployed to GitHub Pages at
https://krugou.github.io/stack-and-trim/

## Workflow rules

- **Always push all completed changes directly to the `main` branch.** Do not leave finished work
  on other branches or uncommitted.
- **Changes must build cleanly.** Before every push, run `npm test` and `npm run build`; both must
  pass without errors.
- **Every push to `main` deploys automatically to GitHub Pages** through
  `.github/workflows/deploy.yml`. After pushing, confirm the run succeeded
  (`gh run watch --exit-status`). If it failed, fix it and push again.
- Never edit or commit `dist/`; the workflow builds it.
- Keep `base: './'` in `vite.config.ts`, so assets load under the Pages sub-path.

## Code map

- `src/game.ts`: rules, slicing and falling pieces. No DOM, so it can be tested.
- `src/render.ts`: isometric projection, camera and drawing.
- `src/color.ts`: OKLab palette that shifts with height.
- `src/audio.ts`: Web Audio synth.
- `src/i18n.ts`: English and Finnish text. Add every user-facing string in both languages.
- `src/main.ts`: input, HUD and the frame loop.
- `tests/`: run with Node's built-in test runner (Node 24 or later).
