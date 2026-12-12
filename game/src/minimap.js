// The parchment minimap that fills as you go. It starts blank except for
// the start; every corridor walked is inked in, walls seen are shaded,
// and shells, jars, vine gates and — once echo-pinged or seen — the beacon
// are marked. Unexplored grove stays fogged parchment. At flood you plan
// the channel route on this inked map while the mud route drowns.
import { TILE_CHANNEL, TILE_MUD, TILE_SAND, TILE_VINE, TILE_WALL } from './config.js';
import { tileAt, tileIndex } from './maze-generation.js';

const INK_BY_TILE = {
  [TILE_WALL]: '#2e4a34',
  [TILE_SAND]: '#d9c184',
  [TILE_MUD]: '#9a6b42',
  [TILE_CHANNEL]: '#2e7d8c',
  [TILE_VINE]: '#5d8a3c',
};

export function drawMinimap(ctx, state, x, y, width, height) {
  const maze = state.maze;
  // Parchment sheet with a burnt edge.
  ctx.save();
  ctx.fillStyle = '#e6d3a3';
  ctx.strokeStyle = '#8a6d3b';
  ctx.lineWidth = 2;
  roundRectPath(ctx, x, y, width, height, 8);
  ctx.fill();
  ctx.stroke();
  ctx.clip();

  const tileW = width / maze.cols;
  const tileH = height / maze.rows;
  // Fogged, unexplored parchment.
  ctx.fillStyle = '#cbb98d';
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = 'rgba(120, 95, 55, 0.18)';
  for (let row = 0; row < maze.rows; row += 1) {
    for (let col = 0; col < maze.cols; col += 1) {
      if ((col + row) % 2 === 0) ctx.fillRect(x + col * tileW, y + row * tileH, tileW, tileH);
    }
  }
  // Inked tiles.
  for (const index of state.explored) {
    const col = index % maze.cols;
    const row = Math.floor(index / maze.cols);
    ctx.fillStyle = INK_BY_TILE[tileAt(maze, col, row)] || '#d9c184';
    ctx.fillRect(x + col * tileW, y + row * tileH, tileW + 0.6, tileH + 0.6);
  }
  // Vine gates: a leaf mark, ringed gold while a change is telegraphed.
  for (const gate of maze.gates) {
    if (!state.explored.has(gate.index)) continue;
    const gx = x + (gate.col + 0.5) * tileW;
    const gy = y + (gate.row + 0.5) * tileH;
    ctx.fillStyle = '#3f6b2a';
    ctx.beginPath();
    ctx.arc(gx, gy, Math.max(2.4, tileW * 0.34), 0, Math.PI * 2);
    ctx.fill();
    const gateState = state.gateStates.get(gate.index);
    if (gateState && gateState.warning) {
      ctx.strokeStyle = '#e8a020';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(gx, gy, Math.max(4, tileW * 0.55), 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // Found shells and jars.
  for (const shell of maze.shells) {
    if (shell.taken || !shell.revealed) continue;
    ctx.fillStyle = '#e88ca0';
    ctx.beginPath();
    ctx.arc(x + shell.x * tileW, y + shell.y * tileH, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const jar of maze.jars) {
    if (jar.taken || !state.explored.has(tileIndex(maze, jar.col, jar.row))) continue;
    ctx.fillStyle = '#ffc857';
    ctx.beginPath();
    ctx.arc(x + jar.x * tileW, y + jar.y * tileH, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // The beacon, once found: a gold star no one can miss.
  if (state.beaconFound) {
    const bx = x + maze.beacon.x * tileW;
    const by = y + maze.beacon.y * tileH;
    ctx.fillStyle = '#f5a623';
    ctx.strokeStyle = '#7a4d00';
    ctx.lineWidth = 1;
    drawStar(ctx, bx, by, 7, 3.2);
    ctx.fill();
    ctx.stroke();
  }
  // Start mark and the keeper.
  ctx.fillStyle = '#6b543a';
  ctx.beginPath();
  ctx.arc(x + maze.start.x * tileW, y + maze.start.y * tileH, 3, 0, Math.PI * 2);
  ctx.fill();
  const px = x + state.keeper.x * tileW;
  const py = y + state.keeper.y * tileH;
  ctx.fillStyle = '#c0392b';
  ctx.strokeStyle = '#fff6dd';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(px, py, 4.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#4a3a20';
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('MAP — inked as you walk', x + 2, y - 6);
}

export function drawStar(ctx, cx, cy, outer, inner) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = cx + Math.cos(angle) * radius;
    const py = cy + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function roundRectPath(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}
