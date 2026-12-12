// TIDELINE — The Drowned Hedge, handed in for make.fun's maze game bounty.
// This entrypoint does one job: copy the playable game/ and the pre-made
// screenshots/ beside it into the output directory (/output in the grader,
// $MAKEFUN_OUTPUT_DIR anywhere else), then write dossier.json with the
// vendored make.fun library so the judge reads exactly what was handed in.
// No browser, no network, no randomness — two runs write identical bytes.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const entryDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the scorer enforces: at most 4 screenshots of 256 KiB, and a
// game/ tree of at most 993 entries and 48 MiB with paths under 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outputDir, { recursive: true });
cpSync(join(entryDir, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(entryDir, 'screenshots'))) {
  cpSync(join(entryDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
  console.log('TIDELINE: game/, screenshots/ and dossier.json written to', outputDir);
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  // buildDossier stops at the first problem; list every problem we can see
  // locally, then its own message, and fail so nothing half-written ships.
  for (const problem of listEntryProblems(outputDir)) {
    console.error('refused:', problem);
  }
  console.error('refused:', error.message);
  process.exitCode = 1;
}

/** Every cap or shape problem visible in the copied entry, one per line. */
function listEntryProblems(dir: string): string[] {
  const problems: string[] = [];
  const gameDir = join(dir, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) {
    problems.push('game/index.html is missing');
  }
  let entries = 0;
  let bytes = 0;
  const walk = (current: string, prefix: string): void => {
    for (const name of readdirSync(current)) {
      const path = join(current, name);
      const rel = prefix ? `${prefix}/${name}` : name;
      entries += 1;
      if (Buffer.byteLength(rel) > 1000) problems.push(`game/${rel} path is over 1000 bytes`);
      const info = statSync(path);
      if (info.isDirectory()) walk(path, rel);
      else bytes += info.size;
    }
  };
  if (existsSync(gameDir)) walk(gameDir, '');
  if (entries > 993) problems.push(`game/ has ${entries} entries (max 993)`);
  if (bytes > 50331648) problems.push(`game/ files total ${bytes} bytes (max 50331648)`);

  const shotsDir = join(dir, 'screenshots');
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort()
    : [];
  if (shots.length === 0) problems.push('screenshots/ holds no image');
  if (shots.length > 4) problems.push(`screenshots/ has ${shots.length} files (max 4)`);
  for (const name of shots) {
    const size = statSync(join(shotsDir, name)).size;
    if (size > 262144) problems.push(`screenshots/${name} is ${size} bytes (max 262144)`);
  }
  return problems;
}
