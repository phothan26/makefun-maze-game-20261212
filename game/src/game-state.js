// The rules of a run: keeper movement and collision, the tide rewriting
// routes under your feet, vine gates, echo pings, crabs, shells, oil,
// steps, timer, score, beacon lighting, grove results and the dawn.
// Rendering and input live elsewhere; this module only decides what is
// true, and reports events (sounds, banners) for the caller to present.
import { GROVES, TILE_CHANNEL, TILE_MUD, TILE_SAND, TILE_VINE, TILE_WALL, TUNING } from './config.js';
import { generateGrove, tileAt, tileIndex, tileIsSolid } from './maze-generation.js';
import { PHASE_EBB, tideAt, tideBanner } from './tide-cycle.js';
import { vineGateJustWarned, vineGateState } from './hedge-gates.js';
import { advanceEcho, makeEchoState, ringEchoBell } from './echo-ping.js';
import { advanceCrabs, crabContact, makeCrab } from './crabs.js';
import { makeSeededRandom } from './seeded-random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_RESULTS = 'results';
export const SCREEN_DAWN = 'dawn';

export function formatRunTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  const whole = Math.floor(rest);
  const tenth = Math.floor((rest - whole) * 10);
  return `${String(minutes).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${tenth}`;
}

export function createGame(seed) {
  const state = {
    seed,
    screen: SCREEN_TITLE,
    groveIndex: 0,
    litGroves: [false, false, false],
    bestTimes: [null, null, null],
    totalTime: 0,
    totalSteps: 0,
    totalScore: 0,
    animTime: 0,
    banner: '',
    bannerLeft: 0,
    prompt: '',
    buttons: [],
    shotMode: false,
    lastResults: null,
    events: [],
  };
  startGrove(state, 0, seed);
  return state;
}

/** (Re)grow a grove and put the keeper at its start, timer at zero. */
export function startGrove(state, groveIndex, seed) {
  const grove = GROVES[groveIndex];
  state.groveIndex = groveIndex;
  state.grove = grove;
  state.maze = generateGrove(grove, seed + groveIndex * 7919);
  state.keeper = {
    x: state.maze.start.x, y: state.maze.start.y,
    vx: 0, vy: 0, facing: 1, bobPhase: 0,
    wading: false, onMud: false, hurrying: false, moving: false,
    stunLeft: 0, stepAccumulator: 0,
    lastDryX: state.maze.start.x, lastDryY: state.maze.start.y,
  };
  state.crabs = state.maze.crabPatrols.map((patrol) => makeCrab(patrol.a, patrol.b, patrol.phase));
  state.echo = makeEchoState();
  state.explored = new Set();
  state.beaconFound = false;
  state.beaconLit = false;
  state.oil = grove.startOil;
  state.shellsCarried = 0;
  state.shellsFound = 0;
  state.pings = 0;
  state.steps = 0;
  state.shoves = 0;
  state.runTime = 0;
  state.tideSeconds = 4; // begin just into the ebb, mudflats open
  state.tide = tideAt(state.tideSeconds);
  state.gateStates = new Map();
  refreshGateStates(state);
  state.banner = grove.name.toUpperCase();
  state.bannerLeft = 3.2;
  state.prompt = grove.teach;
  state.fireflies = [];
  const random = makeSeededRandom(seed * 31 + groveIndex * 101 + 7);
  for (let i = 0; i < 46; i += 1) {
    state.fireflies.push({
      x: random() * state.maze.cols,
      y: random() * state.maze.rows,
      phase: random() * Math.PI * 2,
      speed: 0.25 + random() * 0.5,
    });
  }
  state.ripples = [];
  inkExploredAround(state, state.keeper.x, state.keeper.y, 4.6);
  return state;
}

function refreshGateStates(state) {
  state.gateSolid = new Map();
  for (const gate of state.maze.gates) {
    const gateState = vineGateState(gate, state.tideSeconds);
    state.gateStates.set(gate.index, gateState);
    state.gateSolid.set(gate.index, gateState.solid);
  }
}

/** Ink the parchment minimap: corridors walked and walls seen are drawn,
 *  the rest of the grove stays fogged. */
export function inkExploredAround(state, x, y, radius) {
  const maze = state.maze;
  const minCol = Math.max(0, Math.floor(x - radius));
  const maxCol = Math.min(maze.cols - 1, Math.floor(x + radius));
  const minRow = Math.max(0, Math.floor(y - radius));
  const maxRow = Math.min(maze.rows - 1, Math.floor(y + radius));
  for (let row = minRow; row <= maxRow; row += 1) {
    for (let col = minCol; col <= maxCol; col += 1) {
      const dx = col + 0.5 - x;
      const dy = row + 0.5 - y;
      if (dx * dx + dy * dy <= radius * radius) state.explored.add(tileIndex(maze, col, row));
    }
  }
}

export function currentScore(state) {
  const timeBonus = Math.max(0, 1200 - Math.floor(state.runTime) * 3);
  return timeBonus + state.shellsFound * 150 - state.pings * 15 - state.shoves * 40 + (state.beaconLit ? 500 : 0);
}

function keeperTile(state) {
  return { col: Math.floor(state.keeper.x), row: Math.floor(state.keeper.y) };
}

function circleHitsSolid(state, x, y) {
  const radius = TUNING.keeperRadius;
  const own = keeperTile(state);
  const minCol = Math.floor(x - radius);
  const maxCol = Math.floor(x + radius);
  const minRow = Math.floor(y - radius);
  const maxRow = Math.floor(y + radius);
  for (let row = minRow; row <= maxRow; row += 1) {
    for (let col = minCol; col <= maxCol; col += 1) {
      if (!tileIsSolid(state.maze, col, row, state.tide.level, state.gateSolid)) continue;
      // A tile that turned solid under the keeper (drowned mud, grown
      // vine) never traps them: they may always walk out of it.
      if (col === own.col && row === own.row && tileAt(state.maze, col, row) !== TILE_WALL) continue;
      const nearestX = Math.max(col, Math.min(x, col + 1));
      const nearestY = Math.max(row, Math.min(y, row + 1));
      const dx = x - nearestX;
      const dy = y - nearestY;
      if (dx * dx + dy * dy < radius * radius) return true;
    }
  }
  return false;
}

function moveKeeper(state, wish, dt) {
  const keeper = state.keeper;
  const tile = tileAt(state.maze, Math.floor(keeper.x), Math.floor(keeper.y));
  keeper.wading = tile === TILE_CHANNEL && state.tide.level > 0.42;
  keeper.onMud = tile === TILE_MUD;
  keeper.hurrying = wish.hurrying && (wish.x !== 0 || wish.y !== 0);
  let speed = TUNING.walkSpeed;
  if (keeper.wading) speed = TUNING.wadeSpeed;
  else if (keeper.onMud) speed = TUNING.mudSpeed;
  else if (keeper.hurrying) speed = TUNING.hurrySpeed;
  if (keeper.stunLeft > 0) speed = 0;

  // Flood current pushes a wading keeper along the channel.
  let pushX = 0;
  let pushY = 0;
  if (keeper.wading) {
    const flow = state.maze.flow.get(tileIndex(state.maze, Math.floor(keeper.x), Math.floor(keeper.y)));
    if (flow) {
      pushX = flow.x * state.grove.current * state.tide.level;
      pushY = flow.y * state.grove.current * state.tide.level;
    }
  }

  const accel = 1 - Math.pow(0.0001, dt); // instant answer, slight ease
  keeper.vx += (wish.x * speed + pushX - keeper.vx) * accel;
  keeper.vy += (wish.y * speed + pushY - keeper.vy) * accel;
  if (wish.x !== 0) keeper.facing = wish.x > 0 ? 1 : -1;

  const beforeX = keeper.x;
  const beforeY = keeper.y;
  const nextX = keeper.x + keeper.vx * dt;
  if (!circleHitsSolid(state, nextX, keeper.y)) keeper.x = nextX;
  else keeper.vx = 0;
  const nextY = keeper.y + keeper.vy * dt;
  if (!circleHitsSolid(state, keeper.x, nextY)) keeper.y = nextY;
  else keeper.vy = 0;

  const travelled = Math.hypot(keeper.x - beforeX, keeper.y - beforeY);
  keeper.moving = travelled > 0.001;
  if (keeper.moving) {
    keeper.bobPhase += dt * (keeper.wading ? 6 : keeper.hurrying ? 13 : 9.5);
    keeper.stepAccumulator += travelled;
    while (keeper.stepAccumulator >= TUNING.stepLength) {
      keeper.stepAccumulator -= TUNING.stepLength;
      state.steps += 1;
      state.events.push({ type: 'step', wading: keeper.wading, hurrying: keeper.hurrying });
      if (keeper.wading) {
        state.ripples.push({ x: keeper.x, y: keeper.y, age: 0 });
      }
    }
    if (keeper.hurrying) state.oil = Math.max(0, state.oil - TUNING.hurryOilDrain * dt);
  }
  const standing = tileAt(state.maze, Math.floor(keeper.x), Math.floor(keeper.y));
  if (standing === TILE_SAND) {
    keeper.lastDryX = keeper.x;
    keeper.lastDryY = keeper.y;
  }
}

function collectPickups(state) {
  const keeper = state.keeper;
  for (const shell of state.maze.shells) {
    if (shell.taken) continue;
    const dx = keeper.x - shell.x;
    const dy = keeper.y - shell.y;
    if (dx * dx + dy * dy < 0.45 * 0.45) {
      shell.taken = true;
      state.shellsCarried += 1;
      state.shellsFound += 1;
      state.events.push({ type: 'shell' });
      state.prompt = `Tide-shell carried (${state.shellsCarried}${state.grove.shellsNeeded ? `/${state.grove.shellsNeeded} for the beacon` : ''})`;
    }
  }
  for (const jar of state.maze.jars) {
    if (jar.taken) continue;
    const dx = keeper.x - jar.x;
    const dy = keeper.y - jar.y;
    if (dx * dx + dy * dy < 0.5 * 0.5) {
      jar.taken = true;
      state.oil = Math.min(100, state.oil + TUNING.jarOil);
      state.events.push({ type: 'jar' });
      state.prompt = 'Firefly jar — lantern oil refilled';
    }
  }
}

/** What the echo reveals: shells glint, the beacon is marked, walls the
 *  ring crosses glow, and the minimap inks what the ring touched. */
function echoReveal(state, range) {
  const keeper = state.keeper;
  for (const shell of state.maze.shells) {
    if (Math.hypot(shell.x - keeper.x, shell.y - keeper.y) <= range) shell.revealed = true;
  }
  if (Math.hypot(state.maze.beacon.x - keeper.x, state.maze.beacon.y - keeper.y) <= range + 3) {
    state.beaconFound = true;
  }
  const maze = state.maze;
  for (let row = 0; row < maze.rows; row += 1) {
    for (let col = 0; col < maze.cols; col += 1) {
      const distance = Math.hypot(col + 0.5 - keeper.x, row + 0.5 - keeper.y);
      if (distance > range) continue;
      if (tileAt(maze, col, row) === TILE_WALL) {
        state.echo.litWalls.set(tileIndex(maze, col, row), 2.6 - (distance / range) * 1.4);
      }
      if (distance <= range * 0.72) state.explored.add(tileIndex(maze, col, row));
    }
  }
}

export function pingEcho(state) {
  if (state.screen !== SCREEN_PLAY) return false;
  const rang = ringEchoBell(state, (range) => echoReveal(state, range));
  if (rang) {
    state.events.push({ type: 'bell' });
    state.events.push({ type: 'glint' });
  } else if (state.oil < TUNING.pingOilCost) {
    state.events.push({ type: 'refused' });
    state.prompt = 'Not enough lantern oil to ring — find a firefly jar';
  }
  return rang;
}

export function nearBeacon(state) {
  return Math.hypot(state.keeper.x - state.maze.beacon.x, state.keeper.y - state.maze.beacon.y) < 1.25;
}

/** Light the beacon if the keeper stands by it with shells enough. */
export function tryLightBeacon(state) {
  if (!nearBeacon(state) || state.beaconLit) return false;
  if (state.shellsCarried < state.grove.shellsNeeded) {
    state.events.push({ type: 'refused' });
    state.prompt = `The beacon needs ${state.grove.shellsNeeded} tide-shells — you carry ${state.shellsCarried}`;
    return false;
  }
  state.beaconLit = true;
  state.beaconFound = true;
  state.litGroves[state.groveIndex] = true;
  const score = currentScore(state);
  const previousBest = state.bestTimes[state.groveIndex];
  if (previousBest === null || state.runTime < previousBest) {
    state.bestTimes[state.groveIndex] = state.runTime;
  }
  state.lastResults = {
    groveName: state.grove.name,
    time: state.runTime,
    steps: state.steps,
    shells: state.shellsFound,
    pings: state.pings,
    shoves: state.shoves,
    score,
    bestTime: state.bestTimes[state.groveIndex],
    isLastGrove: state.groveIndex === GROVES.length - 1,
  };
  state.totalTime += state.runTime;
  state.totalSteps += state.steps;
  state.totalScore += score;
  state.banner = 'BEACON LIT!';
  state.bannerLeft = 3.5;
  state.events.push({ type: 'beaconLit' });
  state.screen = state.groveIndex === GROVES.length - 1 ? SCREEN_DAWN : SCREEN_RESULTS;
  if (state.screen === SCREEN_DAWN) state.events.push({ type: 'gull' });
  return true;
}

export function rankTitle(totalScore) {
  if (totalScore >= 4200) return 'Keeper of the Tideline';
  if (totalScore >= 3200) return 'Lantern of the Third Grove';
  if (totalScore >= 2200) return 'Friend of the Flood';
  return 'Apprentice of the Ebb';
}

/** Advance the whole grove by dt seconds under the keeper's movement wish. */
export function updateGame(state, wish, dt) {
  state.animTime += dt;
  state.bannerLeft = Math.max(0, state.bannerLeft - dt);
  for (const ripple of state.ripples) ripple.age += dt;
  state.ripples = state.ripples.filter((ripple) => ripple.age < 1.4);
  if (state.screen !== SCREEN_PLAY) return;

  state.runTime += dt;
  const beforeTide = state.tide;
  const beforeSeconds = state.tideSeconds;
  state.tideSeconds += dt;
  state.tide = tideAt(state.tideSeconds);
  if (state.tide.phase !== beforeTide.phase) {
    state.banner = tideBanner(state.tide.phase);
    state.bannerLeft = 3.4;
    state.events.push({ type: 'tide', phase: state.tide.phase });
  }
  for (const gate of state.maze.gates) {
    if (vineGateJustWarned(gate, beforeSeconds, state.tideSeconds)) {
      state.events.push({ type: 'creak' });
      const near = Math.hypot(gate.col + 0.5 - state.keeper.x, gate.row + 0.5 - state.keeper.y) < 6;
      if (near) {
        state.prompt = vineGateState(gate, state.tideSeconds).closing
          ? 'The hedge is about to grow shut…'
          : 'A vine gate is withering open…';
      }
    }
  }
  refreshGateStates(state);

  state.keeper.stunLeft = Math.max(0, state.keeper.stunLeft - dt);
  moveKeeper(state, wish, dt);
  advanceCrabs(state, dt);
  const contact = crabContact(state);
  if (contact === 'shove') {
    state.shoves += 1;
    state.oil = Math.max(0, state.oil - TUNING.crabOilLoss);
    state.keeper.stunLeft = 0.85;
    state.prompt = 'A mud-crab shoved you back to the bank!';
    state.events.push({ type: 'splash' });
    state.events.push({ type: 'snap' });
  } else if (contact === 'snap') {
    state.prompt = 'Snap! The crab guards its bank.';
    state.events.push({ type: 'snap' });
  }
  collectPickups(state);
  advanceEcho(state, dt);
  inkExploredAround(state, state.keeper.x, state.keeper.y, 4.6);
  if (nearBeacon(state)) {
    state.beaconFound = true;
    if (!state.beaconLit) {
      state.prompt = state.shellsCarried >= state.grove.shellsNeeded
        ? 'E — light the tide-beacon'
        : `The beacon needs ${state.grove.shellsNeeded} tide-shells (you carry ${state.shellsCarried})`;
    }
  }
  if (state.oil <= 0) state.prompt = 'The lantern is dry — find a firefly jar (echo needs oil)';
}

export { PHASE_EBB, TILE_VINE };
