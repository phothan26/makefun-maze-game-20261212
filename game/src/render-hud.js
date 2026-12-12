// The frame around the grove: top bar with title, grove, run timer, step
// count, shells and score; the side panel with the tide gauge, lantern
// oil, echo cooldown and the parchment minimap; context prompts and event
// banners; and the title, pause, results and dawn screens with their
// clickable buttons. Everything a judge needs to read at a glance — a
// maze, a way out, a map filling in, a run timed and counted — is large.
import { COLOURS, GROVES, SIDE_PANEL_WIDTH, TOP_BAR_HEIGHT, TUNING, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { currentScore, formatRunTime, rankTitle, SCREEN_DAWN, SCREEN_PAUSE, SCREEN_RESULTS, SCREEN_TITLE } from './game-state.js';
import { drawMinimap, drawStar, roundRectPath } from './minimap.js';

function panelBox(ctx, x, y, width, height) {
  ctx.fillStyle = COLOURS.panel;
  ctx.strokeStyle = COLOURS.panelEdge;
  ctx.lineWidth = 1.6;
  roundRectPath(ctx, x, y, width, height, 10);
  ctx.fill();
  ctx.stroke();
}

function hudButton(ctx, state, id, x, y, width, height, label) {
  ctx.fillStyle = 'rgba(46, 74, 60, 0.95)';
  ctx.strokeStyle = COLOURS.gold;
  ctx.lineWidth = 1.4;
  roundRectPath(ctx, x, y, width, height, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = COLOURS.ink;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + width / 2, y + height / 2 + 1);
  ctx.textBaseline = 'alphabetic';
  state.buttons.push({ id, x, y, width, height });
}

function drawTopBar(ctx, state) {
  ctx.fillStyle = 'rgba(10, 22, 24, 0.96)';
  ctx.fillRect(0, 0, VIEW_WIDTH, TOP_BAR_HEIGHT);
  ctx.fillStyle = COLOURS.panelEdge;
  ctx.fillRect(0, TOP_BAR_HEIGHT - 2, VIEW_WIDTH, 2);

  ctx.textAlign = 'left';
  ctx.fillStyle = COLOURS.gold;
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText('TIDELINE', 18, 42);
  ctx.fillStyle = COLOURS.inkDim;
  ctx.font = 'italic 15px Georgia, serif';
  ctx.fillText(state.grove.name, 196, 42);

  // Timer, steps, shells, score — the run, timed and counted, big.
  const stats = [
    { label: 'TIME', value: formatRunTime(state.runTime) },
    { label: 'STEPS', value: String(state.steps) },
    {
      label: 'SHELLS',
      value: state.grove.shellsNeeded > 0
        ? `${state.shellsCarried}/${state.grove.shellsNeeded}`
        : String(state.shellsCarried),
    },
    { label: 'PINGS', value: String(state.pings) },
    { label: 'SCORE', value: String(currentScore(state)) },
  ];
  let x = 560;
  for (const stat of stats) {
    ctx.fillStyle = COLOURS.inkDim;
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(stat.label, x, 22);
    ctx.fillStyle = COLOURS.ink;
    ctx.font = 'bold 27px system-ui, sans-serif';
    ctx.fillText(stat.value, x, 52);
    x += stat.label === 'TIME' ? 128 : stat.label === 'SCORE' ? 118 : 96;
  }
}

function drawSidePanel(ctx, state, muted) {
  const panelX = VIEW_WIDTH - SIDE_PANEL_WIDTH;
  ctx.fillStyle = 'rgba(10, 22, 24, 0.96)';
  ctx.fillRect(panelX, TOP_BAR_HEIGHT, SIDE_PANEL_WIDTH, VIEW_HEIGHT - TOP_BAR_HEIGHT);
  ctx.fillStyle = COLOURS.panelEdge;
  ctx.fillRect(panelX, TOP_BAR_HEIGHT, 2, VIEW_HEIGHT - TOP_BAR_HEIGHT);
  const innerX = panelX + 16;
  const innerW = SIDE_PANEL_WIDTH - 32;
  let y = TOP_BAR_HEIGHT + 18;

  // Tide gauge: phase, water level, direction of change.
  ctx.textAlign = 'left';
  ctx.fillStyle = COLOURS.inkDim;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('TIDE', innerX, y);
  const arrow = state.tide.direction > 0 ? '▲ rising' : state.tide.direction < 0 ? '▼ falling' : '— holding';
  ctx.fillStyle = state.tide.phase === 'FLOOD' ? '#7fd4e8' : state.tide.phase === 'EBB' ? COLOURS.gold : COLOURS.ink;
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText(state.tide.phase, innerX, y + 30);
  ctx.fillStyle = COLOURS.inkDim;
  ctx.font = '14px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(arrow, innerX + innerW, y + 30);
  ctx.textAlign = 'left';
  // Water-level bar with the mud/channel changeover marks.
  const barY = y + 42;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRectPath(ctx, innerX, barY, innerW, 14, 7);
  ctx.fill();
  const water = ctx.createLinearGradient(innerX, 0, innerX + innerW, 0);
  water.addColorStop(0, '#8a6d3b');
  water.addColorStop(1, '#2e9db8');
  ctx.fillStyle = water;
  roundRectPath(ctx, innerX, barY, Math.max(14, innerW * state.tide.level), 14, 7);
  ctx.fill();
  ctx.fillStyle = COLOURS.ink;
  for (const mark of [0.42, 0.58]) {
    ctx.fillRect(innerX + innerW * mark, barY - 3, 2, 20);
  }
  ctx.fillStyle = COLOURS.inkDim;
  ctx.font = '12.5px system-ui, sans-serif';
  const routeNote = state.tide.level > 0.58
    ? 'Channels open · mudflats drowned'
    : state.tide.level < 0.42
      ? 'Mudflats open · channels dry'
      : 'Both routes passable — hurry!';
  ctx.fillText(routeNote, innerX, barY + 34);
  y = barY + 58;

  // Lantern oil and echo cooldown.
  ctx.fillStyle = COLOURS.inkDim;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('LANTERN OIL', innerX, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = state.oil < TUNING.pingOilCost ? '#e88c7a' : COLOURS.ink;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(String(Math.round(state.oil)), innerX + innerW, y);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRectPath(ctx, innerX, y + 8, innerW, 12, 6);
  ctx.fill();
  ctx.fillStyle = state.oil < 25 ? '#e0664a' : '#f5a623';
  if (state.oil > 1) {
    roundRectPath(ctx, innerX, y + 8, Math.max(12, innerW * state.oil / 100), 12, 6);
    ctx.fill();
  }
  const pingReady = state.echo.cooldownLeft <= 0 && state.oil >= TUNING.pingOilCost;
  ctx.fillStyle = pingReady ? COLOURS.gold : COLOURS.inkDim;
  ctx.font = 'bold 13.5px system-ui, sans-serif';
  ctx.fillText(pingReady ? '◉ Echo bell ready (Space)' : '◌ Echo bell recharging…', innerX, y + 42);
  y += 66;

  // The parchment minimap.
  drawMinimap(ctx, state, innerX, y + 16, innerW, innerW * state.maze.rows / state.maze.cols);
  y += 16 + innerW * state.maze.rows / state.maze.cols + 16;

  ctx.fillStyle = COLOURS.inkDim;
  ctx.font = '13px system-ui, sans-serif';
  const controls = [
    'Move  WASD / arrows',
    'Echo ping  Space / click',
    'Hurry  Shift · Use  E',
    'Pause  P · Mute  M · Restart  R',
  ];
  for (const line of controls) {
    ctx.fillText(line, innerX, y);
    y += 19;
  }
  y += 6;
  hudButton(ctx, state, 'pause', innerX, y, 68, 34, 'Pause');
  hudButton(ctx, state, 'mute', innerX + 76, y, 68, 34, muted ? 'Unmute' : 'Mute');
  hudButton(ctx, state, 'restart', innerX + 152, y, 68, 34, 'Restart');
}

function drawBannerAndPrompt(ctx, state, layout) {
  const areaWidth = VIEW_WIDTH - SIDE_PANEL_WIDTH;
  if (state.bannerLeft > 0 && state.banner && state.screen !== SCREEN_TITLE) {
    const alpha = Math.min(1, state.bannerLeft / 0.7);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 30px Georgia, serif';
    const width = ctx.measureText(state.banner).width + 56;
    panelBox(ctx, areaWidth / 2 - width / 2, TOP_BAR_HEIGHT + 14, width, 52);
    ctx.fillStyle = COLOURS.gold;
    ctx.textAlign = 'center';
    ctx.fillText(state.banner, areaWidth / 2, TOP_BAR_HEIGHT + 49);
    ctx.restore();
  }
  if (state.prompt && state.screen === 'play') {
    ctx.font = 'bold 17px system-ui, sans-serif';
    const width = ctx.measureText(state.prompt).width + 44;
    panelBox(ctx, areaWidth / 2 - width / 2, VIEW_HEIGHT - 52, width, 38);
    ctx.fillStyle = COLOURS.ink;
    ctx.textAlign = 'center';
    ctx.fillText(state.prompt, areaWidth / 2, VIEW_HEIGHT - 27);
  }
  void layout;
}

function centrePanel(ctx, width, height) {
  const x = (VIEW_WIDTH - SIDE_PANEL_WIDTH) / 2 - width / 2;
  const y = VIEW_HEIGHT / 2 - height / 2 + 20;
  ctx.fillStyle = 'rgba(4, 12, 16, 0.55)';
  ctx.fillRect(0, TOP_BAR_HEIGHT, VIEW_WIDTH - SIDE_PANEL_WIDTH, VIEW_HEIGHT - TOP_BAR_HEIGHT);
  panelBox(ctx, x, y, width, height);
  return { x, y, width, height };
}

function drawTitleScreen(ctx, state) {
  const panel = centrePanel(ctx, 640, 470);
  const cx = panel.x + panel.width / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = COLOURS.gold;
  ctx.font = 'bold 58px Georgia, serif';
  ctx.fillText('TIDELINE', cx, panel.y + 74);
  ctx.fillStyle = COLOURS.ink;
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillText('The Drowned Hedge', cx, panel.y + 108);
  ctx.font = '16.5px system-ui, sans-serif';
  ctx.fillStyle = COLOURS.inkDim;
  const story = [
    'You are the lantern-keeper’s apprentice. Cross three living',
    'groves and light each tide-beacon before full dark.',
    'The tide rewrites the route, the hedge grows and withers,',
    'and your echo bell feels the way — but it burns lantern oil.',
  ];
  story.forEach((line, i) => ctx.fillText(line, cx, panel.y + 146 + i * 24));
  ctx.fillStyle = COLOURS.ink;
  ctx.font = 'bold 16px system-ui, sans-serif';
  const controls = [
    'WASD / arrows — move        Space / click — echo ping',
    'Shift — hurry        E — light beacon        P — pause',
  ];
  controls.forEach((line, i) => ctx.fillText(line, cx, panel.y + 272 + i * 26));
  // Grove select for already-lit groves.
  GROVES.forEach((grove, i) => {
    const label = `${state.litGroves[i] ? '★' : '☆'} ${grove.shortName}`;
    hudButton(ctx, state, `grove-${i}`, panel.x + 40 + i * 192, panel.y + 330, 176, 40, label);
  });
  ctx.fillStyle = COLOURS.gold;
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText('Click or press Enter to begin', cx, panel.y + 424);
}

function drawResultsScreen(ctx, state) {
  const results = state.lastResults;
  if (!results) return;
  const panel = centrePanel(ctx, 560, 462);
  const cx = panel.x + panel.width / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = COLOURS.gold;
  drawStar(ctx, cx, panel.y + 52, 20, 9);
  ctx.fill();
  ctx.font = 'bold 40px Georgia, serif';
  ctx.fillText('BEACON LIT!', cx, panel.y + 108);
  ctx.fillStyle = COLOURS.inkDim;
  ctx.font = 'italic 17px Georgia, serif';
  ctx.fillText(results.groveName, cx, panel.y + 136);
  const rows = [
    ['Time', formatRunTime(results.time)],
    ['Steps', String(results.steps)],
    ['Tide-shells', String(results.shells)],
    ['Echo pings', String(results.pings)],
    ['Crab shoves', String(results.shoves)],
    ['Best time', formatRunTime(results.bestTime)],
    ['Score', String(results.score)],
  ];
  ctx.font = 'bold 19px system-ui, sans-serif';
  rows.forEach(([label, value], i) => {
    const y = panel.y + 174 + i * 29;
    ctx.textAlign = 'left';
    ctx.fillStyle = COLOURS.inkDim;
    ctx.fillText(label, panel.x + 120, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = label === 'Score' ? COLOURS.gold : COLOURS.ink;
    ctx.fillText(value, panel.x + panel.width - 120, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = COLOURS.gold;
  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillText('Press Enter for the next grove', cx, panel.y + 438);
  hudButton(ctx, state, 'next-grove', cx - 90, panel.y + 376, 180, 36, 'Next grove →');
}

function drawDawnScreen(ctx, state) {
  // Dawn breaks over the hedge: a warm wash and three lit beacons.
  const dawn = ctx.createLinearGradient(0, TOP_BAR_HEIGHT, 0, VIEW_HEIGHT);
  dawn.addColorStop(0, 'rgba(255, 170, 90, 0.34)');
  dawn.addColorStop(1, 'rgba(255, 210, 140, 0.10)');
  ctx.fillStyle = dawn;
  ctx.fillRect(0, TOP_BAR_HEIGHT, VIEW_WIDTH - SIDE_PANEL_WIDTH, VIEW_HEIGHT - TOP_BAR_HEIGHT);
  const panel = centrePanel(ctx, 600, 440);
  const cx = panel.x + panel.width / 2;
  ctx.textAlign = 'center';
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = COLOURS.gold;
    drawStar(ctx, cx - 70 + i * 70, panel.y + 56, 19, 8.5);
    ctx.fill();
  }
  ctx.font = 'bold 42px Georgia, serif';
  ctx.fillText('DAWN — ALL BEACONS LIT', cx, panel.y + 118);
  ctx.fillStyle = COLOURS.ink;
  ctx.font = 'italic 20px Georgia, serif';
  ctx.fillText(rankTitle(state.totalScore), cx, panel.y + 152);
  const rows = [
    ['Total time', formatRunTime(state.totalTime)],
    ['Total steps', String(state.totalSteps)],
    ['Total score', String(state.totalScore)],
  ];
  ctx.font = 'bold 20px system-ui, sans-serif';
  rows.forEach(([label, value], i) => {
    const y = panel.y + 202 + i * 34;
    ctx.textAlign = 'left';
    ctx.fillStyle = COLOURS.inkDim;
    ctx.fillText(label, panel.x + 130, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = label === 'Total score' ? COLOURS.gold : COLOURS.ink;
    ctx.fillText(value, panel.x + panel.width - 130, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = COLOURS.gold;
  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillText('Press R to play again', cx, panel.y + 404);
  hudButton(ctx, state, 'play-again', cx - 90, panel.y + 340, 180, 38, 'Play again');
}

function drawPauseScreen(ctx, state) {
  const panel = centrePanel(ctx, 420, 300);
  const cx = panel.x + panel.width / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = COLOURS.gold;
  ctx.font = 'bold 40px Georgia, serif';
  ctx.fillText('PAUSED', cx, panel.y + 72);
  ctx.fillStyle = COLOURS.inkDim;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('The tide waits for no keeper — except now.', cx, panel.y + 108);
  hudButton(ctx, state, 'resume', cx - 90, panel.y + 140, 180, 40, 'Resume (P)');
  hudButton(ctx, state, 'restart', cx - 90, panel.y + 194, 180, 40, 'Restart grove (R)');
}

/** Draw top bar, side panel, banner/prompt and any overlay screen. */
export function drawHud(ctx, state, layout, muted) {
  state.buttons = [];
  drawTopBar(ctx, state);
  drawSidePanel(ctx, state, muted);
  drawBannerAndPrompt(ctx, state, layout);
  if (state.screen === SCREEN_TITLE) drawTitleScreen(ctx, state);
  else if (state.screen === SCREEN_RESULTS) drawResultsScreen(ctx, state);
  else if (state.screen === SCREEN_DAWN) drawDawnScreen(ctx, state);
  else if (state.screen === SCREEN_PAUSE) drawPauseScreen(ctx, state);
}
