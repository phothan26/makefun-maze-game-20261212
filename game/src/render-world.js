// Drawing the drowned hedge: layered mangrove canopy with gold dusk
// rim-light, pale sand paths, glossy mudflats, glinting channels, the
// hooded keeper with a swinging lantern, crabs, echo rings, fireflies and
// the tide-beacon's rotating gold beam. Everything is procedural canvas —
// smooth curves, gradients and glow, no image assets, nothing loaded.
import {
  SIDE_PANEL_WIDTH, TILE_CHANNEL, TILE_MUD, TILE_SAND, TILE_VINE, TILE_WALL,
  TOP_BAR_HEIGHT, VIEW_HEIGHT, VIEW_WIDTH,
} from './config.js';
import { tileAt, tileIndex } from './maze-generation.js';
import { tileHash } from './seeded-random.js';
import { channelIsOpen, mudflatIsOpen } from './tide-cycle.js';
import { echoRingRadius } from './echo-ping.js';

/** Where the grove is drawn: the whole maze, fitted beside the side panel. */
export function mazeLayout(state) {
  const areaWidth = VIEW_WIDTH - SIDE_PANEL_WIDTH;
  const areaHeight = VIEW_HEIGHT - TOP_BAR_HEIGHT;
  const tile = Math.min(areaWidth / state.maze.cols, areaHeight / state.maze.rows);
  const width = tile * state.maze.cols;
  const height = tile * state.maze.rows;
  return {
    tile,
    originX: (areaWidth - width) / 2,
    originY: TOP_BAR_HEIGHT + (areaHeight - height) / 2,
    width,
    height,
    areaWidth,
  };
}

function toPx(layout, x, y) {
  return { x: layout.originX + x * layout.tile, y: layout.originY + y * layout.tile };
}

// ---- static layer: sand and canopy, repainted only when the grove changes
let staticLayer = null;
let staticLayerMaze = null;

function paintStaticLayer(state, layout) {
  const canvas = document.createElement('canvas');
  canvas.width = VIEW_WIDTH;
  canvas.height = VIEW_HEIGHT;
  const ctx = canvas.getContext('2d');
  const maze = state.maze;
  const tile = layout.tile;
  for (let row = 0; row < maze.rows; row += 1) {
    for (let col = 0; col < maze.cols; col += 1) {
      const kind = tileAt(maze, col, row);
      const x = layout.originX + col * tile;
      const y = layout.originY + row * tile;
      if (kind === TILE_WALL) paintCanopyTile(ctx, x, y, tile, col, row);
      else if (kind === TILE_SAND) paintSandTile(ctx, x, y, tile, col, row);
      else {
        // Underlay for tide/vine tiles, painted live each frame.
        ctx.fillStyle = '#57402a';
        ctx.fillRect(x, y, tile + 1, tile + 1);
      }
    }
  }
  return canvas;
}

function paintSandTile(ctx, x, y, tile, col, row) {
  const warm = tileHash(col, row, 3);
  ctx.fillStyle = warm > 0.5 ? '#dcc08d' : '#d2b47f';
  ctx.fillRect(x, y, tile + 1, tile + 1);
  // A worn, slightly darker walking line down the middle of the path.
  ctx.fillStyle = 'rgba(150, 115, 65, 0.20)';
  ctx.beginPath();
  ctx.ellipse(x + tile / 2, y + tile / 2, tile * 0.34, tile * 0.30, tileHash(col, row, 5) * Math.PI, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(140, 105, 60, 0.45)';
  for (let i = 0; i < 7; i += 1) {
    const sx = x + tileHash(col, row, 10 + i) * tile;
    const sy = y + tileHash(col, row, 20 + i) * tile;
    ctx.beginPath();
    ctx.arc(sx, sy, Math.max(1, tile * 0.04), 0, Math.PI * 2);
    ctx.fill();
  }
  // Occasional grass tuft and shell fragment at the path edge.
  if (tileHash(col, row, 7) > 0.72) {
    ctx.strokeStyle = 'rgba(70, 115, 60, 0.85)';
    ctx.lineWidth = Math.max(1.2, tile * 0.035);
    const gx = x + (0.15 + tileHash(col, row, 8) * 0.7) * tile;
    const gy = y + tile * 0.9;
    for (const lean of [-0.16, 0, 0.16]) {
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.quadraticCurveTo(gx + lean * tile * 0.5, gy - tile * 0.2, gx + lean * tile, gy - tile * 0.34);
      ctx.stroke();
    }
  }
  // Damp edge where sand meets the hedge.
  ctx.fillStyle = 'rgba(90, 70, 40, 0.22)';
  ctx.fillRect(x, y + tile - Math.max(2, tile * 0.10), tile + 1, Math.max(2, tile * 0.10));
}

function paintCanopyTile(ctx, x, y, tile, col, row) {
  ctx.fillStyle = '#17301f';
  ctx.fillRect(x, y, tile + 1, tile + 1);
  const blobs = 5;
  for (let i = 0; i < blobs; i += 1) {
    const bx = x + (0.18 + tileHash(col, row, 30 + i) * 0.64) * tile;
    const by = y + (0.20 + tileHash(col, row, 40 + i) * 0.60) * tile;
    const radius = tile * (0.30 + tileHash(col, row, 50 + i) * 0.22);
    const shade = tileHash(col, row, 60 + i);
    const gradient = ctx.createRadialGradient(bx - radius * 0.3, by - radius * 0.35, radius * 0.1, bx, by, radius);
    gradient.addColorStop(0, shade > 0.6 ? '#3f7a44' : '#33663a');
    gradient.addColorStop(0.7, '#22492c');
    gradient.addColorStop(1, '#142c1c');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(bx, by, radius, 0, Math.PI * 2);
    ctx.fill();
    // Gold dusk rim-light on the upper edge of each leaf mass.
    ctx.strokeStyle = 'rgba(255, 190, 90, 0.55)';
    ctx.lineWidth = Math.max(1.4, tile * 0.05);
    ctx.beginPath();
    ctx.arc(bx, by, radius * 0.92, Math.PI * 1.08, Math.PI * 1.72);
    ctx.stroke();
  }
}

// ---- live tiles: mud, channel, vine gate -------------------------------
function paintMudTile(ctx, state, layout, col, row) {
  const tile = layout.tile;
  const x = layout.originX + col * tile;
  const y = layout.originY + row * tile;
  const level = state.tide.level;
  // Open mudflat: warm wet mud, clearly lighter and glossier than a dry
  // channel ditch, so the ebb route reads at a glance.
  ctx.fillStyle = '#9c7448';
  ctx.fillRect(x, y, tile + 1, tile + 1);
  ctx.fillStyle = 'rgba(255, 230, 190, 0.28)';
  ctx.beginPath();
  ctx.ellipse(x + tile * 0.5, y + tile * 0.46, tile * 0.42, tile * 0.30, -0.3, 0, Math.PI * 2);
  ctx.fill();
  // Glossy wet sheen and puddles.
  ctx.fillStyle = 'rgba(255, 220, 170, 0.30)';
  ctx.beginPath();
  ctx.ellipse(x + tile * 0.38, y + tile * 0.36, tile * 0.30, tile * 0.16, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(70, 45, 25, 0.55)';
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.ellipse(
      x + (0.25 + tileHash(col, row, 70 + i) * 0.5) * tile,
      y + (0.3 + tileHash(col, row, 80 + i) * 0.45) * tile,
      tile * 0.13, tile * 0.07, 0.3, 0, Math.PI * 2,
    );
    ctx.fill();
  }
  if (!mudflatIsOpen(level)) {
    // Drowned: water over the mud, route closed.
    ctx.fillStyle = `rgba(24, 90, 105, ${0.45 + level * 0.4})`;
    ctx.fillRect(x, y, tile + 1, tile + 1);
    paintRipples(ctx, x, y, tile, state.animTime + col);
  }
  paintSluicePosts(ctx, x, y, tile, level);
}

function paintChannelTile(ctx, state, layout, col, row) {
  const tile = layout.tile;
  const x = layout.originX + col * tile;
  const y = layout.originY + row * tile;
  const level = state.tide.level;
  if (!channelIsOpen(level)) {
    // Dry ditch at ebb: near-black cracked bed, uncrossable, and clearly
    // darker than an open mudflat so the two shortcuts never confuse.
    ctx.fillStyle = '#2b1f16';
    ctx.fillRect(x, y, tile + 1, tile + 1);
    ctx.strokeStyle = 'rgba(20, 12, 6, 0.8)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 3; i += 1) {
      const cx = x + (0.2 + tileHash(col, row, 90 + i) * 0.6) * tile;
      const cy = y + (0.2 + tileHash(col, row, 95 + i) * 0.6) * tile;
      ctx.beginPath();
      ctx.moveTo(cx - tile * 0.16, cy);
      ctx.lineTo(cx, cy + tile * 0.10);
      ctx.lineTo(cx + tile * 0.16, cy - tile * 0.04);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(190, 160, 110, 0.25)';
    ctx.fillRect(x, y, tile + 1, Math.max(2, tile * 0.08));
  } else {
    // Flooded channel: deep teal water, glinting, current chevrons.
    const gradient = ctx.createLinearGradient(x, y, x, y + tile);
    gradient.addColorStop(0, '#1d6d7d');
    gradient.addColorStop(1, '#0f4453');
    ctx.fillStyle = gradient;
    ctx.fillRect(x, y, tile + 1, tile + 1);
    paintRipples(ctx, x, y, tile, state.animTime * 1.4 + row * 2 + col);
    const flow = state.maze.flow.get(tileIndex(state.maze, col, row));
    if (flow && state.grove.current > 0) {
      ctx.strokeStyle = 'rgba(220, 250, 255, 0.75)';
      ctx.lineWidth = Math.max(1.6, tile * 0.06);
      const cx = x + tile / 2;
      const cy = y + tile / 2;
      const s = tile * 0.20;
      ctx.beginPath();
      ctx.moveTo(cx - flow.y * s - flow.x * s * 0.6, cy - flow.x * s - flow.y * s * 0.6);
      ctx.lineTo(cx + flow.x * s * 0.7, cy + flow.y * s * 0.7);
      ctx.lineTo(cx + flow.y * s - flow.x * s * 0.6, cy + flow.x * s - flow.y * s * 0.6);
      ctx.stroke();
    }
  }
  paintSluicePosts(ctx, x, y, tile, level);
}

function paintRipples(ctx, x, y, tile, phase) {
  ctx.strokeStyle = 'rgba(200, 240, 245, 0.5)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 2; i += 1) {
    const wobble = Math.sin(phase * 2.2 + i * 2.4) * tile * 0.05;
    ctx.beginPath();
    ctx.arc(x + tile * (0.32 + i * 0.36), y + tile * (0.38 + i * 0.28) + wobble, tile * 0.16, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }
}

function paintSluicePosts(ctx, x, y, tile, level) {
  // Two tide posts with a waterline mark: the gate furniture that tells
  // you at a glance whether this shortcut is open.
  ctx.fillStyle = '#4c3822';
  const postW = Math.max(3, tile * 0.11);
  ctx.fillRect(x + 1, y + tile * 0.12, postW, tile * 0.76);
  ctx.fillRect(x + tile - postW - 1, y + tile * 0.12, postW, tile * 0.76);
  ctx.fillStyle = '#ffc857';
  const markY = y + tile * (0.88 - level * 0.7);
  ctx.fillRect(x, markY, postW + 2, 2.4);
  ctx.fillRect(x + tile - postW - 2, markY, postW + 2, 2.4);
}

function paintVineGate(ctx, state, layout, gate) {
  const tile = layout.tile;
  const x = layout.originX + gate.col * tile;
  const y = layout.originY + gate.row * tile;
  const gateState = state.gateStates.get(gate.index) || { growth: 0, warning: false, warningT: 0, closing: true };
  paintSandTile(ctx, x, y, tile, gate.col, gate.row);
  const rustle = gateState.warning ? Math.sin(state.animTime * 16 + gate.seedIndex) * tile * 0.02 : 0;
  // Stems curling in from both sides; leaf mass follows the growth.
  ctx.strokeStyle = '#2c5426';
  ctx.lineWidth = Math.max(2, tile * 0.07);
  for (let i = 0; i < 3; i += 1) {
    const yy = y + tile * (0.25 + i * 0.25);
    ctx.beginPath();
    ctx.moveTo(x, yy);
    ctx.quadraticCurveTo(x + tile * 0.5, yy + (i - 1) * tile * 0.16 + rustle, x + tile, yy);
    ctx.stroke();
  }
  const leafCount = Math.round(4 + gateState.growth * 14);
  for (let i = 0; i < leafCount; i += 1) {
    const lx = x + (0.12 + tileHash(gate.col, gate.row, 110 + i) * 0.76) * tile + rustle;
    const ly = y + (0.14 + tileHash(gate.col, gate.row, 130 + i) * 0.72) * tile;
    const radius = tile * (0.13 + gateState.growth * 0.12);
    ctx.fillStyle = i % 3 === 0 ? '#63a84b' : '#3f7a38';
    ctx.beginPath();
    ctx.ellipse(lx, ly, radius, radius * 0.62, tileHash(gate.col, gate.row, 150 + i) * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  if (gateState.warning) {
    // A pulsing gold ring so the telegraph reads even when shrunk.
    ctx.strokeStyle = `rgba(255, 200, 87, ${0.65 + 0.35 * Math.sin(state.animTime * 6)})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, tile - 4, tile - 4, tile * 0.18);
    ctx.stroke();
    // Leaf-countdown: three pale leaves empty as the change arrives.
    for (let i = 0; i < 3; i += 1) {
      const filled = gateState.warningT * 3 > i;
      ctx.fillStyle = filled ? '#ffc857' : 'rgba(255, 246, 221, 0.35)';
      ctx.beginPath();
      ctx.ellipse(x + tile * (0.32 + i * 0.18), y + tile * 0.14, tile * 0.075, tile * 0.05, -0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// ---- creatures and things ----------------------------------------------
function paintShell(ctx, x, y, size, glinting, time) {
  ctx.save();
  ctx.translate(x, y);
  if (glinting) {
    const pulse = 0.6 + 0.4 * Math.sin(time * 5);
    ctx.fillStyle = `rgba(255, 214, 120, ${0.35 * pulse})`;
    ctx.beginPath();
    ctx.arc(0, 0, size * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#f2c9a4';
  ctx.strokeStyle = '#b97a56';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.55);
  for (let i = 0; i <= 6; i += 1) {
    const angle = Math.PI + (i / 6) * Math.PI;
    ctx.lineTo(Math.cos(angle) * size, Math.sin(angle) * size * 0.85 + size * 0.3);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(185, 122, 86, 0.7)';
  for (let i = 1; i < 6; i += 1) {
    const angle = Math.PI + (i / 6) * Math.PI;
    ctx.beginPath();
    ctx.moveTo(0, size * 0.5);
    ctx.lineTo(Math.cos(angle) * size * 0.92, Math.sin(angle) * size * 0.78 + size * 0.3);
    ctx.stroke();
  }
  ctx.restore();
}

function paintJar(ctx, x, y, size, time) {
  const glow = ctx.createRadialGradient(x, y, 1, x, y, size * 2.1);
  glow.addColorStop(0, 'rgba(255, 205, 90, 0.55)');
  glow.addColorStop(1, 'rgba(255, 205, 90, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, size * 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(210, 235, 225, 0.75)';
  ctx.strokeStyle = '#7d6a45';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x - size * 0.55, y - size * 0.7, size * 1.1, size * 1.35, size * 0.3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#8a6d3b';
  ctx.fillRect(x - size * 0.42, y - size * 0.92, size * 0.84, size * 0.26);
  for (let i = 0; i < 4; i += 1) {
    const fx = x + Math.sin(time * 2.4 + i * 1.7) * size * 0.3;
    const fy = y + Math.cos(time * 3.1 + i * 2.3) * size * 0.32;
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath();
    ctx.arc(fx, fy, Math.max(1.6, size * 0.13), 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintCrab(ctx, state, layout, crab) {
  const { x, y } = toPx(layout, crab.x, crab.y);
  const size = layout.tile * 0.34;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, size * 0.5, size * 1.05, size * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Legs scuttling.
  ctx.strokeStyle = '#a8432a';
  ctx.lineWidth = Math.max(1.6, size * 0.13);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i += 1) {
      const swing = Math.sin(crab.legPhase + i * 1.4) * size * 0.22;
      ctx.beginPath();
      ctx.moveTo(side * size * 0.7, (i - 1) * size * 0.34);
      ctx.lineTo(side * size * 1.35, (i - 1) * size * 0.5 + swing);
      ctx.stroke();
    }
  }
  // Shell body.
  const body = ctx.createRadialGradient(-size * 0.3, -size * 0.35, size * 0.15, 0, 0, size * 1.15);
  body.addColorStop(0, '#e07a4a');
  body.addColorStop(1, '#b34a28');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 1.02, size * 0.74, 0, 0, Math.PI * 2);
  ctx.fill();
  // Claws, snapping open when close.
  const snap = crab.snapLeft > 0.7 ? 0.5 : 0.16 + 0.08 * Math.sin(state.animTime * 3 + crab.legPhase);
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#c8552f';
    for (const jaw of [-1, 1]) {
      ctx.save();
      ctx.translate(side * size * 1.05, -size * 0.42);
      ctx.rotate(side * jaw * snap);
      ctx.beginPath();
      ctx.ellipse(side * size * 0.28, 0, size * 0.36, size * 0.17, side * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  // Eye stalks.
  ctx.fillStyle = '#2b1608';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(side * size * 0.3, -size * 0.62, Math.max(1.8, size * 0.13), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function paintBeacon(ctx, state, layout) {
  const { x, y } = toPx(layout, state.maze.beacon.x, state.maze.beacon.y);
  const tile = layout.tile;
  // Ring of shells around the stone.
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2;
    paintShell(ctx, x + Math.cos(angle) * tile * 0.52, y + Math.sin(angle) * tile * 0.52, tile * 0.13, false, state.animTime);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y + tile * 0.42, tile * 0.42, tile * 0.18, 0, 0, Math.PI * 2);
  ctx.fill();
  // Stone tower, tapered, with a fire bowl on top.
  const stone = ctx.createLinearGradient(x - tile * 0.3, y, x + tile * 0.3, y);
  stone.addColorStop(0, '#8d9299');
  stone.addColorStop(0.55, '#c3c8cc');
  stone.addColorStop(1, '#767c83');
  ctx.fillStyle = stone;
  ctx.beginPath();
  ctx.moveTo(x - tile * 0.34, y + tile * 0.45);
  ctx.lineTo(x - tile * 0.20, y - tile * 0.42);
  ctx.lineTo(x + tile * 0.20, y - tile * 0.42);
  ctx.lineTo(x + tile * 0.34, y + tile * 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 66, 72, 0.6)';
  ctx.lineWidth = 1.4;
  for (const band of [-0.14, 0.12]) {
    ctx.beginPath();
    ctx.moveTo(x - tile * 0.27, y + tile * band);
    ctx.lineTo(x + tile * 0.27, y + tile * band);
    ctx.stroke();
  }
  ctx.fillStyle = '#4c3822';
  ctx.beginPath();
  ctx.ellipse(x, y - tile * 0.46, tile * 0.30, tile * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  // Flame: small and waiting, or roaring once lit.
  const flameSize = tile * (state.beaconLit ? 0.52 : 0.30) * (1 + 0.12 * Math.sin(state.animTime * 7));
  const flame = ctx.createRadialGradient(x, y - tile * 0.62, 1, x, y - tile * 0.62, flameSize * 1.7);
  flame.addColorStop(0, 'rgba(255, 246, 200, 0.95)');
  flame.addColorStop(0.4, 'rgba(255, 180, 60, 0.75)');
  flame.addColorStop(1, 'rgba(255, 120, 30, 0)');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.ellipse(x, y - tile * 0.62, flameSize * 0.72, flameSize * 1.25, 0, 0, Math.PI * 2);
  ctx.fill();
  return { x, y: y - tile * 0.62 };
}

function paintBeaconBeam(ctx, state, flame) {
  // The rotating gold beam — findable at a glance in every screenshot.
  const angle = state.animTime * 0.55;
  const length = state.beaconLit ? 460 : 340;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const turn of [0, Math.PI]) {
    const a = angle + turn;
    const spread = 0.16;
    const gradient = ctx.createLinearGradient(flame.x, flame.y, flame.x + Math.cos(a) * length, flame.y + Math.sin(a) * length);
    gradient.addColorStop(0, 'rgba(255, 205, 90, 0.55)');
    gradient.addColorStop(1, 'rgba(255, 205, 90, 0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(flame.x, flame.y);
    ctx.lineTo(flame.x + Math.cos(a - spread) * length, flame.y + Math.sin(a - spread) * length);
    ctx.lineTo(flame.x + Math.cos(a + spread) * length, flame.y + Math.sin(a + spread) * length);
    ctx.closePath();
    ctx.fill();
  }
  const halo = ctx.createRadialGradient(flame.x, flame.y, 2, flame.x, flame.y, 90);
  halo.addColorStop(0, 'rgba(255, 215, 120, 0.5)');
  halo.addColorStop(1, 'rgba(255, 215, 120, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(flame.x, flame.y, 90, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function paintKeeper(ctx, state, layout) {
  const keeper = state.keeper;
  const { x, y } = toPx(layout, keeper.x, keeper.y);
  const tile = layout.tile;
  const bob = keeper.moving ? Math.abs(Math.sin(keeper.bobPhase)) * tile * 0.06 : Math.sin(state.animTime * 2) * tile * 0.015;
  ctx.save();
  ctx.translate(x, y - bob);
  ctx.scale(1.28, 1.28);
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath();
  ctx.ellipse(0, tile * 0.40 + bob, tile * 0.30, tile * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  if (keeper.wading) {
    ctx.strokeStyle = 'rgba(210, 245, 250, 0.8)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, tile * 0.34, tile * 0.42, tile * 0.18, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Hooded cloak: a smooth teardrop in deep teal with a rust trim.
  const cloak = ctx.createLinearGradient(0, -tile * 0.5, 0, tile * 0.45);
  cloak.addColorStop(0, '#2a6b6e');
  cloak.addColorStop(1, '#173f45');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(0, -tile * 0.52);
  ctx.quadraticCurveTo(tile * 0.34, -tile * 0.30, tile * 0.30, tile * 0.18);
  ctx.quadraticCurveTo(tile * 0.28, tile * 0.42, 0, tile * 0.44);
  ctx.quadraticCurveTo(-tile * 0.28, tile * 0.42, -tile * 0.30, tile * 0.18);
  ctx.quadraticCurveTo(-tile * 0.34, -tile * 0.30, 0, -tile * 0.52);
  ctx.fill();
  ctx.strokeStyle = '#c96f3b';
  ctx.lineWidth = Math.max(1.6, tile * 0.05);
  ctx.beginPath();
  ctx.moveTo(-tile * 0.28, tile * 0.30);
  ctx.quadraticCurveTo(0, tile * 0.46, tile * 0.28, tile * 0.30);
  ctx.stroke();
  // Hood and face in lantern light.
  ctx.fillStyle = '#1d5054';
  ctx.beginPath();
  ctx.arc(0, -tile * 0.34, tile * 0.21, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f0c297';
  ctx.beginPath();
  ctx.arc(keeper.facing * tile * 0.04, -tile * 0.32, tile * 0.125, 0, Math.PI * 2);
  ctx.fill();
  // Lantern on a pole, swinging with the stride.
  const swing = Math.sin(keeper.bobPhase) * tile * 0.10 * keeper.facing;
  const handX = keeper.facing * tile * 0.30;
  const handY = -tile * 0.02;
  const lanternX = handX + keeper.facing * tile * 0.30 + swing;
  const lanternY = handY - tile * 0.34 + Math.abs(Math.cos(keeper.bobPhase)) * tile * 0.04;
  ctx.strokeStyle = '#5a4028';
  ctx.lineWidth = Math.max(2, tile * 0.06);
  ctx.beginPath();
  ctx.moveTo(handX - keeper.facing * tile * 0.1, handY + tile * 0.3);
  ctx.lineTo(lanternX, lanternY - tile * 0.16);
  ctx.stroke();
  const lampGlow = ctx.createRadialGradient(lanternX, lanternY, 1, lanternX, lanternY, tile * 0.85);
  lampGlow.addColorStop(0, 'rgba(255, 220, 140, 0.85)');
  lampGlow.addColorStop(1, 'rgba(255, 190, 80, 0)');
  ctx.fillStyle = lampGlow;
  ctx.beginPath();
  ctx.arc(lanternX, lanternY, tile * 0.85, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a2c18';
  ctx.beginPath();
  ctx.roundRect(lanternX - tile * 0.11, lanternY - tile * 0.15, tile * 0.22, tile * 0.30, tile * 0.05);
  ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.roundRect(lanternX - tile * 0.07, lanternY - tile * 0.10, tile * 0.14, tile * 0.20, tile * 0.04);
  ctx.fill();
  ctx.restore();
  return { x: x + keeper.facing * tile * 0.6, y: y - tile * 0.36 };
}

// ---- the whole grove -----------------------------------------------------
export function drawWorld(ctx, state) {
  const layout = mazeLayout(state);
  // Dusk backdrop: deep teal-black water around the grove.
  const backdrop = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
  backdrop.addColorStop(0, '#0d2229');
  backdrop.addColorStop(1, '#07161c');
  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  if (staticLayerMaze !== state.maze) {
    staticLayer = paintStaticLayer(state, layout);
    staticLayerMaze = state.maze;
  }
  ctx.drawImage(staticLayer, 0, 0);

  const maze = state.maze;
  for (let row = 0; row < maze.rows; row += 1) {
    for (let col = 0; col < maze.cols; col += 1) {
      const kind = tileAt(maze, col, row);
      if (kind === TILE_MUD) paintMudTile(ctx, state, layout, col, row);
      else if (kind === TILE_CHANNEL) paintChannelTile(ctx, state, layout, col, row);
    }
  }
  for (const gate of maze.gates) paintVineGate(ctx, state, layout, gate);

  // Start marker: a small standing stone with a carved wave.
  const startPx = toPx(layout, maze.start.x, maze.start.y);
  ctx.fillStyle = '#9aa0a4';
  ctx.beginPath();
  ctx.roundRect(startPx.x - layout.tile * 0.16, startPx.y - layout.tile * 0.34, layout.tile * 0.32, layout.tile * 0.62, layout.tile * 0.12);
  ctx.fill();
  ctx.strokeStyle = '#2e7d8c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(startPx.x, startPx.y - layout.tile * 0.08, layout.tile * 0.10, Math.PI * 0.1, Math.PI * 0.9);
  ctx.stroke();

  for (const shell of maze.shells) {
    if (shell.taken) continue;
    const near = Math.hypot(shell.x - state.keeper.x, shell.y - state.keeper.y) < 3.2;
    if (!shell.revealed && !near) continue;
    const { x, y } = toPx(layout, shell.x, shell.y);
    paintShell(ctx, x, y, layout.tile * 0.30, shell.revealed, state.animTime);
  }
  for (const jar of maze.jars) {
    if (jar.taken) continue;
    const { x, y } = toPx(layout, jar.x, jar.y);
    paintJar(ctx, x, y, layout.tile * 0.34, state.animTime);
  }

  const flame = paintBeacon(ctx, state, layout);
  for (const crab of state.crabs) paintCrab(ctx, state, layout, crab);

  // Wading ripples left behind.
  for (const ripple of state.ripples) {
    const { x, y } = toPx(layout, ripple.x, ripple.y);
    ctx.strokeStyle = `rgba(210, 245, 250, ${0.55 * (1 - ripple.age / 1.4)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(x, y + layout.tile * 0.3, layout.tile * (0.2 + ripple.age * 0.35), layout.tile * (0.09 + ripple.age * 0.16), 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  const lantern = paintKeeper(ctx, state, layout);

  // Echo ring rolling through the hedge, brightening walls it crosses.
  if (state.echo.active) {
    const origin = toPx(layout, state.echo.originX, state.echo.originY);
    const radius = echoRingRadius(state.echo) * layout.tile;
    const fade = Math.max(0, 1 - state.echo.age / 1.9);
    for (const [index, left] of state.echo.litWalls) {
      const col = index % maze.cols;
      const row = Math.floor(index / maze.cols);
      ctx.fillStyle = `rgba(255, 226, 150, ${0.42 * Math.min(1, left)})`;
      ctx.fillRect(layout.originX + col * layout.tile, layout.originY + row * layout.tile, layout.tile + 1, layout.tile + 1);
    }
    ctx.strokeStyle = `rgba(255, 240, 200, ${0.95 * fade})`;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.arc(origin.x, origin.y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255, 240, 200, ${0.35 * fade})`;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(origin.x, origin.y, radius * 0.93, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Dusk darkness with the lantern's warm radius cut into it. The maze
  // stays readable; the lantern decides what feels near.
  const keeperPx = toPx(layout, state.keeper.x, state.keeper.y);
  const oilFactor = 0.45 + 0.55 * (state.oil / 100);
  const lanternRadius = state.grove.lanternTiles * layout.tile * oilFactor;
  const darkness = ctx.createRadialGradient(keeperPx.x, keeperPx.y, lanternRadius * 0.25, keeperPx.x, keeperPx.y, lanternRadius * 2.6);
  darkness.addColorStop(0, 'rgba(4, 12, 18, 0)');
  darkness.addColorStop(0.55, `rgba(4, 12, 18, ${state.grove.darkness * 0.55})`);
  darkness.addColorStop(1, `rgba(3, 10, 16, ${state.grove.darkness})`);
  ctx.fillStyle = darkness;
  ctx.fillRect(0, TOP_BAR_HEIGHT, layout.areaWidth, VIEW_HEIGHT - TOP_BAR_HEIGHT);

  // Warm lantern glow over the darkness.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(lantern.x, lantern.y, 2, lantern.x, lantern.y, lanternRadius * 0.9);
  glow.addColorStop(0, 'rgba(255, 200, 110, 0.30)');
  glow.addColorStop(1, 'rgba(255, 200, 110, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(lantern.x, lantern.y, lanternRadius * 0.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  paintBeaconBeam(ctx, state, flame);

  // Directional chime-glint toward the beacon after a ping.
  if (state.echo.glintStrength > 0.05) {
    const a = state.echo.glintAngle;
    const gx = keeperPx.x + Math.cos(a) * layout.tile * 1.5;
    const gy = keeperPx.y + Math.sin(a) * layout.tile * 1.5;
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(a);
    ctx.fillStyle = `rgba(255, 214, 120, ${0.9 * state.echo.glintStrength})`;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-8, -8);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Fireflies drifting as soft gold motes.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const fly of state.fireflies) {
    const fx = layout.originX + (fly.x + Math.sin(state.animTime * fly.speed + fly.phase) * 0.5) * layout.tile;
    const fy = layout.originY + (fly.y + Math.cos(state.animTime * fly.speed * 0.8 + fly.phase) * 0.4) * layout.tile;
    const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(state.animTime * 1.6 + fly.phase * 3));
    ctx.fillStyle = `rgba(255, 220, 130, ${0.55 * twinkle})`;
    ctx.beginPath();
    ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  return layout;
}
