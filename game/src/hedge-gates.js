// The living hedge: vine gates that grow shut and wither open on a slow
// cycle. A route you used a minute ago may be grown over; a wall beside
// you may wither into a shortcut. Changes are always telegraphed — leaves
// rustle, a creak sounds, and the gate shows a leaf-countdown — and gates
// only ever sit on loop shortcuts, never on the only way through, so the
// hedge can surprise you but never trap you.
import { TUNING } from './config.js';

// One cycle: open, warning (about to grow), shut, warning (about to wither).
const OPEN_FRACTION = 0.42;
const WARN_FRACTION = 0.13;
const SHUT_FRACTION = 0.32;

/**
 * A gate's state at `seconds`: growth 0 (withered open) .. 1 (grown shut),
 * whether it is solid right now, whether a change is being telegraphed,
 * and how far through the warning it is (for the leaf-countdown).
 */
export function vineGateState(gate, seconds) {
  const period = TUNING.vinePeriod;
  const t = (((seconds + gate.offset) % period) + period) % period / period;
  if (t < OPEN_FRACTION) {
    return { growth: 0, solid: false, warning: false, warningT: 0, closing: true };
  }
  if (t < OPEN_FRACTION + WARN_FRACTION) {
    const k = (t - OPEN_FRACTION) / WARN_FRACTION;
    return { growth: k * 0.55, solid: false, warning: true, warningT: k, closing: true };
  }
  if (t < OPEN_FRACTION + WARN_FRACTION + SHUT_FRACTION) {
    return { growth: 1, solid: true, warning: false, warningT: 0, closing: true };
  }
  const k = (t - OPEN_FRACTION - WARN_FRACTION - SHUT_FRACTION) / WARN_FRACTION;
  return { growth: 1 - k * 0.55, solid: k < 0.55, warning: true, warningT: k, closing: false };
}

/** True in the moment a gate starts telegraphing, for the creak sound. */
export function vineGateJustWarned(gate, beforeSeconds, afterSeconds) {
  return !vineGateState(gate, beforeSeconds).warning && vineGateState(gate, afterSeconds).warning;
}
