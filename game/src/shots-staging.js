// Staged screenshot scenes behind ?shot=ebb|flood|echo|beacon&seed=1.
// Each scene sets up a real grove through the game's own rules — a keeper
// part-way along a real route, a minimap inked by walking it, mid-run
// timer and steps — then freezes, so the same seed always renders the
// same frame. Nothing is composited; the screenshots are the game itself.
import { TILE_CHANNEL } from './config.js';
import { currentScore, inkExploredAround, pingEcho, SCREEN_PLAY, SCREEN_RESULTS, startGrove } from './game-state.js';
import { tileAt } from './maze-generation.js';
import { PHASE_EBB, PHASE_FLOOD, PHASE_RISING, tideAt, tideSecondsForPhase } from './tide-cycle.js';
import { vineGateState } from './hedge-gates.js';

function refreshGates(state) {
  state.gateSolid = new Map();
  for (const gate of state.maze.gates) {
    const gateState = vineGateState(gate, state.tideSeconds);
    state.gateStates.set(gate.index, gateState);
    state.gateSolid.set(gate.index, gateState.solid);
  }
}

/** Put the keeper on a route tile and ink the minimap along the way there,
 *  exactly as walking that route would have. */
function walkRouteTo(state, route, fraction) {
  const index = Math.min(route.length - 1, Math.floor(route.length * fraction));
  for (let i = 0; i <= index; i += 1) {
    inkExploredAround(state, route[i].col + 0.5, route[i].row + 0.5, 3.9);
  }
  const tile = route[index];
  state.keeper.x = tile.col + 0.5;
  state.keeper.y = tile.row + 0.5;
  state.keeper.lastDryX = state.keeper.x;
  state.keeper.lastDryY = state.keeper.y;
  state.keeper.facing = 1;
  state.keeper.bobPhase = 1.3;
  inkExploredAround(state, state.keeper.x, state.keeper.y, 4.6);
  return tile;
}


/** Walk the route to whichever of its tiles sits nearest a target point,
 *  so staged keepers stand mid-grove where the scene reads best. */
function walkRouteNear(state, route, targetFx, targetFy, loFraction, hiFraction) {
  const targetX = state.maze.cols * targetFx;
  const targetY = state.maze.rows * targetFy;
  let bestIndex = Math.floor(route.length * loFraction);
  let bestDistance = Infinity;
  const lo = Math.floor(route.length * loFraction);
  const hi = Math.min(route.length - 1, Math.ceil(route.length * hiFraction));
  for (let i = lo; i <= hi; i += 1) {
    const distance = Math.hypot(route[i].col - targetX, route[i].row - targetY);
    if (distance < bestDistance) { bestDistance = distance; bestIndex = i; }
  }
  return walkRouteTo(state, route, bestIndex / Math.max(1, route.length - 1));
}

function setRunNumbers(state, { time, steps, shells, pings, oil }) {
  state.runTime = time;
  state.steps = steps;
  state.shellsCarried = shells;
  state.shellsFound = shells;
  state.pings = pings;
  state.oil = oil;
  state.banner = '';
  state.bannerLeft = 0;
  state.screen = SCREEN_PLAY;
  state.beaconFound = true;
}

export function stageShot(state, name, seed) {
  state.shotMode = true;
  state.animTime = 16.2; // beam sweeping down-left across the grove

  if (name === 'flood') {
    startGrove(state, 1, seed);
    state.tideSeconds = tideSecondsForPhase(PHASE_FLOOD);
    state.tide = tideAt(state.tideSeconds);
    walkRouteNear(state, state.maze.floodRoute, 0.40, 0.52, 0.35, 0.7);
    // Stand the keeper wading in the nearest flooded channel.
    let bestChannel = null;
    let bestDistance = Infinity;
    for (let row = 1; row < state.maze.rows - 1; row += 1) {
      for (let col = 1; col < state.maze.cols - 1; col += 1) {
        if (tileAt(state.maze, col, row) !== TILE_CHANNEL) continue;
        const distance = Math.hypot(col + 0.5 - state.keeper.x, row + 0.5 - state.keeper.y);
        if (distance < bestDistance) { bestDistance = distance; bestChannel = { col, row }; }
      }
    }
    if (bestChannel) {
      state.keeper.x = bestChannel.col + 0.5;
      state.keeper.y = bestChannel.row + 0.5;
      state.keeper.wading = true;
      state.keeper.moving = true;
      inkExploredAround(state, state.keeper.x, state.keeper.y, 4.6);
      state.ripples = [
        { x: state.keeper.x - 0.4, y: state.keeper.y + 0.2, age: 0.4 },
        { x: state.keeper.x + 0.3, y: state.keeper.y - 0.3, age: 0.9 },
      ];
    }
    // One vine gate mid-warning, leaf-countdown showing.
    if (state.maze.gates.length > 0) {
      const gate = state.maze.gates.reduce((nearest, candidate) => (
        Math.hypot(candidate.col - state.keeper.x, candidate.row - state.keeper.y)
          < Math.hypot(nearest.col - state.keeper.x, nearest.row - state.keeper.y)
          ? candidate : nearest
      ));
      gate.offset = ((0.42 + 0.065) * 38 - state.tideSeconds % 38 + 38) % 38;
      inkExploredAround(state, gate.col + 0.5, gate.row + 0.5, 2.2);
    }
    refreshGates(state);
    // A crab on the bank beside the keeper.
    if (state.crabs.length > 0) {
      const crab = state.crabs[0];
      crab.x = state.keeper.x + 1.6;
      crab.y = state.keeper.y + 0.4;
      crab.ax = crab.x; crab.ay = crab.y;
      crab.bx = crab.x + 1.4; crab.by = crab.y;
      crab.t = 0;
      crab.snapLeft = 0.9;
    }
    setRunNumbers(state, { time: 96.7, steps: 284, shells: 2, pings: 3, oil: 63 });
    state.banner = 'FLOOD TIDE — channels open, mudflats drown';
    state.bannerLeft = 3;
    state.prompt = 'Wading the channel — the current pushes you on';
    return;
  }

  if (name === 'echo') {
    startGrove(state, 2, seed);
    state.tideSeconds = tideSecondsForPhase(PHASE_RISING) + 6;
    state.tide = tideAt(state.tideSeconds);
    walkRouteNear(state, state.maze.ebbRoute, 0.42, 0.55, 0.35, 0.72);
    refreshGates(state);
    setRunNumbers(state, { time: 158.2, steps: 431, shells: 2, pings: 5, oil: 34 });
    // Ring the real bell, then freeze the ring mid-expansion.
    pingEcho(state);
    state.echo.age = 0.68;
    state.echo.glintStrength = 0.95;
    // The nearest shells glint in the ring's light.
    [...state.maze.shells]
      .sort((a, b) => Math.hypot(a.x - state.keeper.x, a.y - state.keeper.y)
        - Math.hypot(b.x - state.keeper.x, b.y - state.keeper.y))
      .slice(0, 4)
      .forEach((shell) => { shell.revealed = true; });
    state.events = [];
    state.prompt = 'Echo reveals shells — the gold glint points to the beacon';
    return;
  }

  if (name === 'beacon') {
    startGrove(state, 1, seed);
    state.tideSeconds = tideSecondsForPhase(PHASE_FLOOD) - 4;
    state.tide = tideAt(state.tideSeconds);
    walkRouteTo(state, state.maze.floodRoute, 1);
    state.keeper.x = state.maze.beacon.x - 0.9;
    state.keeper.y = state.maze.beacon.y + 0.7;
    refreshGates(state);
    setRunNumbers(state, { time: 121.4, steps: 356, shells: 3, pings: 4, oil: 58 });
    state.shoves = 1;
    state.beaconLit = true;
    state.litGroves[1] = true;
    state.lastResults = {
      groveName: state.grove.name,
      time: 121.4, steps: 356, shells: 3, pings: 4, shoves: 1,
      score: currentScore(state), bestTime: 121.4, isLastGrove: false,
    };
    state.screen = SCREEN_RESULTS;
    state.banner = 'BEACON LIT!';
    state.bannerLeft = 3;
    state.prompt = '';
    return;
  }

  // Default: ebb — Grove 1 at low water, mudflat shortcut open.
  startGrove(state, 0, seed);
  state.tideSeconds = tideSecondsForPhase(PHASE_EBB);
  state.tide = tideAt(state.tideSeconds);
  walkRouteNear(state, state.maze.ebbRoute, 0.40, 0.55, 0.3, 0.68);
  refreshGates(state);
  setRunNumbers(state, { time: 47.3, steps: 132, shells: 1, pings: 1, oil: 84 });
  state.prompt = 'Ebb tide: mudflat shortcuts open — Space rings the echo bell';
}
