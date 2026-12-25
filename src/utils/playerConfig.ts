import { MAX_NAME_LENGTH, type AvatarId, type PlayerColorId, isAvatarId, isPlayerColorId } from '../constants/players';
import type { GameMode } from '../games/registry/gameTypes';

export type PlayerConfig = { name: string; avatar: AvatarId; color: PlayerColorId };

export type PlayerErrors = { p1?: string; p2?: string; colors?: string };
export type ValidationResult = { valid: boolean; errors: PlayerErrors };

export const normalizeName = (name: string): string => name.replace(/\s+/g, ' ').trim();

function nameError(name: string): string | undefined {
  const n = normalizeName(name);
  if (n.length === 0) return 'Enter a name';
  if (n.length > MAX_NAME_LENGTH) return `Max ${MAX_NAME_LENGTH} characters`;
  return undefined;
}

/**
 * Validates a match setup. In AI mode only player 1 is checked (the AI opponent is generated).
 * In local mode names must be valid and different, and colours must differ so players are distinguishable.
 */
export function validatePlayers(mode: GameMode, p1: PlayerConfig, p2: PlayerConfig): ValidationResult {
  const errors: PlayerErrors = {};
  const e1 = nameError(p1.name);
  if (e1) errors.p1 = e1;
  if (mode === 'local') {
    const e2 = nameError(p2.name);
    if (e2) errors.p2 = e2;
    if (!e1 && !e2 && normalizeName(p1.name).toLowerCase() === normalizeName(p2.name).toLowerCase()) {
      errors.p2 = 'Names must be different';
    }
    if (p1.color === p2.color) errors.colors = 'Players need different colors';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

/** Parses untrusted stored data into a PlayerConfig, falling back to `fallback` per field. */
export function parsePlayerConfig(raw: unknown, fallback: PlayerConfig): PlayerConfig {
  if (typeof raw !== 'object' || raw === null) return fallback;
  const r = raw as Record<string, unknown>;
  const name = typeof r.name === 'string' ? normalizeName(r.name).slice(0, MAX_NAME_LENGTH) : '';
  return {
    name: name || fallback.name,
    avatar: isAvatarId(r.avatar) ? r.avatar : fallback.avatar,
    color: isPlayerColorId(r.color) ? r.color : fallback.color,
  };
}
