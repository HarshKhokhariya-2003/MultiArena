import React from 'react';
import type { GameRoster } from '../../games/shared/characters/Roster';
import { TrackPreview } from '../../games/racingCars/components/TrackPreview';
import { CourtPreview } from '../../games/basketballShoot/components/CourtPreview';
import { StadiumPreview } from '../../games/penaltyShootout/components/StadiumPreview';
import { BoardThemePreview } from './BoardThemePreview';

/** The small picture shown under the arena / track / stadium / court picker, chosen by roster kind. */
export const ArenaPreview = React.memo(function ArenaPreview({ kind, id }: { kind: GameRoster['kind']; id: string }) {
  if (kind === 'car') return <TrackPreview trackId={id} />;
  if (kind === 'football') return <StadiumPreview stadiumId={id} />;
  if (kind === 'basketball') return <CourtPreview courtId={id} />;
  if (kind === 'tictactoe' || kind === 'connect4' || kind === 'gomoku') return <BoardThemePreview kind={kind} id={id} />;
  return null;
});
