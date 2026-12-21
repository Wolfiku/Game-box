// Easy Chess — Complete Legal Chess Engine, FEN/UCI/SAN, Bot AI & Rank Helpers
(() => {
  const FILES = 'abcdefgh';
  const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  const PIECE_VALUES = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };

  // Piece-square tables (from White's perspective, index 0 = a8 .. 63 = h1)
  const PST = {
    p: [
      0,  0,  0,  0,  0,  0,  0,  0,
     50, 50, 50, 50, 50, 50, 50, 50,
     10, 10, 20, 30, 30, 20, 10, 10,
      5,  5, 10, 25, 25, 10,  5,  5,
      0,  0,  0, 20, 20,  0,  0,  0,
      5, -5,-10,  0,  0,-10, -5,  5,
      5, 10, 10,-20,-20, 10, 10,  5,
      0,  0,  0,  0,  0,  0,  0,  0
    ],
    n: [
    -50,-40,-30,-30,-30,-30,-40,-50,
    -40,-20,  0,  0,  0,  0,-20,-40,
    -30,  0, 10, 15, 15, 10,  0,-30,
    -30,  5, 15, 20, 20, 15,  5,-30,
    -30,  0, 15, 20, 20, 15,  0,-30,
    -30,  5, 10, 15, 15, 10,  5,-30,
    -40,-20,  0,  5,  5,  0,-20,-40,
    -50,-40,-30,-30,-30,-30,-40,-50
    ],
    b: [
    -20,-10,-10,-10,-10,-10,-10,-20,
    -10,  0,  0,  0,  0,  0,  0,-10,
    -10,  0,  5, 10, 10,  5,  0,-10,
    -10,  5,  5, 10, 10,  5,  5,-10,
    -10,  0, 10, 10, 10, 10,  0,-10,
    -10, 10, 10, 10, 10, 10, 10,-10,
    -10,  5,  0,  0,  0,  0,  5,-10,
    -20,-10,-10,-10,-10,-10,-10,-20
    ],
    r: [
      0,  0,  0,  0,  0,  0,  0,  0,
      5, 10, 10, 10, 10, 10, 10,  5,
     -5,  0,  0,  0,  0,  0,  0, -5,
     -5,  0,  0,  0,  0,  0,  0, -5,
     -5,  0,  0,  0,  0,  0,  0, -5,
     -5,  0,  0,  0,  0,  0,  0, -5,
     -5,  0,  0,  0,  0,  0,  0, -5,
      0,  0,  0,  5,  5,  0,  0,  0
    ],
    q: [
    -20,-10,-10, -5, -5,-10,-10,-20,
    -10,  0,  0,  0,  0,  0,  0,-10,
    -10,  0,  5,  5,  5,  5,  0,-10,
     -5,  0,  5,  5,  5,  5,  0, -5,
      0,  0,  5,  5,  5,  5,  0, -5,
    -10,  5,  5,  5,  5,  5,  0,-10,
    -10,  0,  5,  0,  0,  0,  0,-10,
    -20,-10,-10, -5, -5,-10,-10,-20
    ],
    k: [
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -20,-30,-30,-40,-40,-30,-30,-20,
    -10,-20,-20,-20,-20,-20,-20,-10,
     20, 20,  0,  0,  0,  0, 20, 20,
     20, 30, 10,  0,  0, 10, 30, 20
    ]
  };

  const isWhitePiece = p => p && p === p.toUpperCase();
  const pieceColor = p => (!p ? null : isWhitePiece(p) ? 'w' : 'b');
  const sqToAlg = sq => FILES[sq & 7] + (8 - (sq >> 3));
  const algToSq = alg => {
    if (!alg || alg.length < 2) return -1;
    const c = FILES.indexOf(alg[0]);
    const r = 8 - parseInt(alg[1], 10);
    return (c >= 0 && r >= 0 && r < 8) ? (r << 3) | c : -1;
  };

  class ChessGame {
    constructor(fen = START_FEN) {
      this.loadFEN(fen);
    }

    loadFEN(fen = START_FEN) {
      const parts = fen.trim().split(/\s+/);
      this.board = new Array(64).fill(null);
      const rows = parts[0].split('/');
      for (let r = 0; r < 8; r++) {
        let c = 0;
        for (const ch of rows[r]) {
          if (ch >= '1' && ch <= '8') {
            c += parseInt(ch, 10);
          } else {
            this.board[(r << 3) | c] = ch;
            c++;
          }
        }
      }
      this.turn = parts[1] === 'b' ? 'b' : 'w';
      const cast = parts[2] || '-';
      this.castling = {
        K: cast.includes('K'),
        Q: cast.includes('Q'),
        k: cast.includes('k'),
        q: cast.includes('q')
      };
      this.ep = parts[3] && parts[3] !== '-' ? algToSq(parts[3]) : null;
      this.halfmove = parseInt(parts[4] || '0', 10) || 0;
      this.fullmove = parseInt(parts[5] || '1', 10) || 1;
      this.history = [];
      this.posCounts = new Map();
      this._recordPos();
    }

    toFEN() {
      let rows = [];
      for (let r = 0; r < 8; r++) {
        let row = '';
        let empty = 0;
        for (let c = 0; c < 8; c++) {
          const p = this.board[(r << 3) | c];
          if (!p) empty++;
          else {
            if (empty) { row += empty; empty = 0; }
            row += p;
          }
        }
        if (empty) row += empty;
        rows.push(row);
      }
      const cast = (this.castling.K ? 'K' : '') + (this.castling.Q ? 'Q' : '') +
                   (this.castling.k ? 'k' : '') + (this.castling.q ? 'q' : '') || '-';
      const ep = this.ep !== null ? sqToAlg(this.ep) : '-';
      return `${rows.join('/')} ${this.turn} ${cast} ${ep} ${this.halfmove} ${this.fullmove}`;
    }

    _posKey() {
      let b = '';
      for (let i = 0; i < 64; i++) b += this.board[i] || '.';
      const cast = (this.castling.K ? 1 : 0) | (this.castling.Q ? 2 : 0) |
                   (this.castling.k ? 4 : 0) | (this.castling.q ? 8 : 0);
      return `${b}|${this.turn}|${cast}|${this.ep ?? '-'}`;
    }

    _recordPos() {
      const k = this._posKey();
      this.posCounts.set(k, (this.posCounts.get(k) || 0) + 1);
      return k;
    }

    findKing(color) {
      const target = color === 'w' ? 'K' : 'k';
      for (let i = 0; i < 64; i++) if (this.board[i] === target) return i;
      return -1;
    }

    isSquareAttacked(sq, byColor) {
      const r = sq >> 3, c = sq & 7;
      const b = this.board;

      // Pawns
      const pawn = byColor === 'w' ? 'P' : 'p';
      const pr = byColor === 'w' ? r + 1 : r - 1;
      if (pr >= 0 && pr < 8) {
        if (c > 0 && b[(pr << 3) | (c - 1)] === pawn) return true;
        if (c < 7 && b[(pr << 3) | (c + 1)] === pawn) return true;
      }

      // Knights
      const knight = byColor === 'w' ? 'N' : 'n';
      const kJumps = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
      for (const [dr, dc] of kJumps) {
        const nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && b[(nr << 3) | nc] === knight) return true;
      }

      // Kings
      const king = byColor === 'w' ? 'K' : 'k';
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr, nc = c + dc;
          if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && b[(nr << 3) | nc] === king) return true;
        }
      }

      // Orthogonal (Rook / Queen)
      const rook = byColor === 'w' ? 'R' : 'r';
      const queen = byColor === 'w' ? 'Q' : 'q';
      for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1]]) {
        let nr = r + dr, nc = c + dc;
        while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
          const p = b[(nr << 3) | nc];
          if (p) {
            if (p === rook || p === queen) return true;
            break;
          }
          nr += dr; nc += dc;
        }
      }

      // Diagonal (Bishop / Queen)
      const bishop = byColor === 'w' ? 'B' : 'b';
      for (const [dr, dc] of [[-1,-1],[-1,1],[1,-1],[1,1]]) {
        let nr = r + dr, nc = c + dc;
        while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
          const p = b[(nr << 3) | nc];
          if (p) {
            if (p === bishop || p === queen) return true;
            break;
          }
          nr += dr; nc += dc;
        }
      }

      return false;
    }

    inCheck(color = this.turn) {
      const kSq = this.findKing(color);
      if (kSq < 0) return false;
      return this.isSquareAttacked(kSq, color === 'w' ? 'b' : 'w');
    }

    _pseudoMoves() {
      const moves = [];
      const b = this.board;
      const us = this.turn;
      const them = us === 'w' ? 'b' : 'w';

      for (let sq = 0; sq < 64; sq++) {
        const p = b[sq];
        if (!p || pieceColor(p) !== us) continue;
        const type = p.toLowerCase();
        const r = sq >> 3, c = sq & 7;

        if (type === 'p') {
          const dir = us === 'w' ? -1 : 1;
          const startRank = us === 'w' ? 6 : 1;
          const promoRank = us === 'w' ? 0 : 7;
          const one = ((r + dir) << 3) | c;
          if (r + dir >= 0 && r + dir < 8 && !b[one]) {
            if (r + dir === promoRank) {
              for (const pr of ['q', 'r', 'b', 'n']) moves.push({ from: sq, to: one, promo: pr });
            } else {
              moves.push({ from: sq, to: one });
              if (r === startRank) {
                const two = ((r + dir * 2) << 3) | c;
                if (!b[two]) moves.push({ from: sq, to: two });
              }
            }
          }
          for (const dc of [-1, 1]) {
            const nc = c + dc, nr = r + dir;
            if (nc < 0 || nc >= 8 || nr < 0 || nr >= 8) continue;
            const target = (nr << 3) | nc;
            if (b[target] && pieceColor(b[target]) === them) {
              if (nr === promoRank) {
                for (const pr of ['q', 'r', 'b', 'n']) moves.push({ from: sq, to: target, promo: pr });
              } else {
                moves.push({ from: sq, to: target });
              }
            } else if (this.ep === target) {
              moves.push({ from: sq, to: target, isEp: true });
            }
          }
        } else if (type === 'n') {
          for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
            const nr = r + dr, nc = c + dc;
            if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
              const t = (nr << 3) | nc;
              if (!b[t] || pieceColor(b[t]) === them) moves.push({ from: sq, to: t });
            }
          }
        } else if (type === 'b' || type === 'r' || type === 'q') {
          const dirs = type === 'b'
            ? [[-1,-1],[-1,1],[1,-1],[1,1]]
            : type === 'r'
            ? [[-1,0],[1,0],[0,-1],[0,1]]
            : [[-1,-1],[-1,1],[1,-1],[1,1],[-1,0],[1,0],[0,-1],[0,1]];
          for (const [dr, dc] of dirs) {
            let nr = r + dr, nc = c + dc;
            while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
              const t = (nr << 3) | nc;
              if (!b[t]) {
                moves.push({ from: sq, to: t });
              } else {
                if (pieceColor(b[t]) === them) moves.push({ from: sq, to: t });
                break;
              }
              nr += dr; nc += dc;
            }
          }
        } else if (type === 'k') {
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              if (dr === 0 && dc === 0) continue;
              const nr = r + dr, nc = c + dc;
              if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
                const t = (nr << 3) | nc;
                if (!b[t] || pieceColor(b[t]) === them) moves.push({ from: sq, to: t });
              }
            }
          }
          // Castling
          if (us === 'w' && sq === 60) {
            if (this.castling.K && !b[61] && !b[62] && b[63] === 'R' &&
                !this.isSquareAttacked(60, 'b') && !this.isSquareAttacked(61, 'b') && !this.isSquareAttacked(62, 'b')) {
              moves.push({ from: 60, to: 62, isCastle: 'K' });
            }
            if (this.castling.Q && !b[59] && !b[58] && !b[57] && b[56] === 'R' &&
                !this.isSquareAttacked(60, 'b') && !this.isSquareAttacked(59, 'b') && !this.isSquareAttacked(58, 'b')) {
              moves.push({ from: 60, to: 58, isCastle: 'Q' });
            }
          } else if (us === 'b' && sq === 4) {
            if (this.castling.k && !b[5] && !b[6] && b[7] === 'r' &&
                !this.isSquareAttacked(4, 'w') && !this.isSquareAttacked(5, 'w') && !this.isSquareAttacked(6, 'w')) {
              moves.push({ from: 4, to: 6, isCastle: 'k' });
            }
            if (this.castling.q && !b[3] && !b[2] && !b[1] && b[0] === 'r' &&
                !this.isSquareAttacked(4, 'w') && !this.isSquareAttacked(3, 'w') && !this.isSquareAttacked(2, 'w')) {
              moves.push({ from: 4, to: 2, isCastle: 'q' });
            }
          }
        }
      }
      return moves;
    }

    _pushRaw(m) {
      const b = this.board;
      const us = this.turn;
      const piece = b[m.from];
      const captured = m.isEp ? b[((m.from >> 3) << 3) | (m.to & 7)] : b[m.to];
      const snap = {
        from: m.from,
        to: m.to,
        piece,
        captured,
        promo: m.promo || null,
        isEp: !!m.isEp,
        isCastle: m.isCastle || null,
        prevCastling: { ...this.castling },
        prevEp: this.ep,
        prevHalfmove: this.halfmove,
        prevFullmove: this.fullmove
      };

      b[m.from] = null;
      if (m.isEp) {
        b[((m.from >> 3) << 3) | (m.to & 7)] = null;
      }
      if (m.promo) {
        b[m.to] = us === 'w' ? m.promo.toUpperCase() : m.promo.toLowerCase();
      } else {
        b[m.to] = piece;
      }
      if (m.isCastle === 'K') { b[61] = 'R'; b[63] = null; }
      else if (m.isCastle === 'Q') { b[59] = 'R'; b[56] = null; }
      else if (m.isCastle === 'k') { b[5] = 'r'; b[7] = null; }
      else if (m.isCastle === 'q') { b[3] = 'r'; b[0] = null; }

      // Update castling rights
      if (piece === 'K') { this.castling.K = false; this.castling.Q = false; }
      if (piece === 'k') { this.castling.k = false; this.castling.q = false; }
      if (m.from === 63 || m.to === 63) this.castling.K = false;
      if (m.from === 56 || m.to === 56) this.castling.Q = false;
      if (m.from === 7  || m.to === 7)  this.castling.k = false;
      if (m.from === 0  || m.to === 0)  this.castling.q = false;

      // Update en passant
      if (piece.toLowerCase() === 'p' && Math.abs((m.from >> 3) - (m.to >> 3)) === 2) {
        this.ep = (((m.from >> 3) + (m.to >> 3)) >> 1) << 3 | (m.from & 7);
      } else {
        this.ep = null;
      }

      if (piece.toLowerCase() === 'p' || captured) this.halfmove = 0;
      else this.halfmove++;

      if (us === 'b') this.fullmove++;
      this.turn = us === 'w' ? 'b' : 'w';
      return snap;
    }

    _popRaw(snap) {
      const b = this.board;
      this.turn = pieceColor(snap.piece);
      this.castling = snap.prevCastling;
      this.ep = snap.prevEp;
      this.halfmove = snap.prevHalfmove;
      this.fullmove = snap.prevFullmove;

      b[snap.from] = snap.piece;
      if (snap.isEp) {
        b[snap.to] = null;
        b[((snap.from >> 3) << 3) | (snap.to & 7)] = snap.captured;
      } else {
        b[snap.to] = snap.captured;
      }
      if (snap.isCastle === 'K') { b[63] = 'R'; b[61] = null; }
      else if (snap.isCastle === 'Q') { b[56] = 'R'; b[59] = null; }
      else if (snap.isCastle === 'k') { b[7] = 'r'; b[5] = null; }
      else if (snap.isCastle === 'q') { b[0] = 'r'; b[3] = null; }
    }

    legalMoves(fromSq = null) {
      const us = this.turn;
      const pseudo = this._pseudoMoves();
      const legal = [];
      for (const m of pseudo) {
        if (fromSq !== null && m.from !== fromSq) continue;
        const snap = this._pushRaw(m);
        const ok = !this.inCheck(us);
        this._popRaw(snap);
        if (ok) {
          m.uci = sqToAlg(m.from) + sqToAlg(m.to) + (m.promo || '');
          legal.push(m);
        }
      }
      return legal;
    }

    makeMove(moveOrUci) {
      const all = this.legalMoves();
      const uci = typeof moveOrUci === 'string'
        ? moveOrUci
        : sqToAlg(moveOrUci.from) + sqToAlg(moveOrUci.to) + (moveOrUci.promo || '');
      const m = all.find(x => x.uci === uci);
      if (!m) return null;

      // Compute SAN before pushing
      const san = this._computeSAN(m, all);
      const snap = this._pushRaw(m);
      const posKey = this._recordPos();

      // Append check / checkmate suffix
      const inChk = this.inCheck(this.turn);
      const oppHasMoves = this.legalMoves().length > 0;
      const fullSan = san + (inChk ? (oppHasMoves ? '+' : '#') : '');

      const record = {
        ...snap,
        uci: m.uci,
        san: fullSan,
        posKey
      };
      this.history.push(record);
      return record;
    }

    undo() {
      const snap = this.history.pop();
      if (!snap) return null;
      const c = this.posCounts.get(snap.posKey) || 1;
      if (c <= 1) this.posCounts.delete(snap.posKey);
      else this.posCounts.set(snap.posKey, c - 1);
      this._popRaw(snap);
      return snap;
    }

    _computeSAN(m, allLegal) {
      if (m.isCastle === 'K' || m.isCastle === 'k') return 'O-O';
      if (m.isCastle === 'Q' || m.isCastle === 'q') return 'O-O-O';
      const p = this.board[m.from];
      const type = p.toLowerCase();
      const isCap = !!(this.board[m.to] || m.isEp);
      const dest = sqToAlg(m.to);
      if (type === 'p') {
        let s = isCap ? `${FILES[m.from & 7]}x${dest}` : dest;
        if (m.promo) s += '=' + m.promo.toUpperCase();
        return s;
      }
      let disambig = '';
      const peers = allLegal.filter(x =>
        x.to === m.to && x.from !== m.from && this.board[x.from] === p
      );
      if (peers.length > 0) {
        const sameFile = peers.some(x => (x.from & 7) === (m.from & 7));
        const sameRank = peers.some(x => (x.from >> 3) === (m.from >> 3));
        if (!sameFile) disambig = FILES[m.from & 7];
        else if (!sameRank) disambig = String(8 - (m.from >> 3));
        else disambig = sqToAlg(m.from);
      }
      return `${type.toUpperCase()}${disambig}${isCap ? 'x' : ''}${dest}`;
    }

    isInsufficientMaterial() {
      const pieces = { w: [], b: [] };
      for (let i = 0; i < 64; i++) {
        const p = this.board[i];
        if (!p) continue;
        const t = p.toLowerCase();
        if (t === 'p' || t === 'r' || t === 'q') return false;
        if (t !== 'k') pieces[pieceColor(p)].push({ type: t, colorSq: ((i >> 3) + (i & 7)) & 1 });
      }
      const wc = pieces.w.length, bc = pieces.b.length;
      if (wc === 0 && bc === 0) return true;
      if ((wc === 1 && bc === 0) || (wc === 0 && bc === 1)) return true;
      if (wc === 1 && bc === 1 && pieces.w[0].type === 'b' && pieces.b[0].type === 'b') {
        return pieces.w[0].colorSq === pieces.b[0].colorSq;
      }
      return false;
    }

    getStatus() {
      const moves = this.legalMoves();
      if (moves.length === 0) {
        if (this.inCheck(this.turn)) {
          return {
            over: true,
            result: this.turn === 'w' ? 'black' : 'white',
            reason: 'checkmate'
          };
        }
        return { over: true, result: 'draw', reason: 'stalemate' };
      }
      if (this.halfmove >= 100) {
        return { over: true, result: 'draw', reason: 'fifty_move' };
      }
      if ((this.posCounts.get(this._posKey()) || 0) >= 3) {
        return { over: true, result: 'draw', reason: 'threefold' };
      }
      if (this.isInsufficientMaterial()) {
        return { over: true, result: 'draw', reason: 'insufficient_material' };
      }
      return { over: false, inCheck: this.inCheck(this.turn) };
    }

    getCapturedAndMaterial() {
      const start = { P: 8, N: 2, B: 2, R: 2, Q: 1, p: 8, n: 2, b: 2, r: 2, q: 1 };
      const count = { P: 0, N: 0, B: 0, R: 0, Q: 0, p: 0, n: 0, b: 0, r: 0, q: 0 };
      let matW = 0, matB = 0;
      const val = { p: 1, n: 3, b: 3, r: 5, q: 9 };
      for (const p of this.board) {
        if (!p) continue;
        const t = p.toLowerCase();
        if (t !== 'k') {
          count[p] = (count[p] || 0) + 1;
          if (isWhitePiece(p)) matW += val[t];
          else matB += val[t];
        }
      }
      // Captured by White = missing Black pieces; Captured by Black = missing White pieces
      const capByWhite = [], capByBlack = [];
      for (const t of ['q', 'r', 'b', 'n', 'p']) {
        for (let i = 0; i < Math.max(0, start[t] - count[t]); i++) capByWhite.push(t);
        const T = t.toUpperCase();
        for (let i = 0; i < Math.max(0, start[T] - count[T]); i++) capByBlack.push(T);
      }
      return {
        capturedByWhite: capByWhite,
        capturedByBlack: capByBlack,
        whiteAdv: matW - matB,
        blackAdv: matB - matW
      };
    }
  }

  // ── Bot AI (4 Difficulty Levels) ────────────────────────────────────────────
  function evaluateBoard(game) {
    let score = 0;
    const b = game.board;
    for (let i = 0; i < 64; i++) {
      const p = b[i];
      if (!p) continue;
      const t = p.toLowerCase();
      const white = isWhitePiece(p);
      const pstIdx = white ? i : ((7 - (i >> 3)) << 3) | (i & 7);
      const v = PIECE_VALUES[t] + (PST[t] ? PST[t][pstIdx] : 0);
      score += white ? v : -v;
    }
    return game.turn === 'w' ? score : -score;
  }

  function orderMoves(game, moves) {
    const b = game.board;
    return moves.sort((a, c) => {
      const capA = b[a.to] ? PIECE_VALUES[b[a.to].toLowerCase()] : (a.isEp ? 100 : 0);
      const capC = b[c.to] ? PIECE_VALUES[b[c.to].toLowerCase()] : (c.isEp ? 100 : 0);
      const prA = a.promo ? PIECE_VALUES[a.promo] : 0;
      const prC = c.promo ? PIECE_VALUES[c.promo] : 0;
      return (capC + prC) - (capA + prA);
    });
  }

  function quiescence(game, alpha, beta, qDepth) {
    const standPat = evaluateBoard(game);
    if (standPat >= beta) return beta;
    if (alpha < standPat) alpha = standPat;
    if (qDepth <= 0) return alpha;

    const captures = orderMoves(
      game,
      game._pseudoMoves().filter(m => game.board[m.to] || m.isEp || m.promo)
    );
    const us = game.turn;
    for (const m of captures) {
      const snap = game._pushRaw(m);
      if (game.inCheck(us)) { game._popRaw(snap); continue; }
      const score = -quiescence(game, -beta, -alpha, qDepth - 1);
      game._popRaw(snap);
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  }

  let deadline = Infinity, nodes = 0;
  function negamax(game, depth, alpha, beta, useQuiescence) {
    if ((++nodes & 255) === 0 && Date.now() > deadline) throw deadline;
    // Am Blatt keine Zugliste bauen, außer es könnte matt sein
    if (depth === 0 && !game.inCheck()) return useQuiescence ? quiescence(game, alpha, beta, 3) : evaluateBoard(game);
    const moves = game.legalMoves();
    if (moves.length === 0) return game.inCheck() ? -100000 - depth : 0;
    if (depth === 0) return evaluateBoard(game);
    orderMoves(game, moves);
    let best = -Infinity;
    for (const m of moves) {
      const snap = game._pushRaw(m);
      const val = -negamax(game, depth - 1, -beta, -alpha, useQuiescence);
      game._popRaw(snap);
      if (val > best) best = val;
      if (val > alpha) alpha = val;
      if (alpha >= beta) break;
    }
    return best;
  }

  function chooseBotMove(game, difficulty = 'medium') {
    const moves = game.legalMoves();
    if (moves.length === 0) return null;
    if (moves.length === 1) return moves[0];

    if (difficulty === 'easy') {
      // 35% chance of picking a random move, else shallow 1-ply with noise
      if (Math.random() < 0.35) {
        return moves[Math.floor(Math.random() * moves.length)];
      }
      const scored = moves.map(m => {
        const snap = game._pushRaw(m);
        const s = -evaluateBoard(game) + (Math.random() * 80 - 40);
        game._popRaw(snap);
        return { m, s };
      }).sort((a, b) => b.s - a.s);
      const pool = scored.slice(0, Math.min(3, scored.length));
      return pool[Math.floor(Math.random() * pool.length)].m;
    }

    const depth = { medium: 2, hard: 3, master: 4 }[difficulty];
    const margin = difficulty === 'medium' ? 15 : 5; // so nah beieinander gelten Züge als gleich gut
    let order = orderMoves(game, moves), best = order.slice(0, 1);
    deadline = Date.now() + 3500; // langsame Handys nehmen das Ergebnis der letzten fertigen Tiefe
    try {
      for (let d = Math.min(2, depth); d <= depth; d++) {
        const board = new ChessGame(game.toFEN()), scored = [];
        let top = -Infinity;
        for (const m of order) {
          const snap = board._pushRaw(m);
          // Das Fenster lässt Platz bis unter den Rand. Sonst sieht ein widerlegter Zug genauso gut aus wie der beste
          const score = -negamax(board, d - 1, -Infinity, -(top - margin - 1), difficulty === 'master');
          board._popRaw(snap);
          scored.push({ m, score });
          top = Math.max(top, score);
        }
        best = scored.filter(x => x.score >= top - margin).map(x => x.m);
        order = scored.sort((x, y) => y.score - x.score).map(x => x.m);
      }
    } catch (e) {
      if (e !== deadline) throw e;
    } finally { deadline = Infinity; }
    return best[Math.floor(Math.random() * best.length)];
  }

  // ── Analyse nach der Partie: der gespielte Zug gegen den besten Zug ─────────
  // Beide Züge werden gleich tief gerechnet, sonst wäre der Vergleich unfair.
  // Ergebnis aus Sicht dessen, der zieht: bestScore und playedScore in Centibauern (Matt = ±100000)
  function analyzeMove(fen, played, ms = 400, maxDepth = 3) {
    const game = new ChessGame(fen);
    const moves = orderMoves(game, game.legalMoves());
    const mine = moves.find(m => m.uci === played);
    if (!mine) return null;
    if (moves.length === 1) return { best: played, bestScore: 0, playedScore: 0, depth: 0, forced: true };
    let order = [mine, ...moves.filter(m => m !== mine)], res = null;
    try {
      for (let d = 1; d <= maxDepth; d++) {
        if (d === 2) deadline = Date.now() + ms; // Tiefe 1 rechnet immer fertig
        let best = mine, top = -Infinity, playedScore = 0;
        for (const m of order) {
          const snap = game._pushRaw(m);
          // Der gespielte Zug braucht seinen genauen Wert, die anderen nur, wenn sie besser sind
          const s = -negamax(game, d - 1, -Infinity, m === mine ? Infinity : -top, true);
          game._popRaw(snap);
          if (m === mine) playedScore = s;
          if (s > top) { top = s; best = m; }
        }
        res = { best: best.uci, bestScore: top, playedScore, depth: d };
        order = [mine, ...(best === mine ? [] : [best]), ...order.filter(m => m !== mine && m !== best)];
      }
    } catch (e) {
      if (e !== deadline) throw e;
    } finally { deadline = Infinity; }
    return res;
  }

  // ── Rank & Crown Ladder (matches DESIGN.md Section 2.2) ─────────────────────
  const TIERS = [
    { name: 'Newbie',      min: -10, max: 9,        cuts: [3, 6] },
    { name: 'Player',      min: 10,  max: 24,       cuts: [15, 20] },
    { name: 'Pro',         min: 25,  max: 49,       cuts: [33, 41] },
    { name: 'Advanced',    min: 50,  max: 99,       cuts: [67, 83] },
    { name: 'Elite',       min: 100, max: 149,      cuts: [117, 133] },
    { name: 'Master',      min: 150, max: 249,      cuts: [183, 216] },
    { name: 'Grandmaster', min: 250, max: Infinity, cuts: [300, 350] }
  ];

  function getRankInfo(crowns = 0) {
    const c = Math.max(-10, Math.floor(crowns || 0));
    let tierIndex = 0;
    for (let i = TIERS.length - 1; i >= 0; i--) {
      if (c >= TIERS[i].min) { tierIndex = i; break; }
    }
    const t = TIERS[tierIndex];
    let subRank = '';
    if (c >= t.cuts[1]) subRank = '++';
    else if (c >= t.cuts[0]) subRank = '+';
    return {
      crowns: c,
      tierIndex,
      tier: t.name,
      subRank,
      rankLabel: `${t.name}${subRank}`,
      botRankedEligible: c < 100
    };
  }

  globalThis.EasyChessEngine = {
    START_FEN,
    ChessGame,
    chooseBotMove,
    analyzeMove,
    getRankInfo,
    sqToAlg,
    algToSq,
    isWhitePiece,
    pieceColor
  };

  // Als Worker geladen: Stellung rein, Zug raus. Mit `review` kommt die Bewertung eines gespielten Zugs zurück
  if (typeof document === 'undefined') {
    globalThis.onmessage = ({ data: d }) => postMessage(d.review
      ? { review: d.review, result: analyzeMove(d.fen, d.uci, d.ms) }
      : { fen: d.fen, uci: chooseBotMove(new ChessGame(d.fen), d.diff)?.uci });
  }
})();
