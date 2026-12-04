// 헤드샷 챌린지: every number worth tuning after a first play, in one place.
// Times are in milliseconds unless the name says otherwise.
export const HEADSHOT = {
  /** One round. */
  ROUND_MS: 30_000,
  /** How long a target stays up after it appears (0.7 s; was 0.8 s in the first build). */
  TARGET_EXPOSURE_MS: 700,
  /** Gap between one target leaving (expired or killed) and the next appearing. Also the wait before the first. */
  RESPAWN_DELAY_MS: 350,
  /** Base mouse sensitivity: degrees of turn per pixel of mouse movement at 1.00×. */
  BASE_SENSITIVITY_DEG_PER_PX: 0.12,
  /** The player's sensitivity multiplier (settings): default and range, in 0.01 steps. */
  SENSITIVITY_DEFAULT: 1,
  SENSITIVITY_MIN: 0.1,
  SENSITIVITY_MAX: 3,
  /** Sound effect volume (settings), 0-100 %. 0 is fully muted. */
  VOLUME_DEFAULT: 70,
  /** Personal records kept in this browser: how many recent finished rounds to list. */
  RECENT_RECORDS: 10,

  /** Where targets appear, always measured from the direction faced at the start (never from the current view):
   *  left or right of that direction, between these angles, at these distances (metres). */
  SPAWN_MIN_DEG: 8,
  SPAWN_MAX_DEG: 34,
  SPAWN_MIN_DIST: 5.5,
  SPAWN_MAX_DIST: 8.5,
  /** How fast a target walks toward the player while it is up (metres per second). */
  APPROACH_SPEED: 1.4,

  /** Camera. Vertical field of view, eye height and how far the view can tilt up or down. */
  FOV_DEG: 62,
  EYE_HEIGHT: 1.6,
  PITCH_LIMIT_DEG: 55,

  /** The two kinds of target: height (m), head radius (m) and body width (m). */
  KINDS: [
    { id: 'tall', height: 2.05, headRadius: 0.17, bodyWidth: 0.62 },
    { id: 'short', height: 1.3, headRadius: 0.25, bodyWidth: 0.78 },
  ],
} as const;

/** The creator's own record, shown as a challenge. Kept apart from personal records (never written into them) and only
 *  compared when the round length and exposure time are the ones it was set under. Kills decide; accuracy is shown
 *  for reference. */
export const CREATOR_RECORD = { name: '야롱', kills: 27, accuracy: 0.509, roundMs: 30_000, exposureMs: 700 } as const;

/** The result line against the creator, or null when the current rule differs from the record's rule. */
export function creatorVerdict(kills: number, rule: { roundMs: number; exposureMs: number }): string | null {
  const c = CREATOR_RECORD;
  if (rule.roundMs !== c.roundMs || rule.exposureMs !== c.exposureMs) return null;
  if (kills < c.kills) return `제작자를 이기기까지 ${c.kills + 1 - kills}킬`;
  if (kills === c.kills) return '제작자와 동점!';
  return '제작자를 이겼어요!';
}

export const HEADSHOT_SETTINGS_KEY = 'yarong:headshot-settings';
export const HEADSHOT_RECORDS_KEY = 'yarong:headshot-records';
