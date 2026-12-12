// TIDELINE — The Drowned Hedge: entry point.
// Wires input, rules, rendering and sound together, runs the frame loop,
// and routes title / play / pause / results / dawn. The ?shot= scenes are
// staged once and frozen for screenshots; normal play is seeded per run.
import { GROVES } from './config.js';
import {
  createGame, pingEcho, SCREEN_DAWN, SCREEN_PAUSE, SCREEN_PLAY, SCREEN_RESULTS,
  SCREEN_TITLE, startGrove, tryLightBeacon, updateGame,
} from './game-state.js';
import { makeInput } from './input.js';
import { drawWorld } from './render-world.js';
import { drawHud } from './render-hud.js';
import { makeAudio } from './audio.js';
import { stageShot } from './shots-staging.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');
const audio = makeAudio();

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') || '', 10);
const seed = Number.isFinite(seedParam) ? seedParam : Math.floor(Math.random() * 1000000000) + 1;
const state = createGame(seed);

const shotName = params.get('shot');
if (shotName) stageShot(state, shotName, seed);

function beginGrove(index) {
  startGrove(state, index, seed);
  state.screen = SCREEN_PLAY;
  audio.unlock();
}

function nextGrove() {
  if (state.groveIndex < GROVES.length - 1) beginGrove(state.groveIndex + 1);
}

function playAgain() {
  state.totalTime = 0;
  state.totalSteps = 0;
  state.totalScore = 0;
  beginGrove(0);
}

function handleButton(id) {
  audio.unlock();
  if (id === 'pause' && state.screen === SCREEN_PLAY) state.screen = SCREEN_PAUSE;
  else if (id === 'resume' && state.screen === SCREEN_PAUSE) state.screen = SCREEN_PLAY;
  else if (id === 'mute') audio.toggleMute();
  else if (id === 'restart') beginGrove(state.groveIndex);
  else if (id === 'next-grove') nextGrove();
  else if (id === 'play-again') playAgain();
  else if (id.startsWith('grove-')) {
    const index = Number(id.slice('grove-'.length));
    if (index === 0 || state.litGroves[index]) beginGrove(index);
    else audio.refused();
  }
}

const input = makeInput(canvas, (x, y) => {
  audio.unlock();
  for (const button of state.buttons) {
    if (x >= button.x && x <= button.x + button.width && y >= button.y && y <= button.y + button.height) {
      handleButton(button.id);
      return;
    }
  }
  if (state.screen === SCREEN_TITLE) beginGrove(state.groveIndex);
  else if (state.screen === SCREEN_RESULTS) nextGrove();
  else if (state.screen === SCREEN_DAWN) playAgain();
  else if (state.screen === SCREEN_PLAY) pingEcho(state);
});

function handlePresses() {
  for (const key of input.takePresses()) {
    audio.unlock();
    if (key === 'm') { audio.toggleMute(); continue; }
    if (state.screen === SCREEN_TITLE) {
      if (key === 'enter' || key === ' ') beginGrove(state.groveIndex);
    } else if (state.screen === SCREEN_PLAY) {
      if (key === ' ') pingEcho(state);
      else if (key === 'e') tryLightBeacon(state);
      else if (key === 'p' || key === 'escape') state.screen = SCREEN_PAUSE;
      else if (key === 'r') beginGrove(state.groveIndex);
    } else if (state.screen === SCREEN_PAUSE) {
      if (key === 'p' || key === 'escape' || key === 'enter') state.screen = SCREEN_PLAY;
      else if (key === 'r') beginGrove(state.groveIndex);
    } else if (state.screen === SCREEN_RESULTS) {
      if (key === 'enter' || key === ' ') nextGrove();
    } else if (state.screen === SCREEN_DAWN) {
      if (key === 'r' || key === 'enter') playAgain();
    }
  }
}

function playEvents() {
  for (const event of state.events.splice(0, state.events.length)) {
    if (event.type === 'step') audio.step(event.wading, event.hurrying);
    else if (event.type === 'bell') audio.bell();
    else if (event.type === 'glint') setTimeout(() => audio.glint(), 420);
    else if (event.type === 'creak') audio.creak();
    else if (event.type === 'snap') audio.snap();
    else if (event.type === 'splash') audio.splash();
    else if (event.type === 'shell') audio.shell();
    else if (event.type === 'jar') audio.jar();
    else if (event.type === 'refused') audio.refused();
    else if (event.type === 'beaconLit') audio.beaconLit();
    else if (event.type === 'gull') setTimeout(() => audio.gull(), 600);
  }
}

let lastTimestamp = performance.now();
let statusTimer = 0;
function frame(timestamp) {
  const dt = Math.min(0.05, Math.max(0, (timestamp - lastTimestamp) / 1000));
  lastTimestamp = timestamp;
  if (!state.shotMode) {
    handlePresses();
    updateGame(state, input.movementWish(), dt);
    playEvents();
    if (state.screen === SCREEN_PLAY) audio.lap(dt, state.tide.level);
    statusTimer -= dt;
    if (statusTimer <= 0) {
      statusTimer = 1.5;
      statusLine.textContent = `${state.grove.name}. Tide ${state.tide.phase}. `
        + `Time ${Math.floor(state.runTime)} seconds, ${state.steps} steps, `
        + `${state.shellsCarried} shells. ${state.prompt}`;
    }
  }
  const layout = drawWorld(ctx, state);
  drawHud(ctx, state, layout, audio.isMuted());
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A small handle for scripted play-tests: the live state and the same
// actions a player's keys and clicks drive. Not used by the game itself.
window.__tideline = {
  state,
  input,
  beginGrove,
  nextGrove,
  pingEcho: () => pingEcho(state),
  lightBeacon: () => tryLightBeacon(state),
};
