//! Schachregeln. Der Server spielt jede Partie selbst nach und glaubt dem Client weder Züge noch Ergebnis.
//! Felder zählen wie im Client: 0 = a8, 63 = h1. Figuren sind ASCII, Großbuchstaben sind Weiß.

use std::collections::HashMap;

const KNIGHT: [(i8, i8); 8] = [(-2, -1), (-2, 1), (-1, -2), (-1, 2), (1, -2), (1, 2), (2, -1), (2, 1)];
const STRAIGHT: [(i8, i8); 4] = [(-1, 0), (1, 0), (0, -1), (0, 1)];
const DIAGONAL: [(i8, i8); 4] = [(-1, -1), (-1, 1), (1, -1), (1, 1)];

#[derive(Clone, Copy, PartialEq, Eq, Hash)]
struct Pos {
    board: [u8; 64], // 0 = leer
    white: bool,
    castling: u8, // Bits: K Q k q
    ep: Option<u8>,
}

#[derive(Clone, Copy, PartialEq)]
struct Mv {
    from: u8,
    to: u8,
    promo: Option<u8>,
}

fn step(sq: u8, d: (i8, i8)) -> Option<u8> {
    let (r, c) = ((sq >> 3) as i8 + d.0, (sq & 7) as i8 + d.1);
    ((0..8).contains(&r) && (0..8).contains(&c)).then(|| (r * 8 + c) as u8)
}

impl Pos {
    fn start() -> Self {
        let mut board = [0; 64];
        board[..8].copy_from_slice(b"rnbqkbnr");
        board[8..16].fill(b'p');
        board[48..56].fill(b'P');
        board[56..].copy_from_slice(b"RNBQKBNR");
        Pos { board, white: true, castling: 15, ep: None }
    }
    fn at(&self, sq: u8) -> u8 {
        self.board[sq as usize]
    }
    fn piece(&self, kind: u8, white: bool) -> u8 {
        if white { kind.to_ascii_uppercase() } else { kind }
    }
    fn is(&self, sq: u8, white: bool) -> bool {
        self.at(sq) != 0 && self.at(sq).is_ascii_uppercase() == white
    }

    fn attacked(&self, sq: u8, by_white: bool) -> bool {
        let has = |s: Option<u8>, kind: u8| s.is_some_and(|s| self.at(s) == self.piece(kind, by_white));
        let dr = if by_white { 1 } else { -1 };
        if has(step(sq, (dr, -1)), b'p') || has(step(sq, (dr, 1)), b'p') {
            return true;
        }
        if KNIGHT.iter().any(|&d| has(step(sq, d), b'n')) || STRAIGHT.iter().chain(&DIAGONAL).any(|&d| has(step(sq, d), b'k')) {
            return true;
        }
        let ray = |dirs: &[(i8, i8)], kind: u8| {
            dirs.iter().any(|&d| {
                let mut s = step(sq, d);
                while let Some(t) = s {
                    if self.at(t) != 0 {
                        return has(Some(t), kind) || has(Some(t), b'q');
                    }
                    s = step(t, d);
                }
                false
            })
        };
        ray(&STRAIGHT, b'r') || ray(&DIAGONAL, b'b')
    }
    fn check(&self, white: bool) -> bool {
        let king = self.piece(b'k', white);
        self.board.iter().position(|&p| p == king).is_some_and(|k| self.attacked(k as u8, !white))
    }

    fn apply(&self, m: Mv) -> Pos {
        let mut n = *self;
        let (from, to) = (m.from as usize, m.to as usize);
        let p = self.board[from];
        let kind = p.to_ascii_lowercase();
        n.board[from] = 0;
        n.board[to] = m.promo.map_or(p, |k| self.piece(k, self.white));
        n.ep = None;
        if kind == b'p' {
            if self.ep == Some(m.to) {
                n.board[(from & 56) | (to & 7)] = 0;
            }
            if from.abs_diff(to) == 16 {
                n.ep = Some(((from + to) / 2) as u8);
            }
        }
        if kind == b'k' && from.abs_diff(to) == 2 {
            let (rook_from, rook_to) = if to > from { (to + 1, to - 1) } else { (to - 2, to + 1) };
            n.board[rook_to] = n.board[rook_from];
            n.board[rook_from] = 0;
        }
        for sq in [from, to] {
            n.castling &= !match sq { 63 => 1, 56 => 2, 60 => 3, 7 => 4, 0 => 8, 4 => 12, _ => 0 };
        }
        n.white = !self.white;
        n
    }

    fn legal(&self) -> Vec<Mv> {
        let mut out = Vec::with_capacity(48);
        for from in 0..64u8 {
            if !self.is(from, self.white) {
                continue;
            }
            let mut add = |to: u8, promo: Option<u8>| out.push(Mv { from, to, promo });
            let free_or_enemy = |to: u8| !self.is(to, self.white);
            let kind = self.at(from).to_ascii_lowercase();
            match kind {
                b'p' => {
                    let dr = if self.white { -1 } else { 1 };
                    let mut targets = Vec::with_capacity(4);
                    if let Some(one) = step(from, (dr, 0)).filter(|&s| self.at(s) == 0) {
                        targets.push(one);
                        if from >> 3 == if self.white { 6 } else { 1 } {
                            targets.extend(step(one, (dr, 0)).filter(|&s| self.at(s) == 0));
                        }
                    }
                    targets.extend([-1, 1].iter().filter_map(|&dc| step(from, (dr, dc))).filter(|&s| self.is(s, !self.white) || self.ep == Some(s)));
                    for to in targets {
                        if to >> 3 == 0 || to >> 3 == 7 {
                            b"qrbn".iter().for_each(|&k| add(to, Some(k)));
                        } else {
                            add(to, None);
                        }
                    }
                }
                b'n' => KNIGHT.iter().filter_map(|&d| step(from, d)).filter(|&s| free_or_enemy(s)).for_each(|s| add(s, None)),
                b'k' => {
                    STRAIGHT.iter().chain(&DIAGONAL).filter_map(|&d| step(from, d)).filter(|&s| free_or_enemy(s)).for_each(|s| add(s, None));
                    let (home, short, long) = if self.white { (60, 1, 2) } else { (4, 4, 8) };
                    let safe = |s: u8| !self.attacked(s, !self.white);
                    if from == home && self.castling & short != 0 && (1..3).all(|i| self.at(home + i) == 0) && (0..3).all(|i| safe(home + i)) {
                        add(home + 2, None);
                    }
                    if from == home && self.castling & long != 0 && (1..4).all(|i| self.at(home - i) == 0) && (0..3).all(|i| safe(home - i)) {
                        add(home - 2, None);
                    }
                }
                _ => {
                    let dirs = match kind {
                        b'r' => &STRAIGHT[..],
                        b'b' => &DIAGONAL[..],
                        _ => &[(-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (-1, 1), (1, -1), (1, 1)][..],
                    };
                    for &d in dirs {
                        let mut s = step(from, d);
                        while let Some(t) = s.filter(|&t| free_or_enemy(t)) {
                            add(t, None);
                            s = if self.at(t) == 0 { step(t, d) } else { None };
                        }
                    }
                }
            }
        }
        out.retain(|&m| !self.apply(m).check(self.white));
        out
    }

    /// Beide Seiten können nicht mehr mattsetzen.
    fn dead(&self) -> bool {
        let mut minor = Vec::new(); // (Läufer?, Weiß?, Feldfarbe)
        for (i, &p) in self.board.iter().enumerate().filter(|(_, &p)| p != 0) {
            match p.to_ascii_lowercase() {
                b'k' => {}
                k @ (b'n' | b'b') => minor.push((k == b'b', p.is_ascii_uppercase(), ((i >> 3) + i) & 1)),
                _ => return false,
            }
        }
        match minor[..] {
            [] | [_] => true,
            [(true, a, x), (true, b, y)] => a != b && x == y,
            _ => false,
        }
    }
}

fn square(s: &[u8]) -> Option<u8> {
    let (c, r) = (s[0].wrapping_sub(b'a'), s[1].wrapping_sub(b'1'));
    (c < 8 && r < 8).then(|| (7 - r) * 8 + c)
}

pub struct Game {
    pos: Pos,
    half: u32,
    seen: HashMap<Pos, u8>,
}

impl Game {
    /// None, wenn ein Zug der Partie nicht erlaubt war.
    pub fn replay<'a>(moves: impl IntoIterator<Item = &'a str>) -> Option<Game> {
        let pos = Pos::start();
        let mut g = Game { pos, half: 0, seen: HashMap::from([(pos, 1)]) };
        moves.into_iter().all(|m| g.over().is_none() && g.play(m)).then_some(g)
    }

    pub fn white_to_move(&self) -> bool {
        self.pos.white
    }

    /// Spielt einen Zug wie "e2e4" oder "e7e8q". false, wenn er nicht erlaubt ist.
    pub fn play(&mut self, uci: &str) -> bool {
        let b = uci.as_bytes();
        if !(4..=5).contains(&b.len()) {
            return false;
        }
        let (Some(from), Some(to)) = (square(&b[..2]), square(&b[2..4])) else { return false };
        let m = Mv { from, to, promo: b.get(4).copied() };
        if !self.pos.legal().contains(&m) {
            return false;
        }
        let resets = self.pos.at(to) != 0 || self.pos.at(from).eq_ignore_ascii_case(&b'p');
        self.half = if resets { 0 } else { self.half + 1 };
        self.pos = self.pos.apply(m);
        *self.seen.entry(self.pos).or_insert(0) += 1;
        true
    }

    /// (Ergebnis, Grund), sobald die Partie vorbei ist.
    pub fn over(&self) -> Option<(&'static str, &'static str)> {
        if self.pos.legal().is_empty() {
            return Some(match (self.pos.check(self.pos.white), self.pos.white) {
                (false, _) => ("draw", "stalemate"),
                (true, true) => ("black", "checkmate"),
                (true, false) => ("white", "checkmate"),
            });
        }
        if self.half >= 100 {
            return Some(("draw", "fifty_move"));
        }
        if self.seen.get(&self.pos).is_some_and(|&n| n >= 3) {
            return Some(("draw", "threefold"));
        }
        self.pos.dead().then_some(("draw", "insufficient_material"))
    }

    /// Nur noch der König übrig: Damit gewinnt man auch nicht auf Zeit.
    pub fn bare_king(&self, white: bool) -> bool {
        (0..64).filter(|&s| self.pos.is(s, white)).count() == 1
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn fen(s: &str) -> Pos {
        let parts: Vec<&str> = s.split(' ').collect();
        let mut board = [0; 64];
        let mut i = 0;
        for c in parts[0].bytes().filter(|&c| c != b'/') {
            if c.is_ascii_digit() { i += (c - b'0') as usize } else { board[i] = c; i += 1 }
        }
        let castling = parts[2].bytes().map(|c| match c { b'K' => 1, b'Q' => 2, b'k' => 4, b'q' => 8, _ => 0 }).sum();
        Pos { board, white: parts[1] == "w", castling, ep: square(parts[3].as_bytes().get(..2).unwrap_or(b"--")) }
    }
    fn perft(p: &Pos, depth: u32) -> u64 {
        let moves = p.legal();
        if depth == 1 { moves.len() as u64 } else { moves.iter().map(|&m| perft(&p.apply(m), depth - 1)).sum() }
    }

    /// Bekannte Zugzahlen: decken Rochade, en passant, Fesselung und Umwandlung ab.
    #[test]
    fn move_counts_match_known_positions() {
        assert_eq!(perft(&Pos::start(), 4), 197_281);
        assert_eq!(perft(&fen("r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -"), 3), 97_862);
        assert_eq!(perft(&fen("8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -"), 4), 43_238);
        assert_eq!(perft(&fen("r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq -"), 3), 9_467);
    }

    #[test]
    fn endings_are_detected() {
        let end = |m: &str| Game::replay(m.split(' ')).and_then(|g| g.over());
        assert_eq!(end("f2f3 e7e5 g2g4 d8h4"), Some(("black", "checkmate")));
        assert_eq!(end("g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8"), Some(("draw", "threefold")));
        assert_eq!(end("e2e4 e7e5"), None);
        assert!(Game::replay(["e2e5"]).is_none());
        assert!(Game::replay("f2f3 e7e5 g2g4 d8h4 a2a3".split(' ')).is_none());
    }
}
