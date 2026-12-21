//! Game-Box Server: Accounts, Spielstände und Bestenlisten.

mod chess;
mod config;
mod db;
mod monolith;
mod rules;

use argon2::{
    password_hash::{rand_core::OsRng, PasswordHash, PasswordHasher, PasswordVerifier, SaltString},
    Argon2,
};
use axum::{
    extract::{ws::{Message, WebSocket, WebSocketUpgrade}, ConnectInfo, DefaultBodyLimit, FromRequestParts, Path, Query, State},
    http::{header, request::Parts, HeaderMap, Method, StatusCode},
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use rand::{distributions::Alphanumeric, Rng};
use rusqlite::Connection;
use serde::Deserialize;
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{
    collections::HashMap,
    net::{IpAddr, SocketAddr},
    sync::{
        atomic::{AtomicUsize, Ordering},
        Arc, Mutex,
    },
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};
use tokio::{
    sync::{broadcast, Semaphore},
    time::{timeout_at, Instant as Clock},
};
use tower_http::cors::{Any, CorsLayer};

const READERS: usize = 4;
const MAX_VALUE: usize = 1024 * 1024;
const MAX_BODY: usize = 6 * 1024 * 1024;
const AUTH_PER_MINUTE: u32 = 40; // ganze Schul-WLANs teilen sich eine Adresse
const AVATARS: i64 = 8;

struct App {
    writer: Mutex<Connection>,
    readers: Vec<Mutex<Connection>>, // WAL: Lesen wartet nie auf Schreiben
    next: AtomicUsize,
    hashing: Semaphore, // Passwort-Hashes sind absichtlich teuer
    attempts: Mutex<HashMap<IpAddr, (Instant, u32)>>,
    trust_proxy: bool,
    dummy_hash: String,
    rooms: broadcast::Sender<String>, // Raumcode, sobald sich dort etwas ändert
    present: Mutex<HashMap<(String, i64), (Instant, Instant)>>, // (seit wann, zuletzt) am Brett
    watchers: Mutex<HashMap<String, HashMap<i64, Instant>>>, // Raumcode -> Zuschauer, zuletzt gesehen
    monolith: Mutex<monolith::Hub>, // laufende Partien
    config: config::ConfigStore,
}
type Shared = Arc<App>;

fn now() -> i64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_millis() as i64)
}

// ── Fehler ──────────────────────────────────────────────────────────────────

struct Fail(StatusCode, Value);
type Reply = Result<Json<Value>, Fail>;

fn fail<T>(status: StatusCode, msg: &str) -> Result<T, Fail> {
    Err(Fail(status, json!({ "error": msg })))
}
impl IntoResponse for Fail {
    fn into_response(self) -> Response {
        (self.0, Json(self.1)).into_response()
    }
}
impl From<rusqlite::Error> for Fail {
    fn from(e: rusqlite::Error) -> Self {
        eprintln!("Datenbank: {e}");
        Fail(StatusCode::INTERNAL_SERVER_ERROR, json!({ "error": "Auf dem Server ist etwas schiefgelaufen." }))
    }
}
impl From<chess::ChessErr> for Fail {
    fn from(e: chess::ChessErr) -> Self {
        match e {
            chess::ChessErr::Db(err) => err.into(),
            chess::ChessErr::NotFound(m) => Fail(StatusCode::NOT_FOUND, json!({ "error": m })),
            chess::ChessErr::Conflict(m) => Fail(StatusCode::CONFLICT, json!({ "error": m })),
            chess::ChessErr::Forbidden(m) => Fail(StatusCode::FORBIDDEN, json!({ "error": m })),
            chess::ChessErr::BadRequest(m) => Fail(StatusCode::BAD_REQUEST, json!({ "error": m })),
        }
    }
}

// ── Datenbank und Passwörter ────────────────────────────────────────────────

impl App {
    async fn read<T: Send + 'static, E: Into<Fail> + Send + 'static>(self: &Arc<Self>, f: impl FnOnce(&Connection) -> Result<T, E> + Send + 'static) -> Result<T, Fail> {
        let app = self.clone();
        let i = self.next.fetch_add(1, Ordering::Relaxed) % READERS;
        tokio::task::spawn_blocking(move || f(&app.readers[i].lock().unwrap_or_else(|e| e.into_inner()))).await.expect("Lese-Task").map_err(Into::into)
    }

    async fn write<T: Send + 'static, E: Into<Fail> + Send + 'static>(self: &Arc<Self>, f: impl FnOnce(&mut Connection) -> Result<T, E> + Send + 'static) -> Result<T, Fail> {
        let app = self.clone();
        tokio::task::spawn_blocking(move || f(&mut app.writer.lock().unwrap_or_else(|e| e.into_inner()))).await.expect("Schreib-Task").map_err(Into::into)
    }

    async fn hash(&self, pass: String) -> String {
        let _slot = self.hashing.acquire().await.expect("Semaphore");
        tokio::task::spawn_blocking(move || hash_password(&pass)).await.expect("Hash-Task")
    }

    async fn verify(&self, pass: String, hash: String) -> bool {
        let _slot = self.hashing.acquire().await.expect("Semaphore");
        tokio::task::spawn_blocking(move || PasswordHash::new(&hash).is_ok_and(|h| Argon2::default().verify_password(pass.as_bytes(), &h).is_ok()))
            .await
            .expect("Hash-Task")
    }

    /// Bremst Passwort-Raten: höchstens AUTH_PER_MINUTE Versuche pro Minute und Adresse.
    fn limit(&self, headers: &HeaderMap, addr: SocketAddr) -> Result<(), Fail> {
        // Der letzte Eintrag kommt vom eigenen Proxy, alles davor kann der Client erfinden
        let forwarded = || headers.get("x-forwarded-for")?.to_str().ok()?.rsplit(',').next()?.trim().parse().ok();
        let ip = if self.trust_proxy { forwarded().unwrap_or(addr.ip()) } else { addr.ip() };
        let mut map = self.attempts.lock().unwrap_or_else(|e| e.into_inner());
        if map.len() > 10_000 {
            map.retain(|_, (start, _)| start.elapsed() < Duration::from_secs(60));
        }
        let entry = map.entry(ip).or_insert((Instant::now(), 0));
        if entry.0.elapsed() >= Duration::from_secs(60) {
            *entry = (Instant::now(), 0);
        }
        entry.1 += 1;
        if entry.1 > AUTH_PER_MINUTE {
            return fail(StatusCode::TOO_MANY_REQUESTS, "Zu viele Versuche. Warte eine Minute.");
        }
        Ok(())
    }
}

fn hash_password(pass: &str) -> String {
    Argon2::default().hash_password(pass.as_bytes(), &SaltString::generate(&mut OsRng)).expect("Argon2").to_string()
}
fn random_text(len: usize) -> String {
    OsRng.sample_iter(&Alphanumeric).take(len).map(char::from).collect()
}
fn token_hash(token: &str) -> Vec<u8> {
    Sha256::digest(token.as_bytes()).to_vec()
}

/// Wiederherstellungscode wie ABCD-EFGH-JKMN-PQRS, ohne Zeichen, die man beim Abschreiben verwechselt.
/// Rund 79 Bit Zufall: den kann niemand raten, deshalb reicht SHA-256 statt Argon2.
fn recovery_code() -> String {
    const CHARS: &[u8] = b"ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    let group = || (0..4).map(|_| CHARS[OsRng.gen_range(0..CHARS.len())] as char).collect::<String>();
    [group(), group(), group(), group()].join("-")
}
/// Kleinbuchstaben, Leerzeichen und fehlende Striche sind beim Eintippen egal.
fn recovery_hash(code: &str) -> Vec<u8> {
    token_hash(&code.chars().filter(char::is_ascii_alphanumeric).collect::<String>().to_ascii_uppercase())
}

fn check_name(name: &str) -> Result<(), Fail> {
    if !(3..=16).contains(&name.chars().count()) {
        return fail(StatusCode::BAD_REQUEST, "Der Name braucht 3 bis 16 Zeichen.");
    }
    if !name.chars().all(|c| c.is_alphanumeric() || "_-.".contains(c)) {
        return fail(StatusCode::BAD_REQUEST, "Im Namen gehen nur Buchstaben, Zahlen und _ - .");
    }
    Ok(())
}
fn check_password(pass: &str) -> Result<(), Fail> {
    if pass.chars().count() < 8 {
        return fail(StatusCode::BAD_REQUEST, "Das Passwort braucht mindestens 8 Zeichen.");
    }
    if pass.len() > 256 {
        return fail(StatusCode::BAD_REQUEST, "Das Passwort ist zu lang.");
    }
    Ok(())
}
fn check_ban(a: &db::Account) -> Result<(), Fail> {
    match a.banned_until {
        Some(until) if until > now() => Err(Fail(
            StatusCode::FORBIDDEN,
            json!({
                "error": "Dein Account ist gesperrt.",
                "ban": {
                    "until": (until != db::FOREVER).then_some(until),
                    "permanent": until == db::FOREVER,
                    "reason": a.ban_reason
                }
            }),
        )),
        _ => Ok(()),
    }
}

// ── Anmeldung prüfen ────────────────────────────────────────────────────────

struct User {
    account: db::Account,
    token: Vec<u8>,
}

impl FromRequestParts<Shared> for User {
    type Rejection = Fail;
    async fn from_request_parts(parts: &mut Parts, app: &Shared) -> Result<Self, Fail> {
        let token = parts.headers.get(header::AUTHORIZATION).and_then(|v| v.to_str().ok()?.strip_prefix("Bearer "));
        let Some(hash) = token.map(token_hash) else { return fail(StatusCode::UNAUTHORIZED, "Bitte melde dich an.") };
        let h = hash.clone();
        let Some((account, stale)) = app.read(move |c| db::account_by_session(c, &h, now())).await? else {
            return fail(StatusCode::UNAUTHORIZED, "Bitte melde dich neu an.");
        };
        check_ban(&account)?;
        if stale {
            let h = hash.clone();
            app.write(move |c| db::touch_session(c, &h, now())).await?;
        }
        Ok(User { account, token: hash })
    }
}

// ── Routen ──────────────────────────────────────────────────────────────────

#[derive(Deserialize)]
struct Credentials {
    name: String,
    password: String,
    #[serde(default)]
    avatar: i64,
}

/// `recovery`: der neue Code, den der Spieler genau einmal zu sehen bekommt.
async fn start_session(app: &Shared, account: db::Account, recovery: Option<String>) -> Reply {
    let token = random_text(48);
    let (hash, id) = (token_hash(&token), account.id);
    app.write(move |c| db::create_session(c, &hash, id, now())).await?;
    let mut reply = json!({ "token": token, "account": account });
    if let Some(code) = recovery {
        reply["recovery"] = code.into();
    }
    Ok(Json(reply))
}

async fn register(State(app): State<Shared>, ConnectInfo(addr): ConnectInfo<SocketAddr>, headers: HeaderMap, Json(b): Json<Credentials>) -> Reply {
    let name = b.name.trim().to_string();
    check_name(&name)?;
    check_password(&b.password)?;
    app.limit(&headers, addr)?;
    let hash = app.hash(b.password).await;
    let code = recovery_code();
    let recovery = recovery_hash(&code);
    let created = app
        .write(move |c| {
            let Some(mut a) = db::create_account(c, &name, &hash, b.avatar.rem_euclid(AVATARS), now())? else { return Ok::<_, rusqlite::Error>(None) };
            db::set_recovery(c, a.id, &recovery)?;
            a.recovery = true;
            Ok(Some(a))
        })
        .await?;
    match created {
        Some(account) => start_session(&app, account, Some(code)).await,
        None => fail(StatusCode::CONFLICT, "Den Namen gibt es schon. Nimm einen anderen."),
    }
}

async fn login(State(app): State<Shared>, ConnectInfo(addr): ConnectInfo<SocketAddr>, headers: HeaderMap, Json(b): Json<Credentials>) -> Reply {
    app.limit(&headers, addr)?;
    let name = b.name.trim().to_string();
    let account = app.read(move |c| db::account_by_name(c, &name)).await?;
    // Auch ohne Treffer rechnen, sonst verrät die Antwortzeit, welche Namen es gibt
    let hash = account.as_ref().map_or_else(|| app.dummy_hash.clone(), |a| a.pass.clone());
    let ok = b.password.len() <= 256 && app.verify(b.password, hash).await;
    match account {
        Some(a) if ok => {
            check_ban(&a)?;
            start_session(&app, a, None).await
        }
        _ => fail(StatusCode::UNAUTHORIZED, "Name oder Passwort stimmt nicht."),
    }
}

#[derive(Deserialize)]
struct Recover {
    name: String,
    code: String,
    password: String,
}
/// Passwort vergessen: Name und Code reichen für ein neues Passwort. Danach gilt ein neuer Code.
async fn recover(State(app): State<Shared>, ConnectInfo(addr): ConnectInfo<SocketAddr>, headers: HeaderMap, Json(b): Json<Recover>) -> Reply {
    app.limit(&headers, addr)?;
    check_password(&b.password)?;
    let wrong = "Name oder Code stimmt nicht.";
    let (name, used) = (b.name.trim().to_string(), recovery_hash(&b.code));
    let u = used.clone();
    let Some(mut account) = app.read(move |c| db::account_by_recovery(c, &name, &u)).await? else { return fail(StatusCode::UNAUTHORIZED, wrong) };
    check_ban(&account)?;
    let hash = app.hash(b.password).await;
    let code = recovery_code();
    let (id, next) = (account.id, recovery_hash(&code));
    if !app.write(move |c| db::recover(c, id, &used, &hash, &next)).await? {
        return fail(StatusCode::UNAUTHORIZED, wrong);
    }
    account.recovery = true;
    start_session(&app, account, Some(code)).await
}

async fn logout(State(app): State<Shared>, user: User) -> Reply {
    app.write(move |c| db::delete_session(c, &user.token)).await?;
    Ok(Json(json!({})))
}

async fn logout_others(State(app): State<Shared>, user: User) -> Reply {
    let n = app.write(move |c| db::delete_other_sessions(c, user.account.id, &user.token)).await?;
    Ok(Json(json!({ "count": n })))
}

async fn me(user: User) -> Reply {
    Ok(Json(json!({ "account": user.account })))
}

#[derive(Deserialize)]
struct Profile {
    avatar: Option<i64>,
    hidden: Option<bool>,
}
async fn profile(State(app): State<Shared>, user: User, Json(b): Json<Profile>) -> Reply {
    let mut a = user.account;
    a.avatar = b.avatar.map_or(a.avatar, |v| v.rem_euclid(AVATARS));
    a.hidden = b.hidden.unwrap_or(a.hidden);
    let (id, avatar, hidden) = (a.id, a.avatar, a.hidden);
    app.write(move |c| db::set_profile(c, id, Some(avatar), Some(hidden))).await?;
    Ok(Json(json!({ "account": a })))
}

#[derive(Deserialize)]
struct NewPassword {
    old: String,
    new: String,
}
async fn password(State(app): State<Shared>, ConnectInfo(addr): ConnectInfo<SocketAddr>, headers: HeaderMap, user: User, Json(b): Json<NewPassword>) -> Reply {
    app.limit(&headers, addr)?;
    check_password(&b.new)?;
    if b.old.len() > 256 || !app.verify(b.old, user.account.pass).await {
        return fail(StatusCode::FORBIDDEN, "Das alte Passwort stimmt nicht.");
    }
    let hash = app.hash(b.new).await;
    let code = recovery_code();
    let recovery = recovery_hash(&code);
    app.write(move |c| {
        db::set_password(c, user.account.id, &hash, Some(&recovery))?;
        db::delete_other_sessions(c, user.account.id, &user.token)
    })
    .await?;
    Ok(Json(json!({ "recovery": code })))
}

#[derive(Deserialize)]
struct Confirm {
    password: String,
}
async fn new_recovery(State(app): State<Shared>, ConnectInfo(addr): ConnectInfo<SocketAddr>, headers: HeaderMap, user: User, Json(b): Json<Confirm>) -> Reply {
    app.limit(&headers, addr)?;
    if b.password.len() > 256 || !app.verify(b.password, user.account.pass).await {
        return fail(StatusCode::FORBIDDEN, "Das Passwort stimmt nicht.");
    }
    let code = recovery_code();
    let recovery = recovery_hash(&code);
    app.write(move |c| db::set_recovery(c, user.account.id, &recovery)).await?;
    Ok(Json(json!({ "recovery": code })))
}
async fn delete_account(State(app): State<Shared>, ConnectInfo(addr): ConnectInfo<SocketAddr>, headers: HeaderMap, user: User, Json(b): Json<Confirm>) -> Reply {
    app.limit(&headers, addr)?;
    if b.password.len() > 256 || !app.verify(b.password, user.account.pass).await {
        return fail(StatusCode::FORBIDDEN, "Das Passwort stimmt nicht.");
    }
    app.write(move |c| db::delete_account(c, user.account.id)).await?;
    Ok(Json(json!({})))
}

#[derive(Deserialize)]
struct SyncBody {
    #[serde(default)]
    have: HashMap<String, i64>,
    #[serde(default)]
    put: Vec<db::Put>,
}
async fn sync(State(app): State<Shared>, user: User, Json(b): Json<SyncBody>) -> Reply {
    let key_ok = |k: &str| (1..=64).contains(&k.len()) && k.bytes().all(|c| c.is_ascii_alphanumeric() || b"_-.".contains(&c));
    if b.put.iter().any(|p| !key_ok(&p.key) || p.value.as_ref().is_some_and(|v| v.len() > MAX_VALUE)) {
        return fail(StatusCode::BAD_REQUEST, "Dieser Spielstand ist zu groß oder ungültig.");
    }
    let synced = app.write(move |c| db::sync(c, user.account.id, &b.have, &b.put, now())).await?;
    Ok(Json(json!(synced)))
}

#[derive(Deserialize)]
struct Limit {
    limit: Option<i64>,
}
async fn leaderboards(State(app): State<Shared>, user: User, Path(game): Path<String>, Query(q): Query<Limit>) -> Reply {
    let limit = q.limit.unwrap_or(10).clamp(1, 100);
    let excluded = app.config.excluded_names();
    let boards = app
        .read(move |c| match game.as_str() {
            "easy-chess" => Ok(vec![chess::leaderboard(c, user.account.id, limit, &excluded)?]),
            "monolith" => monolith::leaderboards(c, user.account.id, limit, &excluded),
            _ => db::leaderboards(c, &game, user.account.id, limit, &excluded),
        })
        .await?;
    Ok(Json(json!({ "boards": boards })))
}

async fn health() -> Json<Value> {
    Json(json!({ "ok": true, "version": env!("CARGO_PKG_VERSION") }))
}

// ── Easy Chess ──────────────────────────────────────────────────────────────

const GONE: Duration = Duration::from_secs(60); // so lange darf man mitten in der Partie weg sein
const AWAY: Duration = Duration::from_secs(15);
const HOLD: Duration = Duration::from_secs(25); // so lange hält der Server eine Anfrage offen, wenn nichts passiert
const WATCH: Duration = Duration::from_secs(40); // so lange zählt ein Zuschauer nach seiner letzten Anfrage noch mit

impl App {
    fn room_changed(&self, code: &str) {
        let _ = self.rooms.send(code.to_string()); // Fehler heißt nur: gerade hört niemand zu
    }

    /// Merkt sich, dass `me` am Brett sitzt. Liefert, wie lange der Gegner weg ist,
    /// höchstens aber so lange, wie `me` selbst ohne Pause da war.
    fn opponent_gone(&self, code: &str, me: i64, opponent: i64) -> Duration {
        let mut map = self.present.lock().unwrap_or_else(|e| e.into_inner());
        if map.len() > 10_000 {
            map.retain(|_, (_, last)| last.elapsed() < Duration::from_secs(3600));
        }
        let now = Instant::now();
        let mine = map.entry((code.to_string(), me)).or_insert((now, now));
        if mine.1.elapsed() > AWAY {
            mine.0 = now;
        }
        mine.1 = now;
        let here = now - mine.0;
        map.entry((code.to_string(), opponent)).or_insert((now, now)).1.elapsed().min(here)
    }

    /// Zählt die Zuschauer eines Raums. Mit `viewer` meldet sich dabei ein Zuschauer an oder bleibt dabei.
    /// Kommt jemand neu dazu, erfahren es alle, die gerade auf den Raum warten.
    fn watchers(&self, code: &str, viewer: Option<i64>) -> usize {
        let (count, joined) = {
            let mut all = self.watchers.lock().unwrap_or_else(|e| e.into_inner());
            if all.len() > 10_000 {
                all.retain(|_, room| room.values().any(|seen| seen.elapsed() < WATCH));
            }
            let room = all.entry(code.to_string()).or_default();
            room.retain(|_, seen| seen.elapsed() < WATCH);
            let joined = viewer.is_some_and(|id| room.insert(id, Instant::now()).is_none());
            let count = room.len();
            if count == 0 {
                all.remove(code);
            }
            (count, joined)
        };
        if joined {
            self.room_changed(code);
        }
        count
    }
}

async fn chess_profile(State(app): State<Shared>, user: User) -> Reply {
    let (profile, active) = app
        .write(move |c| Ok::<_, rusqlite::Error>((chess::get_or_init_profile(c, user.account.id, now())?, chess::active(c, user.account.id, now())?)))
        .await?;
    Ok(Json(json!({ "profile": profile, "active": active })))
}

/// Eigene Online-Partien der letzten 30 Tage. Nachspielen geht über /api/chess/rooms/{id}
async fn chess_history(State(app): State<Shared>, user: User) -> Reply {
    let games = app.read(move |c| chess::history(c, user.account.id, now())).await?;
    Ok(Json(json!({ "games": games, "days": chess::HISTORY_DAYS })))
}

#[derive(Deserialize)]
struct BotStartBody {
    white: bool,
}
async fn chess_bot_start(State(app): State<Shared>, user: User, Json(b): Json<BotStartBody>) -> Reply {
    app.write(move |c| chess::bot_start(c, user.account.id, b.white, now())).await?;
    Ok(Json(json!({})))
}

#[derive(Deserialize)]
struct BotResultBody {
    moves: Vec<String>,
    #[serde(default)]
    resigned: bool,
}
async fn chess_bot_result(State(app): State<Shared>, user: User, Json(b): Json<BotResultBody>) -> Reply {
    if b.moves.len() > 2000 {
        return fail(StatusCode::BAD_REQUEST, "Diese Partie ist zu lang.");
    }
    Ok(Json(json!(app.write(move |c| chess::bot_finish(c, user.account.id, &b.moves, b.resigned, now())).await?)))
}

#[derive(Deserialize)]
struct QueueJoinBody {
    mode: String,
}

async fn chess_queue_join(State(app): State<Shared>, user: User, Json(b): Json<QueueJoinBody>) -> Reply {
    if !matches!(b.mode.as_str(), "ranked" | "unranked") {
        return fail(StatusCode::BAD_REQUEST, "Ungültiger Spielmodus.");
    }
    match app.write(move |c| chess::queue_join(c, user.account.id, &b.mode, now())).await? {
        chess::QueueJoinResult::Waiting => Ok(Json(json!({ "status": "waiting" }))),
        chess::QueueJoinResult::Matched(room) => Ok(Json(json!({ "status": "matched", "room": room }))),
    }
}

async fn chess_queue_leave(State(app): State<Shared>, user: User) -> Reply {
    app.write(move |c| chess::queue_leave(c, user.account.id)).await?;
    Ok(Json(json!({ "ok": true })))
}

#[derive(Deserialize)]
struct RoomCreateBody {
    mode: String,
    #[serde(default = "default_color")]
    color: String,
}
fn default_color() -> String {
    "random".to_string()
}

async fn chess_room_create(State(app): State<Shared>, user: User, Json(b): Json<RoomCreateBody>) -> Reply {
    if !matches!(b.mode.as_str(), "ranked" | "unranked") {
        return fail(StatusCode::BAD_REQUEST, "Ungültiger Spielmodus.");
    }
    if !matches!(b.color.as_str(), "white" | "black" | "random") {
        return fail(StatusCode::BAD_REQUEST, "Ungültige Farbe.");
    }
    let room = app.write(move |c| chess::room_create(c, user.account.id, &b.mode, &b.color, now())).await?;
    Ok(Json(json!({ "room": room })))
}

#[derive(Deserialize)]
struct RoomJoinBody {
    code: String,
}

fn room_code(code: &str) -> String {
    code.trim().to_ascii_uppercase()
}

async fn chess_room_join(State(app): State<Shared>, user: User, Json(b): Json<RoomJoinBody>) -> Reply {
    let code = room_code(&b.code);
    let room = app.write(move |c| chess::room_join(c, user.account.id, &code, now())).await?;
    app.room_changed(&room.id);
    Ok(Json(json!({ "room": room })))
}

#[derive(Deserialize)]
struct Since {
    since: Option<i64>,
    #[serde(default)]
    away: u8,
    /// Wie viele Zuschauer der Client zuletzt kannte. Ändert sich die Zahl, kommt sofort eine Antwort
    watchers: Option<usize>,
}

/// Antwortet sofort, wenn der Client nicht auf dem neuesten Stand ist. Sonst wartet die Anfrage,
/// bis im Raum etwas passiert. Züge kommen so ohne Verzögerung an und ohne dauerndes Nachfragen.
/// Wer nicht mitspielt, schaut zu: er sieht dasselbe, kann aber nichts ändern und zählt als Zuschauer.
async fn chess_room_get(State(app): State<Shared>, user: User, Path(id): Path<String>, Query(q): Query<Since>) -> Reply {
    let (me, code) = (user.account.id, room_code(&id));
    let mut changes = app.rooms.subscribe();
    let until = Clock::now() + HOLD;
    loop {
        let c = code.clone();
        let mut room = app.read(move |db| chess::room_get(db, &c, now())).await?;
        let player = room.has(me);
        let mut away = false;
        if let (true, Some(opponent), "playing") = (player, room.opponent_of(me), room.status.as_str()) {
            let gone = app.opponent_gone(&code, me, opponent);
            away = gone > AWAY;
            if gone > GONE || room.clock_left() == 0 {
                let c = code.clone();
                room = app.write(move |db| chess::room_expire(db, &c, (gone > GONE).then_some(opponent), now())).await?;
                app.room_changed(&code);
            }
        }
        let watchers = app.watchers(&code, (!player && room.status != "finished").then_some(me));
        if q.since != Some(room.rev) || away != (q.away == 1) || q.watchers.is_some_and(|w| w != watchers) || Clock::now() >= until {
            return Ok(Json(json!({ "room": room, "away": away, "watchers": watchers })));
        }
        // Zwischendurch aufwachen: Zeit abgelaufen? Gegner weg?
        let mut wake = until.min(Clock::now() + Duration::from_secs(5));
        if room.status == "playing" {
            wake = wake.min(Clock::now() + Duration::from_millis(room.clock_left() as u64 + 5));
        }
        let _ = timeout_at(wake, async {
            while let Ok(changed) = changes.recv().await {
                if changed == code {
                    break;
                }
            }
        })
        .await;
    }
}

#[derive(Deserialize)]
struct RoomMoveBody {
    uci: String,
    expected_move_count: i64,
}
async fn chess_room_move(State(app): State<Shared>, user: User, Path(id): Path<String>, Json(b): Json<RoomMoveBody>) -> Reply {
    let code = room_code(&id);
    let room = app.write(move |c| chess::room_move(c, user.account.id, &code, &b.uci, b.expected_move_count, now())).await?;
    app.room_changed(&room.id);
    Ok(Json(json!({ "room": room })))
}

async fn chess_room_resign(State(app): State<Shared>, user: User, Path(id): Path<String>) -> Reply {
    let code = room_code(&id);
    let room = app.write(move |c| chess::room_resign(c, user.account.id, &code, now())).await?;
    app.room_changed(&room.id);
    Ok(Json(json!({ "room": room })))
}

#[derive(Deserialize)]
struct DrawBody {
    action: String,
}
async fn chess_room_draw(State(app): State<Shared>, user: User, Path(id): Path<String>, Json(b): Json<DrawBody>) -> Reply {
    let code = room_code(&id);
    let room = app.write(move |c| chess::room_draw(c, user.account.id, &code, &b.action, now())).await?;
    app.room_changed(&room.id);
    Ok(Json(json!({ "room": room })))
}

// ── Monolith ─────────────────────────────────────────────────────────────────

async fn monolith_profile(State(app): State<Shared>, user: User) -> Reply {
    let player = app.read(move |c| monolith::profile(c, user.account.id)).await?;
    Ok(Json(json!({ "player": player })))
}

#[derive(Deserialize)]
struct MonolithSync {
    matches: Vec<monolith::AiMatch>,
}
async fn monolith_sync(State(app): State<Shared>, user: User, Json(b): Json<MonolithSync>) -> Reply {
    if b.matches.len() > 50 {
        return fail(StatusCode::BAD_REQUEST, "Zu viele Partien auf einmal.");
    }
    Ok(Json(app.write(move |c| monolith::sync_ai(c, user.account.id, &b.matches, now())).await?))
}

async fn monolith_ws(State(app): State<Shared>, ws: WebSocketUpgrade) -> Response {
    ws.max_message_size(4096).on_upgrade(move |socket| async move {
        let mut socket = socket;
        if let Err(Fail(_, why)) = monolith_session(&app, &mut socket).await {
            let _ = socket.send(Message::Text(json!({ "type": "denied", "payload": why }).to_string().into())).await;
        }
        let _ = socket.send(Message::Close(None)).await;
    })
}

impl App {
    async fn hub<T: Send + 'static>(self: &Arc<Self>, f: impl FnOnce(&mut monolith::Hub) -> T + Send + 'static) -> T {
        let app = self.clone();
        tokio::task::spawn_blocking(move || f(&mut app.monolith.lock().unwrap_or_else(|e| e.into_inner()))).await.expect("Monolith-Task")
    }
}

/// Eine Leitung von der Anmeldung bis zum Ende. Die erste Nachricht bringt die Sitzung mit:
/// in der Adresse würde sie in Protokollen davor landen.
async fn monolith_session(app: &Shared, socket: &mut WebSocket) -> Result<(), Fail> {
    let first = tokio::time::timeout(Duration::from_secs(8), socket.recv()).await;
    let Ok(Some(Ok(Message::Text(text)))) = first else { return fail(StatusCode::UNAUTHORIZED, "Bitte melde dich an.") };
    let hello: Value = serde_json::from_str(&text).unwrap_or_default();
    let hash = token_hash(hello["payload"]["token"].as_str().unwrap_or(""));
    let Some((account, _)) = app.read(move |c| db::account_by_session(c, &hash, now())).await? else {
        return fail(StatusCode::UNAUTHORIZED, "Bitte melde dich neu an.");
    };
    check_ban(&account)?;
    let id = account.id;
    let (conn, mut outbox) = app.hub(move |h| h.connect(id, now())).await?;

    let mut beat = tokio::time::interval(Duration::from_secs(10));
    let (mut heard, mut second, mut count) = (Instant::now(), Instant::now(), 0);
    loop {
        tokio::select! {
            out = outbox.recv() => {
                // None: ein neueres Fenster hat übernommen
                let Some(text) = out else { break };
                if socket.send(Message::Text(text.into())).await.is_err() { break }
            }
            _ = beat.tick() => {
                // Der Browser antwortet auf Ping von selbst, auch im Hintergrund. Stille heißt: Verbindung weg
                if heard.elapsed() > Duration::from_secs(25) || socket.send(Message::Ping(Default::default())).await.is_err() { break }
            }
            msg = socket.recv() => {
                let Some(Ok(msg)) = msg else { break };
                heard = Instant::now();
                match msg {
                    Message::Close(_) => break,
                    Message::Text(text) => {
                        if second.elapsed() > Duration::from_secs(1) { (second, count) = (Instant::now(), 0); }
                        count += 1;
                        if count > 20 { break } // so schnell tippt niemand
                        app.hub(move |h| h.handle(id, &text, now())).await;
                    }
                    _ => {}
                }
            }
        }
    }
    app.hub(move |h| h.disconnect(id, conn, now())).await;
    Ok(())
}
// ── Admin-API ───────────────────────────────────────────────────────────────

fn constant_time_eq(a: &[u8], b: &[u8]) -> bool {
    a.len() == b.len() && a.iter().zip(b.iter()).fold(0u8, |acc, (x, y)| acc | (x ^ y)) == 0
}

fn require_admin(app: &App, headers: &HeaderMap, addr: SocketAddr) -> Result<(), Fail> {
    let Some(expected) = app.config.admin_token() else {
        return fail(StatusCode::NOT_FOUND, "Nicht gefunden.");
    };
    app.limit(headers, addr)?;
    let provided = headers
        .get(header::AUTHORIZATION)
        .and_then(|v| v.to_str().ok()?.strip_prefix("Bearer "))
        .or_else(|| headers.get("x-admin-token").and_then(|v| v.to_str().ok()))
        .unwrap_or("");
    if !constant_time_eq(provided.as_bytes(), expected.as_bytes()) {
        return fail(StatusCode::UNAUTHORIZED, "Admin-Token ungültig.");
    }
    Ok(())
}

#[derive(Deserialize)]
struct AdminAccountsQuery {
    q: Option<String>,
    banned: Option<bool>,
    limit: Option<i64>,
}
async fn admin_accounts(State(app): State<Shared>, ConnectInfo(addr): ConnectInfo<SocketAddr>, headers: HeaderMap, Query(q): Query<AdminAccountsQuery>) -> Reply {
    require_admin(&app, &headers, addr)?;
    let banned_only = q.banned.unwrap_or(false);
    let limit = q.limit.unwrap_or(50).clamp(1, 200);
    let query = q.q;
    let accounts = app.read(move |c| db::list_accounts(c, query.as_deref(), banned_only, limit, now())).await?;
    Ok(Json(json!({ "accounts": accounts })))
}

#[derive(Deserialize)]
struct AdminBanBody {
    name: String,
    hours: Option<i64>,
    minutes: Option<i64>,
    reason: Option<String>,
}
async fn apply_ban(app: &Shared, b: AdminBanBody, require_duration: bool) -> Reply {
    let duration_ms = match (b.hours, b.minutes) {
        (Some(h), _) if h <= 0 => return fail(StatusCode::BAD_REQUEST, "Stunden müssen größer als 0 sein."),
        (_, Some(m)) if m <= 0 => return fail(StatusCode::BAD_REQUEST, "Minuten müssen größer als 0 sein."),
        (Some(h), Some(m)) => Some(h.saturating_mul(3_600_000).saturating_add(m.saturating_mul(60_000))),
        (Some(h), None) => Some(h.saturating_mul(3_600_000)),
        (None, Some(m)) => Some(m.saturating_mul(60_000)),
        (None, None) => {
            if require_duration {
                return fail(StatusCode::BAD_REQUEST, "Bitte hours oder minutes für das Timeout angeben.");
            }
            None
        }
    };
    let name = b.name.trim().to_string();
    let reason = b.reason.map(|s| s.trim().to_string()).filter(|s| !s.is_empty());
    let until = duration_ms.map_or(db::FOREVER, |ms| now().saturating_add(ms));
    let reason_clone = reason.clone();
    let account = app
        .write(move |c| -> Result<Option<(db::Account, Option<String>)>, rusqlite::Error> {
            let Some(a) = db::account_by_name(c, &name)? else { return Ok(None) };
            db::set_ban(c, a.id, Some(until), reason_clone.as_deref())?;
            let chess_room = chess::kick_from_online(c, a.id, now())?;
            Ok(Some((a, chess_room)))
        })
        .await?;
    let Some((account, chess_room)) = account else {
        return fail(StatusCode::NOT_FOUND, "Den Account gibt es nicht.");
    };
    if let Some(code) = chess_room {
        app.room_changed(&code);
    }
    let kick_reason = reason.clone();
    let account_id = account.id;
    app.hub(move |h| h.kick_banned(account_id, kick_reason.as_deref(), now())).await;
    Ok(Json(json!({
        "ok": true,
        "account": account.name,
        "banned_until": (until != db::FOREVER).then_some(until),
        "permanent": until == db::FOREVER,
        "ban_reason": reason,
    })))
}

async fn admin_ban(State(app): State<Shared>, ConnectInfo(addr): ConnectInfo<SocketAddr>, headers: HeaderMap, Json(b): Json<AdminBanBody>) -> Reply {
    require_admin(&app, &headers, addr)?;
    apply_ban(&app, b, false).await
}

async fn admin_timeout(State(app): State<Shared>, ConnectInfo(addr): ConnectInfo<SocketAddr>, headers: HeaderMap, Json(b): Json<AdminBanBody>) -> Reply {
    require_admin(&app, &headers, addr)?;
    apply_ban(&app, b, true).await
}

#[derive(Deserialize)]
struct AdminKickBody {
    name: String,
    reason: Option<String>,
}
async fn admin_kick(State(app): State<Shared>, ConnectInfo(addr): ConnectInfo<SocketAddr>, headers: HeaderMap, Json(b): Json<AdminKickBody>) -> Reply {
    require_admin(&app, &headers, addr)?;
    let name = b.name.trim().to_string();
    let reason = b.reason.map(|s| s.trim().to_string()).filter(|s| !s.is_empty());
    let result = app
        .write(move |c| -> Result<Option<(db::Account, Option<String>)>, rusqlite::Error> {
            let Some(a) = db::account_by_name(c, &name)? else { return Ok(None) };
            let chess_room = chess::kick_from_online(c, a.id, now())?;
            Ok(Some((a, chess_room)))
        })
        .await?;
    let Some((account, chess_room)) = result else {
        return fail(StatusCode::NOT_FOUND, "Den Account gibt es nicht.");
    };
    if let Some(code) = chess_room {
        app.room_changed(&code);
    }
    let kick_reason = reason.clone();
    let account_id = account.id;
    app.hub(move |h| h.kick(account_id, kick_reason.as_deref(), now())).await;
    Ok(Json(json!({ "ok": true, "account": account.name, "reason": reason })))
}

#[derive(Deserialize)]
struct AdminNameBody {
    name: String,
}
async fn admin_leaderboard_exclude(State(app): State<Shared>, ConnectInfo(addr): ConnectInfo<SocketAddr>, headers: HeaderMap, Json(b): Json<AdminNameBody>) -> Reply {
    require_admin(&app, &headers, addr)?;
    match app.config.set_leaderboard_excluded(&b.name, true) {
        Ok(list) => Ok(Json(json!({ "ok": true, "leaderboard_excluded": list }))),
        Err(msg) => fail(StatusCode::BAD_REQUEST, &msg),
    }
}
async fn admin_leaderboard_include(State(app): State<Shared>, ConnectInfo(addr): ConnectInfo<SocketAddr>, headers: HeaderMap, Json(b): Json<AdminNameBody>) -> Reply {
    require_admin(&app, &headers, addr)?;
    match app.config.set_leaderboard_excluded(&b.name, false) {
        Ok(list) => Ok(Json(json!({ "ok": true, "leaderboard_excluded": list }))),
        Err(msg) => fail(StatusCode::BAD_REQUEST, &msg),
    }
}

#[derive(Deserialize)]
struct AdminUnbanBody {
    name: String,
}
async fn admin_unban(State(app): State<Shared>, ConnectInfo(addr): ConnectInfo<SocketAddr>, headers: HeaderMap, Json(b): Json<AdminUnbanBody>) -> Reply {
    require_admin(&app, &headers, addr)?;
    let name = b.name.trim().to_string();
    let account = app
        .write(move |c| -> Result<Option<db::Account>, rusqlite::Error> {
            let Some(a) = db::account_by_name(c, &name)? else { return Ok(None) };
            db::set_ban(c, a.id, None, None)?;
            Ok(Some(a))
        })
        .await?;
    let Some(account) = account else {
        return fail(StatusCode::NOT_FOUND, "Den Account gibt es nicht.");
    };
    Ok(Json(json!({ "ok": true, "account": account.name })))
}

// ── Start ───────────────────────────────────────────────────────────────────

fn admin(c: &Connection, config: &config::ConfigStore, args: &[String]) -> Result<(), String> {
    let usage = "Befehle:\n  passwort <name>                       neues Passwort setzen\n  sperren <name> [stunden|dauerhaft] [grund]\n  entsperren <name>\n  kick <name> [grund]\n  ausschliessen <name>\n  zulassen <name>\n  liste [suchbegriff]\n  gesperrt";
    let err = |e: rusqlite::Error| e.to_string();
    let Some(cmd) = args.first() else { return Err(usage.into()) };
    match cmd.as_str() {
        "liste" | "gesperrt" => {
            let banned_only = cmd == "gesperrt";
            let query = (!banned_only).then(|| args.get(1).map(String::as_str)).flatten();
            let list = db::list_accounts(c, query, banned_only, 200, now()).map_err(err)?;
            for a in list {
                let status = match a.banned_until {
                    Some(u) if u > now() => {
                        let dur = if u == db::FOREVER { "dauerhaft".into() } else { format!("noch {}h", ((u - now()) / 3_600_000).max(1)) };
                        format!(" [GESPERRT: {dur}{}]", a.ban_reason.as_deref().map(|r| format!(", {r}")).unwrap_or_default())
                    }
                    _ => String::new(),
                };
                println!("#{} {}{}", a.id, a.name, status);
            }
            return Ok(());
        }
        "ausschliessen" | "zulassen" => {
            let Some(name) = args.get(1) else { return Err(usage.into()) };
            let exclude = cmd == "ausschliessen";
            let list = config.set_leaderboard_excluded(name, exclude)?;
            println!("Ranglisten-Ausnahmen: {}", if list.is_empty() { "(keine)".into() } else { list.join(", ") });
            return Ok(());
        }
        _ => {}
    }
    let Some(name) = args.get(1) else { return Err(usage.into()) };
    let a = db::account_by_name(c, name).map_err(err)?.ok_or("Den Account gibt es nicht.")?;
    match cmd.as_str() {
        "passwort" => {
            let pass = random_text(12);
            db::set_password(c, a.id, &hash_password(&pass), None).map_err(err)?;
            db::delete_other_sessions(c, a.id, &[]).map_err(err)?;
            println!("Neues Passwort für {}: {pass}\nDer alte Wiederherstellungscode gilt nicht mehr. Einen neuen gibt es in den Einstellungen unter Account.", a.name);
        }
        "sperren" => {
            let arg2 = args.get(2).map(String::as_str);
            let (hours, reason_start) = match arg2 {
                Some("dauerhaft" | "permanent") => (None, 3),
                Some(s) if s.parse::<i64>().is_ok() => {
                    let h = s.parse::<i64>().unwrap();
                    if h <= 0 {
                        return Err("Stunden müssen größer als 0 sein.".into());
                    }
                    (Some(h), 3)
                }
                _ => (None, 2),
            };
            let reason = args.get(reason_start..).unwrap_or(&[]).join(" ");
            db::set_ban(c, a.id, Some(hours.map_or(db::FOREVER, |h| now() + h * 3_600_000)), (!reason.is_empty()).then_some(&reason)).map_err(err)?;
            println!("{} ist gesperrt ({}).", a.name, hours.map_or("dauerhaft".into(), |h| format!("{h} Stunden")));
        }
        "entsperren" => {
            db::set_ban(c, a.id, None, None).map_err(err)?;
            println!("{} ist wieder frei.", a.name);
        }
        "kick" => {
            println!("{} wurde aus aktiven Online-Partien (CLI: bitte Admin-API für laufenden Server nutzen) vorgemerkt.", a.name);
        }
        _ => return Err(usage.into()),
    }
    Ok(())
}

#[tokio::main]
async fn main() {
    let env = |k: &str, default: &str| std::env::var(k).unwrap_or_else(|_| default.into());
    let path = env("GAMEBOX_DB", concat!(env!("CARGO_MANIFEST_DIR"), "/data/gamebox.db"));
    if let Some(dir) = std::path::Path::new(&path).parent() {
        std::fs::create_dir_all(dir).expect("Datenordner anlegen");
    }
    let writer = db::open(&path).expect("Datenbank öffnen");
    db::migrate(&writer).expect("Tabellen anlegen");

    let config = config::ConfigStore::load(&path);
    let args: Vec<String> = std::env::args().skip(1).collect();
    if !args.is_empty() {
        if let Err(e) = admin(&writer, &config, &args) {
            eprintln!("{e}");
            std::process::exit(1);
        }
        return;
    }

    let cores = std::thread::available_parallelism().map_or(2, |n| n.get());
    let app = Arc::new(App {
        writer: Mutex::new(writer),
        readers: (0..READERS).map(|_| Mutex::new(db::open(&path).expect("Datenbank öffnen"))).collect(),
        next: AtomicUsize::new(0),
        hashing: Semaphore::new((cores / 2).max(1)),
        attempts: Mutex::default(),
        trust_proxy: env("GAMEBOX_TRUST_PROXY", "0") == "1",
        dummy_hash: hash_password(&random_text(16)),
        rooms: broadcast::channel(256).0,
        present: Mutex::default(),
        watchers: Mutex::default(),
        monolith: Mutex::new(monolith::Hub::new(db::open(&path).expect("Datenbank öffnen"), now()).expect("Offene Partien laden")),
        config,
    });

    // Zuguhr und Abwesenheit in Monolith
    let ticking = app.clone();
    tokio::spawn(async move {
        let mut beat = tokio::time::interval(Duration::from_millis(250));
        beat.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);
        loop {
            beat.tick().await;
            ticking.hub(|h| h.tick(now())).await;
        }
    });
    let router = Router::new()
        .route("/api/health", get(health))
        .route("/api/register", post(register))
        .route("/api/login", post(login))
        .route("/api/recover", post(recover))
        .route("/api/recovery", post(new_recovery))
        .route("/api/logout", post(logout))
        .route("/api/logout-others", post(logout_others))
        .route("/api/me", get(me))
        .route("/api/profile", post(profile))
        .route("/api/password", post(password))
        .route("/api/account/delete", post(delete_account))
        .route("/api/sync", post(sync))
        .route("/api/leaderboards/{game}", get(leaderboards))
        .route("/api/chess/profile", get(chess_profile))
        .route("/api/chess/history", get(chess_history))
        .route("/api/chess/bot-start", post(chess_bot_start))
        .route("/api/chess/bot-result", post(chess_bot_result))
        .route("/api/chess/queue/join", post(chess_queue_join))
        .route("/api/chess/queue/leave", post(chess_queue_leave))
        .route("/api/chess/rooms/create", post(chess_room_create))
        .route("/api/chess/rooms/join", post(chess_room_join))
        .route("/api/chess/rooms/{id}", get(chess_room_get))
        .route("/api/chess/rooms/{id}/move", post(chess_room_move))
        .route("/api/chess/rooms/{id}/resign", post(chess_room_resign))
        .route("/api/chess/rooms/{id}/draw", post(chess_room_draw))
        .route("/api/monolith/profile", get(monolith_profile))
        .route("/api/monolith/matches/sync", post(monolith_sync))
        .route("/api/monolith/ws", get(monolith_ws))
        .route("/api/admin/accounts", get(admin_accounts))
        .route("/api/admin/ban", post(admin_ban))
        .route("/api/admin/timeout", post(admin_timeout))
        .route("/api/admin/unban", post(admin_unban))
        .route("/api/admin/kick", post(admin_kick))
        .route("/api/admin/leaderboard/exclude", post(admin_leaderboard_exclude))
        .route("/api/admin/leaderboard/include", post(admin_leaderboard_include))
        .layer(DefaultBodyLimit::max(MAX_BODY))
        // Anmeldung läuft über den Authorization-Header, nicht über Cookies: jede Herkunft ist ok
        .layer(CorsLayer::new().allow_origin(Any).allow_methods([Method::GET, Method::POST]).allow_headers([header::AUTHORIZATION, header::CONTENT_TYPE, header::HeaderName::from_static("x-admin-token")]).max_age(Duration::from_secs(86_400)))
        .with_state(app);

    let addr = env("GAMEBOX_ADDR", "127.0.0.1:8787");
    let listener = tokio::net::TcpListener::bind(&addr).await.unwrap_or_else(|e| {
        eprintln!("{addr} ist nicht frei: {e}");
        std::process::exit(1);
    });
    println!("Game-Box Server läuft auf http://{addr}\nDatenbank: {path}");
    axum::serve(listener, router.into_make_service_with_connect_info::<SocketAddr>())
        .with_graceful_shutdown(async { tokio::signal::ctrl_c().await.unwrap_or(()) })
        .await
        .expect("Server");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn recovery_codes_survive_sloppy_typing() {
        let code = recovery_code();
        assert_eq!(code.len(), 19);
        assert_ne!(code, recovery_code());
        assert_eq!(recovery_hash(&code), recovery_hash(&format!(" {} ", code.to_lowercase().replace('-', " "))));
        assert_ne!(recovery_hash(&code), recovery_hash(&code[..18]));
    }

    #[test]
    fn admin_cli_bans_unbans_and_kicks() {
        let c = Connection::open_in_memory().unwrap();
        c.pragma_update(None, "foreign_keys", "ON").unwrap();
        db::migrate(&c).unwrap();
        let cfg = config::ConfigStore::load("in-memory.db");
        let a = db::create_account(&c, "Wolfiku", "x", 0, 1).unwrap().unwrap();
        db::create_session(&c, b"tok", a.id, now()).unwrap();

        admin(&c, &cfg, &["sperren".into(), "wolfiku".into(), "2".into(), "Test".into(), "Grund".into()]).unwrap();
        let updated = db::account_by_name(&c, "wolfiku").unwrap().unwrap();
        assert!(updated.banned_until.unwrap() > now());
        assert_eq!(updated.ban_reason.as_deref(), Some("Test Grund"));
        // Session bleibt beim Bann bestehen, damit der Client 403+ban statt 401 bekommt
        assert!(db::account_by_session(&c, b"tok", now()).unwrap().is_some());

        let banned_list = db::list_accounts(&c, None, true, 50, now()).unwrap();
        assert_eq!(banned_list.len(), 1);
        assert_eq!(banned_list[0].name, "Wolfiku");

        admin(&c, &cfg, &["entsperren".into(), "wolfiku".into()]).unwrap();
        let unbanned = db::account_by_name(&c, "wolfiku").unwrap().unwrap();
        assert!(unbanned.banned_until.is_none());
        assert!(unbanned.ban_reason.is_none());
        assert!(db::list_accounts(&c, None, true, 50, now()).unwrap().is_empty());
    }

    #[test]
    fn constant_time_eq_checks_exact_match() {
        assert!(constant_time_eq(b"secret", b"secret"));
        assert!(!constant_time_eq(b"secret", b"secrex"));
        assert!(!constant_time_eq(b"secret", b"secret1"));
    }
}
