// Mud-crabs patrol the channels and their banks. Catch one while you are
// wading and it shoves you back to the last dry bank with a splash, a
// little lost oil and a brief stun — a wrong turn costs something, but it
// is never a hard game-over. On dry land a crab only snaps and blocks you
// for a moment. Fair, readable, and drawn big enough to plan around.

export function makeCrab(patrolA, patrolB, phase) {
  return {
    x: patrolA.x, y: patrolA.y,
    ax: patrolA.x, ay: patrolA.y,
    bx: patrolB.x, by: patrolB.y,
    t: phase,          // 0..1 along the patrol, ping-ponging
    dir: 1,
    speed: 0.16,       // patrol fraction per second
    snapLeft: 0,       // claw-snap animation / block cooldown
    legPhase: phase * 9,
  };
}

/** Move every crab along its patrol; hurry makes nearby crabs curious. */
export function advanceCrabs(state, dt) {
  for (const crab of state.crabs) {
    crab.snapLeft = Math.max(0, crab.snapLeft - dt);
    let speed = crab.speed;
    const dx = state.keeper.x - crab.x;
    const dy = state.keeper.y - crab.y;
    const near = dx * dx + dy * dy < 9;
    if (near && state.keeper.hurrying) speed *= 1.7; // loud steps attract crabs
    crab.t += crab.dir * speed * dt;
    if (crab.t > 1) { crab.t = 1; crab.dir = -1; }
    if (crab.t < 0) { crab.t = 0; crab.dir = 1; }
    crab.x = crab.ax + (crab.bx - crab.ax) * crab.t;
    crab.y = crab.ay + (crab.by - crab.ay) * crab.t;
    crab.legPhase += dt * (near ? 11 : 7);
  }
}

/**
 * Check crab contact with the keeper. Returns 'shove' when a wading keeper
 * is thrown back to the last dry bank, 'snap' for a dry-land block, or
 * null. The caller applies oil loss, stun and sound.
 */
export function crabContact(state) {
  if (state.keeper.stunLeft > 0) return null;
  for (const crab of state.crabs) {
    const dx = state.keeper.x - crab.x;
    const dy = state.keeper.y - crab.y;
    if (dx * dx + dy * dy > 0.42 * 0.42) continue;
    if (crab.snapLeft > 0) continue;
    crab.snapLeft = 1.1;
    if (state.keeper.wading) {
      state.keeper.x = state.keeper.lastDryX;
      state.keeper.y = state.keeper.lastDryY;
      state.keeper.vx = 0;
      state.keeper.vy = 0;
      return 'shove';
    }
    // Dry land: a snap and a shove sideways, no worse.
    const len = Math.hypot(dx, dy) || 1;
    state.keeper.x += (dx / len) * 0.34;
    state.keeper.y += (dy / len) * 0.34;
    return 'snap';
  }
  return null;
}
