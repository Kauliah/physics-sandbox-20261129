// Tumbleworks — the hand-in program for make.fun's "Make the best physics
// sandbox game" bounty (program/v1, Node 22, standard library only).
//
// It copies this repository's game/ and screenshots/ into the output
// directory (MAKEFUN_OUTPUT_DIR outside the grader, /output inside it) and
// writes /output/dossier.json with buildDossier from the vendored kit
// library at vendor/makefun-game.ts. Run it locally first:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Both runs must write byte-identical output.

import { cpSync, existsSync, mkdirSync, writeFileSync, readdirSync, lstatSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outDir, { recursive: true });
cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(describeRefusal(outDir, err));
  process.exitCode = 1;
}

// --- refusal reporting: every cap the entry breaks, one line each ----------

function describeRefusal(dir: string, err: Error): string {
  const lines: string[] = [];
  const gameDir = join(dir, 'game');
  const shotsDir = join(dir, 'screenshots');
  let entries = 0;
  let bytes = 0;
  const walk = (path: string) => {
    for (const e of readdirSync(path, { withFileTypes: true })) {
      entries++;
      const full = join(path, e.name);
      if (e.isDirectory()) walk(full);
      else if (e.isFile()) bytes += lstatSync(full).size;
      else lines.push(`dossier: game/${e.name} is not a plain file`);
    }
  };
  try {
    walk(gameDir);
  } catch {
    lines.push('dossier: game/ cannot be read');
  }
  if (entries > 993) lines.push(`dossier cap: game/ holds ${entries} entries (max 993)`);
  if (bytes > 50331648) lines.push(`dossier cap: game/ is ${bytes} bytes (max 50331648)`);
  if (!existsSync(join(gameDir, 'index.html'))) lines.push('dossier: game/index.html is missing');
  try {
    const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
    if (shots.length === 0) lines.push('dossier: screenshots/ holds no image');
    if (shots.length > 4) lines.push(`dossier cap: screenshots/ has ${shots.length} files (max 4)`);
    for (const name of shots) {
      const size = lstatSync(join(shotsDir, name)).size;
      if (size > 262144) lines.push(`dossier cap: screenshots/${name} is ${size} bytes (max 262144)`);
    }
  } catch {
    lines.push('dossier: screenshots/ cannot be read');
  }
  if (lines.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${lines.length} reason${lines.length === 1 ? '' : 's'}):`,
    ...lines.map((l) => `  ${l}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
