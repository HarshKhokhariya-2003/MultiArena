/** Interactive lessons: each is a real position and the move(s) the learner must play. The game engine checks the move, not this table. */
export interface ChessLesson { id: string; title: string; text: string; fen: string; /** Accepted UCI moves; empty = read-only step. */ expect: readonly string[]; hint?: readonly [string, string] }

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const CHESS_LESSONS: readonly ChessLesson[] = [
  { id: 'goal', title: 'The goal', text: 'Each side has 16 pieces. Trap the enemy king so it cannot escape capture: that is checkmate. Tap Next to continue.', fen: START, expect: [] },
  { id: 'pawn', title: 'Pawns', text: 'Pawns move forward one square, or two from their starting row. Move the pawn in front of your king two squares: e2 to e4.', fen: START, expect: ['e2e4'], hint: ['e2', 'e4'] },
  { id: 'knight', title: 'Knights', text: 'Knights jump in an L shape and can hop over other pieces. Move a knight out: for example g1 to f3.', fen: START, expect: ['g1f3', 'b1c3', 'g1h3', 'b1a3'], hint: ['g1', 'f3'] },
  { id: 'capture', title: 'Capturing', text: 'Pieces capture by moving onto an enemy piece. Your pawn on e4 can take the pawn on d5.', fen: 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 2', expect: ['e4d5'], hint: ['e4', 'd5'] },
  { id: 'castle', title: 'Castling', text: 'Once per game the king may step two squares toward a rook, and the rook jumps over. Castle kingside: move the king from e1 to g1.', fen: 'r3k2r/pppqbppp/2n1bn2/3pp3/3PP3/2N1BN2/PPPQBPPP/R3K2R w KQkq - 0 1', expect: ['e1g1', 'e1c1'], hint: ['e1', 'g1'] },
  { id: 'enpassant', title: 'En passant', text: 'When an enemy pawn jumps two squares past your pawn, you may capture it as if it had moved one. Take it now: e5 to f6.', fen: 'rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3', expect: ['e5f6'], hint: ['e5', 'f6'] },
  { id: 'promotion', title: 'Promotion', text: 'A pawn that reaches the last row becomes a queen, rook, bishop or knight of your choice. Push the pawn from a7 to a8.', fen: '8/P6k/8/8/8/8/6K1/8 w - - 0 1', expect: ['a7a8q', 'a7a8r', 'a7a8b', 'a7a8n'], hint: ['a7', 'a8'] },
  { id: 'mate', title: 'Checkmate', text: 'The black king is hemmed in by its own pawns. Deliver checkmate: rook from a1 to a8.', fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', expect: ['a1a8'], hint: ['a1', 'a8'] },
];
