# SciFiArpg
loose idea for a quick arpg

## Serving the game from another address
The default build is for GitHub Pages (`/SciFiArpg/`). For any other place, give the path it will be served from, with a slash at both ends:

```
npm ci
GAME_BASE=/gry/zgloszenie/ npm run build
```

Copy the contents of `dist/` to that path. The manifest and the service worker follow `GAME_BASE`, so the game can be installed from there and works offline.
Serve it over HTTPS and do not let `sw.js` and `index.html` be cached for long, or players stay on the old version. Progress is kept in the browser per
address: a case begun on one address is not seen on another.
