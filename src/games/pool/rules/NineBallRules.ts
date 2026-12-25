import { cloneState, opponent, type PoolState, type Resolution, type ShotMeta } from '../PoolRules';
import type { ShotRecord } from '../PoolTypes';

/**
 * Documented 9-ball ruleset (WPA-style, rotation):
 *  - Every shot must first touch the lowest-numbered ball on the table, then pocket a ball or send any ball to a cushion.
 *  - Break: legal if a ball is pocketed or four object balls reach a cushion; the 1-ball must be hit first.
 *  - The 9-ball pocketed on a legal shot (including a combination, or on the break) wins. On a foul it is re-spotted.
 *  - Any foul gives the opponent ball-in-hand anywhere. Pocketing a ball without a foul keeps the turn.
 *  - Push-out: on the first shot after a legal break that ended the breaker's turn, the shooter may announce a push-out.
 *    No first-contact or cushion rule applies, but every pocketed object ball is re-spotted. The opponent then chooses
 *    to play from there or hand the shot back.
 *  - Three consecutive fouls by the same player lose the game; a warning is shown after the second.
 */
export function nineInitial(starter: 0 | 1): PoolState {
  const onTable = new Array(16).fill(false);
  for (let i = 0; i <= 9; i++) onTable[i] = true;
  return { ruleset: 'nine', current: starter, onTable, groups: [null, null], open: false, breakPending: true, ballInHand: true, handZone: 'head', winner: null, reason: '', fouls: [0, 0], pushOutAvailable: false, pushOutChoicePending: false, shots: 0 };
}

export function resolveNine(before: PoolState, rec: ShotRecord, meta: ShotMeta): Resolution {
  const s = cloneState(before);
  const me = before.current; const them = opponent(me);
  const messages: string[] = [];
  const respotted: number[] = [];
  const objectPocketed = rec.pocketed.map(p => p.id).filter(id => id !== 0);
  const isBreak = before.breakPending;
  let lowest = 0;
  for (let i = 1; i <= 9; i++) if (before.onTable[i]) { lowest = i; break; }
  let foul: string | null = null;
  let breakLegal: boolean | null = null;
  const pushOut = meta.pushOut && before.pushOutAvailable && !isBreak;

  if (rec.cuePocketed) foul = 'Scratch: the cue ball was pocketed';
  else if (rec.firstContact === null) foul = 'No ball was hit';
  else if (!pushOut && rec.firstContact !== lowest) foul = `Hit the ${rec.firstContact} first: the ${lowest} must be hit first`;
  if (isBreak) {
    breakLegal = objectPocketed.length > 0 || rec.objectBallsOnRail.size >= 4;
    if (!breakLegal && !foul) foul = 'Illegal break: fewer than four balls reached a cushion';
  } else if (!foul && !pushOut && objectPocketed.length === 0 && !rec.railAfterContact) foul = 'No ball reached a cushion after contact';

  s.breakPending = false; s.shots += 1; s.pushOutAvailable = false; s.pushOutChoicePending = false;

  if (pushOut) {
    for (const id of objectPocketed) { s.onTable[id] = true; respotted.push(id); }
    messages.push('Push-out');
    if (rec.cuePocketed) { s.fouls[me] += 1; s.current = them; s.ballInHand = true; s.handZone = 'any'; return { state: s, foul, continues: false, scored: [], respotted, assigned: null, messages: [...messages, foul ?? ''], warning: null, breakLegal }; }
    s.current = them; s.ballInHand = false; s.pushOutChoicePending = true;
    s.fouls[me] = 0;
    return { state: s, foul: null, continues: false, scored: [], respotted, assigned: null, messages, warning: null, breakLegal };
  }

  for (const id of objectPocketed) s.onTable[id] = false;

  if (foul) {
    s.fouls[me] += 1;
    messages.push(foul);
    if (objectPocketed.includes(9)) { s.onTable[9] = true; respotted.push(9); messages.push('9-ball re-spotted'); }
    let warning: string | null = null;
    if (s.fouls[me] >= 3) {
      s.winner = them; s.reason = 'Three consecutive fouls: you lose the game'; s.ballInHand = false;
      return { state: s, foul, continues: false, scored: [], respotted, assigned: null, messages: [...messages, s.reason], warning: null, breakLegal };
    }
    if (s.fouls[me] === 2) warning = 'Warning: one more foul and you lose the game';
    s.current = them; s.ballInHand = true; s.handZone = 'any';
    return { state: s, foul, continues: false, scored: [], respotted, assigned: null, messages, warning, breakLegal };
  }

  s.fouls[me] = 0;
  if (objectPocketed.includes(9)) {
    s.winner = me; s.reason = 'The 9-ball dropped legally: you win'; s.ballInHand = false;
    return { state: s, foul: null, continues: false, scored: objectPocketed, respotted, assigned: null, messages: [...messages, s.reason], warning: null, breakLegal };
  }
  const continues = objectPocketed.length > 0;
  s.ballInHand = false;
  if (!continues) {
    s.current = them;
    // Push-out is offered to the incoming player right after a legal break that did not pocket a ball.
    if (isBreak) s.pushOutAvailable = true;
  }
  return { state: s, foul: null, continues, scored: objectPocketed, respotted, assigned: null, messages, warning: null, breakLegal };
}

/** After a push-out, the opponent decides: play from there (true) or hand the shot back (false). */
export function choosePushOutNine(state: PoolState, play: boolean): PoolState {
  const s = cloneState(state);
  s.pushOutChoicePending = false;
  if (!play) s.current = opponent(s.current);
  return s;
}
