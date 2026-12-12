// 사운드 플레이: every number worth tuning after a first play, in one place, plus the pure scoring functions.
// Angles are the game's own horizontal coordinate in degrees: 0 is straight ahead at the start of a question,
// negative is left, positive is right. Times are in milliseconds unless the name says otherwise.
import { HEADSHOT } from './headshot-config';

export const SOUND_PLAY = {
  /** Questions in one game. */
  QUESTIONS: 5,
  /** Where the footstep can come from: uniformly random between these angles (a 100° range). */
  ANGLE_MIN_DEG: -50,
  ANGLE_MAX_DEG: 50,
  /** Stereo placement (first version): pan = angle / PAN_FULL_DEG, so ±50° is fully left/right. */
  PAN_FULL_DEG: 50,
  /** HRTF placement: a PannerNode (panningModel 'HRTF') at the answer angle on an arc around the listener. Radius
   *  and height never change (distance attenuation is off), only the angle. Height is measured from the ground with
   *  the ears at EYE_HEIGHT_M, so 0 puts the footstep at the opponent's feet. */
  HRTF_RADIUS_M: 6,
  HRTF_SOURCE_HEIGHT_M: 0,
  /** Angles at which the two methods' loudness is matched and the HRTF delay is measured (on page load). */
  CALIBRATION_ANGLES_DEG: [-50, -40, -30, -20, -10, 0, 10, 20, 30, 40, 50],
  /** The sound test buttons (왼쪽 / 정면 / 오른쪽 듣기) play the footstep at -/+ this angle and at 0°. */
  LISTEN_SIDE_DEG: 50,
  /** Random silent wait before the footstep, after the question starts. */
  WAIT_MIN_MS: 1000,
  WAIT_MAX_MS: 2500,
  /** How long the answer stays on screen before the next question (not part of the response time). */
  REVEAL_MS: 1500,
  /** The footstep is scheduled this far ahead on the audio clock, so its start time is exact. */
  SCHEDULE_AHEAD_S: 0.05,

  /** Score formula version: records are compared only within one version. 2 = speed points weighted by accuracy. */
  SCORE_FORMULA: 2,
  /** Score per question (100 max): accuracy + speed × weight.
   *  accuracy = max(0, ACCURACY_MAX - error° × ACCURACY_PER_DEG) */
  ACCURACY_MAX: 50,
  ACCURACY_PER_DEG: 2,
  /** speed = max(0, SPEED_MAX - max(0, time s - SPEED_GRACE_S) × SPEED_PER_S) */
  SPEED_MAX: 50,
  SPEED_GRACE_S: 0.3,
  SPEED_PER_S: 20,
  /** weight = clamp((SPEED_WEIGHT_ZERO_DEG - error°) / (SPEED_WEIGHT_ZERO_DEG - SPEED_WEIGHT_FULL_DEG), 0, 1):
   *  full speed points up to 15°, none from 25° (where accuracy is 0 too, so the question is 0). */
  SPEED_WEIGHT_FULL_DEG: 15,
  SPEED_WEIGHT_ZERO_DEG: 25,

  /** Mouse: the same base as 헤드샷 챌린지 (degrees of turn per pixel at 1.00×) and the same multiplier range. */
  BASE_SENSITIVITY_DEG_PER_PX: HEADSHOT.BASE_SENSITIVITY_DEG_PER_PX,
  SENSITIVITY_DEFAULT: HEADSHOT.SENSITIVITY_DEFAULT,
  SENSITIVITY_MIN: HEADSHOT.SENSITIVITY_MIN,
  SENSITIVITY_MAX: HEADSHOT.SENSITIVITY_MAX,
  /** Footstep volume (settings), 0-100 %. */
  VOLUME_DEFAULT: 70,
  /** Personal records kept in this browser: how many recent finished games to list. */
  RECENT_RECORDS: 10,

  /** Scene. The opponent is a 1.9 m vertical line, always at the same distance; only the direction changes. */
  OPPONENT_HEIGHT_M: 1.9,
  OPPONENT_DISTANCE_M: 6,
  EYE_HEIGHT_M: 1.6,
  FOV_DEG: 62,

  /** The footstep recording (mono, trimmed so the sound starts at the first sample). */
  SOUND_URL: '/sounds/sound-play/footstep.wav',
} as const;

/** Where the footstep comes from; shown under the game. */
export const SOUND_CREDIT = {
  title: 'Fantozzi-StoneL1',
  author: 'Fantozzi',
  url: 'https://opengameart.org/content/fantozzis-footsteps-grasssand-stone',
  license: 'CC0 1.0',
  licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
  note: '스테레오 원본을 모노로 합치고 앞 무음과 꼬리를 잘라 음량을 맞춤',
} as const;

/** The creator's own record, shown as a challenge (start and result screens) only when set, e.g.
 *  { name: '야롱', score: 87.4, mode: 'stereo' }. It is compared only with games of the same method. null = hidden. */
export const SOUND_PLAY_CREATOR_RECORD: null | { name: string; score: number; mode: SoundMode } = null;

/** The two ways of placing the footstep. The chosen one is used in the game, and records are kept per method. */
export const SOUND_MODES = ['stereo', 'hrtf'] as const;
export type SoundMode = (typeof SOUND_MODES)[number];
export const SOUND_MODE_LABEL: Record<SoundMode, string> = { stereo: '스테레오', hrtf: 'HRTF' };
export const isSoundMode = (v: unknown): v is SoundMode => v === 'stereo' || v === 'hrtf';

export const SOUND_PLAY_SETTINGS_KEY = 'yarong:sound-play-settings';
export const SOUND_PLAY_RECORDS_KEY = 'yarong:sound-play-records';

type Rule = typeof SOUND_PLAY;

/** An angle folded into (-180, 180]. */
export function wrapDeg(deg: number): number {
  const w = ((deg % 360) + 360) % 360;
  return w > 180 ? w - 360 : w;
}

/** The absolute horizontal angle between two directions, in degrees (0-180). */
export function angleError(chosenDeg: number, answerDeg: number): number {
  return Math.abs(wrapDeg(chosenDeg - answerDeg));
}

/** StereoPannerNode value for an angle, clamped to the node's -1..1. */
export function panFor(angleDeg: number, rule: Pick<Rule, 'PAN_FULL_DEG'> = SOUND_PLAY): number {
  return Math.max(-1, Math.min(1, angleDeg / rule.PAN_FULL_DEG));
}

export interface QuestionScore { accuracy: number; speed: number; weight: number; total: number }

/** One question's score, unrounded: accuracy + speed × weight. */
export function scoreQuestion(errorDeg: number, timeMs: number, rule: Rule = SOUND_PLAY): QuestionScore {
  const accuracy = Math.max(0, rule.ACCURACY_MAX - errorDeg * rule.ACCURACY_PER_DEG);
  const speed = Math.max(0, rule.SPEED_MAX - Math.max(0, timeMs / 1000 - rule.SPEED_GRACE_S) * rule.SPEED_PER_S);
  const weight = Math.min(1, Math.max(0, (rule.SPEED_WEIGHT_ZERO_DEG - errorDeg) / (rule.SPEED_WEIGHT_ZERO_DEG - rule.SPEED_WEIGHT_FULL_DEG)));
  return { accuracy, speed, weight, total: accuracy + speed * weight };
}

/** Arithmetic mean, unrounded (0 for an empty list). */
export function mean(values: readonly number[]): number {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
}

/** The HRTF source position for an angle, in Web Audio coordinates around a listener at the origin facing -z
 *  (x to the right, y up): on the arc of HRTF_RADIUS_M, at a fixed height relative to the ears. */
export function hrtfPosition(angleDeg: number, rule: Pick<Rule, 'HRTF_RADIUS_M' | 'HRTF_SOURCE_HEIGHT_M' | 'EYE_HEIGHT_M'> = SOUND_PLAY) {
  const a = (angleDeg * Math.PI) / 180;
  return { x: Math.sin(a) * rule.HRTF_RADIUS_M, y: rule.HRTF_SOURCE_HEIGHT_M - rule.EYE_HEIGHT_M, z: -Math.cos(a) * rule.HRTF_RADIUS_M };
}

/** Records are only compared with records made under the same rule, score formula and sound method. Records saved
 *  before there was a choice of method were all stereo; those saved under the first formula have keys without "f2". */
export function soundPlayRuleKey(mode: SoundMode, rule: Rule = SOUND_PLAY): string {
  return `${soundPlayBaseKey(rule)}/${mode}`;
}
export function soundPlayBaseKey(rule: Rule = SOUND_PLAY): string {
  return [`f${rule.SCORE_FORMULA}`, rule.QUESTIONS, rule.ANGLE_MIN_DEG, rule.ANGLE_MAX_DEG, rule.ACCURACY_MAX, rule.ACCURACY_PER_DEG,
    rule.SPEED_MAX, rule.SPEED_GRACE_S, rule.SPEED_PER_S, rule.SPEED_WEIGHT_FULL_DEG, rule.SPEED_WEIGHT_ZERO_DEG].join('/');
}

/** Score display: one decimal place, only at the very end. */
export const score1 = (v: number) => v.toFixed(1);
