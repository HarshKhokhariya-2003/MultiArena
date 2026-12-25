/** `null` means legal; a string is the reason the move is rejected. */
export type MoveCheck = string | null;
export type Validator<S, M> = (state: Readonly<S>, move: M) => MoveCheck;

/** Run validators in order and stop at the first rejection. */
export const allOf = <S, M>(...validators: Validator<S, M>[]): Validator<S, M> =>
  (state, move) => {
    for (const v of validators) {
      const r = v(state, move);
      if (r !== null) return r;
    }
    return null;
  };

export const rejectIf = <S, M>(cond: (state: Readonly<S>, move: M) => boolean, reason: string): Validator<S, M> =>
  (state, move) => (cond(state, move) ? reason : null);
