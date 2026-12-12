// TIDELINE — The Drowned Hedge: shared constants for the whole game.
// One place for the canvas size, the tile kinds a grove is built from, the
// three groves and their difficulty, and the tuning numbers the rules use.

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;
export const TOP_BAR_HEIGHT = 66;
export const SIDE_PANEL_WIDTH = 252;

// Tile kinds. The tide decides whether MUD and CHANNEL tiles can be crossed,
// and the living hedge decides whether a VINE tile is open or grown shut.
export const TILE_WALL = 0;    // mangrove canopy, never walkable
export const TILE_SAND = 1;    // pale sand path, always walkable
export const TILE_MUD = 2;     // mudflat shortcut: open at ebb, drowned at flood
export const TILE_CHANNEL = 3; // deep channel: dry ditch at ebb, wadeable at flood
export const TILE_VINE = 4;    // vine gate in the hedge: grows shut, withers open

export const GROVES = [
  {
    name: 'Grove 1 · First Ebb',
    shortName: 'First Ebb',
    cols: 21, rows: 15,
    crabs: 0, vineGates: 0, shells: 4, jars: 2,
    shellsNeeded: 0, startOil: 100, lanternTiles: 6.4,
    darkness: 0.34, current: 0.0,
    teach: 'The tide rewrites the route. Space rings the echo bell.',
  },
  {
    name: 'Grove 2 · The Growing Hedge',
    shortName: 'The Growing Hedge',
    cols: 27, rows: 19,
    crabs: 2, vineGates: 4, shells: 6, jars: 3,
    shellsNeeded: 0, startOil: 92, lanternTiles: 5.4,
    darkness: 0.46, current: 0.55,
    teach: 'Vine gates grow shut and wither open. Mind the crabs.',
  },
  {
    name: 'Grove 3 · Full Dark, Full Tide',
    shortName: 'Full Dark, Full Tide',
    cols: 33, rows: 23,
    crabs: 3, vineGates: 6, shells: 8, jars: 3,
    shellsNeeded: 3, startOil: 78, lanternTiles: 4.3,
    darkness: 0.58, current: 0.95,
    teach: 'Carry 3 tide-shells to light the last beacon.',
  },
];

export const TUNING = {
  walkSpeed: 4.35,        // tiles per second on sand
  hurrySpeed: 6.1,        // tiles per second with Shift held
  wadeSpeed: 2.55,        // tiles per second in a flooded channel
  mudSpeed: 3.3,          // tiles per second on a wet mudflat
  keeperRadius: 0.30,     // collision radius, in tiles
  stepLength: 0.55,       // tiles of travel that count as one step
  pingOilCost: 11,        // lantern oil one echo ping burns
  pingCooldown: 1.15,     // seconds between pings
  pingRange: 9.5,         // tiles the echo ring reaches
  jarOil: 46,             // oil a firefly jar gives back
  hurryOilDrain: 2.1,     // oil per second while hurrying
  crabOilLoss: 8,         // oil splashed away by a crab shove
  tidePeriod: 64,         // seconds for ebb -> rising -> flood -> falling
  vinePeriod: 38,         // seconds for a vine gate's grow/wither cycle
};

export const COLOURS = {
  ink: '#f3e9d2',
  inkDim: '#c9b995',
  gold: '#ffc857',
  panel: 'rgba(16, 26, 24, 0.92)',
  panelEdge: '#8a6d3b',
  parchment: '#e8d9b0',
  parchmentInk: '#4a3a20',
};
