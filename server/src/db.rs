//! Alles, was mit SQLite spricht. Keine HTTP-Details hier.

use rusqlite::{params, Connection, OptionalExtension, Result, Transaction};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;

const SCHEMA: &str = "
CREATE TABLE IF NOT EXISTS accounts (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  name         TEXT NOT NULL,
  name_key     TEXT NOT NULL UNIQUE,
  pass         TEXT NOT NULL,
  avatar       INTEGER NOT NULL DEFAULT 0,
  hidden       INTEGER NOT NULL DEFAULT 0,
  created_at   INTEGER NOT NULL,
  banned_until INTEGER,
  ban_reason   TEXT
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash BLOB PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  seen_at    INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS sessions_account ON sessions(account_id);
CREATE TABLE IF NOT EXISTS saves (
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  key        TEXT NOT NULL,
  value      TEXT,
  rev        INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (account_id, key)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS scores (
  board      TEXT NOT NULL,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  score      REAL NOT NULL,
  at         INTEGER NOT NULL,
  PRIMARY KEY (board, account_id)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS scores_top ON scores(board, score DESC, at);
CREATE INDEX IF NOT EXISTS scores_account ON scores(account_id);
CREATE TABLE IF NOT EXISTS chess_profiles (
  account_id INTEGER PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  crowns     INTEGER NOT NULL DEFAULT 0,
  wins       INTEGER NOT NULL DEFAULT 0,
  losses     INTEGER NOT NULL DEFAULT 0,
  draws      INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS chess_profiles_top ON chess_profiles(crowns DESC, wins DESC, updated_at);
CREATE TABLE IF NOT EXISTS chess_rooms (
  id                TEXT PRIMARY KEY,
  mode              TEXT NOT NULL,
  status            TEXT NOT NULL,
  white_id          INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
  black_id          INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
  fen               TEXT NOT NULL,
  moves             TEXT NOT NULL DEFAULT '[]',
  turn              TEXT NOT NULL DEFAULT 'w',
  move_count        INTEGER NOT NULL DEFAULT 0,
  draw_offer_by     INTEGER,
  result            TEXT,
  result_reason     TEXT,
  white_crown_delta INTEGER NOT NULL DEFAULT 0,
  black_crown_delta INTEGER NOT NULL DEFAULT 0,
  created_at        INTEGER NOT NULL,
  updated_at        INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS chess_queue (
  account_id INTEGER PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  mode       TEXT NOT NULL,
  crowns     INTEGER NOT NULL,
  queued_at  INTEGER NOT NULL,
  room_id    TEXT
);
CREATE INDEX IF NOT EXISTS chess_queue_match ON chess_queue(mode, room_id, queued_at);
CREATE INDEX IF NOT EXISTS chess_rooms_white ON chess_rooms(white_id, status);
CREATE INDEX IF NOT EXISTS chess_rooms_black ON chess_rooms(black_id, status);
CREATE TABLE IF NOT EXISTS chess_bot_games (
  account_id INTEGER PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  white      INTEGER NOT NULL,
  started_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS monolith_profiles (
  account_id     INTEGER PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  total_score    INTEGER NOT NULL DEFAULT 0,
  wins           INTEGER NOT NULL DEFAULT 0,
  draws          INTEGER NOT NULL DEFAULT 0,
  losses         INTEGER NOT NULL DEFAULT 0,
  matches_played INTEGER NOT NULL DEFAULT 0,
  updated_at     INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS monolith_profiles_top ON monolith_profiles(total_score DESC, wins DESC, updated_at);
CREATE TABLE IF NOT EXISTS monolith_synced_matches (
  account_id      INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  client_match_id TEXT NOT NULL,
  score_added     INTEGER NOT NULL,
  synced_at       INTEGER NOT NULL,
  PRIMARY KEY (account_id, client_match_id)
);
CREATE TABLE IF NOT EXISTS monolith_matches (
  id          TEXT PRIMARY KEY,
  black_id    INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
  white_id    INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
  ranked      INTEGER NOT NULL,
  status      TEXT NOT NULL DEFAULT 'active',
  moves       TEXT NOT NULL DEFAULT '[]',
  winner      TEXT,
  reason      TEXT,
  black_score INTEGER NOT NULL DEFAULT 0,
  white_score INTEGER NOT NULL DEFAULT 0,
  started_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS monolith_matches_active ON monolith_matches(status) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS monolith_matches_black ON monolith_matches(black_id);
CREATE INDEX IF NOT EXISTS monolith_matches_white ON monolith_matches(white_id);
";

pub const SESSION_DAYS: i64 = 180;
pub const FOREVER: i64 = i64::MAX;
const DAY: i64 = 86_400_000;
const MAX_KEYS: i64 = 64;

pub fn open(path: &str) -> Result<Connection> {
    let c = Connection::open(path)?;
    c.busy_timeout(std::time::Duration::from_secs(5))?;
    c.pragma_update(None, "journal_mode", "WAL")?;
    c.pragma_update(None, "synchronous", "NORMAL")?;
    c.pragma_update(None, "foreign_keys", "ON")?;
    c.set_prepared_statement_cache_capacity(64);
    Ok(c)
}

pub fn migrate(c: &Connection) -> Result<()> {
    c.execute_batch(SCHEMA)?;
    // Später dazugekommene Spalten: Uhren und Änderungszähler der Schachpartien
    if !c.prepare("SELECT 1 FROM pragma_table_info('chess_rooms') WHERE name = 'rev'")?.exists([])? {
        c.execute_batch(
            "BEGIN;
             ALTER TABLE chess_rooms ADD COLUMN white_ms INTEGER NOT NULL DEFAULT 600000;
             ALTER TABLE chess_rooms ADD COLUMN black_ms INTEGER NOT NULL DEFAULT 600000;
             ALTER TABLE chess_rooms ADD COLUMN turn_at INTEGER NOT NULL DEFAULT 0;
             ALTER TABLE chess_rooms ADD COLUMN rev INTEGER NOT NULL DEFAULT 0;
             UPDATE chess_rooms SET turn_at = unixepoch() * 1000;
             COMMIT;",
        )?;
    }
    if !c.prepare("SELECT 1 FROM pragma_table_info('accounts') WHERE name = 'recovery'")?.exists([])? {
        c.execute_batch("ALTER TABLE accounts ADD COLUMN recovery BLOB")?; // Hash vom Wiederherstellungscode
    }
    if !c.prepare("SELECT 1 FROM pragma_table_info('monolith_profiles') WHERE name = 'online_wins'")?.exists([])? {
        c.execute_batch("ALTER TABLE monolith_profiles ADD COLUMN online_wins INTEGER NOT NULL DEFAULT 0")?;
    }
    Ok(())
}

// ── Bestenlisten ────────────────────────────────────────────────────────────

pub struct Board {
    pub game: &'static str,
    pub id: &'static str,
    pub title: &'static str,
    pub unit: &'static str,
    save_key: &'static str,
    field: &'static str, // steht im Spielstand
}

/// Die Punkte liest der Server aus dem Spielstand, der beste Wert bleibt stehen.
pub const BOARDS: &[Board] = &[
    Board { game: "astrominer", id: "astrominer.ore", title: "Ore", unit: "Ore in einem Lauf", save_key: "am_v6", field: "lo" },
    Board { game: "astrominer", id: "astrominer.dm", title: "Dark Matter", unit: "Dark Matter gesammelt", save_key: "am_v6", field: "dm" },
    Board { game: "astrominer", id: "astrominer.crystals", title: "Kristalle", unit: "Kristalle in einem Lauf", save_key: "am_v6", field: "totalCrystals" },
    Board { game: "lonely-tower", id: "lonely-tower.wave", title: "Beste Welle", unit: "Höchste Welle", save_key: "lonelyTower_v5", field: "bestWave" },
    Board { game: "lonely-tower", id: "lonely-tower.kills", title: "Kills", unit: "Kills in einer Runde", save_key: "lonelyTower_v5", field: "bestKills" },
    Board { game: "kesselwerk", id: "kesselwerk.umsatz", title: "Umsatz", unit: "Taler insgesamt verdient", save_key: "kesselwerk_v1", field: "lbUmsatz" },
    Board { game: "kesselwerk", id: "kesselwerk.tempo", title: "Leistung", unit: "Taler pro Sekunde", save_key: "kesselwerk_v1", field: "lbTempo" },
    Board { game: "kesselwerk", id: "kesselwerk.patente", title: "Patente", unit: "Angemeldete Patente", save_key: "kesselwerk_v1", field: "lbPatente" },
    Board { game: "kesselwerk", id: "kesselwerk.maschine", title: "Große Maschine", unit: "Bauabschnitte und Überdruck", save_key: "kesselwerk_v1", field: "lbMaschine" },
];

fn score_of(board: &Board, save: &Value) -> Option<f64> {
    let score = save.get(board.field)?.as_f64()?.floor();
    (score.is_finite() && score > 0.0).then_some(score)
}

fn record_scores(tx: &Transaction, account: i64, key: &str, value: &str, now: i64) -> Result<()> {
    if !BOARDS.iter().any(|b| b.save_key == key) {
        return Ok(());
    }
    let Ok(save) = serde_json::from_str::<Value>(value) else { return Ok(()) };
    for b in BOARDS.iter().filter(|b| b.save_key == key) {
        if let Some(score) = score_of(b, &save) {
            tx.prepare_cached(
                "INSERT INTO scores(board, account_id, score, at) VALUES (?1, ?2, ?3, ?4)
                 ON CONFLICT(board, account_id) DO UPDATE SET score = excluded.score, at = excluded.at
                 WHERE excluded.score > scores.score",
            )?
            .execute(params![b.id, account, score, now])?;
        }
    }
    Ok(())
}

#[derive(Serialize)]
pub struct Entry {
    pub rank: i64,
    pub name: String,
    pub avatar: i64,
    pub score: f64,
    pub me: bool,
}

#[derive(Serialize)]
pub struct BoardView {
    pub id: &'static str,
    pub title: &'static str,
    pub unit: &'static str,
    pub total: i64,
    pub entries: Vec<Entry>,
    pub me: Option<Entry>,
}

const VISIBLE: &str = "FROM scores s JOIN accounts a ON a.id = s.account_id WHERE s.board = ?1 AND a.hidden = 0 AND coalesce(a.banned_until, 0) < unixepoch() * 1000";

pub fn leaderboards(c: &Connection, game: &str, account: i64, limit: i64, excluded: &[String]) -> Result<Vec<BoardView>> {
    let excluded_json = serde_json::to_string(excluded).unwrap_or_else(|_| "[]".into());
    BOARDS
        .iter()
        .filter(|b| b.game == game)
        .map(|b| {
            let entries = c
                .prepare_cached(&format!("SELECT a.id, a.name, a.avatar, s.score {VISIBLE} AND a.name_key NOT IN (SELECT value FROM json_each(?3)) ORDER BY s.score DESC, s.at LIMIT ?2"))?
                .query_map(params![b.id, limit, excluded_json], |r| {
                    Ok(Entry { rank: 0, me: r.get::<_, i64>(0)? == account, name: r.get(1)?, avatar: r.get(2)?, score: r.get(3)? })
                })?
                .enumerate()
                .map(|(i, e)| e.map(|e| Entry { rank: i as i64 + 1, ..e }))
                .collect::<Result<Vec<_>>>()?;
            let total = c
                .prepare_cached(&format!("SELECT count(*) {VISIBLE} AND a.name_key NOT IN (SELECT value FROM json_each(?2))"))?
                .query_row(params![b.id, excluded_json], |r| r.get(0))?;
            let mine = c
                .prepare_cached(&format!("SELECT a.name, a.avatar, s.score, s.at {VISIBLE} AND a.id = ?2 AND a.name_key NOT IN (SELECT value FROM json_each(?3))"))?
                .query_row(params![b.id, account, excluded_json], |r| Ok((r.get(0)?, r.get(1)?, r.get::<_, f64>(2)?, r.get::<_, i64>(3)?)))
                .optional()?;
            let me = match mine {
                None => None,
                Some((name, avatar, score, at)) => {
                    let better: i64 = c
                        .prepare_cached(&format!("SELECT count(*) {VISIBLE} AND (s.score > ?2 OR (s.score = ?2 AND s.at < ?3)) AND a.name_key NOT IN (SELECT value FROM json_each(?4))"))?
                        .query_row(params![b.id, score, at, excluded_json], |r| r.get(0))?;
                    Some(Entry { rank: better + 1, name, avatar, score, me: true })
                }
            };
            Ok(BoardView { id: b.id, title: b.title, unit: b.unit, total, entries, me })
        })
        .collect()
}

// ── Spielstände ─────────────────────────────────────────────────────────────

#[derive(Deserialize)]
pub struct Put {
    pub key: String,
    pub value: Option<String>, // None = gelöscht
    pub base: i64,             // auf welcher Version das Gerät aufbaut
}

#[derive(Serialize)]
pub struct Save {
    pub key: String,
    pub value: Option<String>,
    pub rev: i64,
    pub updated_at: i64,
}

#[derive(Serialize)]
pub struct Synced {
    pub accepted: HashMap<String, i64>,
    /// Alles, was auf dem Server anders ist als auf dem Gerät. Steht ein Key hier,
    /// den das Gerät gerade hochladen wollte, hat ein anderes Gerät ihn vorher geändert.
    pub changed: Vec<Save>,
}

pub fn sync(c: &mut Connection, account: i64, have: &HashMap<String, i64>, puts: &[Put], now: i64) -> Result<Synced> {
    let tx = c.transaction_with_behavior(rusqlite::TransactionBehavior::Immediate)?;
    let mut accepted = HashMap::new();
    for p in puts {
        let current: Option<(i64, Option<String>)> = tx
            .prepare_cached("SELECT rev, value FROM saves WHERE account_id = ?1 AND key = ?2")?
            .query_row(params![account, p.key], |r| Ok((r.get(0)?, r.get(1)?)))
            .optional()?;
        let rev = current.as_ref().map_or(0, |c| c.0);
        // Antwort ging verloren und das Gerät schickt dasselbe nochmal: kein Konflikt
        if current.as_ref().is_some_and(|c| c.1 == p.value) {
            accepted.insert(p.key.clone(), rev);
            continue;
        }
        if rev != p.base {
            continue;
        }
        if current.is_none() {
            let keys: i64 = tx.prepare_cached("SELECT count(*) FROM saves WHERE account_id = ?1")?.query_row([account], |r| r.get(0))?;
            if keys >= MAX_KEYS {
                continue;
            }
        }
        tx.prepare_cached(
            "INSERT INTO saves(account_id, key, value, rev, updated_at) VALUES (?1, ?2, ?3, ?4, ?5)
             ON CONFLICT(account_id, key) DO UPDATE SET value = excluded.value, rev = excluded.rev, updated_at = excluded.updated_at",
        )?
        .execute(params![account, p.key, p.value, rev + 1, now])?;
        if let Some(v) = &p.value {
            record_scores(&tx, account, &p.key, v, now)?;
        }
        accepted.insert(p.key.clone(), rev + 1);
    }
    let changed = tx
        .prepare_cached("SELECT key, value, rev, updated_at FROM saves WHERE account_id = ?1")?
        .query_map([account], |r| Ok(Save { key: r.get(0)?, value: r.get(1)?, rev: r.get(2)?, updated_at: r.get(3)? }))?
        .filter(|s| s.as_ref().map_or(true, |s| !accepted.contains_key(&s.key) && have.get(&s.key) != Some(&s.rev)))
        .collect::<Result<Vec<_>>>()?;
    tx.commit()?;
    Ok(Synced { accepted, changed })
}

// ── Accounts ────────────────────────────────────────────────────────────────

#[derive(Serialize, Clone)]
pub struct Account {
    pub id: i64,
    pub name: String,
    pub avatar: i64,
    pub hidden: bool,
    pub created_at: i64,
    pub recovery: bool, // gibt es einen Wiederherstellungscode?
    #[serde(skip)]
    pub pass: String,
    #[serde(skip)]
    pub banned_until: Option<i64>,
    #[serde(skip)]
    pub ban_reason: Option<String>,
}

const ACCOUNT: &str = "a.id, a.name, a.avatar, a.hidden, a.created_at, a.pass, a.banned_until, a.ban_reason, a.recovery IS NOT NULL";

fn account(r: &rusqlite::Row) -> Result<Account> {
    Ok(Account {
        id: r.get(0)?,
        name: r.get(1)?,
        avatar: r.get(2)?,
        hidden: r.get(3)?,
        created_at: r.get(4)?,
        pass: r.get(5)?,
        banned_until: r.get(6)?,
        ban_reason: r.get(7)?,
        recovery: r.get(8)?,
    })
}

pub fn name_key(name: &str) -> String {
    name.to_lowercase()
}

/// None, wenn der Name schon vergeben ist.
pub fn create_account(c: &Connection, name: &str, pass: &str, avatar: i64, now: i64) -> Result<Option<Account>> {
    let n = c.execute(
        "INSERT INTO accounts(name, name_key, pass, avatar, created_at) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT(name_key) DO NOTHING",
        params![name, name_key(name), pass, avatar, now],
    )?;
    if n == 0 { Ok(None) } else { account_by_name(c, name) }
}

pub fn account_by_name(c: &Connection, name: &str) -> Result<Option<Account>> {
    c.prepare_cached(&format!("SELECT {ACCOUNT} FROM accounts a WHERE a.name_key = ?1"))?.query_row([name_key(name)], account).optional()
}

/// Account zur Sitzung und ob die Sitzung seit über einem Tag nicht mehr erneuert wurde.
pub fn account_by_session(c: &Connection, hash: &[u8], now: i64) -> Result<Option<(Account, bool)>> {
    c.prepare_cached(&format!("SELECT {ACCOUNT}, s.seen_at FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE s.token_hash = ?1 AND s.seen_at > ?2"))?
        .query_row(params![hash, now - SESSION_DAYS * DAY], |r| Ok((account(r)?, r.get::<_, i64>(9)? < now - DAY)))
        .optional()
}

pub fn create_session(c: &Connection, hash: &[u8], account: i64, now: i64) -> Result<()> {
    c.execute("DELETE FROM sessions WHERE seen_at < ?1", [now - SESSION_DAYS * DAY])?;
    c.execute("INSERT INTO sessions(token_hash, account_id, seen_at) VALUES (?1, ?2, ?3)", params![hash, account, now])?;
    Ok(())
}

pub fn touch_session(c: &Connection, hash: &[u8], now: i64) -> Result<usize> {
    c.execute("UPDATE sessions SET seen_at = ?2 WHERE token_hash = ?1", params![hash, now])
}

pub fn delete_session(c: &Connection, hash: &[u8]) -> Result<usize> {
    c.execute("DELETE FROM sessions WHERE token_hash = ?1", [hash])
}

pub fn delete_other_sessions(c: &Connection, account: i64, keep: &[u8]) -> Result<usize> {
    c.execute("DELETE FROM sessions WHERE account_id = ?1 AND token_hash <> ?2", params![account, keep])
}

/// Ein neues Passwort macht immer auch den alten Code ungültig. Sonst käme jemand, der das alte Passwort
/// kannte und sich damit einen Code geholt hat, weiter in den Account.
pub fn set_password(c: &Connection, account: i64, pass: &str, recovery: Option<&[u8]>) -> Result<usize> {
    c.execute("UPDATE accounts SET pass = ?2, recovery = ?3 WHERE id = ?1", params![account, pass, recovery])
}

pub fn set_recovery(c: &Connection, account: i64, recovery: &[u8]) -> Result<usize> {
    c.execute("UPDATE accounts SET recovery = ?2 WHERE id = ?1", params![account, recovery])
}

pub fn account_by_recovery(c: &Connection, name: &str, recovery: &[u8]) -> Result<Option<Account>> {
    c.prepare_cached(&format!("SELECT {ACCOUNT} FROM accounts a WHERE a.name_key = ?1 AND a.recovery = ?2"))?
        .query_row(params![name_key(name), recovery], account)
        .optional()
}

/// Löst den Code ein: neues Passwort, neuer Code, alle Geräte abgemeldet. false, wenn er schon verbraucht ist.
pub fn recover(c: &mut Connection, account: i64, used: &[u8], pass: &str, next: &[u8]) -> Result<bool> {
    let tx = c.transaction_with_behavior(rusqlite::TransactionBehavior::Immediate)?;
    let n = tx.execute("UPDATE accounts SET pass = ?3, recovery = ?4 WHERE id = ?1 AND recovery = ?2", params![account, used, pass, next])?;
    if n == 1 {
        delete_other_sessions(&tx, account, &[])?;
    }
    tx.commit()?;
    Ok(n == 1)
}

pub fn set_profile(c: &Connection, account: i64, avatar: Option<i64>, hidden: Option<bool>) -> Result<usize> {
    c.execute("UPDATE accounts SET avatar = coalesce(?2, avatar), hidden = coalesce(?3, hidden) WHERE id = ?1", params![account, avatar, hidden])
}

pub fn delete_account(c: &Connection, account: i64) -> Result<usize> {
    c.execute("DELETE FROM accounts WHERE id = ?1", [account])
}

pub fn set_ban(c: &Connection, account: i64, until: Option<i64>, reason: Option<&str>) -> Result<usize> {
    c.execute("UPDATE accounts SET banned_until = ?2, ban_reason = ?3 WHERE id = ?1", params![account, until, reason])
}

#[derive(Serialize)]
pub struct AccountSummary {
    pub id: i64,
    pub name: String,
    pub avatar: i64,
    pub hidden: bool,
    pub created_at: i64,
    pub banned_until: Option<i64>,
    pub ban_reason: Option<String>,
}

pub fn list_accounts(c: &Connection, query: Option<&str>, banned_only: bool, limit: i64, now: i64) -> Result<Vec<AccountSummary>> {
    let pattern = query.map(str::trim).filter(|s| !s.is_empty()).map(|s| format!("%{}%", name_key(s)));
    let mut stmt = c.prepare_cached(
        "SELECT id, name, avatar, hidden, created_at, banned_until, ban_reason
         FROM accounts
         WHERE (?1 IS NULL OR name_key LIKE ?1)
           AND (?2 = 0 OR coalesce(banned_until, 0) > ?3)
         ORDER BY id DESC
         LIMIT ?4",
    )?;
    let rows = stmt.query_map(params![pattern, i64::from(banned_only), now, limit.clamp(1, 200)], |r| {
        Ok(AccountSummary {
            id: r.get(0)?,
            name: r.get(1)?,
            avatar: r.get(2)?,
            hidden: r.get(3)?,
            created_at: r.get(4)?,
            banned_until: r.get(5)?,
            ban_reason: r.get(6)?,
        })
    })?;
    rows.collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn db() -> Connection {
        let c = Connection::open_in_memory().unwrap();
        c.pragma_update(None, "foreign_keys", "ON").unwrap();
        migrate(&c).unwrap();
        c
    }
    fn put(key: &str, value: &str, base: i64) -> Put {
        Put { key: key.into(), value: Some(value.into()), base }
    }
    fn push(c: &mut Connection, id: i64, p: Put) -> Synced {
        let have = HashMap::from([(p.key.clone(), p.base)]);
        sync(c, id, &have, &[p], 1).unwrap()
    }

    #[test]
    fn names_are_unique_ignoring_case() {
        let c = db();
        assert!(create_account(&c, "Wölfi", "x", 0, 1).unwrap().is_some());
        assert!(create_account(&c, "WÖLFI", "x", 0, 1).unwrap().is_none());
    }

    #[test]
    fn recovery_code_works_once_and_logs_everyone_out() {
        let mut c = db();
        let id = create_account(&c, "Wölfi", "alt", 0, 1).unwrap().unwrap().id;
        assert!(!account_by_name(&c, "Wölfi").unwrap().unwrap().recovery);
        assert!(account_by_recovery(&c, "Wölfi", b"eins").unwrap().is_none());

        set_recovery(&c, id, b"eins").unwrap();
        create_session(&c, b"token", id, 1).unwrap();
        let (a, _) = account_by_session(&c, b"token", 2).unwrap().unwrap();
        assert!(a.recovery);
        assert!(account_by_recovery(&c, "wölfi", b"falsch").unwrap().is_none());
        assert_eq!(account_by_recovery(&c, "wölfi", b"eins").unwrap().unwrap().id, id);

        assert!(recover(&mut c, id, b"eins", "neu", b"zwei").unwrap());
        assert!(!recover(&mut c, id, b"eins", "dieb", b"drei").unwrap());
        assert_eq!(account_by_recovery(&c, "Wölfi", b"zwei").unwrap().unwrap().pass, "neu");
        assert!(account_by_session(&c, b"token", 2).unwrap().is_none());

        set_password(&c, id, "neuer", None).unwrap();
        assert!(account_by_recovery(&c, "Wölfi", b"zwei").unwrap().is_none());
    }

    #[test]
    fn second_device_gets_conflict_instead_of_overwriting() {
        let mut c = db();
        let id = create_account(&c, "a", "x", 0, 1).unwrap().unwrap().id;
        assert_eq!(push(&mut c, id, put("k", "eins", 0)).accepted["k"], 1);
        assert_eq!(push(&mut c, id, put("k", "zwei", 1)).accepted["k"], 2);

        let late = push(&mut c, id, put("k", "alt", 1));
        assert!(late.accepted.is_empty());
        assert_eq!(late.changed[0].value.as_deref(), Some("zwei"));

        // Dasselbe nochmal schicken ist kein Konflikt
        let again = push(&mut c, id, put("k", "zwei", 1));
        assert_eq!(again.accepted["k"], 2);
        assert!(again.changed.is_empty());
    }

    #[test]
    fn deletion_reaches_other_devices() {
        let mut c = db();
        let id = create_account(&c, "a", "x", 0, 1).unwrap().unwrap().id;
        push(&mut c, id, put("k", "v", 0));
        sync(&mut c, id, &HashMap::from([("k".into(), 1)]), &[Put { key: "k".into(), value: None, base: 1 }], 2).unwrap();
        let other = sync(&mut c, id, &HashMap::from([("k".into(), 1)]), &[], 3).unwrap();
        assert_eq!((other.changed[0].rev, other.changed[0].value.clone()), (2, None));
    }

    #[test]
    fn scores_come_from_saves_and_keep_the_best() {
        let mut c = db();
        let a = create_account(&c, "a", "x", 0, 1).unwrap().unwrap().id;
        let b = create_account(&c, "b", "x", 0, 1).unwrap().unwrap().id;
        push(&mut c, a, put("am_v6", r#"{"lo":5e9,"dm":3,"totalCrystals":0}"#, 0));
        push(&mut c, a, put("am_v6", r#"{"lo":10,"dm":7}"#, 1)); // nach dem Prestige
        push(&mut c, b, put("am_v6", r#"{"lo":6e9,"dm":"kaputt"}"#, 0));

        let boards = leaderboards(&c, "astrominer", a, 1, &[]).unwrap();
        assert_eq!(boards.len(), 3);
        assert_eq!(boards[0].entries[0].name, "b");
        let me = boards[0].me.as_ref().unwrap();
        assert_eq!((me.rank, me.score), (2, 5e9));
        assert_eq!(boards[1].me.as_ref().unwrap().score, 7.0);
        assert_eq!((boards[1].total, boards[2].total), (1, 0));

        // Ausgenommene Spieler fehlen in Ranglisten, können aber normal weiterspielen/speichern
        let excluded = vec!["b".to_string()];
        let filtered = leaderboards(&c, "astrominer", b, 9, &excluded).unwrap();
        assert_eq!(filtered[0].total, 1);
        assert_eq!(filtered[0].entries.len(), 1);
        assert_eq!(filtered[0].entries[0].name, "a");
        assert!(filtered[0].me.is_none());

        set_profile(&c, b, None, Some(true)).unwrap();
        assert_eq!(leaderboards(&c, "astrominer", a, 9, &[]).unwrap()[0].me.as_ref().unwrap().rank, 1);
        delete_account(&c, a).unwrap();
        assert_eq!(leaderboards(&c, "astrominer", b, 9, &[]).unwrap()[1].total, 0);
    }

    #[test]
    fn kesselwerk_boards_ignore_saves_without_score_fields() {
        let mut c = db();
        let a = create_account(&c, "a", "x", 0, 1).unwrap().unwrap().id;
        let b = create_account(&c, "b", "x", 0, 1).unwrap().unwrap().id;
        push(&mut c, a, put("kesselwerk_v1", r#"{"money":12,"lbUmsatz":5400,"lbTempo":12.7,"lbPatente":0,"lbMaschine":2}"#, 0));
        push(&mut c, a, put("kesselwerk_v1", r#"{"money":0,"lbUmsatz":5500,"lbTempo":1,"lbPatente":3,"lbMaschine":2}"#, 1)); // nach dem Patent
        push(&mut c, b, put("kesselwerk_v1", r#"{"money":9e99,"cheat":1,"earnedAll":9e99}"#, 0)); // Debug-Modus

        let boards = leaderboards(&c, "kesselwerk", a, 1, &[]).unwrap();
        assert_eq!(boards.len(), 4);
        let mine: Vec<f64> = boards.iter().map(|b| b.me.as_ref().unwrap().score).collect();
        assert_eq!(mine, [5500.0, 12.0, 3.0, 2.0]);
        assert!(boards.iter().all(|b| b.total == 1));
    }
}
