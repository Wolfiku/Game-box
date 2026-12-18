//! MONOLITH: Regeln, Profile, Bestenlisten und Live-Partien.
//! Der Server entscheidet alles: Züge, Uhr, Aufgabe, Punkte. Der Client schickt nur Wünsche.
//! Jede Live-Partie steht nach jedem Zug in der Datenbank und übersteht so einen Neustart.

use crate::db::{BoardView, Entry};
use rand::{seq::SliceRandom, Rng};
use rusqlite::{params, Connection, OptionalExtension, Result, TransactionBehavior};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet};
use tokio::sync::mpsc;

const SIZE: i8 = 6;
const CELLS: usize = 36;
const PLIES: usize = CELLS - 4;
const CHARGES: u8 = 3;
const SURGE: usize = 2;

const TURN_MS: i64 = 20_000;
const GRACE_MS: i64 = 30_000; // so lange darf man weg sein, z. B. beim App-Wechsel auf dem Handy
const MAX_TIMEOUTS: u8 = 3; // so oft hintereinander zieht der Server für einen, dann ist die Partie verloren
const MIN_PLIES: usize = 8; // vorher abgebrochene Partien zählen nicht, sonst lassen sich Punkte verschenken
const ROOM_MS: i64 = 15 * 60_000;
const KEEP_MS: i64 = 10 * 60_000; // so lange bleibt eine beendete Partie für Ergebnis und Revanche stehen
const AI_LIMIT: i64 = 5500; // ab diesem Punktestand gibt es nur noch online Punkte

const NAMES: [&str; 2] = ["BLACK", "WHITE"];
const TIERS: [(&str, i64); 8] =
    [("INITIATE", 0), ("SHARD", 250), ("PILLAR", 750), ("PRISM", 1500), ("OBELISK", 3000), ("CIPHER", 5500), ("SOVEREIGN", 9000), ("MONOLITH", 15000)];

// ── Regeln ──────────────────────────────────────────────────────────────────
// Feld: 0 leer, 1/2 Stein, 3/4 Monolith (jeweils Schwarz/Weiß). Spieler: 0 Schwarz, 1 Weiß.

type Move = (u8, u8); // Feld, 1 = Monolith

#[derive(Clone)]
pub struct Board {
    cells: [u8; CELLS],
    turn: usize,
    ply: usize,
    charges: [u8; 2],
    surges: [i64; 2],
    max_flip: [i64; 2],
    last: Value,
}

impl Board {
    pub fn new() -> Self {
        let mut cells = [0; CELLS];
        (cells[14], cells[15], cells[20], cells[21]) = (2, 1, 1, 2);
        Self { cells, turn: 0, ply: 0, charges: [CHARGES; 2], surges: [0; 2], max_flip: [0; 2], last: Value::Null }
    }

    fn flips(&self, cell: usize, mono: bool) -> Vec<usize> {
        let (own, foe) = (self.turn as u8 + 1, 2 - self.turn as u8);
        let (r, c) = (cell as i8 / SIZE, cell as i8 % SIZE);
        let mut out = Vec::new();
        for (dr, dc) in [(-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (-1, 1), (1, -1), (1, 1)].into_iter().take(if mono { 8 } else { 4 }) {
            let (mut y, mut x, start) = (r + dr, c + dc, out.len());
            let closed = loop {
                if !(0..SIZE).contains(&y) || !(0..SIZE).contains(&x) {
                    break false;
                }
                let at = (y * SIZE + x) as usize;
                match self.cells[at] {
                    v if v == foe => out.push(at),
                    v => break v == own || v == own + 2,
                }
                (y, x) = (y + dr, x + dc);
            };
            if !closed {
                out.truncate(start);
            }
        }
        out
    }

    pub fn play(&mut self, (cell, mono): Move, auto: bool) -> std::result::Result<(), &'static str> {
        let (at, mono, me) = (cell as usize, mono == 1, self.turn);
        if self.cells.get(at) != Some(&0) {
            return Err("Das Feld ist nicht frei.");
        }
        if mono && self.charges[me] == 0 {
            return Err("Du hast keine Monolithen mehr.");
        }
        let flipped = self.flips(at, mono);
        self.cells[at] = me as u8 + if mono { 3 } else { 1 };
        self.charges[me] -= u8::from(mono);
        for &i in &flipped {
            self.cells[i] = me as u8 + 1;
        }
        self.surges[me] += i64::from(flipped.len() >= SURGE);
        self.max_flip[me] = self.max_flip[me].max(flipped.len() as i64);
        self.last = json!({ "player": NAMES[me], "cell": cell, "mono": mono, "flipped": flipped, "auto": auto });
        self.turn = 1 - me;
        self.ply += 1;
        Ok(())
    }

    /// Ein abgelaufener Zug soll nie ein guter sein: freies Feld mit den wenigsten gedrehten Steinen.
    fn idle_move(&self) -> Move {
        let mut free: Vec<u8> = (0..CELLS as u8).filter(|&i| self.cells[i as usize] == 0).collect();
        free.shuffle(&mut rand::thread_rng());
        (free.into_iter().min_by_key(|&i| self.flips(i as usize, false).len()).unwrap_or(0), 0)
    }

    fn done(&self) -> bool {
        self.ply >= PLIES
    }
    fn monoliths(&self, p: usize) -> i64 {
        self.cells.iter().filter(|&&v| v == p as u8 + 3).count() as i64
    }
    fn territory(&self, p: usize) -> i64 {
        self.cells.iter().filter(|&&v| v == p as u8 + 1).count() as i64 + 2 * self.monoliths(p)
    }
    /// Mehr Gebiet gewinnt, bei Gleichstand mehr Monolithen. None = unentschieden.
    fn winner(&self) -> Option<usize> {
        let of = |p| (self.territory(p), self.monoliths(p));
        match of(0).cmp(&of(1)) {
            std::cmp::Ordering::Greater => Some(0),
            std::cmp::Ordering::Less => Some(1),
            std::cmp::Ordering::Equal => None,
        }
    }
}

fn replay(moves: &[Move]) -> Option<Board> {
    let mut b = Board::new();
    moves.iter().all(|&m| b.play(m, false).is_ok()).then_some(b)
}

// ── Punkte ──────────────────────────────────────────────────────────────────

#[derive(Clone, Copy, PartialEq, Debug)]
enum Outcome {
    Win,
    Draw,
    Loss,
}
impl Outcome {
    fn of(winner: Option<usize>, me: usize) -> Self {
        match winner {
            None => Self::Draw,
            Some(w) if w == me => Self::Win,
            _ => Self::Loss,
        }
    }
    fn name(self) -> &'static str {
        match self {
            Self::Win => "WIN",
            Self::Draw => "DRAW",
            Self::Loss => "LOSS",
        }
    }
}

#[derive(Clone, Default, Serialize)]
struct Points {
    base: i64,
    territory: i64,
    surge: i64,
    mode: i64,
    total: i64,
}
fn points(b: &Board, me: usize, out: Outcome, mode: i64) -> Points {
    let base = match out {
        Outcome::Win => 100,
        Outcome::Draw => 60,
        Outcome::Loss => 30,
    };
    let (territory, surge) = (2 * b.territory(me), (10 * b.surges[me]).min(80) + (5 * b.max_flip[me]).min(40));
    Points { base, territory, surge, mode, total: base + territory + surge + mode }
}

// ── Profile und Bestenlisten ────────────────────────────────────────────────

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Profile {
    id: i64,
    name: String,
    avatar: i64,
    total_score: i64,
    rank_tier: usize,
    rank_name: &'static str,
    rank_score: i64,
    next_rank_score: Option<i64>,
    wins: i64,
    draws: i64,
    losses: i64,
    matches_played: i64,
    online_wins: i64,
    #[serde(skip)]
    hidden: bool,
}

pub fn profile(c: &Connection, account: i64) -> Result<Profile> {
    c.prepare_cached(
        "SELECT a.name, a.avatar, a.hidden, coalesce(p.total_score, 0), coalesce(p.wins, 0), coalesce(p.draws, 0), coalesce(p.losses, 0),
                coalesce(p.matches_played, 0), coalesce(p.online_wins, 0)
         FROM accounts a LEFT JOIN monolith_profiles p ON p.account_id = a.id WHERE a.id = ?1",
    )?
    .query_row([account], |r| {
        let score: i64 = r.get(3)?;
        let tier = TIERS.iter().rposition(|t| score >= t.1).unwrap_or(0);
        Ok(Profile {
            id: account,
            name: r.get(0)?,
            avatar: r.get(1)?,
            hidden: r.get(2)?,
            total_score: score,
            rank_tier: tier + 1,
            rank_name: TIERS[tier].0,
            rank_score: TIERS[tier].1,
            next_rank_score: TIERS.get(tier + 1).map(|t| t.1),
            wins: r.get(4)?,
            draws: r.get(5)?,
            losses: r.get(6)?,
            matches_played: r.get(7)?,
            online_wins: r.get(8)?,
        })
    })
}

fn record(c: &Connection, account: i64, out: Outcome, score: i64, online: bool, now: i64) -> Result<usize> {
    let is = |o| i64::from(out == o);
    c.prepare_cached(
        "INSERT INTO monolith_profiles(account_id, total_score, wins, draws, losses, matches_played, online_wins, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, 1, ?6, ?7)
         ON CONFLICT(account_id) DO UPDATE SET total_score = total_score + excluded.total_score, wins = wins + excluded.wins,
           draws = draws + excluded.draws, losses = losses + excluded.losses, matches_played = matches_played + 1,
           online_wins = online_wins + excluded.online_wins, updated_at = excluded.updated_at",
    )?
    .execute(params![account, score, is(Outcome::Win), is(Outcome::Draw), is(Outcome::Loss), if online { is(Outcome::Win) } else { 0 }, now])
}

pub fn leaderboards(c: &Connection, account: i64, limit: i64, excluded: &[String]) -> Result<Vec<BoardView>> {
    let excluded_json = serde_json::to_string(excluded).unwrap_or_else(|_| "[]".into());
    let board = |id, title, unit, column: &str| -> Result<BoardView> {
        // Rang über alle sichtbaren Spieler, zurück kommen die Ersten und man selbst
        let mut entries: Vec<Entry> = Vec::new();
        let (mut me, mut total) = (None, 0);
        let mut stmt = c.prepare_cached(&format!(
            "SELECT * FROM (
               SELECT row_number() OVER (ORDER BY p.{column} DESC, p.updated_at, a.id) AS rank, count(*) OVER () AS total, a.id, a.name, a.avatar, p.{column}
               FROM monolith_profiles p JOIN accounts a ON a.id = p.account_id
               WHERE p.{column} > 0 AND a.hidden = 0 AND coalesce(a.banned_until, 0) < unixepoch() * 1000
                 AND a.name_key NOT IN (SELECT value FROM json_each(?3))
             ) WHERE rank <= ?1 OR id = ?2 ORDER BY rank"
        ))?;
        let mut rows = stmt.query(params![limit, account, excluded_json])?;
        while let Some(r) = rows.next()? {
            let entry = || -> Result<Entry> { Ok(Entry { rank: r.get(0)?, name: r.get(3)?, avatar: r.get(4)?, score: r.get::<_, i64>(5)? as f64, me: r.get::<_, i64>(2)? == account }) };
            total = r.get(1)?;
            if entry()?.me {
                me = Some(entry()?);
            }
            if entry()?.rank <= limit {
                entries.push(entry()?);
            }
        }
        Ok(BoardView { id, title, unit, total, entries, me })
    };
    Ok(vec![board("monolith.score", "Punkte", "Punkte aus allen Partien", "total_score")?, board("monolith.wins", "1v1-Siege", "Online gewonnene Partien", "online_wins")?])
}

// ── Partien gegen die KI ────────────────────────────────────────────────────

#[derive(Deserialize)]
pub struct AiMatch {
    id: String,
    level: String,
    white: bool,
    moves: Vec<Move>,
}

/// Spielt jede Partie nach und rechnet die Punkte selbst aus. Nur vollständige, regelgerechte Partien zählen.
pub fn sync_ai(c: &mut Connection, account: i64, matches: &[AiMatch], now: i64) -> Result<Value> {
    let tx = c.transaction_with_behavior(TransactionBehavior::Immediate)?;
    let mut results = serde_json::Map::new();
    for m in matches {
        if m.id.is_empty() || m.id.len() > 64 || m.moves.len() != PLIES {
            continue;
        }
        let Some(board) = replay(&m.moves) else { continue };
        let me = usize::from(m.white);
        let out = Outcome::of(board.winner(), me);
        let mode = match m.level.as_str() {
            "OBSIDIAN" if out != Outcome::Loss => 25,
            "PRISM" if out != Outcome::Loss => 10,
            _ => 0,
        };
        let p = if profile(&tx, account)?.total_score >= AI_LIMIT { Points::default() } else { points(&board, me, out, mode) };
        let fresh = tx.execute(
            "INSERT OR IGNORE INTO monolith_synced_matches(account_id, client_match_id, score_added, synced_at) VALUES (?1, ?2, ?3, ?4)",
            params![account, m.id, p.total, now],
        )?;
        if fresh == 1 {
            record(&tx, account, out, p.total, false, now)?;
            results.insert(m.id.clone(), json!(p));
        }
    }
    let player = profile(&tx, account)?;
    tx.commit()?;
    Ok(json!({ "results": results, "player": player }))
}

// ── Live-Partien ────────────────────────────────────────────────────────────

struct Match {
    id: String,
    ids: [i64; 2],
    players: [Profile; 2],
    board: Board,
    moves: Vec<Move>,
    ranked: bool,
    deadline: i64,
    gone: [Option<i64>; 2], // seit wann die Verbindung weg ist
    timeouts: [u8; 2],
    spectators: HashSet<i64>,
    rematch: [bool; 2],
    ended: Option<(i64, Value)>, // wann, und was beide gemeinsam erfahren
    results: [Value; 2],
}

impl Match {
    fn side(&self, account: i64) -> Option<usize> {
        self.ids.iter().position(|&i| i == account)
    }
    /// Zeiten gehen als Rest in Millisekunden raus: die Uhren der Geräte gehen falsch.
    fn state(&self, now: i64) -> Value {
        let b = &self.board;
        json!({
            "matchId": self.id, "board": b.cells.to_vec(), "turn": NAMES[b.turn], "ply": b.ply, "charges": b.charges,
            "surges": b.surges, "maxFlip": b.max_flip, "last": b.last, "leftMs": (self.deadline - now).max(0), "turnMs": TURN_MS,
            "spectators": self.spectators.len(),
        })
    }
    fn intro(&self, side: Option<usize>, now: i64) -> Value {
        json!({ "matchId": self.id, "you": side.map(|s| NAMES[s]), "ranked": self.ranked, "players": self.players, "state": self.state(now) })
    }
}

struct Room {
    host: i64,
    guest: Option<i64>,
    until: i64,
}

type Outbox = mpsc::Sender<String>;

/// Alles Laufende. Liegt hinter einem Mutex: ein Ereignis nach dem anderen, deshalb gibt es keine Wettläufe.
pub struct Hub {
    c: Connection,
    conns: HashMap<i64, (u64, Outbox)>,
    next: u64,
    queue: Vec<i64>,
    rooms: HashMap<String, Room>,
    matches: HashMap<String, Match>,
    playing: HashMap<i64, String>,
    watching: HashMap<i64, String>,
}

fn post(conns: &HashMap<i64, (u64, Outbox)>, to: i64, kind: &str, payload: Value) {
    if let Some((_, tx)) = conns.get(&to) {
        // Voll heißt: diese Leitung ist tot. Sie fliegt gleich raus, beim Wiederkommen gibt es den ganzen Stand
        let _ = tx.try_send(json!({ "type": kind, "payload": payload }).to_string());
    }
}
fn post_all(conns: &HashMap<i64, (u64, Outbox)>, m: &Match, kind: &str, payload: &Value) {
    for &id in m.ids.iter().chain(&m.spectators) {
        post(conns, id, kind, payload.clone());
    }
}

impl Hub {
    pub fn new(c: Connection, now: i64) -> Result<Self> {
        let mut hub =
            Self { c, conns: HashMap::new(), next: 0, queue: vec![], rooms: HashMap::new(), matches: HashMap::new(), playing: HashMap::new(), watching: HashMap::new() };
        hub.restore(now)?;
        Ok(hub)
    }

    /// Nach einem Neustart geht jede offene Partie dort weiter, wo sie war.
    fn restore(&mut self, now: i64) -> Result<()> {
        let open = self
            .c
            .prepare("SELECT id, black_id, white_id, ranked, moves FROM monolith_matches WHERE status = 'active'")?
            .query_map([], |r| Ok((r.get::<_, String>(0)?, [r.get::<_, Option<i64>>(1)?, r.get(2)?], r.get::<_, bool>(3)?, r.get::<_, String>(4)?)))?
            .collect::<Result<Vec<_>>>()?;
        for (id, ids, ranked, moves) in open {
            let moves: Vec<Move> = serde_json::from_str(&moves).unwrap_or_default();
            let found = match (ids, replay(&moves)) {
                ([Some(b), Some(w)], Some(board)) if !board.done() => profile(&self.c, b).and_then(|p| Ok(([b, w], [p, profile(&self.c, w)?], board))).optional()?,
                _ => None,
            };
            let Some((ids, players, board)) = found else {
                self.c.execute("UPDATE monolith_matches SET status = 'done', reason = 'ABORTED', updated_at = ?2 WHERE id = ?1", params![id, now])?;
                continue;
            };
            ids.iter().for_each(|&i| drop(self.playing.insert(i, id.clone())));
            let m = Match { gone: [Some(now); 2], ..Self::fresh(id.clone(), ids, players, ranked, now + GRACE_MS) };
            self.matches.insert(id, Match { board, moves, ..m });
        }
        Ok(())
    }

    fn fresh(id: String, ids: [i64; 2], players: [Profile; 2], ranked: bool, deadline: i64) -> Match {
        Match {
            id, ids, players, ranked, deadline,
            board: Board::new(), moves: vec![], gone: [None; 2], timeouts: [0; 2], spectators: HashSet::new(), rematch: [false; 2], ended: None, results: [Value::Null, Value::Null],
        }
    }

    // ── Verbindungen ──

    /// Ein Account hat immer genau eine Leitung. Ein zweites Fenster übernimmt.
    pub fn connect(&mut self, account: i64, now: i64) -> Result<(u64, mpsc::Receiver<String>)> {
        let me = profile(&self.c, account)?;
        let (tx, rx) = mpsc::channel(64);
        self.next += 1;
        post(&self.conns, account, "replaced", json!({}));
        self.conns.insert(account, (self.next, tx));
        post(&self.conns, account, "ready", json!({ "player": me, "online": self.conns.len() }));
        if let Some(m) = self.playing.get(&account).and_then(|id| self.matches.get_mut(id)) {
            let side = m.side(account).unwrap_or(0);
            m.gone[side] = None;
            post(&self.conns, account, "match.start", m.intro(Some(side), now));
            if m.ended.is_some() {
                post(&self.conns, account, "match.end", m.results[side].clone());
            } else {
                post(&self.conns, m.ids[1 - side], "match.opponent", json!({ "matchId": m.id, "leftMs": null }));
                if let Some(t) = m.gone[1 - side] {
                    post(&self.conns, account, "match.opponent", json!({ "matchId": m.id, "leftMs": (t + GRACE_MS - now).max(0) }));
                }
            }
        } else if let Some((code, room)) = self.rooms.iter().find(|(_, r)| r.host == account) {
            match room.guest {
                Some(guest) => {
                    self.rooms.remove(&code.clone());
                    self.start([account, guest], false, now)?;
                }
                None => post(&self.conns, account, "room.created", json!({ "code": code })),
            }
        }
        Ok((self.next, rx))
    }

    pub fn disconnect(&mut self, account: i64, conn: u64, now: i64) {
        if self.conns.get(&account).is_some_and(|c| c.0 != conn) {
            return; // ein neueres Fenster hat schon übernommen
        }
        self.conns.remove(&account);
        self.queue.retain(|&i| i != account);
        self.rooms.values_mut().filter(|r| r.guest == Some(account)).for_each(|r| r.guest = None);
        self.unwatch(account, now);
        let Some(m) = self.playing.get(&account).and_then(|id| self.matches.get_mut(id)) else { return };
        if m.ended.is_some() {
            self.leave(account);
            return;
        }
        let side = m.side(account).unwrap_or(0);
        m.gone[side] = Some(now);
        post_all(&self.conns, m, "match.opponent", &json!({ "matchId": m.id, "leftMs": GRACE_MS }));
    }

    pub fn kick_banned(&mut self, account: i64, reason: Option<&str>, now: i64) {
        if let Some((conn, _)) = self.conns.get(&account) {
            let conn = *conn;
            post(&self.conns, account, "denied", json!({ "error": "Dein Account ist gesperrt.", "ban": { "reason": reason } }));
            self.disconnect(account, conn, now);
        }
    }

    pub fn kick(&mut self, account: i64, reason: Option<&str>, now: i64) {
        if let Some((conn, _)) = self.conns.get(&account) {
            let conn = *conn;
            post(&self.conns, account, "kicked", json!({ "error": "Du wurdest gekickt.", "reason": reason }));
            self.disconnect(account, conn, now);
        }
    }

    // ── Nachrichten ──

    pub fn handle(&mut self, account: i64, text: &str, now: i64) {
        let Ok(msg) = serde_json::from_str::<Value>(text) else { return };
        let p = &msg["payload"];
        let word = |key: &str| p[key].as_str().unwrap_or("").to_string();
        let result = match msg["type"].as_str().unwrap_or("") {
            "ping" => {
                post(&self.conns, account, "pong", json!({ "online": self.conns.len(), "searching": self.queue.len() }));
                Ok(())
            }
            "queue.join" => self.join_queue(account, now),
            "queue.leave" => {
                self.queue.retain(|&i| i != account);
                post(&self.conns, account, "queue.left", json!({}));
                Ok(())
            }
            "room.create" => self.create_room(account, now),
            "room.join" => self.join_room(account, &word("code"), now),
            "room.leave" => {
                self.leave_rooms(account);
                Ok(())
            }
            "match.move" => self.make_move(account, &word("matchId"), p, now),
            "match.resign" => match self.matches.get(&word("matchId")).and_then(|m| m.side(account)) {
                Some(side) => self.finish(&word("matchId"), "RESIGN", Some(1 - side), now),
                None => Ok(()),
            },
            "match.sync" => {
                if let Some(m) = self.matches.get(&word("matchId")).filter(|m| m.side(account).is_some() || m.spectators.contains(&account)) {
                    post(&self.conns, account, "match.state", m.state(now));
                }
                Ok(())
            }
            "match.rematch" => self.rematch(account, &word("matchId"), now),
            "match.leave" => {
                self.leave(account);
                Ok(())
            }
            "live.list" => {
                // Wer sich in den Einstellungen unsichtbar macht, taucht auch hier nicht auf
                let live: Vec<Value> = self
                    .matches
                    .values()
                    .filter(|m| m.ranked && m.ended.is_none() && m.side(account).is_none() && !m.players.iter().any(|p| p.hidden))
                    .take(20)
                    .map(|m| json!({ "matchId": m.id, "players": m.players, "ply": m.board.ply, "spectators": m.spectators.len() }))
                    .collect();
                post(&self.conns, account, "live.list", json!({ "matches": live }));
                Ok(())
            }
            "spectate.join" => {
                self.watch(account, &word("matchId"), now);
                Ok(())
            }
            "spectate.leave" => {
                self.unwatch(account, now);
                Ok(())
            }
            _ => Ok(()),
        };
        if let Err(e) = result {
            eprintln!("Monolith: {e}");
            self.error(account, "Auf dem Server ist etwas schiefgelaufen.");
        }
    }

    fn error(&self, to: i64, text: &str) {
        post(&self.conns, to, "error", json!({ "message": text }));
    }

    /// Sitzt der Spieler schon an einem laufenden Brett? Dann bekommt er genau das wieder gezeigt.
    fn busy(&mut self, account: i64, now: i64) -> bool {
        if let Some(m) = self.playing.get(&account).and_then(|id| self.matches.get(id)).filter(|m| m.ended.is_none()) {
            post(&self.conns, account, "match.start", m.intro(m.side(account), now));
            return true;
        }
        self.leave(account);
        self.unwatch(account, now);
        self.leave_rooms(account);
        self.queue.retain(|&i| i != account);
        false
    }

    // ── Gegner finden ──

    fn join_queue(&mut self, account: i64, now: i64) -> Result<()> {
        if self.busy(account, now) {
            return Ok(());
        }
        if self.queue.is_empty() {
            self.queue.push(account);
            post(&self.conns, account, "queue.joined", json!({}));
            return Ok(());
        }
        let other = self.queue.remove(0);
        self.start([other, account], true, now)
    }

    fn create_room(&mut self, account: i64, now: i64) -> Result<()> {
        if self.busy(account, now) {
            return Ok(());
        }
        const CHARS: &[u8] = b"ABCDEFGHJKMNPQRSTUVWXYZ23456789";
        let mut rng = rand::thread_rng();
        let code = loop {
            let code: String = (0..5).map(|_| CHARS[rng.gen_range(0..CHARS.len())] as char).collect();
            if !self.rooms.contains_key(&code) {
                break code;
            }
        };
        self.rooms.insert(code.clone(), Room { host: account, guest: None, until: now + ROOM_MS });
        post(&self.conns, account, "room.created", json!({ "code": code }));
        Ok(())
    }

    fn join_room(&mut self, account: i64, code: &str, now: i64) -> Result<()> {
        let code = code.trim().to_ascii_uppercase();
        let Some((host, guest)) = self.rooms.get(&code).map(|r| (r.host, r.guest)) else {
            self.error(account, "Diesen Code gibt es nicht. Vielleicht ist er abgelaufen.");
            return Ok(());
        };
        if host == account {
            self.error(account, "Das ist dein eigener Code. Schick ihn einem Freund.");
            return Ok(());
        }
        if guest.is_some_and(|g| g != account) {
            self.error(account, "Mit diesem Code spielt schon jemand.");
            return Ok(());
        }
        if self.busy(account, now) {
            return Ok(());
        }
        if self.conns.contains_key(&host) {
            self.rooms.remove(&code);
            return self.start([host, account], false, now);
        }
        // Der Gastgeber verschickt den Code wohl gerade in einer anderen App: es geht los, sobald er zurück ist
        if let Some(r) = self.rooms.get_mut(&code) {
            r.guest = Some(account);
        }
        post(&self.conns, account, "room.waiting", json!({ "code": code }));
        Ok(())
    }

    fn leave_rooms(&mut self, account: i64) {
        let conns = &self.conns;
        self.rooms.retain(|_, r| {
            if r.guest == Some(account) {
                r.guest = None;
            }
            if let (true, Some(guest)) = (r.host == account, r.guest) {
                post(conns, guest, "room.closed", json!({}));
            }
            r.host != account
        });
    }

    fn start(&mut self, mut ids: [i64; 2], ranked: bool, now: i64) -> Result<()> {
        if rand::thread_rng().gen() {
            ids.reverse();
        }
        self.start_as(ids, ranked, now)
    }
    fn start_as(&mut self, ids: [i64; 2], ranked: bool, now: i64) -> Result<()> {
        let players = [profile(&self.c, ids[0])?, profile(&self.c, ids[1])?];
        let id = format!("{:x}{:08x}", now, rand::thread_rng().gen::<u32>());
        self.c.execute(
            "INSERT INTO monolith_matches(id, black_id, white_id, ranked, started_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?5)",
            params![id, ids[0], ids[1], ranked, now],
        )?;
        // Etwas Luft für die Einblendung vor dem ersten Zug
        let m = Self::fresh(id.clone(), ids, players, ranked, now + TURN_MS + 3000);
        for (side, &account) in ids.iter().enumerate() {
            self.queue.retain(|&i| i != account);
            self.playing.insert(account, id.clone());
            post(&self.conns, account, "match.start", m.intro(Some(side), now));
        }
        self.matches.insert(id, m);
        Ok(())
    }

    // ── Am Brett ──

    fn make_move(&mut self, account: i64, id: &str, p: &Value, now: i64) -> Result<()> {
        let Some(m) = self.matches.get(id) else { return Ok(()) };
        let Some(side) = m.side(account) else { return Ok(()) };
        // Die Zugnummer verhindert, dass ein doppelter oder verspäteter Tipp beim nächsten Zug landet
        let fits = m.ended.is_none() && m.board.turn == side && p["ply"].as_u64() == Some(m.board.ply as u64);
        let mv = (p["cell"].as_u64().and_then(|c| u8::try_from(c).ok()).unwrap_or(u8::MAX), u8::from(p["mono"] == true));
        if fits {
            if let Err(text) = self.place(id, mv, false, now)? {
                self.error(account, text);
            } else {
                return Ok(());
            }
        }
        if let Some(m) = self.matches.get(id) {
            post(&self.conns, account, "match.state", m.state(now));
        }
        Ok(())
    }

    fn place(&mut self, id: &str, mv: Move, auto: bool, now: i64) -> Result<std::result::Result<(), &'static str>> {
        let Some(m) = self.matches.get_mut(id) else { return Ok(Ok(())) };
        let (side, mut board) = (m.board.turn, m.board.clone());
        if let Err(text) = board.play(mv, auto) {
            return Ok(Err(text));
        }
        let mut moves = m.moves.clone();
        moves.push(mv);
        // Erst speichern, dann gilt der Zug
        self.c.prepare_cached("UPDATE monolith_matches SET moves = ?2, updated_at = ?3 WHERE id = ?1")?.execute(params![id, json!(moves).to_string(), now])?;
        m.timeouts[side] = if auto { m.timeouts[side] + 1 } else { 0 };
        (m.board, m.moves, m.deadline) = (board, moves, now + TURN_MS);
        post_all(&self.conns, m, "match.state", &m.state(now));
        if m.board.done() {
            let winner = m.board.winner();
            self.finish(id, "FULL", winner, now)?;
        }
        Ok(Ok(()))
    }

    fn finish(&mut self, id: &str, reason: &str, winner: Option<usize>, now: i64) -> Result<()> {
        let Some(m) = self.matches.get_mut(id).filter(|m| m.ended.is_none()) else { return Ok(()) };
        let counted = m.ranked && reason != "ABORTED" && (reason == "FULL" || m.board.ply >= MIN_PLIES);
        let outs = [Outcome::of(winner, 0), Outcome::of(winner, 1)];
        let pts = [0, 1].map(|s| if !counted || (reason != "FULL" && outs[s] == Outcome::Loss) { Points::default() } else { points(&m.board, s, outs[s], 25) });
        let name = winner.map(|w| NAMES[w]);

        let tx = self.c.transaction_with_behavior(TransactionBehavior::Immediate)?;
        tx.execute(
            "UPDATE monolith_matches SET status = 'done', winner = ?2, reason = ?3, black_score = ?4, white_score = ?5, updated_at = ?6 WHERE id = ?1",
            params![id, name, reason, pts[0].total, pts[1].total, now],
        )?;
        let before = m.players.clone();
        for s in [0, 1] {
            // Ein mitten in der Partie gelöschter Account darf das Ergebnis des anderen nicht aufhalten
            if let Some(p) = profile(&tx, m.ids[s]).optional()? {
                if counted {
                    record(&tx, m.ids[s], outs[s], pts[s].total, true, now)?;
                }
                m.players[s] = if counted { profile(&tx, m.ids[s])? } else { p };
            }
        }
        tx.commit()?;

        let shared = json!({
            "matchId": id, "reason": reason, "winner": name, "counted": counted, "ranked": m.ranked,
            "territory": [m.board.territory(0), m.board.territory(1)], "monoliths": [m.board.monoliths(0), m.board.monoliths(1)],
        });
        for s in [0, 1] {
            let mut mine = shared.clone();
            mine["outcome"] = outs[s].name().into();
            mine["points"] = json!(pts[s]);
            mine["player"] = json!(m.players[s]);
            mine["tierBefore"] = before[s].rank_tier.into();
            post(&self.conns, m.ids[s], "match.end", mine.clone());
            m.results[s] = mine;
        }
        for &s in &m.spectators {
            post(&self.conns, s, "match.end", shared.clone());
        }
        m.ended = Some((now, shared));
        Ok(())
    }

    fn rematch(&mut self, account: i64, id: &str, now: i64) -> Result<()> {
        let Some(m) = self.matches.get_mut(id).filter(|m| m.ended.is_some()) else { return Ok(()) };
        let Some(side) = m.side(account) else { return Ok(()) };
        let there = self.conns.contains_key(&m.ids[1 - side]) && self.playing.get(&m.ids[1 - side]).is_some_and(|p| p == id);
        if !there || self.playing.get(&account).is_none_or(|p| p != id) {
            post(&self.conns, account, "match.rematch", json!({ "matchId": id, "status": "GONE" }));
            return Ok(());
        }
        m.rematch[side] = true;
        if m.rematch == [true; 2] {
            let (ids, ranked) = ([m.ids[1], m.ids[0]], m.ranked); // Farben getauscht
            return self.start_as(ids, ranked, now);
        }
        post(&self.conns, m.ids[side], "match.rematch", json!({ "matchId": id, "status": "ASKED" }));
        post(&self.conns, m.ids[1 - side], "match.rematch", json!({ "matchId": id, "status": "OFFERED" }));
        Ok(())
    }

    /// Vom Ergebnis zurück ins Menü. Aus einer laufenden Partie kommt man nur mit Aufgeben.
    fn leave(&mut self, account: i64) {
        let Some(m) = self.playing.get(&account).and_then(|id| self.matches.get(id)) else {
            self.playing.remove(&account);
            return;
        };
        if m.ended.is_none() {
            return;
        }
        let other = m.ids[1 - m.side(account).unwrap_or(0)];
        if self.playing.get(&other) == Some(&m.id) {
            post(&self.conns, other, "match.rematch", json!({ "matchId": m.id, "status": "GONE" }));
        }
        self.playing.remove(&account);
    }

    // ── Zuschauen ──

    fn watch(&mut self, account: i64, id: &str, now: i64) {
        if self.busy(account, now) {
            return;
        }
        match self.matches.get_mut(id).filter(|m| m.ranked && m.ended.is_none()) {
            Some(m) => {
                m.spectators.insert(account);
                self.watching.insert(account, id.into());
                post(&self.conns, account, "spectate.joined", m.intro(None, now));
                post_all(&self.conns, m, "match.spectators", &json!({ "matchId": id, "count": m.spectators.len() }));
            }
            None => self.error(account, "Diese Partie ist schon vorbei."),
        }
    }
    fn unwatch(&mut self, account: i64, _now: i64) {
        let Some(m) = self.watching.remove(&account).and_then(|id| self.matches.get_mut(&id)) else { return };
        m.spectators.remove(&account);
        post_all(&self.conns, m, "match.spectators", &json!({ "matchId": m.id, "count": m.spectators.len() }));
    }

    // ── Uhr ──

    pub fn tick(&mut self, now: i64) {
        let open: Vec<String> = self.matches.values().filter(|m| m.ended.is_none()).map(|m| m.id.clone()).collect();
        for id in open {
            let m = &self.matches[&id];
            let late = |s: usize| m.gone[s].is_some_and(|t| now - t >= GRACE_MS);
            let turn = m.board.turn;
            let result = if m.gone.iter().all(Option::is_some) {
                if late(0) && late(1) { self.finish(&id, "ABORTED", None, now) } else { Ok(()) }
            } else if late(0) || late(1) {
                self.finish(&id, "DISCONNECT", Some(usize::from(late(0))), now)
            } else if now < m.deadline {
                Ok(())
            } else if m.timeouts[turn] + 1 >= MAX_TIMEOUTS {
                self.finish(&id, "TIMEOUT", Some(1 - turn), now)
            } else {
                self.place(&id, m.board.idle_move(), true, now).map(|_| ())
            };
            if let Err(e) = result {
                eprintln!("Monolith: {e}");
            }
        }
        self.matches.retain(|_, m| m.ended.as_ref().is_none_or(|(at, _)| now - at < KEEP_MS));
        let matches = &self.matches;
        self.playing.retain(|_, id| matches.contains_key(id));
        self.watching.retain(|_, id| matches.contains_key(id));
        let expired: Vec<i64> = self.rooms.values().filter(|r| r.until < now).map(|r| r.host).collect();
        for host in expired {
            post(&self.conns, host, "room.closed", json!({}));
            self.leave_rooms(host);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db;

    type Rx = mpsc::Receiver<String>;

    fn hub() -> (Hub, i64, i64) {
        let c = Connection::open_in_memory().unwrap();
        c.pragma_update(None, "foreign_keys", "ON").unwrap();
        db::migrate(&c).unwrap();
        let id = |n| db::create_account(&c, n, "x", 3, 1).unwrap().unwrap().id;
        let (a, b) = (id("anna"), id("ben"));
        (Hub::new(c, 0).unwrap(), a, b)
    }
    fn drain(rx: &mut Rx) -> Vec<(String, Value)> {
        std::iter::from_fn(|| rx.try_recv().ok())
            .map(|t| serde_json::from_str::<Value>(&t).unwrap())
            .map(|v| (v["type"].as_str().unwrap().to_string(), v["payload"].clone()))
            .collect()
    }
    fn last(rx: &mut Rx, kind: &str) -> Value {
        drain(rx).into_iter().rev().find(|m| m.0 == kind).unwrap_or_else(|| panic!("{kind} fehlt")).1
    }
    fn say(h: &mut Hub, who: i64, kind: &str, payload: Value, now: i64) {
        h.handle(who, &json!({ "type": kind, "payload": payload }).to_string(), now);
    }
    /// Startet eine gewertete Partie. Zurück: Id und die Accounts als [Schwarz, Weiß].
    fn paired(h: &mut Hub, a: i64, b: i64) -> (String, [i64; 2]) {
        say(h, a, "queue.join", json!({}), 0);
        say(h, b, "queue.join", json!({}), 0);
        let m = h.matches.values().find(|m| m.ended.is_none()).unwrap();
        (m.id.clone(), m.ids)
    }
    fn play_on(h: &mut Hub, id: &str, ids: [i64; 2], count: usize, now: i64) {
        for _ in 0..count {
            let (ply, turn, cell) = { let b = &h.matches[id].board; (b.ply, b.turn, b.cells.iter().position(|&c| c == 0).unwrap()) };
            say(h, ids[turn], "match.move", json!({ "matchId": id, "ply": ply, "cell": cell }), now);
            assert_eq!(h.matches[id].board.ply, ply + 1);
        }
    }

    #[test]
    fn stones_flip_four_ways_and_monoliths_eight() {
        let mut b = Board::new();
        b.play((13, 0), false).unwrap(); // Schwarz nimmt 14 zwischen 13 und 15 ein
        assert_eq!((b.cells[14], b.territory(0), b.territory(1)), (1, 4, 1));
        assert!(b.play((13, 0), false).is_err());
        assert!(b.play((99, 0), false).is_err());

        // Diagonale 7-14-21: nur der Monolith dreht sie
        assert!(!b.flips(7, false).contains(&14));
        assert!(b.flips(7, true).contains(&14));
        b.play((7, 1), false).unwrap();
        assert_eq!((b.cells[7], b.cells[14], b.charges), (4, 2, [3, 2]));
        // Monolithen werden nie gedreht, auch nicht in die Zange genommen
        b.cells[6] = 1;
        assert!(!b.flips(8, false).contains(&7));
    }

    #[test]
    fn full_game_counts_points_once_for_both() {
        let (mut h, a, b) = hub();
        let (_, mut ra) = h.connect(a, 0).unwrap();
        let (_, mut rb) = h.connect(b, 0).unwrap();
        let (id, ids) = paired(&mut h, a, b);
        play_on(&mut h, &id, ids, PLIES, 1);
        let (ea, eb) = (last(&mut ra, "match.end"), last(&mut rb, "match.end"));
        assert_eq!((ea["reason"].as_str(), ea["counted"].as_bool()), (Some("FULL"), Some(true)));
        for (who, e) in [(a, &ea), (b, &eb)] {
            let p = profile(&h.c, who).unwrap();
            assert_eq!((json!(p.total_score), p.matches_played), (e["points"]["total"].clone(), 1));
            assert!(p.total_score > 0);
        }
        say(&mut h, a, "match.resign", json!({ "matchId": id }), 2); // zu spät
        assert_eq!(profile(&h.c, a).unwrap().matches_played, 1);

        let boards = leaderboards(&h.c, a, 1, &[]).unwrap();
        assert_eq!((boards[0].total, boards[0].entries.len(), boards[0].entries[0].avatar), (2, 1, 3));
        assert!(boards[0].me.is_some());

        let excluded = vec!["anna".to_string()];
        let boards_excl = leaderboards(&h.c, a, 1, &excluded).unwrap();
        assert_eq!(boards_excl[0].total, 1);
        assert_eq!(boards_excl[0].entries[0].name, "ben");
        assert!(boards_excl[0].me.is_none());
    }

    #[test]
    fn wrong_player_wrong_ply_and_strangers_cannot_move() {
        let (mut h, a, b) = hub();
        let (_ca, _ra) = h.connect(a, 0).unwrap();
        let (_cb, _rb) = h.connect(b, 0).unwrap();
        let (id, ids) = paired(&mut h, a, b);
        for (who, ply, cell) in [(ids[1], 0, 0), (ids[0], 1, 0), (999, 0, 0), (ids[0], 0, 14), (ids[0], 0, 300)] {
            say(&mut h, who, "match.move", json!({ "matchId": id, "ply": ply, "cell": cell }), 1);
            assert_eq!(h.matches[&id].board.ply, 0);
        }
    }

    #[test]
    fn quick_resign_gives_nothing_later_resign_counts() {
        let (mut h, a, b) = hub();
        let (_ca, mut ra) = h.connect(a, 0).unwrap();
        let (_cb, _rb) = h.connect(b, 0).unwrap();
        let (id, _) = paired(&mut h, a, b);
        say(&mut h, b, "match.resign", json!({ "matchId": id }), 1);
        assert_eq!(last(&mut ra, "match.end")["counted"], false);
        assert_eq!(profile(&h.c, a).unwrap().matches_played, 0);

        let (id, ids) = paired(&mut h, a, b);
        play_on(&mut h, &id, ids, MIN_PLIES, 1);
        say(&mut h, b, "match.resign", json!({ "matchId": id }), 2);
        let (pa, pb) = (profile(&h.c, a).unwrap(), profile(&h.c, b).unwrap());
        assert_eq!((pa.online_wins, pb.losses, pb.total_score), (1, 1, 0));
        assert!(pa.total_score > 100);
    }

    #[test]
    fn idle_player_loses_after_three_turns() {
        let (mut h, a, b) = hub();
        let (_ca, _ra) = h.connect(a, 0).unwrap();
        let (_cb, _rb) = h.connect(b, 0).unwrap();
        let (id, ids) = paired(&mut h, a, b);
        let mut now = 0;
        for round in 0..3 {
            now += 60_000;
            h.tick(now); // Schwarz schläft
            if round < 2 {
                assert_eq!(h.matches[&id].board.last["auto"], true);
                play_on(&mut h, &id, ids, 1, now);
            }
        }
        assert_eq!(h.matches[&id].ended.as_ref().unwrap().1["reason"], "TIMEOUT");
        assert_eq!(h.matches[&id].ended.as_ref().unwrap().1["winner"], "WHITE");
    }

    #[test]
    fn disconnect_has_grace_and_a_second_window_takes_over() {
        let (mut h, a, b) = hub();
        let (ca, _ra) = h.connect(a, 0).unwrap();
        let (_cb, mut rb) = h.connect(b, 0).unwrap();
        let (id, _) = paired(&mut h, a, b);
        // Zweites Fenster: das Ende des ersten darf nichts kaputtmachen
        let (ca2, mut ra2) = h.connect(a, 1).unwrap();
        h.disconnect(a, ca, 2);
        assert_eq!(h.matches[&id].gone, [None, None]);
        assert_eq!(last(&mut ra2, "match.start")["matchId"], json!(id));

        h.disconnect(a, ca2, 3);
        assert_eq!(last(&mut rb, "match.opponent")["leftMs"], json!(GRACE_MS));
        h.tick(1000);
        let (ca3, mut ra3) = h.connect(a, 2000).unwrap();
        assert_eq!(last(&mut ra3, "match.start")["matchId"], json!(id));
        h.disconnect(a, ca3, 3000);
        h.tick(3000 + GRACE_MS);
        assert_eq!(last(&mut rb, "match.end")["reason"], "DISCONNECT");
        // Wer weg war, erfährt beim Wiederkommen das Ergebnis
        let (_, mut ra4) = h.connect(a, 40_000).unwrap();
        assert_eq!(last(&mut ra4, "match.end")["outcome"], "LOSS");
    }

    #[test]
    fn matches_survive_a_restart() {
        let (mut h, a, b) = hub();
        let (_ca, _ra) = h.connect(a, 0).unwrap();
        let (_cb, _rb) = h.connect(b, 0).unwrap();
        let (id, ids) = paired(&mut h, a, b);
        play_on(&mut h, &id, ids, 5, 1);
        let cells = h.matches[&id].board.cells;

        let mut h = Hub::new(h.c, 100).unwrap();
        assert_eq!((h.matches[&id].board.cells, h.matches[&id].board.ply), (cells, 5));
        let (_, mut ra) = h.connect(a, 200).unwrap();
        assert_eq!(last(&mut ra, "match.start")["state"]["ply"], 5);
        h.tick(100 + GRACE_MS); // b kommt nicht wieder, aber vor dem 8. Zug zählt es nicht
        assert_eq!(last(&mut ra, "match.end")["counted"], false);

        // Kommt keiner zurück, wird sie abgebrochen
        let mut h = { let (id2, _) = { h.connect(b, 1).unwrap(); paired(&mut h, a, b) }; let h = Hub::new(h.c, 0).unwrap(); assert!(h.matches.contains_key(&id2)); h };
        h.tick(GRACE_MS);
        assert!(h.matches.values().all(|m| m.ended.as_ref().unwrap().1["reason"] == "ABORTED"));
        assert!(Hub::new(h.c, 0).unwrap().matches.is_empty());
    }

    #[test]
    fn friend_rooms_wait_for_the_host_and_give_no_points() {
        let (mut h, a, b) = hub();
        let (ca, mut ra) = h.connect(a, 0).unwrap();
        let (_cb, mut rb) = h.connect(b, 0).unwrap();
        say(&mut h, a, "room.create", json!({}), 0);
        let code = last(&mut ra, "room.created")["code"].as_str().unwrap().to_lowercase();
        say(&mut h, a, "room.join", json!({ "code": code }), 0);
        assert!(last(&mut ra, "error")["message"].as_str().unwrap().contains("eigener"));
        h.disconnect(a, ca, 1); // verschickt den Code
        say(&mut h, b, "room.join", json!({ "code": code }), 2);
        last(&mut rb, "room.waiting");
        let (_, mut ra) = h.connect(a, 3).unwrap();
        let id = last(&mut ra, "match.start")["matchId"].as_str().unwrap().to_string();
        assert_eq!(last(&mut rb, "match.start")["ranked"], false);
        let ids = h.matches[&id].ids;
        play_on(&mut h, &id, ids, PLIES, 4);
        assert_eq!(last(&mut ra, "match.end")["counted"], false);
        assert_eq!(profile(&h.c, a).unwrap().matches_played, 0);

        // Revanche: braucht beide, tauscht die Farben
        say(&mut h, a, "match.rematch", json!({ "matchId": id }), 5);
        assert_eq!(last(&mut rb, "match.rematch")["status"], "OFFERED");
        say(&mut h, b, "match.rematch", json!({ "matchId": id }), 6);
        let next = last(&mut ra, "match.start")["matchId"].as_str().unwrap().to_string();
        assert_eq!(h.matches[&next].ids, [ids[1], ids[0]]);
    }

    #[test]
    fn spectators_see_moves_but_cannot_play() {
        let (mut h, a, b) = hub();
        let s = db::create_account(&h.c, "zoe", "x", 0, 1).unwrap().unwrap().id;
        let (_ca, _ra) = h.connect(a, 0).unwrap();
        let (_cb, _rb) = h.connect(b, 0).unwrap();
        let (_cs, mut rs) = h.connect(s, 0).unwrap();
        let (id, ids) = paired(&mut h, a, b);
        say(&mut h, s, "live.list", json!({}), 0);
        assert_eq!(last(&mut rs, "live.list")["matches"][0]["matchId"], json!(id));
        say(&mut h, s, "spectate.join", json!({ "matchId": id }), 0);
        assert!(last(&mut rs, "spectate.joined")["you"].is_null());
        say(&mut h, s, "match.move", json!({ "matchId": id, "ply": 0, "cell": 0 }), 0);
        say(&mut h, s, "match.resign", json!({ "matchId": id }), 0);
        assert!(h.matches[&id].ended.is_none());
        play_on(&mut h, &id, ids, 1, 0);
        assert_eq!(last(&mut rs, "match.state")["ply"], 1);
        say(&mut h, s, "spectate.leave", json!({}), 0);
        assert!(h.matches[&id].spectators.is_empty());
    }

    #[test]
    fn ai_matches_are_replayed_and_count_once() {
        let (mut h, a, _) = hub();
        let moves: Vec<Move> = (0..CELLS as u8).filter(|c| ![14, 15, 20, 21].contains(c)).map(|c| (c, 0)).collect();
        let game = |id: &str, moves: Vec<Move>| AiMatch { id: id.into(), level: "OBSIDIAN".into(), white: false, moves };
        let r = sync_ai(&mut h.c, a, &[game("1", moves.clone()), game("1", moves.clone())], 1).unwrap();
        assert_eq!(r["results"].as_object().unwrap().len(), 1);
        assert_eq!(profile(&h.c, a).unwrap().matches_played, 1);

        let mut twice = moves.clone();
        twice[1] = twice[0];
        let r = sync_ai(&mut h.c, a, &[game("2", twice), game("3", moves[..9].to_vec()), game("1", moves)], 1).unwrap();
        assert!(r["results"].as_object().unwrap().is_empty());
        assert_eq!(profile(&h.c, a).unwrap().online_wins, 0);
    }
}
