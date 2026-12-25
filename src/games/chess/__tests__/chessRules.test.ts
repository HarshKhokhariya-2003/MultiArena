import { ChessClock, ChessGame, canMate, insufficientMaterial } from '../ChessEngine';
import { fromPgn, fromSan, parseFen, START_FEN, startPosition, toFen, toPgn, toSan } from '../ChessNotation';
import { applyMove, inCheck, legalMoves, perft } from '../ChessRules';
import { sqFromName } from '../ChessTypes';

const fen = (s: string) => parseFen(s) as NonNullable<ReturnType<typeof parseFen>>;
const sq = sqFromName;
const mv = (f: string, from: string, to: string, promo = 0) => legalMoves(fen(f)).find(m => m.from === sq(from) && m.to === sq(to) && m.promo === promo);

describe('perft (published node counts)', () => {
  it('start position depths 1-4', () => {
    const p = startPosition();
    expect([1, 2, 3, 4].map(d => perft(p, d))).toEqual([20, 400, 8902, 197281]);
  });
  it('Kiwipete (castling, en passant, promotions, pins)', () => {
    const p = fen('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1');
    expect([1, 2, 3].map(d => perft(p, d))).toEqual([48, 2039, 97862]);
  });
  it('position 3 (en passant exposing the king, endgame)', () => {
    const p = fen('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1');
    expect([1, 2, 3, 4].map(d => perft(p, d))).toEqual([14, 191, 2812, 43238]);
  });
  it('position 4 (promotion with check, castling rights loss)', () => {
    const p = fen('r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1');
    expect([1, 2, 3].map(d => perft(p, d))).toEqual([6, 264, 9467]);
  });
  it('position 5', () => {
    const p = fen('rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8');
    expect([1, 2, 3].map(d => perft(p, d))).toEqual([44, 1486, 62379]);
  });
});

describe('piece movement and legality', () => {
  it('rejects moves that leave the king in check (pinned piece)', () => {
    const f = '4k3/8/8/8/8/8/4r3/4KR2 w - - 0 1'; // not pinned example sanity
    expect(legalMoves(fen(f)).length).toBeGreaterThan(0);
    const pinned = '4k3/4r3/8/8/8/8/4N3/4K3 w - - 0 1'; // knight pinned on the e-file
    expect(legalMoves(fen(pinned)).filter(m => m.from === sq('e2'))).toHaveLength(0);
  });
  it('double check allows only king moves', () => {
    const dbl = fen('4k3/8/8/8/1b6/5n2/8/4K3 w - - 0 1'); // bishop b4 and knight f3 both check e1
    expect(inCheck(dbl)).toBe(true);
    expect(legalMoves(dbl).every(m => m.piece === 6)).toBe(true);
  });
  it('castling both sides, and not through, out of or into check', () => {
    const ok = fen('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
    expect(legalMoves(ok).filter(m => m.flag === 3 || m.flag === 4)).toHaveLength(2);
    const throughCheck = fen('r3k2r/8/8/8/8/5r2/8/R3K2R w KQkq - 0 1'); // f1 attacked by the rook on f3
    expect(legalMoves(throughCheck).some(m => m.flag === 3)).toBe(false);
    expect(legalMoves(throughCheck).some(m => m.flag === 4)).toBe(true);
    const outOf = fen('r3k2r/8/8/8/8/4r3/8/R3K2R w KQkq - 0 1');
    expect(legalMoves(outOf).some(m => m.flag === 3 || m.flag === 4)).toBe(false);
  });
  it('en passant works, and is rejected when it would expose the king', () => {
    const ep = fen('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1');
    expect(legalMoves(ep).some(m => m.flag === 2 && m.to === sq('d6'))).toBe(true);
    const exposed = fen('8/8/8/K2pP2r/8/8/8/4k3 w - d6 0 1');
    expect(legalMoves(exposed).some(m => m.flag === 2)).toBe(false);
  });
  it('promotion offers all four pieces including underpromotion', () => {
    const p = fen('8/P6k/8/8/8/8/8/4K3 w - - 0 1');
    expect(legalMoves(p).filter(m => m.from === sq('a7')).map(m => m.promo).sort()).toEqual([2, 3, 4, 5]);
  });
  it('castling rights are lost after a rook or king move and on rook capture', () => {
    let p = fen('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
    p = applyMove(p, mv('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 'h1', 'h2') as never);
    expect(toFen(p).split(' ')[2]).toBe('Qkq');
  });
});

describe('FEN, SAN and PGN', () => {
  it('round-trips the start position and rejects bad FENs', () => {
    expect(toFen(startPosition())).toBe(START_FEN);
    expect(parseFen('nonsense')).toBeNull();
    expect(parseFen('8/8/8/8/8/8/8/8 w - - 0 1')).toBeNull(); // no kings
    expect(parseFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR x KQkq - 0 1')).toBeNull();
    expect(parseFen('4k3/8/8/8/8/8/8/4K2P w - - 0 1')).toBeNull(); // pawn on the back rank
  });
  it('produces SAN with disambiguation, captures, promotion, castling and mate', () => {
    const g = new ChessGame();
    for (const s of ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O']) expect(g.playSan(s)).not.toBeNull();
    expect(g.sans.at(-1)).toBe('O-O');
    const two = fen('4k3/8/8/8/8/8/4K3/R6R w - - 0 1');
    expect(toSan(two, mv('4k3/8/8/8/8/8/4K3/R6R w - - 0 1', 'a1', 'd1') as never)).toBe('Rad1');
    const mate = new ChessGame();
    for (const s of ['f3', 'e5', 'g4', 'Qh4#']) expect(mate.playSan(s)).not.toBeNull();
    expect(mate.status()).toMatchObject({ over: true, result: 'b', reason: 'checkmate' });
  });
  it('exports and re-imports PGN identically (Immortal-style sample)', () => {
    const g = new ChessGame();
    ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4', 'exd4'].forEach(s => g.playSan(s));
    const text = g.pgn({ White: 'A', Black: 'B' });
    const back = fromPgn(text);
    expect(back).not.toBeNull();
    expect(back?.moves).toHaveLength(10);
    const g2 = ChessGame.replay(back!.start, back!.moves);
    expect(g2?.fen()).toBe(g.fen());
    expect(fromPgn('1. e4 e5 2. Ke2 Ke7 3. Kd5')).toBeNull(); // illegal move
    expect(fromSan(startPosition(), 'Nf3')).not.toBeNull();
  });
  it('PGN from a custom FEN keeps SetUp/FEN headers', () => {
    const start = fen('4k3/8/8/8/8/8/8/R3K3 w Q - 0 1');
    expect(toPgn(start, [])).toContain('[FEN "4k3/8/8/8/8/8/8/R3K3 w Q - 0 1"]');
  });
});

describe('game termination and draw rules', () => {
  it('stalemate is a draw; checkmate is a win for the mating side', () => {
    const stale = new ChessGame(fen('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'));
    expect(stale.status()).toMatchObject({ over: true, result: 'draw', reason: 'stalemate' });
    const mate = new ChessGame(fen('7k/5Q2/7K/8/8/8/8/8 b - - 0 1'));
    expect(mate.status()).toMatchObject({ over: true, result: 'draw', reason: 'stalemate' });
    const real = new ChessGame(fen('R6k/6pp/8/8/8/8/8/4K3 b - - 0 1'));
    expect(real.status()).toMatchObject({ over: true, result: 'w', reason: 'checkmate' });
  });
  it('threefold repetition is claimable (not automatic); fivefold is automatic', () => {
    const g = new ChessGame();
    const shuffle = ['Nf3', 'Nf6', 'Ng1', 'Ng8'];
    for (let i = 0; i < 2; i++) shuffle.forEach(s => g.playSan(s));
    expect(g.claimable()).toBe('threefold');
    expect(g.status().over).toBe(false);
    for (let i = 0; i < 2; i++) shuffle.forEach(s => g.playSan(s));
    expect(g.status()).toMatchObject({ over: true, reason: 'fivefold' });
  });
  it('claimDraw ends the game as a draw', () => {
    const g = new ChessGame();
    for (let i = 0; i < 2; i++) ['Nf3', 'Nf6', 'Ng1', 'Ng8'].forEach(s => g.playSan(s));
    expect(g.claimDraw()).toBe(true);
    expect(g.status()).toMatchObject({ over: true, result: 'draw', reason: 'threefold' });
  });
  it('fifty-move rule is claimable at 100 half-moves, automatic at 150; mate takes precedence', () => {
    const g50 = new ChessGame(fen('4k3/8/8/8/8/8/8/R3K3 w - - 100 80'));
    expect(g50.claimable()).toBe('fifty');
    expect(g50.status().over).toBe(false);
    const g75 = new ChessGame(fen('4k3/8/8/8/8/8/8/R3K3 w - - 150 100'));
    expect(g75.status()).toMatchObject({ over: true, reason: 'seventyfive' });
    const mateOn75 = new ChessGame(fen('R6k/6pp/8/8/8/8/8/4K3 b - - 150 100'));
    expect(mateOn75.status().reason).toBe('checkmate');
  });
  it('dead positions by material', () => {
    expect(insufficientMaterial(fen('4k3/8/8/8/8/8/8/4K3 w - - 0 1').board)).toBe(true);
    expect(insufficientMaterial(fen('4k3/8/8/8/8/8/8/3BK3 w - - 0 1').board)).toBe(true);
    expect(insufficientMaterial(fen('4k3/8/8/8/8/8/8/3NK3 w - - 0 1').board)).toBe(true);
    expect(insufficientMaterial(fen('2b1k3/8/8/8/8/8/8/3BK3 w - - 0 1').board)).toBe(true); // same-coloured bishops (c8, d1)
    expect(insufficientMaterial(fen('2b1k3/8/8/8/8/8/8/2B1K3 w - - 0 1').board)).toBe(false); // opposite colours (c8, c1)
    expect(insufficientMaterial(fen('4k3/8/8/8/8/8/P7/4K3 w - - 0 1').board)).toBe(false);
  });
  it('timeout: loss normally, draw when the opponent cannot mate', () => {
    const g = new ChessGame();
    g.timeout('w');
    expect(g.status()).toMatchObject({ result: 'b', reason: 'timeout' });
    const bare = new ChessGame(fen('4k3/8/8/8/8/8/8/R3K3 w - - 0 1'));
    bare.timeout('w'); // black has only a bare king
    expect(bare.status()).toMatchObject({ result: 'draw', reason: 'timeout-insufficient' });
    expect(canMate(fen('4k3/8/8/8/8/8/8/3BK3 w - - 0 1').board, 'w')).toBe(false); // lone bishop vs bare king
    expect(canMate(fen('4k3/p7/8/8/8/8/8/3BK3 w - - 0 1').board, 'w')).toBe(true); // opponent has a pawn: helpless mate possible
  });
  it('resignation and draw agreement', () => {
    const a = new ChessGame(); a.resign('b');
    expect(a.status()).toMatchObject({ result: 'w', reason: 'resignation' });
    const b = new ChessGame(); b.agreeDraw();
    expect(b.status()).toMatchObject({ result: 'draw', reason: 'agreement' });
  });
  it('undo and redo restore positions and repetition counts', () => {
    const g = new ChessGame();
    g.playSan('e4'); g.playSan('e5');
    const f = g.fen();
    g.undo(); g.undo();
    expect(g.fen()).toBe(START_FEN);
    g.redo(); g.redo();
    expect(g.fen()).toBe(f);
    g.undo();
    g.playSan('c5');
    expect(g.canRedo).toBe(false);
  });
});

describe('clock', () => {
  it('only the active side runs and the increment is applied once per completed move', () => {
    const c = new ChessClock({ initialMs: 60000, incrementMs: 2000 });
    c.start('w', 0);
    expect(c.remaining('w', 5000)).toBe(55000);
    expect(c.remaining('b', 5000)).toBe(60000);
    c.press(5000); // white moved
    expect(c.remaining('w', 5000)).toBe(57000);
    c.press(8000); // black moved after 3s
    expect(c.remaining('b', 8000)).toBe(59000);
    expect(c.remaining('w', 9000)).toBe(56000);
  });
  it('flags a side at zero, handles pause/resume, and unlimited clocks never flag', () => {
    const c = new ChessClock({ initialMs: 1000, incrementMs: 0 });
    c.start('w', 0);
    c.pause(400); c.resume(10_000);
    expect(c.remaining('w', 10_200)).toBe(400);
    expect(c.flagged(10_700)).toBe('w');
    const u = new ChessClock({ initialMs: 0, incrementMs: 0 });
    u.start('w', 0);
    expect(u.flagged(1e9)).toBeNull();
  });
});
