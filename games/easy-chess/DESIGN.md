# Easy Chess — Game Design & Backend API Contract

## 1. Overview
**Easy Chess** is a clean, phone-first chess game for GameBox (`games/easy-chess/index.html`), inspired by Chess.com's high-contrast, approachable UI. Players can play against a 4-level local AI Bot or challenge other GameBox accounts online in Ranked or Unranked PvP.

- **Directory**: `games/easy-chess/`
- **Entry Point**: `games/easy-chess/index.html`
- **Icon**: `games/easy-chess/icon.svg`
- **Gamelist Entry** (`games/gamelist.json`):
  - `name`: `"Easy Chess"`
  - `icon`: `"games/easy-chess/icon.svg"`
  - `path`: `"games/easy-chess/index.html"`
  - `accent`: `"#81b64c"`

---

## 2. Crown & Rank System (Replacing Elo)

Easy Chess replaces Elo ratings with **Crowns** (`i32`) and a 7-tier **Rank Ladder**.

### 2.1 Rules & Floor
- **Starting Crowns**: `0` (Newbie)
- **Minimum Crowns Floor**: **`-10`** — a player's crowns can **never** drop below `-10`. All loss deductions are clamped via `max(crowns + delta, -10)`.
- **Maximum Crowns**: Unbounded.

### 2.2 Rank Ladder (with `+` and `++` Sub-Ranks)
Every tier has three sub-ranks: base, `+`, and `++`. The duplicate "Pro" at 100 from the rough draft is resolved cleanly as **Elite**.

| Tier Index | Tier Name | Crown Range | Base | `+` | `++` |
|---:|---|---|---|---|---|
| 0 | **Newbie** | `-10` – `9` | `-10` – `2` | `3` – `5` | `6` – `9` |
| 1 | **Player** | `10` – `24` | `10` – `14` | `15` – `19` | `20` – `24` |
| 2 | **Pro** | `25` – `49` | `25` – `32` | `33` – `40` | `41` – `49` |
| 3 | **Advanced** | `50` – `99` | `50` – `66` | `67` – `82` | `83` – `99` |
| 4 | **Elite** | `100` – `149` | `100` – `116` | `117` – `132` | `133` – `149` |
| 5 | **Master** | `150` – `249` | `150` – `182` | `183` – `215` | `216` – `249` |
| 6 | **Grandmaster** | `250+` | `250` – `299` | `300` – `349` | `350+` |

Formatted label examples: `Newbie`, `Newbie+`, `Player++`, `Pro+`, `Elite`, `Master++`, `Grandmaster+`.

### 2.3 Online PvP Crown Stakes System
In **Ranked** Online PvP, crown stakes are determined by the **loser's rank tier** (`tier_stake`), which keeps matches zero-sum (aside from the `-10` floor), prevents high-rank players from farming Newbies, and rewards upsets:

| Loser's Rank Tier | Winner Gains | Loser Loses |
|---|---|---|
| Newbie (0) | `+1` | `-1` |
| Player (1) | `+1` | `-1` |
| Pro (2) | `+2` | `-2` |
| Advanced (3) | `+3` | `-3` |
| Elite (4) | `+4` | `-4` |
| Master (5) | `+5` | `-5` |
| Grandmaster (6) | `+6` | `-6` |

- **Example 1**: You beat a **Player** → you gain **`+1`**, they lose **`-1`**.
- **Example 2**: You beat a **Master** → you gain **`+5`**, they lose **`-5`**.
- **Example 3**: You are a **Player** and lose to a **Master** → you lose **`-1`**, Master gains **`+1`**.
- **Draws**: Both players receive **`0`** crowns.
- **Floor Handling**: `new_crowns = max(old_crowns + delta, -10)`.
- **Unranked PvP**: `0` crown change for both players regardless of outcome.

### 2.4 Bot Games (Ranked vs Auto-Unranked)
- **4 Bot Difficulties**:
  1. **Easy**: Shallow search / occasional suboptimal moves (beginner-friendly).
  2. **Medium**: 2-ply search with basic material & capture evaluation.
  3. **Hard**: 3-ply alpha-beta search with piece-square tables & move ordering.
  4. **Master**: 4-ply alpha-beta search with quiescence on captures & opening variety.
- **100-Crown Cutoff**:
  - **Below `100` crowns** (`crowns < 100`): Bot games affect crowns:
    - **Win**: **`+1`** crown
    - **Loss**: **`-1`** crown (clamped at `-10`)
    - **Draw**: **`0`** crowns
  - **At or above `100` crowns** (`crowns >= 100`, Elite+): Bot games are **automatically UNRANKED** (`0` crown change for win/loss/draw). The UI displays an `"Unranked (100+ Crowns)"` badge on the Bot mode card.

---

## 3. Start Menu, Visual Design & Tablet-First Controls

### 3.1 Visual Identity
- **Palette (Chess.com-inspired)**:
  - App background: `#262421` (deep charcoal) with subtle, low-opacity chessboard pattern (`#2d2a26` / `#22201d`).
  - Surface cards: `#312e2b` with subtle `1px solid rgba(255,255,255,0.08)` border.
  - Primary CTA (Play / Confirm): `#81b64c` (hover/active `#95c85f`, bottom bevel `#5d8a32`).
  - Secondary CTA: `#45423e`.
  - Board squares: Light `#eeeed2`, Dark `#769656`, Last-move highlight `rgba(246, 246, 105, 0.45)`, Selected square `rgba(246, 246, 105, 0.65)`, Check king highlight radial red `#e04848`.
- **Icon (`games/easy-chess/icon.svg`)**: Classic crisp white/green chess knight emblem on a 2×2 rounded chessboard tile.
- **Pieces**: Clean, high-contrast vector SVG Staunton chess pieces (crisp outlines so white & black pieces are unmistakable on both light and dark squares).

### 3.2 Layout (phone first)
- **Menu**: name, record, crowns and progress to the next rank; a "Weiterspielen" bar when a bot or online game is still running; tabs "Gegen Bot" / "Online" on phones, both columns side by side from 760px.
- **Game, portrait**: the board uses the full width, player bars above and below, moves in one line, buttons at the bottom within thumb reach. The bottom left corner stays free for the menu button of the Game Box.
- **Game, landscape** (aspect ratio from 6/5): the board uses the full height, everything else sits to its left.
- Dialogs come from the bottom on phones and are centred on larger screens. Leaderboards are plain lists with white lines. No emojis, no glow.

### 3.3 Controls
- **Tap**: select a piece, tap a target. Tapping the piece again deselects it.
- **Drag**: on touch screens the piece floats above the finger.
- **Keyboard / remote**: arrow keys move a cursor on the board, Enter selects and moves.
- Promotion opens a picker; closing it takes the move back.
- The bot runs in a worker (`chess-engine.js` doubles as the worker script), limited to 3.5 s per move.
- `easychess_v1` (synced save) holds the running bot game, an unreported result and the last known profile. `easychess_prefs` stays on the device.

## 4. Backend API (`server/src/chess.rs`, `server/src/rules.rs`)

All routes need `Authorization: Bearer <token>` and answer errors as `{ "error": "..." }`. The server knows the rules of chess: clients only send the move they want to make, never a position or a result. Schema: `server/src/db.rs`.

| Route | Body | Answer |
|---|---|---|
| `GET /api/chess/profile` | | `{ profile, active }`, `active` = running online game or null |
| `POST /api/chess/bot-start` | `{ white }` | registers a bot game, each one counts once |
| `POST /api/chess/bot-result` | `{ moves: ["e2e4", ...], resigned }` | `{ crown_delta, ranked_applied, profile }`, the server replays the game |
| `POST /api/chess/queue/join` | `{ mode }` | `{ status: "waiting" }` or `{ status: "matched", room }`. Repeat every 1.5 s, the place expires after 12 s |
| `POST /api/chess/queue/leave` | `{}` | leaves the queue and closes own empty rooms |
| `POST /api/chess/rooms/create` | `{ mode, color }` | `{ room }` |
| `POST /api/chess/rooms/join` | `{ code }` | `{ room }` |
| `GET /api/chess/rooms/{id}?since=rev&away=0` | | `{ room, away }`. Long poll: answers when `rev` or `away` differ from the query, after 25 s at the latest |
| `POST /api/chess/rooms/{id}/move` | `{ uci, expected_move_count }` | `{ room }`. Sending the same move twice is fine |
| `POST /api/chess/rooms/{id}/resign` | `{}` | `{ room }` |
| `POST /api/chess/rooms/{id}/draw` | `{ action: "offer" \| "accept" \| "decline" }` | `{ room }` |
| `GET /api/leaderboards/easy-chess` | | same shape as the boards of the other games |

- **Clock**: 10 minutes per player plus 5 seconds per move. `white_ms` / `black_ms` are the remaining times at the moment of the answer.
- **Away**: whoever does not poll for 60 s loses (`abandoned`), after 15 s the opponent sees a note.
- A game that ends before both sides have moved is `aborted` and counts for nobody.
- Only one online game per account. Finished rooms are deleted after 7 days.
