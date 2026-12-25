import { penaltyShootoutModule } from '../../penaltyShootout/PenaltyShootoutEngine';
import { basketballModule } from '../../basketballShoot/BasketballEngine';
import { GAMES } from '../../registry/gameRegistry';
import { getGame, isGamePlayable } from '../../registry/gameSelectors';
import { GAME_STATS } from '../../registry/gameStats';
import { PENALTY_ROSTER } from '../../penaltyShootout/PenaltyShootoutRoster';
import { BASKETBALL_ROSTER } from '../../basketballShoot/BasketballRoster';
import { arenaNoun } from '../characters/Roster';
import { FOOTBALLS } from '../../penaltyShootout/PenaltyShootoutBalls';
import { BASKETBALLS } from '../../basketballShoot/BasketballBalls';
import { KEEPERS } from '../../penaltyShootout/goalkeeper/GoalkeeperCharacters';
import { COURT_IDS } from '../../basketballShoot/BasketballCourts';

describe('Phase 7 registry and content', () => {
  it.each(['penaltyShootout', 'basketball'])('%s is playable with a full definition', id => {
    const g = getGame(id as 'penaltyShootout');
    expect(isGamePlayable(g)).toBe(true);
    expect(g.orientation).toBe('portrait');
    expect(g.modes).toEqual(expect.arrayContaining(['ai', 'local']));
    expect(g.difficulties).toEqual(['easy', 'medium', 'hard']);
    expect(g.instructions.length).toBeGreaterThanOrEqual(3);
    expect(typeof g.loadGameComponent).toBe('function');
    expect(GAME_STATS[id as 'penaltyShootout']!.length).toBeGreaterThanOrEqual(10);
  });
  it('exactly fourteen games are playable, thirteen are not', () => {
    expect(GAMES.filter(isGamePlayable)).toHaveLength(14);
    expect(GAMES.filter(g => !isGamePlayable(g))).toHaveLength(13);
  });
  it('content counts match the brief', () => {
    expect(FOOTBALLS).toHaveLength(8);
    expect(KEEPERS).toHaveLength(6);
    expect(PENALTY_ROSTER.arenas).toHaveLength(5);
    expect(BASKETBALLS).toHaveLength(8);
    expect(BASKETBALL_ROSTER.arenas).toHaveLength(5);
    expect(COURT_IDS).toHaveLength(5);
  });
  it('arena nouns are stadium and court', () => {
    expect(arenaNoun('football')).toBe('stadium');
    expect(arenaNoun('basketball')).toBe('court');
  });
  it('stadiums and courts are cosmetic only: ids are unique', () => {
    for (const r of [PENALTY_ROSTER, BASKETBALL_ROSTER]) expect(new Set(r.arenas.map(a => a.id)).size).toBe(r.arenas.length);
  });
  it('both engines expose a complete game module', () => {
    for (const m of [penaltyShootoutModule, basketballModule]) {
      expect(typeof m.createInitialState).toBe('function');
      expect(typeof m.update).toBe('function');
      expect(typeof m.handleInput).toBe('function');
      expect(typeof m.createZones).toBe('function');
    }
  });
});
