// The tide cycle that rewrites every grove's route.
// One period runs ebb -> rising -> flood -> falling. The water level it
// reports decides which shortcuts exist: mudflats are walkable while the
// level is low, channels are wadeable once it is high. The same maze has
// two different correct routes depending on when you stand in it, and the
// run timer keeps counting while you wait for the water.
import { TUNING } from './config.js';

export const PHASE_EBB = 'EBB';
export const PHASE_RISING = 'RISING';
export const PHASE_FLOOD = 'FLOOD';
export const PHASE_FALLING = 'FALLING';

// Water levels at which the two shortcut kinds change state. Between the
// two marks both are passable for a short while, so the changeover is a
// decision, not a cliff edge.
export const MUD_DROWNS_AT = 0.58;
export const CHANNEL_FILLS_AT = 0.42;

function smoothStep(t) {
  return t * t * (3 - 2 * t);
}

/** Tide state at `seconds` into a grove: phase label, level 0..1, direction. */
export function tideAt(seconds) {
  const period = TUNING.tidePeriod;
  const quarter = period / 4;
  const t = ((seconds % period) + period) % period;
  if (t < quarter) return { phase: PHASE_EBB, level: 0.08, direction: 0, phaseT: t / quarter };
  if (t < quarter * 2) {
    const k = smoothStep((t - quarter) / quarter);
    return { phase: PHASE_RISING, level: 0.08 + 0.84 * k, direction: 1, phaseT: (t - quarter) / quarter };
  }
  if (t < quarter * 3) return { phase: PHASE_FLOOD, level: 0.92, direction: 0, phaseT: (t - quarter * 2) / quarter };
  const k = smoothStep((t - quarter * 3) / quarter);
  return { phase: PHASE_FALLING, level: 0.92 - 0.84 * k, direction: -1, phaseT: (t - quarter * 3) / quarter };
}

/** Seconds into the cycle at which a named phase is at its most itself. */
export function tideSecondsForPhase(phase) {
  const quarter = TUNING.tidePeriod / 4;
  if (phase === PHASE_RISING) return quarter * 1.5;
  if (phase === PHASE_FLOOD) return quarter * 2.5;
  if (phase === PHASE_FALLING) return quarter * 3.5;
  return quarter * 0.5;
}

export function mudflatIsOpen(level) {
  return level < MUD_DROWNS_AT;
}

export function channelIsOpen(level) {
  return level > CHANNEL_FILLS_AT;
}

/** Banner text shown when the tide turns into a new phase. */
export function tideBanner(phase) {
  if (phase === PHASE_FLOOD) return 'FLOOD TIDE — channels open, mudflats drown';
  if (phase === PHASE_EBB) return 'EBB TIDE — mudflat shortcuts open';
  if (phase === PHASE_RISING) return 'THE TIDE IS RISING…';
  return 'THE TIDE IS FALLING…';
}
