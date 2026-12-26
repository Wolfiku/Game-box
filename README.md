# 🎮 Game-Box

> **Early Dev** · Powered by Limbo

A playful, installable **Progressive Web App (PWA)** game console — with one account per player, cloud saves and leaderboards. Games keep working offline.

---

## ✨ Features

- **PWA installable** — works on Android, iOS, and Desktop  
- **Website** — trailer on the first visit, then the install page. “Im Browser spielen” starts without installing  
- **Accounts** — register once, every save is stored on the server and follows you to each device  
- **Recovery code** — shown once after sign-up, sets a new password without e-mail. Settings → Account creates a new one  
- **Leaderboards** — on the start page, in the game card and inside AstroMiner and Lonely Tower  
- **3-second loading screen** — animated progress bar  
- **Menu** — four dots, top right and inside every game: switch game, volume, brightness, statistics, settings, close. Works with touch, keyboard, gamepad and TV remote  
- **Statistics** — play time, values from every save and all leaderboards  
- **Black console look** with an accent colour per game, last played game and best scores on the start page  
- **Game grid homescreen** — auto-loaded from `games/gamelist.json`  
- **Settings app** — account, saves, sound and display, online mode, privacy  
- **Playtest** — on the countdown before the release a "Playtest" button (bottom right) opens games and sign-up with a code, until the app is closed. Settings → Über → Playtest starts games marked `soon` with the code of the week; it is asked for on every start. Codes live in `playtest.json`, stored only as SHA-256 of `salt + code`  
- **Offline support** — via Service Worker caching  

---

## 📁 File Structure

```
Game-box/
├── index.html          — Main app shell (all screens)
├── style.css           — All styles + theme variables
├── core.js             — Account, sync, leaderboards
├── ui.js               — Sign-in, menu, settings
├── stats.js            — Statistics page
├── app.js              — Boot logic, start page, running games
├── nav.js              — Keyboard, gamepad and TV remote
├── trailer.js, .css    — Two trailers: "box" (all games, plays once on the website) and "ui" (the start page assembles itself)
├── rechtliches.html   — Imprint and privacy policy (also shown in the settings)
├── sw.js               — Service Worker (offline cache)
├── manifest.json       — PWA manifest
├── vendor/three/       — Three.js r180, local copy for 3D games (cached on install)
├── server/             — Backend (Rust + SQLite)
├── icons/
│   ├── icon-192.png    — PWA icon (required)
│   └── icon-512.png    — PWA icon large (required)
└── games/
    ├── gamelist.json   — Game registry
    └── demo/
        ├── index.html  — Demo game
        └── icon.svg    — Demo game icon
```

---

## 🎮 Adding Games

Edit `games/gamelist.json`:

```json
{
  "games": [
    {
      "index": 0,
      "name":  "My Game",
      "icon":  "games/my-game/icon.svg",
      "path":  "games/my-game/index.html"
    }
  ]
}
```

Optional: `"scene": "games/my-game/index.html?szene="` shows a live scene instead of the screenshot on the start page (`start`) and in the fullscreen card (`voll`). The page posts `{ gamebox: 'szene-da' }` once it is ready; until then the screenshot stays visible. See Tag & Tal.
Optional: `"soon": true` shows the game greyed out at the bottom with "Releasing soon". It cannot be started.
Optional: `"hidden": true` keeps the game in the repo but removes it from the whole app (start page, all games, menu, stats, leaderboards, settings). Saves are kept. Remove the line to bring the game back.
Optional: `"menuLook": "tal"` gives the menu button inside a game its own place and design (`.game-menu-btn[data-look]` in `style.css`).

> **Important:** All paths in `gamelist.json` are relative to the **Game-Box root**, not the game folder. Inside your game's own HTML files, paths like `/images/x.png` are still resolved from the game file's own location inside its iframe — they work normally.

---

## 🗄️ Backend

Rust (axum) with SQLite, one binary and one database file. Start it locally:

```
cd server
cargo run --release
```

It listens on `http://127.0.0.1:8787`. The Game-Box uses that address on localhost and `https://backend-5.scoodol.app` everywhere else (see `core.js`).

| Variable | Default | |
|---|---|---|
| `GAMEBOX_DB` | `server/data/gamebox.db` | Database file. Back this one up. |
| `GAMEBOX_ADDR` | `127.0.0.1:8787` | Address and port |
| `GAMEBOX_TRUST_PROXY` | off | Set to `1` behind a reverse proxy, so the login limit sees real client addresses |

Admin commands:

```
gamebox-server passwort <name>                   set a new password (also voids the recovery code)
gamebox-server sperren <name> [hours] [reason]   ban
gamebox-server entsperren <name>                 unban
```

Scores are read from the uploaded saves, so a leaderboard never needs its own upload. A manipulated save can still fake a score. Easy Chess is different: the server replays every game and checks each move (`server/src/rules.rs`). Monolith works the same way: online matches are played on the server over a WebSocket (`/api/monolith/ws`), and games against the AI are replayed there before they give points (`server/src/monolith.rs`). Nothing in the uploaded Monolith save counts for a leaderboard.

## 🔄 Updates

No version numbers. On every start the service worker compares all files listed in `FILES` (`sw.js`) with the server. If anything changed it builds a complete new copy, switches to it in one step and reloads during the intro. An aborted download leaves the old copy untouched. If the app fails to start, the script at the top of `index.html` clears the stored files once and loads everything fresh; saves are never touched. Add new files of the shell to `FILES` so they work offline.

3D games import Three.js from `vendor/three/three.module.min.js` (relative path, no CDN). Both files are in `FILES`, so they are stored when the Game-Box is installed.

**Deploy the server before pushing the website.** The old backend does not understand the new client.

---

## 🚀 Deploy to GitHub Pages

1. Push all files to `main` branch of `Wolfiku/Game-box`  
2. Go to **Settings → Pages → Source: Deploy from branch → main / root**  
3. Done — available at `https://wolfiku.github.io/Game-box/`

> The `start_url` and Service Worker cache paths are already set to `/Game-box/`.

---

## 🖼️ Icons

Generate icons at [favicon.io](https://favicon.io/favicon-generator/) and save as:  
- `icons/icon-192.png` (192×192)  
- `icons/icon-512.png` (512×512)

---

## 📖 Credits

See [CREDITS.md](CREDITS.md). 

Made by @wolfiku
