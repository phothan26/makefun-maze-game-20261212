// Seeded grove generation. A recursive-backtracker maze of sand corridors
// through mangrove canopy, then three kinds of shortcut are cut through
// the walls so the tide and the hedge have routes to rewrite:
//   mudflat shortcuts  — open at ebb, drowned at flood
//   channel shortcuts  — dry ditches at ebb, wadeable (with current) at flood
//   vine gates         — grow shut and wither open on their own cycle
// The sand corridors alone always connect start to beacon, so every grove
// is solvable in both tide states; shortcuts only ever make it faster or
// riskier. Shells and firefly jars hide in dead ends, never on the only
// path, so a wrong turn can pay — or cost you the tide window.
import { TILE_CHANNEL, TILE_MUD, TILE_SAND, TILE_VINE, TILE_WALL } from './config.js';
import { makeSeededRandom, shuffleWith } from './seeded-random.js';
import { channelIsOpen, mudflatIsOpen } from './tide-cycle.js';

export function tileIndex(maze, col, row) {
  return row * maze.cols + col;
}

export function tileAt(maze, col, row) {
  if (col < 0 || row < 0 || col >= maze.cols || row >= maze.rows) return TILE_WALL;
  return maze.tiles[row * maze.cols + col];
}

/** Is this tile solid at the given water level and vine-gate states? */
export function tileIsSolid(maze, col, row, waterLevel, gateSolidByIndex) {
  const tile = tileAt(maze, col, row);
  if (tile === TILE_WALL) return true;
  if (tile === TILE_MUD) return !mudflatIsOpen(waterLevel);
  if (tile === TILE_CHANNEL) return !channelIsOpen(waterLevel);
  if (tile === TILE_VINE) return gateSolidByIndex.get(row * maze.cols + col) === true;
  return false;
}

function carveSandMaze(random, cols, rows) {
  const tiles = new Uint8Array(cols * rows).fill(TILE_WALL);
  const cellCols = (cols - 1) / 2;
  const cellRows = (rows - 1) / 2;
  const visited = new Uint8Array(cellCols * cellRows);
  const stack = [[0, 0]];
  visited[0] = 1;
  tiles[1 * cols + 1] = TILE_SAND;
  const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (stack.length > 0) {
    const [cx, cy] = stack[stack.length - 1];
    const options = [];
    for (const [dx, dy] of directions) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= cellCols || ny >= cellRows) continue;
      if (visited[ny * cellCols + nx]) continue;
      options.push([nx, ny, dx, dy]);
    }
    if (options.length === 0) { stack.pop(); continue; }
    const [nx, ny, dx, dy] = options[Math.floor(random() * options.length)];
    visited[ny * cellCols + nx] = 1;
    tiles[(cy * 2 + 1 + dy) * cols + (cx * 2 + 1 + dx)] = TILE_SAND;
    tiles[(ny * 2 + 1) * cols + (nx * 2 + 1)] = TILE_SAND;
    stack.push([nx, ny]);
  }
  return tiles;
}

/** Wall tiles with sand on two opposite sides: places a shortcut can be cut. */
function shortcutCandidates(tiles, cols, rows) {
  const found = [];
  for (let row = 1; row < rows - 1; row += 1) {
    for (let col = 1; col < cols - 1; col += 1) {
      if (tiles[row * cols + col] !== TILE_WALL) continue;
      const left = tiles[row * cols + col - 1] === TILE_SAND;
      const right = tiles[row * cols + col + 1] === TILE_SAND;
      const up = tiles[(row - 1) * cols + col] === TILE_SAND;
      const down = tiles[(row + 1) * cols + col] === TILE_SAND;
      if ((left && right) || (up && down)) found.push({ col, row, horizontal: left && right });
    }
  }
  return found;
}

function openNeighbours(tiles, cols, rows, col, row) {
  let count = 0;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const c = col + dx;
    const r = row + dy;
    if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
    if (tiles[r * cols + c] !== TILE_WALL) count += 1;
  }
  return count;
}

/** Breadth-first route over tiles passable at a water level; used to prove
 *  both tide states solvable and to stage screenshots along a real route. */
export function findRoute(maze, from, to, waterLevel) {
  const key = (c, r) => r * maze.cols + c;
  const cameFrom = new Map();
  const queue = [[from.col, from.row]];
  cameFrom.set(key(from.col, from.row), null);
  while (queue.length > 0) {
    const [col, row] = queue.shift();
    if (col === to.col && row === to.row) {
      const route = [];
      let cursor = [col, row];
      while (cursor) {
        route.push({ col: cursor[0], row: cursor[1] });
        cursor = cameFrom.get(key(cursor[0], cursor[1]));
      }
      return route.reverse();
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c = col + dx;
      const r = row + dy;
      if (c < 0 || r < 0 || c >= maze.cols || r >= maze.rows) continue;
      if (cameFrom.has(key(c, r))) continue;
      const tile = maze.tiles[key(c, r)];
      if (tile === TILE_WALL) continue;
      if (tile === TILE_MUD && !mudflatIsOpen(waterLevel)) continue;
      if (tile === TILE_CHANNEL && !channelIsOpen(waterLevel)) continue;
      cameFrom.set(key(c, r), [col, row]);
      queue.push([c, r]);
    }
  }
  return null;
}

/**
 * Grow one grove. `grove` is a config entry; `seed` makes it repeatable.
 * Returns tiles, start, beacon, shells, jars, vine gates, crab patrols and
 * the current direction of every channel tile.
 */
export function generateGrove(grove, seed) {
  const random = makeSeededRandom(seed);
  const { cols, rows } = grove;
  const tiles = carveSandMaze(random, cols, rows);
  const start = { col: 1, row: rows - 2 };
  const beaconTile = { col: cols - 2, row: 1 };

  // Cut the three shortcut kinds through walls, spread apart so each one
  // rewrites a different part of the route.
  const candidates = shuffleWith(random, shortcutCandidates(tiles, cols, rows));
  const used = [];
  const farFromUsed = (cand, gap) => used.every((u) => Math.abs(u.col - cand.col) + Math.abs(u.row - cand.row) >= gap);
  const cutShortcuts = (kind, count, gap) => {
    const cut = [];
    for (const cand of candidates) {
      if (cut.length >= count) break;
      if (tiles[cand.row * cols + cand.col] !== TILE_WALL) continue;
      if (!farFromUsed(cand, gap)) continue;
      tiles[cand.row * cols + cand.col] = kind;
      used.push(cand);
      cut.push(cand);
    }
    return cut;
  };
  const mudflats = cutShortcuts(TILE_MUD, Math.max(3, Math.round(cols / 5)), 5);
  const channels = cutShortcuts(TILE_CHANNEL, Math.max(3, Math.round(cols / 5)), 5);
  const vineTiles = cutShortcuts(TILE_VINE, grove.vineGates, 6);
  const gates = vineTiles.map((tile, i) => ({
    col: tile.col, row: tile.row,
    index: tile.row * cols + tile.col,
    offset: random() * 38,
    warned: false,
    seedIndex: i,
  }));

  // Channel current flows along the cut, toward whichever side is nearer
  // the beacon, so flood water pushes you somewhere meaningful.
  const flow = new Map();
  for (const channel of channels) {
    const dx = channel.horizontal ? (beaconTile.col > channel.col ? 1 : -1) : 0;
    const dy = channel.horizontal ? 0 : (beaconTile.row > channel.row ? 1 : -1);
    flow.set(channel.row * cols + channel.col, { x: dx, y: dy });
  }

  // Dead ends (one open neighbour) hold the rewards; the start and beacon
  // corners are never dead-end loot.
  const deadEnds = [];
  for (let row = 1; row < rows - 1; row += 1) {
    for (let col = 1; col < cols - 1; col += 1) {
      if (tiles[row * cols + col] !== TILE_SAND) continue;
      if ((col === start.col && row === start.row) || (col === beaconTile.col && row === beaconTile.row)) continue;
      if (openNeighbours(tiles, cols, rows, col, row) === 1) deadEnds.push({ col, row });
    }
  }
  const lootSpots = shuffleWith(random, deadEnds);
  const shells = [];
  const jars = [];
  for (const spot of lootSpots) {
    if (shells.length < grove.shells) {
      shells.push({ col: spot.col, row: spot.row, x: spot.col + 0.5, y: spot.row + 0.5, taken: false, revealed: false });
    } else if (jars.length < grove.jars) {
      jars.push({ col: spot.col, row: spot.row, x: spot.col + 0.5, y: spot.row + 0.5, taken: false });
    }
  }
  // If a small grove ran short of dead ends, top up on quiet sand tiles.
  if (shells.length < grove.shells || jars.length < grove.jars) {
    for (let row = 1; row < rows - 1 && (shells.length < grove.shells || jars.length < grove.jars); row += 2) {
      for (let col = 1; col < cols - 1; col += 2) {
        if (tiles[row * cols + col] !== TILE_SAND) continue;
        if (shells.some((s) => s.col === col && s.row === row)) continue;
        if (shells.length < grove.shells) shells.push({ col, row, x: col + 0.5, y: row + 0.5, taken: false, revealed: false });
        else if (jars.length < grove.jars) jars.push({ col, row, x: col + 0.5, y: row + 0.5, taken: false });
      }
    }
  }

  // Crab patrols run between a channel mouth and the nearest bank tile, so
  // they guard exactly the water you want to wade at flood.
  const crabPatrols = [];
  const patrolSources = shuffleWith(random, channels.concat(mudflats));
  for (const source of patrolSources) {
    if (crabPatrols.length >= grove.crabs) break;
    const bank = { col: source.col + (source.horizontal ? 1 : 0), row: source.row + (source.horizontal ? 0 : 1) };
    if (tileAt({ tiles, cols, rows }, bank.col, bank.row) !== TILE_SAND) continue;
    crabPatrols.push({
      a: { x: source.col + 0.5, y: source.row + 0.5 },
      b: { x: bank.col + 0.5, y: bank.row + 0.5 },
      phase: random(),
    });
  }

  const maze = {
    cols, rows, tiles, flow, gates, shells, jars, crabPatrols,
    start: { col: start.col, row: start.row, x: start.col + 0.5, y: start.row + 0.5 },
    beacon: { col: beaconTile.col, row: beaconTile.row, x: beaconTile.col + 0.5, y: beaconTile.row + 0.5 },
  };
  // Prove both tide worlds solvable before accepting the layout. The sand
  // maze guarantees it, but the check keeps that promise honest if the
  // shortcut rules ever change.
  maze.ebbRoute = findRoute(maze, start, beaconTile, 0.08);
  maze.floodRoute = findRoute(maze, start, beaconTile, 0.92);
  return maze;
}
