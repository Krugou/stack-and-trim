# Stack & Trim

A minimalist isometric timing game. **[Play it](https://krugou.github.io/stack-and-trim/)**

A block slides over the tower. Click, tap or press Space to drop it. Whatever hangs over the edge is
cut off, and the next block is that much smaller. Line it up closely and it snaps into place with no
trim; consecutive perfect drops climb a chord scale. Miss the tower and the game is over.

`M` toggles sound. The game is in English and Finnish: it follows the browser language, and the FI/EN
button switches it. Your best height is stored in the browser.

## Development

Needs Node 24 or later.

```sh
npm install
npm run dev
npm test
npm run build
```

Pushing to `main` deploys to GitHub Pages.
