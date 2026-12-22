//! Easy Chess: Ränge, Kronen, Spielersuche und Online-Partien.
//! Züge und Ergebnisse prüft rules.rs, der Client schickt nur, welchen Zug er machen will.

use crate::{db, rules::Game};
use rand::{distributions::Uniform, Rng};
use rusqlite::{params, Connection, OptionalExtension, Result, Transaction, TransactionBehavior};
use serde::{Deserialize, Serialize};

pub const MIN_CROWNS: i64 = -10;
pub const BOT_RANKED_CAP: i64 = 100;
pub const START_FEN: &str = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
/// Wer so lange nicht nachfragt, hat die Suche verlassen.
const QUEUE_TTL_MS: i64 = 12_000;
pub const CLOCK_MS: i64 = 600_000; // 10 Minuten je Spieler
const BONUS_MS: i64 = 5_000; // Gutschrift pro Zug
const DAY: i64 = 86_400_000;

// ── Rank & Crown Math ───────────────────────────────────────────────────────

pub struct RankInfo {
    pub tier: &'static str,
    pub tier_index: i64,
    pub sub_rank: &'static str,
    pub rank_label: String,
}

pub fn clamp_crowns(crowns: i64) -> i64 {
    crowns.max(MIN_CROWNS)
}

pub fn rank_info(crowns: i64) -> RankInfo {
    let c = clamp_crowns(crowns);
    let (tier_index, tier, sub_rank) = match c {
        i64::MIN..=2 => (0, "Newbie", ""),
        3..=5 => (0, "Newbie", "+"),
        6..=9 => (0, "Newbie", "++"),
        10..=14 => (1, "Player", ""),
        15..=19 => (1, "Player", "+"),
        20..=24 => (1, "Player", "++"),
        25..=32 => (2, "Pro", ""),
        33..=40 => (2, "Pro", "+"),
        41..=49 => (2, "Pro", "++"),
        50..=66 => (3, "Advanced", ""),
        67..=82 => (3, "Advanced", "+"),
        83..=99 => (3, "Advanced", "++"),
        100..=116 => (4, "Elite", ""),
        117..=132 => (4, "Elite", "+"),
        133..=149 => (4, "Elite", "++"),
        150..=182 => (5, "Master", ""),
        183..=215 => (5, "Master", "+"),
        216..=249 => (5, "Master", "++"),
        250..=299 => (6, "Grandmaster", ""),
        300..=349 => (6, "Grandmaster", "+"),
        _ => (6, "Grandmaster", "++"),
    };
    RankInfo {
        tier,
        tier_index,
        sub_rank,
        rank_label: format!("{tier}{sub_rank}"),
    }
}

pub fn pvp_stake(loser_crowns: i64) -> i64 {
    match rank_info(loser_crowns).tier_index {
        0 | 1 => 1,
        2 => 2,
        3 => 3,
        4 => 4,
        5 => 5,
        _ => 6,
    }
}

pub fn bot_crown_delta(crowns: i64, outcome: &str) -> (i64, bool) {
    if crowns >= BOT_RANKED_CAP {
        return (0, false);
    }
    let desired = match outcome {
        "win" => 1,
        "loss" => -1,
        _ => 0,
    };
    let next = clamp_crowns(crowns + desired);
    (next - crowns, true)
}

// ── API Types ───────────────────────────────────────────────────────────────

#[derive(Serialize, Clone)]
pub struct ChessProfile {
    pub account_id: i64,
    pub name: String,
    pub avatar: i64,
    pub crowns: i64,
    pub tier: &'static str,
    pub tier_index: i64,
    pub sub_rank: &'static str,
    pub rank_label: String,
    pub wins: i64,
    pub losses: i64,
    pub draws: i64,
    pub bot_ranked_eligible: bool,
}

fn build_profile(account_id: i64, name: String, avatar: i64, crowns: i64, wins: i64, losses: i64, draws: i64) -> ChessProfile {
    let crowns = clamp_crowns(crowns);
    let info = rank_info(crowns);
    ChessProfile {
        account_id,
        name,
        avatar,
        crowns,
        tier: info.tier,
        tier_index: info.tier_index,
        sub_rank: info.sub_rank,
        rank_label: info.rank_label,
        wins,
        losses,
        draws,
        bot_ranked_eligible: crowns < BOT_RANKED_CAP,
    }
}

#[derive(Serialize, Deserialize, Clone)]
pub struct MoveEntry {
    pub uci: String,
}

#[derive(Serialize)]
pub struct RoomPlayer {
    pub account_id: i64,
    pub name: String,
    pub avatar: i64,
    pub crowns: i64,
    pub rank_label: String,
}

#[derive(Serialize)]
pub struct ChessRoom {
    pub id: String,
    pub mode: String,
    pub status: String,
    pub white: Option<RoomPlayer>,
    pub black: Option<RoomPlayer>,
    pub moves: Vec<MoveEntry>,
    pub turn: String,
    pub move_count: i64,
    pub draw_offer_by: Option<i64>,
    pub result: Option<String>,
    pub result_reason: Option<String>,
    pub white_crown_delta: i64,
    pub black_crown_delta: i64,
    /// Restzeit in Millisekunden in dem Moment, in dem die Antwort entstand
    pub white_ms: i64,
    pub black_ms: i64,
    /// Zählt jede Änderung. Der Client fragt mit ?since=rev und bekommt erst Antwort, wenn es Neues gibt
    pub rev: i64,
}

impl ChessRoom {
    pub fn has(&self, account_id: i64) -> bool {
        [&self.white, &self.black].into_iter().flatten().any(|p| p.account_id == account_id)
    }
    pub fn opponent_of(&self, account_id: i64) -> Option<i64> {
        [&self.white, &self.black].into_iter().flatten().map(|p| p.account_id).find(|&id| id != account_id)
    }
    pub fn clock_left(&self) -> i64 {
        if self.turn == "w" { self.white_ms } else { self.black_ms }
    }
}

#[derive(Serialize)]
pub struct BotResult {
    pub crown_delta: i64,
    pub ranked_applied: bool,
    pub profile: ChessProfile,
}

#[derive(Debug)]
pub enum ChessErr {
    Db(rusqlite::Error),
    NotFound(&'static str),
    Conflict(&'static str),
    Forbidden(&'static str),
    BadRequest(&'static str),
}

impl From<rusqlite::Error> for ChessErr {
    fn from(e: rusqlite::Error) -> Self {
        Self::Db(e)
    }
}

// ── Profile & Bot Results ───────────────────────────────────────────────────

fn ensure_profile_tx(tx: &Transaction, account_id: i64, now: i64) -> Result<()> {
    tx.prepare_cached(
        "INSERT INTO chess_profiles(account_id, crowns, wins, losses, draws, updated_at)
         VALUES (?1, 0, 0, 0, 0, ?2)
         ON CONFLICT(account_id) DO NOTHING",
    )?
    .execute(params![account_id, now])?;
    Ok(())
}

fn load_profile_conn(c: &Connection, account_id: i64) -> Result<ChessProfile> {
    c.prepare_cached(
        "SELECT a.id, a.name, a.avatar, p.crowns, p.wins, p.losses, p.draws
         FROM accounts a
         JOIN chess_profiles p ON p.account_id = a.id
         WHERE a.id = ?1",
    )?
    .query_row([account_id], |r| {
        Ok(build_profile(
            r.get(0)?,
            r.get(1)?,
            r.get(2)?,
            r.get(3)?,
            r.get(4)?,
            r.get(5)?,
            r.get(6)?,
        ))
    })
}

pub fn get_or_init_profile(c: &mut Connection, account_id: i64, now: i64) -> Result<ChessProfile> {
    let tx = c.transaction_with_behavior(TransactionBehavior::Immediate)?;
    ensure_profile_tx(&tx, account_id, now)?;
    let profile = load_profile_conn(&tx, account_id)?;
    tx.commit()?;
    Ok(profile)
}

/// Meldet eine Partie gegen den Bot an. Jede angemeldete Partie zählt höchstens einmal.
pub fn bot_start(c: &Connection, account_id: i64, white: bool, now: i64) -> Result<()> {
    c.execute(
        "INSERT INTO chess_bot_games(account_id, white, started_at) VALUES (?1, ?2, ?3)
         ON CONFLICT(account_id) DO UPDATE SET white = excluded.white, started_at = excluded.started_at",
        params![account_id, white, now],
    )?;
    Ok(())
}

/// Spielt die Partie nach und liest das Ergebnis selbst vom Brett ab.
pub fn bot_finish(c: &mut Connection, account_id: i64, moves: &[String], resigned: bool, now: i64) -> std::result::Result<BotResult, ChessErr> {
    let tx = c.transaction_with_behavior(TransactionBehavior::Immediate)?;
    let game: Option<(bool, i64)> = tx
        .prepare_cached("SELECT white, started_at FROM chess_bot_games WHERE account_id = ?1")?
        .query_row([account_id], |r| Ok((r.get(0)?, r.get(1)?)))
        .optional()?;
    let Some((white, started_at)) = game else { return Err(ChessErr::Conflict("Diese Partie wurde schon gewertet.")) };
    let Some(board) = Game::replay(moves.iter().map(String::as_str)) else { return Err(ChessErr::BadRequest("Diese Partie enthält einen ungültigen Zug.")) };
    // Der Bot überlegt vor jedem Zug kurz. Schneller geht es nur gefälscht
    if now - started_at < moves.len() as i64 / 2 * 200 {
        return Err(ChessErr::BadRequest("Diese Partie war zu schnell."));
    }
    let outcome = match board.over() {
        Some(("draw", _)) => "draw",
        Some((winner, _)) => if (winner == "white") == white { "win" } else { "loss" },
        None if resigned => "loss",
        None => return Err(ChessErr::BadRequest("Diese Partie ist noch nicht zu Ende.")),
    };
    tx.execute("DELETE FROM chess_bot_games WHERE account_id = ?1", [account_id])?;
    let result = record_bot_result(&tx, account_id, outcome, now)?;
    tx.commit()?;
    Ok(result)
}

fn record_bot_result(tx: &Transaction, account_id: i64, outcome: &str, now: i64) -> Result<BotResult> {
    ensure_profile_tx(tx, account_id, now)?;
    let (crown_delta, ranked_applied) = bot_crown_delta(load_profile_conn(tx, account_id)?.crowns, outcome);
    add_result(tx, account_id, crown_delta, outcome, now)?;
    Ok(BotResult { crown_delta, ranked_applied, profile: load_profile_conn(tx, account_id)? })
}

fn add_result(tx: &Transaction, account_id: i64, crown_delta: i64, outcome: &str, now: i64) -> Result<()> {
    tx.prepare_cached(
        "UPDATE chess_profiles
         SET crowns = max(crowns + ?2, ?3), wins = wins + ?4, losses = losses + ?5, draws = draws + ?6, updated_at = ?7
         WHERE account_id = ?1",
    )?
    .execute(params![account_id, crown_delta, MIN_CROWNS, outcome == "win", outcome == "loss", outcome == "draw", now])?;
    Ok(())
}

// ── Room Helpers ────────────────────────────────────────────────────────────

fn load_room_player(c: &Connection, account_id: Option<i64>) -> Result<Option<RoomPlayer>> {
    let Some(id) = account_id else { return Ok(None) };
    c.prepare_cached(
        "SELECT a.id, a.name, a.avatar, coalesce(p.crowns, 0)
         FROM accounts a
         LEFT JOIN chess_profiles p ON p.account_id = a.id
         WHERE a.id = ?1",
    )?
    .query_row([id], |r| {
        let crowns = clamp_crowns(r.get(3)?);
        let rank_label = rank_info(crowns).rank_label;
        Ok(RoomPlayer {
            account_id: r.get(0)?,
            name: r.get(1)?,
            avatar: r.get(2)?,
            crowns,
            rank_label,
        })
    })
    .optional()
}

struct RawRoom {
    id: String,
    mode: String,
    status: String,
    white_id: Option<i64>,
    black_id: Option<i64>,
    moves: Vec<MoveEntry>,
    turn: String,
    move_count: i64,
    draw_offer_by: Option<i64>,
    result: Option<String>,
    result_reason: Option<String>,
    white_crown_delta: i64,
    black_crown_delta: i64,
    white_ms: i64,
    black_ms: i64,
    turn_at: i64,
    rev: i64,
}

impl RawRoom {
    fn has(&self, account_id: i64) -> bool {
        self.white_id == Some(account_id) || self.black_id == Some(account_id)
    }
    fn game(&self) -> Option<Game> {
        Game::replay(self.moves.iter().map(|m| m.uci.as_str()))
    }
    /// Restzeit beider Seiten. Die Uhr läuft nur bei dem, der am Zug ist.
    fn clocks(&self, now: i64) -> (i64, i64) {
        let used = if self.status == "playing" { (now - self.turn_at).max(0) } else { 0 };
        if self.turn == "w" { ((self.white_ms - used).max(0), self.black_ms) } else { (self.white_ms, (self.black_ms - used).max(0)) }
    }
}

fn load_raw_room(c: &Connection, room_id: &str) -> Result<Option<RawRoom>> {
    c.prepare_cached(
        "SELECT id, mode, status, white_id, black_id, moves, turn, move_count,
                draw_offer_by, result, result_reason, white_crown_delta, black_crown_delta,
                white_ms, black_ms, turn_at, rev
         FROM chess_rooms
         WHERE id = ?1",
    )?
    .query_row([room_id], |r| {
        Ok(RawRoom {
            id: r.get(0)?,
            mode: r.get(1)?,
            status: r.get(2)?,
            white_id: r.get(3)?,
            black_id: r.get(4)?,
            moves: serde_json::from_str(&r.get::<_, String>(5)?).unwrap_or_default(),
            turn: r.get(6)?,
            move_count: r.get(7)?,
            draw_offer_by: r.get(8)?,
            result: r.get(9)?,
            result_reason: r.get(10)?,
            white_crown_delta: r.get(11)?,
            black_crown_delta: r.get(12)?,
            white_ms: r.get(13)?,
            black_ms: r.get(14)?,
            turn_at: r.get(15)?,
            rev: r.get(16)?,
        })
    })
    .optional()
}

fn hydrate_room(c: &Connection, raw: RawRoom, now: i64) -> Result<ChessRoom> {
    let (white_ms, black_ms) = raw.clocks(now);
    Ok(ChessRoom {
        white: load_room_player(c, raw.white_id)?,
        black: load_room_player(c, raw.black_id)?,
        id: raw.id,
        mode: raw.mode,
        status: raw.status,
        moves: raw.moves,
        turn: raw.turn,
        move_count: raw.move_count,
        draw_offer_by: raw.draw_offer_by,
        result: raw.result,
        result_reason: raw.result_reason,
        white_crown_delta: raw.white_crown_delta,
        black_crown_delta: raw.black_crown_delta,
        white_ms,
        black_ms,
        rev: raw.rev,
    })
}

fn load_room(c: &Connection, code: &str, now: i64) -> Result<ChessRoom> {
    hydrate_room(c, load_raw_room(c, code)?.ok_or(rusqlite::Error::QueryReturnedNoRows)?, now)
}

/// Die laufende Partie eines Spielers, zum Weiterspielen nach einem Neustart.
fn active_room(c: &Connection, account_id: i64) -> Result<Option<String>> {
    c.prepare_cached(
        "SELECT id FROM chess_rooms WHERE (white_id = ?1 OR black_id = ?1) AND status = 'playing' ORDER BY created_at DESC LIMIT 1",
    )?
    .query_row([account_id], |r| r.get(0))
    .optional()
}

/// So lange bleiben fertige Partien in der Historie, danach werden sie gelöscht
pub const HISTORY_DAYS: i64 = 30;

#[derive(Serialize)]
pub struct HistoryEntry {
    pub id: String,
    pub mode: String,
    /// "w" oder "b": die eigene Farbe
    pub color: &'static str,
    pub opponent: Option<RoomPlayer>,
    /// "win", "loss", "draw" oder "aborted", aus eigener Sicht
    pub outcome: &'static str,
    pub result_reason: Option<String>,
    pub move_count: i64,
    pub crown_delta: i64,
    pub finished_at: i64,
}

/// Die eigenen Online-Partien der letzten 30 Tage, neueste zuerst
pub fn history(c: &Connection, account_id: i64, now: i64) -> Result<Vec<HistoryEntry>> {
    let rows = c
        .prepare_cached(
            "SELECT id, mode, white_id, black_id, result, result_reason, move_count, white_crown_delta, black_crown_delta, updated_at
             FROM chess_rooms
             WHERE (white_id = ?1 OR black_id = ?1) AND status = 'finished' AND updated_at >= ?2
             ORDER BY updated_at DESC LIMIT 100",
        )?
        .query_map(params![account_id, now - HISTORY_DAYS * DAY], |r| {
            Ok((
                r.get::<_, String>(0)?, r.get::<_, String>(1)?, r.get::<_, Option<i64>>(2)?, r.get::<_, Option<i64>>(3)?,
                r.get::<_, Option<String>>(4)?, r.get::<_, Option<String>>(5)?, r.get::<_, i64>(6)?,
                r.get::<_, i64>(7)?, r.get::<_, i64>(8)?, r.get::<_, i64>(9)?,
            ))
        })?
        .collect::<Result<Vec<_>>>()?;
    rows.into_iter()
        .map(|(id, mode, white, black, result, reason, move_count, wd, bd, at)| {
            let white_me = white == Some(account_id);
            let mine = if white_me { "white" } else { "black" };
            let outcome = match (result.as_deref(), reason.as_deref()) {
                (_, Some("aborted")) => "aborted",
                (Some("draw"), _) => "draw",
                (Some(w), _) if w == mine => "win",
                _ => "loss",
            };
            Ok(HistoryEntry {
                opponent: load_room_player(c, if white_me { black } else { white })?,
                color: if white_me { "w" } else { "b" },
                crown_delta: if white_me { wd } else { bd },
                id, mode, outcome, result_reason: reason, move_count, finished_at: at,
            })
        })
        .collect()
}

fn insert_room(tx: &Transaction, mode: &str, status: &str, white: Option<i64>, black: Option<i64>, now: i64) -> Result<ChessRoom> {
    // Alte Partien aufräumen: fertige nach 30 Tagen (so weit reicht die Historie), offene Räume nach einem Tag
    tx.prepare_cached("DELETE FROM chess_rooms WHERE (status = 'finished' AND updated_at < ?1) OR (status = 'waiting' AND updated_at < ?2)")?
        .execute([now - HISTORY_DAYS * DAY, now - DAY])?;
    let code = generate_room_code(tx)?;
    tx.prepare_cached(
        "INSERT INTO chess_rooms(id, mode, status, white_id, black_id, fen, white_ms, black_ms, turn_at, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?7, ?8, ?8, ?8)",
    )?
    .execute(params![code, mode, status, white, black, START_FEN, CLOCK_MS, now])?;
    load_room(tx, &code, now)
}

fn generate_room_code(tx: &Transaction) -> Result<String> {
    const CHARS: &[u8] = b"ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let mut rng = rand::thread_rng();
    let dist = Uniform::new(0, CHARS.len());
    loop {
        let code: String = (0..6).map(|_| CHARS[rng.sample(dist)] as char).collect();
        let exists: Option<String> = tx
            .prepare_cached("SELECT id FROM chess_rooms WHERE id = ?1")?
            .query_row([&code], |r| r.get(0))
            .optional()?;
        if exists.is_none() {
            return Ok(code);
        }
    }
}

fn finalize_room_tx(tx: &Transaction, raw: &RawRoom, result: &str, reason: &str, now: i64) -> Result<()> {
    let (Some(white_id), Some(black_id)) = (raw.white_id, raw.black_id) else { return Ok(()) };
    let crowns = |id: i64| -> Result<i64> {
        ensure_profile_tx(tx, id, now)?;
        Ok(load_profile_conn(tx, id)?.crowns)
    };
    let (white_crowns, black_crowns) = (crowns(white_id)?, crowns(black_id)?);
    let ranked = raw.mode == "ranked";
    // Der Verlierer fällt nie unter MIN_CROWNS
    let lose = |crowns: i64| if ranked { clamp_crowns(crowns - pvp_stake(crowns)) - crowns } else { 0 };
    let win = |loser: i64| if ranked { pvp_stake(loser) } else { 0 };
    let (white_delta, black_delta, white_out, black_out) = match result {
        "white" => (win(black_crowns), lose(black_crowns), "win", "loss"),
        "black" => (lose(white_crowns), win(white_crowns), "loss", "win"),
        _ if reason == "aborted" => (0, 0, "", ""), // zählt für niemanden
        _ => (0, 0, "draw", "draw"),
    };
    add_result(tx, white_id, white_delta, white_out, now)?;
    add_result(tx, black_id, black_delta, black_out, now)?;

    let (white_ms, black_ms) = raw.clocks(now);
    tx.prepare_cached(
        "UPDATE chess_rooms
         SET status = 'finished', draw_offer_by = NULL, result = ?2, result_reason = ?3, white_crown_delta = ?4, black_crown_delta = ?5,
             white_ms = ?6, black_ms = ?7, updated_at = ?8, rev = rev + 1
         WHERE id = ?1",
    )?
    .execute(params![raw.id, result, reason, white_delta, black_delta, white_ms, black_ms, now])?;
    Ok(())
}

/// Beendet die Partie zu Lasten einer Seite. Vor dem zweiten Zug gilt sie als nie begonnen.
fn forfeit(tx: &Transaction, raw: &RawRoom, white_loses: bool, reason: &str, now: i64) -> Result<()> {
    if raw.move_count < 2 {
        return finalize_room_tx(tx, raw, "draw", "aborted", now);
    }
    let winner_alone = raw.game().is_some_and(|g| g.bare_king(!white_loses));
    let result = if reason == "timeout" && winner_alone { "draw" } else if white_loses { "black" } else { "white" };
    finalize_room_tx(tx, raw, result, reason, now)
}

/// Lädt eine laufende Partie zum Ändern.
fn playing_room(tx: &Transaction, account_id: i64, code: &str) -> std::result::Result<RawRoom, ChessErr> {
    let Some(raw) = load_raw_room(tx, code)? else { return Err(ChessErr::NotFound("Raum nicht gefunden.")) };
    if !raw.has(account_id) {
        return Err(ChessErr::Forbidden("Du spielst in diesem Raum nicht mit."));
    }
    if raw.status != "playing" {
        return Err(ChessErr::Conflict("Das Spiel läuft nicht mehr."));
    }
    Ok(raw)
}

// ── Matchmaking Queue ───────────────────────────────────────────────────────

pub enum QueueJoinResult {
    Waiting,
    Matched(Box<ChessRoom>),
}

/// Der Client ruft das alle 1,5 Sekunden auf: Das hält den Platz in der Suche warm und liefert die Partie, sobald es sie gibt.
pub fn queue_join(c: &mut Connection, account_id: i64, mode: &str, now: i64) -> Result<QueueJoinResult> {
    let tx = c.transaction_with_behavior(TransactionBehavior::Immediate)?;
    // Läuft noch eine Partie, geht es dort weiter
    if let Some(code) = active_room(&tx, account_id)? {
        return Ok(QueueJoinResult::Matched(Box::new(load_room(&tx, &code, now)?)));
    }
    ensure_profile_tx(&tx, account_id, now)?;
    let crowns = load_profile_conn(&tx, account_id)?.crowns;
    tx.prepare_cached("DELETE FROM chess_queue WHERE queued_at < ?1 OR account_id = ?2")?.execute([now - QUEUE_TTL_MS, account_id])?;
    let opponent: Option<i64> = tx
        .prepare_cached("SELECT account_id FROM chess_queue WHERE mode = ?1 ORDER BY abs(crowns - ?2), queued_at LIMIT 1")?
        .query_row(params![mode, crowns], |r| r.get(0))
        .optional()?;

    let result = if let Some(opponent) = opponent {
        tx.execute("DELETE FROM chess_queue WHERE account_id = ?1", [opponent])?;
        let (white, black) = if rand::thread_rng().gen_bool(0.5) { (account_id, opponent) } else { (opponent, account_id) };
        QueueJoinResult::Matched(Box::new(insert_room(&tx, mode, "playing", Some(white), Some(black), now)?))
    } else {
        tx.execute("INSERT INTO chess_queue(account_id, mode, crowns, queued_at) VALUES (?1, ?2, ?3, ?4)", params![account_id, mode, crowns, now])?;
        QueueJoinResult::Waiting
    };
    tx.commit()?;
    Ok(result)
}

/// Bricht die Suche ab und schließt eigene Räume, in denen noch niemand ist.
pub fn queue_leave(c: &Connection, account_id: i64) -> Result<()> {
    c.execute("DELETE FROM chess_queue WHERE account_id = ?1", [account_id])?;
    c.execute("DELETE FROM chess_rooms WHERE status = 'waiting' AND (white_id = ?1 OR black_id = ?1)", [account_id])?;
    Ok(())
}

/// Entfernt einen Spieler aus Warteschlange und laufender Online-Partie (z. B. bei Kick/Sperre).
pub fn kick_from_online(c: &mut Connection, account_id: i64, now: i64) -> Result<Option<String>> {
    queue_leave(c, account_id)?;
    let Some(code) = active_room(c, account_id)? else { return Ok(None) };
    let _ = room_resign(c, account_id, &code, now);
    Ok(Some(code))
}

pub fn active(c: &Connection, account_id: i64, now: i64) -> Result<Option<ChessRoom>> {
    active_room(c, account_id)?.map(|code| load_room(c, &code, now)).transpose()
}

// ── Private Rooms & Gameplay ────────────────────────────────────────────────

const BUSY: &str = "Du hast noch eine laufende Partie. Spiel sie erst zu Ende.";

pub fn room_create(c: &mut Connection, account_id: i64, mode: &str, color: &str, now: i64) -> std::result::Result<ChessRoom, ChessErr> {
    let tx = c.transaction_with_behavior(TransactionBehavior::Immediate)?;
    if active_room(&tx, account_id)?.is_some() {
        return Err(ChessErr::Conflict(BUSY));
    }
    ensure_profile_tx(&tx, account_id, now)?;
    queue_leave(&tx, account_id)?;
    let as_white = match color {
        "white" => true,
        "black" => false,
        _ => rand::thread_rng().gen_bool(0.5),
    };
    let (white, black) = if as_white { (Some(account_id), None) } else { (None, Some(account_id)) };
    let room = insert_room(&tx, mode, "waiting", white, black, now)?;
    tx.commit()?;
    Ok(room)
}

pub fn room_join(c: &mut Connection, account_id: i64, code: &str, now: i64) -> std::result::Result<ChessRoom, ChessErr> {
    let tx = c.transaction_with_behavior(TransactionBehavior::Immediate)?;
    if active_room(&tx, account_id)?.is_some() {
        return Err(ChessErr::Conflict(BUSY));
    }
    let Some(raw) = load_raw_room(&tx, code)? else { return Err(ChessErr::NotFound("Raum nicht gefunden.")) };
    if raw.has(account_id) {
        return Err(ChessErr::Conflict("Du bist bereits in diesem Raum."));
    }
    let host = raw.white_id.or(raw.black_id);
    let (Some(host), "waiting") = (host, raw.status.as_str()) else {
        return Err(ChessErr::Conflict("Dieser Raum ist bereits voll oder beendet."));
    };
    if active_room(&tx, host)?.is_some() {
        return Err(ChessErr::Conflict("Dein Gegner spielt gerade eine andere Partie."));
    }
    ensure_profile_tx(&tx, account_id, now)?;
    queue_leave(&tx, account_id)?;
    tx.prepare_cached(
        "UPDATE chess_rooms SET white_id = coalesce(white_id, ?2), black_id = coalesce(black_id, ?2),
                status = 'playing', turn_at = ?3, updated_at = ?3, rev = rev + 1
         WHERE id = ?1",
    )?
    .execute(params![code, account_id, now])?;
    let room = load_room(&tx, code, now)?;
    tx.commit()?;
    Ok(room)
}

/// Jeder mit dem Code darf den Raum sehen: Mitspieler und Zuschauer. Ändern dürfen ihn nur die Mitspieler
pub fn room_get(c: &Connection, code: &str, now: i64) -> std::result::Result<ChessRoom, ChessErr> {
    let Some(raw) = load_raw_room(c, code)? else { return Err(ChessErr::NotFound("Raum nicht gefunden.")) };
    Ok(hydrate_room(c, raw, now)?)
}

/// Beendet eine Partie, wenn die Zeit abgelaufen ist oder `gone` nicht mehr da ist. Sonst passiert nichts.
pub fn room_expire(c: &mut Connection, code: &str, gone: Option<i64>, now: i64) -> Result<ChessRoom> {
    let tx = c.transaction_with_behavior(TransactionBehavior::Immediate)?;
    let raw = load_raw_room(&tx, code)?.ok_or(rusqlite::Error::QueryReturnedNoRows)?;
    if raw.status == "playing" {
        let (white_ms, black_ms) = raw.clocks(now);
        if white_ms == 0 || black_ms == 0 {
            forfeit(&tx, &raw, white_ms == 0, "timeout", now)?;
        } else if let Some(gone) = gone {
            forfeit(&tx, &raw, raw.white_id == Some(gone), "abandoned", now)?;
        }
    }
    let room = load_room(&tx, code, now)?;
    tx.commit()?;
    Ok(room)
}

pub fn room_move(c: &mut Connection, account_id: i64, code: &str, uci: &str, expected: i64, now: i64) -> std::result::Result<ChessRoom, ChessErr> {
    let tx = c.transaction_with_behavior(TransactionBehavior::Immediate)?;
    let mut raw = playing_room(&tx, account_id, code)?;
    // Antwort ging verloren und das Handy schickt denselben Zug nochmal: kein Fehler
    if raw.move_count == expected + 1 && raw.moves.last().is_some_and(|m| m.uci == uci) {
        return Ok(hydrate_room(&tx, raw, now)?);
    }
    let white = raw.turn == "w";
    if (if white { raw.white_id } else { raw.black_id }) != Some(account_id) {
        return Err(ChessErr::Conflict("Du bist nicht am Zug."));
    }
    if raw.move_count != expected {
        return Err(ChessErr::Conflict("Der Spielstand hat sich geändert."));
    }
    let (white_ms, black_ms) = raw.clocks(now);
    if white_ms == 0 || black_ms == 0 {
        forfeit(&tx, &raw, white, "timeout", now)?;
    } else {
        let Some(mut game) = raw.game() else { return Err(ChessErr::Conflict("Diese Partie kann nicht fortgesetzt werden.")) };
        if !game.play(uci) {
            return Err(ChessErr::BadRequest("Dieser Zug ist nicht erlaubt."));
        }
        raw.moves.push(MoveEntry { uci: uci.to_string() });
        raw.move_count += 1;
        raw.turn = if game.white_to_move() { "w" } else { "b" }.into();
        (raw.white_ms, raw.black_ms) = if white { (white_ms + BONUS_MS, black_ms) } else { (white_ms, black_ms + BONUS_MS) };
        raw.turn_at = now;
        tx.prepare_cached(
            "UPDATE chess_rooms
             SET moves = ?2, turn = ?3, move_count = ?4, draw_offer_by = NULL, white_ms = ?5, black_ms = ?6, turn_at = ?7, updated_at = ?7, rev = rev + 1
             WHERE id = ?1",
        )?
        .execute(params![code, serde_json::to_string(&raw.moves).expect("Züge"), raw.turn, raw.move_count, raw.white_ms, raw.black_ms, now])?;
        if let Some((result, reason)) = game.over() {
            finalize_room_tx(&tx, &raw, result, reason, now)?;
        }
    }
    let room = load_room(&tx, code, now)?;
    tx.commit()?;
    Ok(room)
}

pub fn room_resign(c: &mut Connection, account_id: i64, code: &str, now: i64) -> std::result::Result<ChessRoom, ChessErr> {
    let tx = c.transaction_with_behavior(TransactionBehavior::Immediate)?;
    let raw = playing_room(&tx, account_id, code)?;
    forfeit(&tx, &raw, raw.white_id == Some(account_id), "resign", now)?;
    let room = load_room(&tx, code, now)?;
    tx.commit()?;
    Ok(room)
}

pub fn room_draw(c: &mut Connection, account_id: i64, code: &str, action: &str, now: i64) -> std::result::Result<ChessRoom, ChessErr> {
    let tx = c.transaction_with_behavior(TransactionBehavior::Immediate)?;
    let raw = playing_room(&tx, account_id, code)?;
    let theirs = raw.draw_offer_by.is_some_and(|by| by != account_id);
    let offer = match action {
        // Beide bieten an: dann ist man sich einig
        "offer" | "accept" if theirs => {
            finalize_room_tx(&tx, &raw, "draw", "draw_agreement", now)?;
            None
        }
        "offer" => Some(Some(account_id)),
        "decline" => Some(None),
        "accept" => return Err(ChessErr::Conflict("Es liegt kein Remis-Angebot vor.")),
        _ => return Err(ChessErr::BadRequest("Ungültige Remis-Aktion.")),
    };
    if let Some(by) = offer {
        tx.execute("UPDATE chess_rooms SET draw_offer_by = ?2, updated_at = ?3, rev = rev + 1 WHERE id = ?1", params![code, by, now])?;
    }
    let room = load_room(&tx, code, now)?;
    tx.commit()?;
    Ok(room)
}

// ── Leaderboard ─────────────────────────────────────────────────────────────

const VISIBLE_CHESS: &str = "FROM chess_profiles p JOIN accounts a ON a.id = p.account_id WHERE a.hidden = 0 AND coalesce(a.banned_until, 0) < unixepoch() * 1000";

/// Gleiche Form wie die Bestenlisten der anderen Spiele, damit die Game-Box sie überall zeigen kann.
pub fn leaderboard(c: &Connection, account_id: i64, limit: i64, excluded: &[String]) -> Result<db::BoardView> {
    let excluded_json = serde_json::to_string(excluded).unwrap_or_else(|_| "[]".into());
    let entries = c
        .prepare_cached(&format!("SELECT a.id, a.name, a.avatar, p.crowns {VISIBLE_CHESS} AND a.name_key NOT IN (SELECT value FROM json_each(?2)) ORDER BY p.crowns DESC, p.wins DESC, p.updated_at LIMIT ?1"))?
        .query_map(params![limit, excluded_json], |r| Ok(db::Entry { rank: 0, me: r.get::<_, i64>(0)? == account_id, name: r.get(1)?, avatar: r.get(2)?, score: r.get::<_, i64>(3)? as f64 }))?
        .enumerate()
        .map(|(i, e)| e.map(|e| db::Entry { rank: i as i64 + 1, ..e }))
        .collect::<Result<Vec<_>>>()?;
    let total = c
        .prepare_cached(&format!("SELECT count(*) {VISIBLE_CHESS} AND a.name_key NOT IN (SELECT value FROM json_each(?1))"))?
        .query_row([&excluded_json], |r| r.get(0))?;
    let mine: Option<(String, i64, i64, i64, i64)> = c
        .prepare_cached(&format!("SELECT a.name, a.avatar, p.crowns, p.wins, p.updated_at {VISIBLE_CHESS} AND a.id = ?1 AND a.name_key NOT IN (SELECT value FROM json_each(?2))"))?
        .query_row(params![account_id, excluded_json], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?)))
        .optional()?;
    let me = match mine {
        None => None,
        Some((name, avatar, crowns, wins, at)) => {
            let better: i64 = c
                .prepare_cached(&format!("SELECT count(*) {VISIBLE_CHESS} AND (p.crowns, p.wins, -p.updated_at) > (?1, ?2, -?3) AND a.name_key NOT IN (SELECT value FROM json_each(?4))"))?
                .query_row(params![crowns, wins, at, excluded_json], |r| r.get(0))?;
            Some(db::Entry { rank: better + 1, name, avatar, score: crowns as f64, me: true })
        }
    };
    Ok(db::BoardView { id: "easy-chess.crowns", title: "Kronen", unit: "Kronen aus gewerteten Partien", total, entries, me })
}

// ── Tests ───────────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db;

    fn test_db() -> Connection {
        let c = Connection::open_in_memory().unwrap();
        c.pragma_update(None, "foreign_keys", "ON").unwrap();
        db::migrate(&c).unwrap();
        c
    }

    #[test]
    fn rank_ladder_boundaries() {
        assert_eq!(rank_info(-15).rank_label, "Newbie");
        assert_eq!(rank_info(-10).rank_label, "Newbie");
        assert_eq!(rank_info(2).rank_label, "Newbie");
        assert_eq!(rank_info(3).rank_label, "Newbie+");
        assert_eq!(rank_info(6).rank_label, "Newbie++");
        assert_eq!(rank_info(10).rank_label, "Player");
        assert_eq!(rank_info(15).rank_label, "Player+");
        assert_eq!(rank_info(20).rank_label, "Player++");
        assert_eq!(rank_info(25).rank_label, "Pro");
        assert_eq!(rank_info(33).rank_label, "Pro+");
        assert_eq!(rank_info(41).rank_label, "Pro++");
        assert_eq!(rank_info(50).rank_label, "Advanced");
        assert_eq!(rank_info(67).rank_label, "Advanced+");
        assert_eq!(rank_info(83).rank_label, "Advanced++");
        assert_eq!(rank_info(100).rank_label, "Elite");
        assert_eq!(rank_info(117).rank_label, "Elite+");
        assert_eq!(rank_info(133).rank_label, "Elite++");
        assert_eq!(rank_info(150).rank_label, "Master");
        assert_eq!(rank_info(183).rank_label, "Master+");
        assert_eq!(rank_info(216).rank_label, "Master++");
        assert_eq!(rank_info(250).rank_label, "Grandmaster");
        assert_eq!(rank_info(300).rank_label, "Grandmaster+");
        assert_eq!(rank_info(350).rank_label, "Grandmaster++");
    }

    fn profile(c: &mut Connection, id: i64) -> ChessProfile {
        get_or_init_profile(c, id, 1).unwrap()
    }
    fn moves(s: &str) -> Vec<String> {
        s.split_whitespace().map(String::from).collect()
    }
    const BLACK_MATES: &str = "f2f3 e7e5 g2g4 d8h4";

    #[test]
    fn bot_games_are_checked_and_count_once() {
        let mut c = test_db();
        let id = db::create_account(&c, "alice", "x", 0, 1).unwrap().unwrap().id;
        assert!(matches!(bot_finish(&mut c, id, &moves(BLACK_MATES), false, 9_000), Err(ChessErr::Conflict(_))));

        bot_start(&c, id, false, 1_000).unwrap();
        assert!(matches!(bot_finish(&mut c, id, &moves(BLACK_MATES), false, 1_001), Err(ChessErr::BadRequest(_)))); // zu schnell
        assert!(matches!(bot_finish(&mut c, id, &moves("e2e5"), true, 9_000), Err(ChessErr::BadRequest(_))));
        assert!(matches!(bot_finish(&mut c, id, &moves("e2e4"), false, 9_000), Err(ChessErr::BadRequest(_)))); // läuft noch
        assert_eq!(bot_finish(&mut c, id, &moves(BLACK_MATES), false, 9_000).unwrap().crown_delta, 1);
        assert!(matches!(bot_finish(&mut c, id, &moves(BLACK_MATES), false, 9_001), Err(ChessErr::Conflict(_))));

        for _ in 0..15 {
            bot_start(&c, id, true, 1).unwrap();
            bot_finish(&mut c, id, &[], true, 2).unwrap();
        }
        assert_eq!((profile(&mut c, id).crowns, profile(&mut c, id).losses), (MIN_CROWNS, 15));

        c.execute("UPDATE chess_profiles SET crowns = 100", []).unwrap();
        bot_start(&c, id, false, 1).unwrap();
        let unranked = bot_finish(&mut c, id, &moves(BLACK_MATES), false, 9_000).unwrap();
        assert_eq!((unranked.ranked_applied, unranked.profile.crowns, unranked.profile.wins), (false, 100, 2));
    }

    #[test]
    fn matchmaking_and_pvp_crown_transfer() {
        let mut c = test_db();
        let a = db::create_account(&c, "alice", "x", 0, 1).unwrap().unwrap().id;
        let b = db::create_account(&c, "bob", "x", 0, 1).unwrap().unwrap().id;

        get_or_init_profile(&mut c, a, 1).unwrap();
        get_or_init_profile(&mut c, b, 1).unwrap();
        // Make Alice a Master (160 crowns) and Bob a Pro (30 crowns).
        c.execute("UPDATE chess_profiles SET crowns = 160 WHERE account_id = ?1", [a]).unwrap();
        c.execute("UPDATE chess_profiles SET crowns = 30 WHERE account_id = ?1", [b]).unwrap();

        assert!(matches!(queue_join(&mut c, a, "ranked", 10).unwrap(), QueueJoinResult::Waiting));
        let room = match queue_join(&mut c, b, "ranked", 11).unwrap() {
            QueueJoinResult::Matched(r) => r,
            QueueJoinResult::Waiting => panic!("expected match"),
        };
        let QueueJoinResult::Matched(polled) = queue_join(&mut c, a, "ranked", 12).unwrap() else { panic!("expected A to see match") };
        assert_eq!(room.id, polled.id);
        let (wid, bid) = (room.white.as_ref().unwrap().account_id, room.black.as_ref().unwrap().account_id);
        room_move(&mut c, wid, &room.id, "e2e4", 0, 12).unwrap();
        room_move(&mut c, bid, &room.id, "e7e5", 1, 12).unwrap();

        // Whoever is White resigns -> Black wins.
        let white_id = room.white.as_ref().unwrap().account_id;
        let finished = room_resign(&mut c, white_id, &room.id, 12).unwrap();
        assert_eq!(finished.status, "finished");
        assert_eq!(finished.result.as_deref(), Some("black"));
        assert_eq!(finished.result_reason.as_deref(), Some("resign"));

        let pa = get_or_init_profile(&mut c, a, 13).unwrap();
        let pb = get_or_init_profile(&mut c, b, 13).unwrap();
        if white_id == a {
            // Master lost to Pro -> loser is Master (tier 5 => 5 crowns)
            assert_eq!(pa.crowns, 155);
            assert_eq!(pb.crowns, 35);
        } else {
            // Pro lost to Master -> loser is Pro (tier 2 => 2 crowns)
            assert_eq!(pa.crowns, 162);
            assert_eq!(pb.crowns, 28);
        }
    }

    /// Zwei Spieler in einem laufenden Raum, a hat Weiß.
    fn pair(c: &mut Connection, mode: &str) -> (i64, i64, String) {
        let a = db::create_account(c, "alice", "x", 0, 1).unwrap().unwrap().id;
        let b = db::create_account(c, "bob", "x", 0, 1).unwrap().unwrap().id;
        let room = room_create(c, a, mode, "white", 10).unwrap();
        assert!(matches!(room_join(c, a, &room.id, 11), Err(ChessErr::Conflict(_))));
        assert_eq!(room_join(c, b, &room.id, 12).unwrap().status, "playing");
        (a, b, room.id)
    }

    #[test]
    fn server_decides_moves_and_checkmate() {
        let mut c = test_db();
        let (a, b, id) = pair(&mut c, "ranked");
        assert!(matches!(room_move(&mut c, b, &id, "e7e5", 0, 13), Err(ChessErr::Conflict(_)))); // nicht dran
        assert!(matches!(room_move(&mut c, a, &id, "e2e5", 0, 13), Err(ChessErr::BadRequest(_)))); // nicht erlaubt
        for (i, m) in moves(BLACK_MATES).iter().enumerate() {
            let who = if i % 2 == 0 { a } else { b };
            let room = room_move(&mut c, who, &id, m, i as i64, 14).unwrap();
            assert_eq!(room.status == "finished", i == 3);
            if i == 0 {
                assert_eq!(room_move(&mut c, who, &id, m, 0, 14).unwrap().move_count, 1); // doppelt geschickt
            }
        }
        let room = room_get(&c, &id, 15).unwrap();
        assert_eq!((room.result.as_deref(), room.result_reason.as_deref()), (Some("black"), Some("checkmate")));
        assert_eq!((profile(&mut c, a).crowns, profile(&mut c, b).crowns), (-1, 1));
        // Historie: beide sehen die Partie aus ihrer Sicht, nach 30 Tagen ist sie weg
        let (ha, hb) = (history(&c, a, 16).unwrap(), history(&c, b, 16).unwrap());
        assert_eq!((ha.len(), ha[0].outcome, ha[0].crown_delta, ha[0].color), (1, "loss", -1, "w"));
        assert_eq!((hb[0].outcome, hb[0].opponent.as_ref().unwrap().account_id), ("win", a));
        assert!(history(&c, a, 15 + HISTORY_DAYS * DAY + 1).unwrap().is_empty());
        // Zuschauer sehen den Raum, spielen aber nicht mit und dürfen nichts ändern
        let stranger = db::create_account(&c, "eve", "x", 0, 1).unwrap().unwrap().id;
        assert!(room.has(a) && room.has(b) && !room.has(stranger));
        assert!(matches!(room_resign(&mut c, stranger, &id, 16), Err(_)));
    }

    #[test]
    fn draws_need_both_players() {
        let mut c = test_db();
        let (a, b, id) = pair(&mut c, "unranked");
        assert_eq!(room_draw(&mut c, a, &id, "offer", 15).unwrap().draw_offer_by, Some(a));
        assert!(matches!(room_draw(&mut c, a, &id, "accept", 16), Err(ChessErr::Conflict(_))));
        let drawn = room_draw(&mut c, b, &id, "accept", 17).unwrap();
        assert_eq!(drawn.result_reason.as_deref(), Some("draw_agreement"));
        assert_eq!(profile(&mut c, a).draws, 1);
    }

    #[test]
    fn clocks_end_games_and_unstarted_games_do_not_count() {
        let mut c = test_db();
        let (a, b, id) = pair(&mut c, "ranked");
        assert_eq!(room_expire(&mut c, &id, None, 1_000).unwrap().status, "playing");
        assert_eq!(room_expire(&mut c, &id, Some(b), 1_000).unwrap().result_reason.as_deref(), Some("aborted"));
        assert_eq!((profile(&mut c, a).crowns, profile(&mut c, b).losses), (0, 0));

        let id = room_create(&mut c, a, "ranked", "white", 2_000).unwrap().id;
        room_join(&mut c, b, &id, 2_000).unwrap();
        let first = room_move(&mut c, a, &id, "e2e4", 0, 12_000).unwrap();
        assert_eq!((first.white_ms, first.black_ms), (CLOCK_MS - 10_000 + BONUS_MS, CLOCK_MS));
        room_move(&mut c, b, &id, "e7e5", 1, 12_000).unwrap();
        // Zu spät gezogen: verloren, auch wenn der Zug erlaubt wäre
        let late = room_move(&mut c, a, &id, "g1f3", 2, 12_000 + CLOCK_MS).unwrap();
        assert_eq!((late.result.as_deref(), late.result_reason.as_deref()), (Some("black"), Some("timeout")));
    }

    #[test]
    fn leaderboard_orders_and_filters_hidden() {
        let mut c = test_db();
        let a = db::create_account(&c, "alice", "x", 0, 1).unwrap().unwrap().id;
        let b = db::create_account(&c, "bob", "x", 0, 1).unwrap().unwrap().id;
        get_or_init_profile(&mut c, a, 1).unwrap();
        get_or_init_profile(&mut c, b, 1).unwrap();
        c.execute("UPDATE chess_profiles SET crowns = 50, wins = 5 WHERE account_id = ?1", [a]).unwrap();
        c.execute("UPDATE chess_profiles SET crowns = 80, wins = 8 WHERE account_id = ?1", [b]).unwrap();

        let lb = leaderboard(&c, a, 10, &[]).unwrap();
        assert_eq!(lb.entries.len(), 2);
        assert_eq!(lb.entries[0].name, "bob");
        assert_eq!(lb.me.as_ref().unwrap().rank, 2);
        assert_eq!(lb.total, 2);

        let excluded = vec!["bob".to_string()];
        let lb_excl = leaderboard(&c, b, 10, &excluded).unwrap();
        assert_eq!(lb_excl.total, 1);
        assert_eq!(lb_excl.entries.len(), 1);
        assert_eq!(lb_excl.entries[0].name, "alice");
        assert!(lb_excl.me.is_none());

        db::set_profile(&c, b, None, Some(true)).unwrap();
        let lb2 = leaderboard(&c, a, 10, &[]).unwrap();
        assert_eq!(lb2.entries.len(), 1);
        assert_eq!(lb2.me.as_ref().unwrap().rank, 1);
    }
}
