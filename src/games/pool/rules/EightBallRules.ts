import { cloneState, opponent, type Group, type PoolState, type Resolution, type ShotMeta } from '../PoolRules';
import type { ShotRecord } from '../PoolTypes';

/**
 * Documented 8-ball ruleset (BCA-style, "called 8-ball"):
 *  - Break: legal if a ball is pocketed or at least four object balls reach a cushion. An illegal break is a foul
 *    (the opponent gets the cue ball in hand behind the head string).
 *  - The table is open after the break; the first legally pocketed ball assigns solids/stripes.
 *  - Every shot must first touch one of your own balls (any ball but the 8 on an open table; the 8 once your group is gone),
 *    then pocket a ball or send any ball to a cushion. Otherwise it is a foul. A scratch is a foul.
 *  - A foul gives the opponent ball-in-hand anywhere. Pocketing your own ball without a foul keeps the turn.
 *  - 8 on the break: the 8 is re-spotted and play goes on (a scratch also gives the opponent the cue ball in hand).
 *  - The 8-ball must be called: you win by legally pocketing it in the called pocket; any other 8-ball pocketing
 *    (too early, wrong pocket, or with a foul) loses the game.
 */
export function eightInitial(starter: 0 | 1): PoolState {
  const onTable = new Array(16).fill(true);
  return { ruleset: 'eight', current: starter, onTable, groups: [null, null], open: true, breakPending: true, ballInHand: true, handZone: 'head', winner: null, reason: '', fouls: [0, 0], pushOutAvailable: false, pushOutChoicePending: false, shots: 0 };
}

const groupOf = (id: number): Group | null => (id >= 1 && id <= 7 ? 'solids' : id >= 9 && id <= 15 ? 'stripes' : null);
const groupCleared = (s: PoolState, g: Group): boolean => {
  const from = g === 'solids' ? 1 : 9;
  for (let i = from; i < from + 7; i++) if (s.onTable[i]) return false;
  return true;
};

export function resolveEight(before: PoolState, rec: ShotRecord, meta: ShotMeta): Resolution {
  const s = cloneState(before);
  const me = before.current; const them = opponent(me);
  const messages: string[] = [];
  const respotted: number[] = [];
  const pocketedIds = rec.pocketed.map(p => p.id);
  const objectPocketed = pocketedIds.filter(id => id !== 0);
  const isBreak = before.breakPending;
  const myGroup = before.groups[me];
  const ownCleared = !before.open && myGroup !== null && groupCleared(before, myGroup);
  let foul: string | null = null;

  const finish = (winner: 0 | 1, reason: string): Resolution => {
    s.winner = winner; s.reason = reason; s.breakPending = false; s.ballInHand = false;
    for (const id of objectPocketed) s.onTable[id] = false;
    return { state: s, foul, continues: false, scored: [], respotted, assigned: null, messages: [...messages, reason], warning: null, breakLegal: isBreak ? true : null };
  };

  // ---- foul detection ----
  if (rec.cuePocketed) foul = 'Scratch: the cue ball was pocketed';
  else if (rec.firstContact === null) foul = 'No ball was hit';
  else if (isBreak) { /* any first contact is a rack ball */ }
  else if (before.open) { if (rec.firstContact === 8) foul = 'Hit the 8-ball first on an open table'; }
  else if (myGroup !== null) {
    const fg = groupOf(rec.firstContact);
    if (rec.firstContact === 8 ? !ownCleared : fg !== myGroup) foul = rec.firstContact === 8 ? 'Hit the 8-ball before clearing your group' : 'Hit your opponent\'s ball first';
  }
  const legalPocket = (id: number) => id !== 8 && id !== 0;
  const anyPocket = objectPocketed.some(legalPocket);
  let breakLegal: boolean | null = null;
  if (isBreak) {
    breakLegal = objectPocketed.length > 0 || rec.objectBallsOnRail.size >= 4;
    if (!breakLegal && !foul) foul = 'Illegal break: fewer than four balls reached a cushion';
  } else if (!foul && !anyPocket && !objectPocketed.includes(8) && !rec.railAfterContact) foul = 'No ball reached a cushion after contact';

  // ---- the 8-ball ----
  if (objectPocketed.includes(8)) {
    if (isBreak) {
      respotted.push(8); messages.push('8-ball on the break: re-spotted');
      const idx = objectPocketed.indexOf(8); objectPocketed.splice(idx, 1);
    } else {
      for (const id of objectPocketed) s.onTable[id] = false;
      if (foul) return finish(them, `${foul}. The 8-ball dropped: you lose`);
      if (!ownCleared) return finish(them, 'The 8-ball was pocketed too early: you lose');
      const p8 = rec.pocketed.find(p => p.id === 8)!;
      if (meta.called === null || meta.called !== p8.pocket) return finish(them, 'The 8-ball went into a different pocket than called: you lose');
      return finish(me, 'The 8-ball dropped in the called pocket: you win');
    }
  }

  for (const id of objectPocketed) s.onTable[id] = false;
  s.breakPending = false;
  s.shots += 1;
  let assigned: Group | null = null;
  const scored: number[] = [];

  if (foul) {
    messages.push(foul);
    s.current = them; s.ballInHand = true;
    s.handZone = isBreak && (rec.cuePocketed || breakLegal === false) ? 'head' : 'any';
    if (isBreak && rec.cuePocketed && respotted.length) s.handZone = 'head';
    for (const id of respotted) s.onTable[id] = true;
    return { state: s, foul, continues: false, scored, respotted, assigned, messages, warning: null, breakLegal };
  }

  if (s.open && !isBreak) {
    const first = objectPocketed.find(legalPocket);
    if (first !== undefined) { assigned = groupOf(first); s.groups[me] = assigned; s.groups[them] = assigned === 'solids' ? 'stripes' : 'solids'; s.open = false; messages.push(`You are ${assigned}`); }
  }
  const g = s.groups[me];
  for (const id of objectPocketed) if (legalPocket(id) && (s.open || g === null || groupOf(id) === g)) scored.push(id);
  for (const id of respotted) s.onTable[id] = true;
  const continues = isBreak ? objectPocketed.length > 0 || respotted.length > 0 : scored.length > 0;
  if (!continues) { s.current = them; s.ballInHand = false; }
  else s.ballInHand = false;
  return { state: s, foul: null, continues, scored, respotted, assigned, messages, warning: null, breakLegal };
}
