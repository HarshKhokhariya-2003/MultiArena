import type { BoardRules, PlayerNo } from '../turnBased/BoardTypes';
import { otherNo } from '../turnBased/BoardTypes';
import { MATE, type SearchResult } from './Negamax';
import { immediateWins } from './WindowAI';
import type { WindowEvalOptions } from './WindowSearchGame';

/** A plain-language reason for a move, worked out from the actual position (not a canned tip). */
export function explainWindowMove(rules: BoardRules, board: Readonly<Int8Array>, player: PlayerNo, move: number, opts: WindowEvalOptions, search?: SearchResult): string {
  const foe = otherNo(player);
  const cfg = rules.config;
  const wins = immediateWins(rules, board, player, opts);
  if (wins.includes(move)) return 'This move wins the round right now.';
  const foeWins = immediateWins(rules, board, foe, opts);
  if (foeWins.includes(move)) return 'Your opponent was about to win here. This move blocks it.';
  const after = new Int8Array(board);
  rules.place(after, move, player);
  const next = immediateWins(rules, after, player, opts);
  const stillOpen = rules.legalMoves(after).filter(m => next.includes(m));
  if (stillOpen.length >= 2) return `This creates a double threat: you could win in ${stillOpen.length} different places next turn and your opponent can only stop one.`;
  if (cfg.gravity) {
    const c = new Int8Array(after);
    const probe = immediateWins(rules, c, foe, opts);
    if (probe.length === 0 && rules.isLegal(after, move)) {
      const gift = new Int8Array(after);
      rules.place(gift, move, foe);
      if (rules.result(gift, gift.indexOf(foe, 0) >= 0 ? lastPlaced(gift, after) : 0, foe)) return 'Careful: stacking here would hand your opponent the win, so it is better to play elsewhere.';
    }
  }
  if (search && search.score >= MATE - 100) return `The lookahead found a forced win in about ${Math.max(1, Math.ceil((MATE - search.score) / 2))} more of your moves.`;
  if (search && search.score <= -MATE + 100) return 'Every option loses with best play, so this one holds out the longest.';
  const cx = (cfg.width - 1) / 2; const cy = (cfg.height - 1) / 2;
  const col = move % cfg.width; const row = cfg.gravity ? cfg.height - 1 : Math.floor(move / cfg.width);
  if (!cfg.gravity && Math.abs(col - cx) <= 0.5 && Math.abs(row - cy) <= 0.5) return 'The centre touches the most winning lines, so it is the strongest opening square.';
  if (cfg.gravity && Math.abs(col - cx) <= 0.5) return 'The centre columns are part of the most possible four-in-a-rows.';
  return 'Best result of the lookahead: it keeps the most lines open for you while limiting your opponent.';
}

function lastPlaced(a: Readonly<Int8Array>, b: Readonly<Int8Array>): number {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return i;
  return 0;
}
