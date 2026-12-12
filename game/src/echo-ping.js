// The keeper's hand-bell echo ping. Ringing it sends a pale ring rolling
// through the hedge: walls it crosses glow for a moment, hidden tide-shells
// glint, and a chime-glint points toward the beacon. Each ping burns
// lantern oil, so it is a tool you spend, not a button you spam — in the
// darkest grove it is how you feel a dead end coming.
import { TUNING } from './config.js';

export function makeEchoState() {
  return {
    active: false,
    age: 0,            // seconds since the bell rang
    originX: 0,
    originY: 0,
    cooldownLeft: 0,
    glintAngle: 0,     // direction the returning chime points (to the beacon)
    glintStrength: 0,
    litWalls: new Map(), // tile index -> seconds of glow left
  };
}

export function echoRingRadius(echo) {
  const life = echo.age / 1.7;
  return TUNING.pingRange * (1 - Math.pow(1 - Math.min(1, life), 2));
}

export function echoIsFinished(echo) {
  return echo.age > 1.9;
}

/**
 * Ring the bell if oil and cooldown allow. Returns true when it rang.
 * `reveal` is called with the ring's reach so the caller can mark shells,
 * the beacon and minimap tiles the echo has touched.
 */
export function ringEchoBell(state, reveal) {
  const echo = state.echo;
  if (echo.cooldownLeft > 0 || state.oil < TUNING.pingOilCost) return false;
  state.oil -= TUNING.pingOilCost;
  state.pings += 1;
  echo.active = true;
  echo.age = 0;
  echo.originX = state.keeper.x;
  echo.originY = state.keeper.y;
  echo.cooldownLeft = TUNING.pingCooldown;
  const dx = state.maze.beacon.x - state.keeper.x;
  const dy = state.maze.beacon.y - state.keeper.y;
  echo.glintAngle = Math.atan2(dy, dx);
  echo.glintStrength = 1;
  reveal(TUNING.pingRange);
  return true;
}

/** Advance the ring, its wall glow and the cooldown by dt seconds. */
export function advanceEcho(state, dt) {
  const echo = state.echo;
  echo.cooldownLeft = Math.max(0, echo.cooldownLeft - dt);
  echo.glintStrength = Math.max(0, echo.glintStrength - dt * 0.45);
  if (echo.active) {
    echo.age += dt;
    if (echoIsFinished(echo)) echo.active = false;
  }
  for (const [index, left] of echo.litWalls) {
    if (left - dt <= 0) echo.litWalls.delete(index);
    else echo.litWalls.set(index, left - dt);
  }
}
