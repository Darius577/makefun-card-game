// SEALFALL's hand-in program (Node 22+, standard library only).
// It copies this repository's game/ and screenshots/ into the output
// directory and writes /output/dossier.json with the kit's vendored
// buildDossier, the summary the judge reads.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// (Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.)

import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const gameDir = join(here, 'game');
const shotsDir = join(here, 'screenshots');

// The scorer's own caps: at most 4 screenshots of 256 KiB, at most 993
// files and 48 MiB under game/, and a dossier text of at most 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function countTreeEntries(dir: string): number {
  let total = 0;
  const stack = [dir];
  while (stack.length > 0) {
    const current = stack.pop()!;
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      total += 1;
      if (entry.isDirectory()) stack.push(join(current, entry.name));
    }
  }
  return total;
}

function treeBytes(dir: string): number {
  let total = 0;
  const stack = [dir];
  while (stack.length > 0) {
    const current = stack.pop()!;
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const path = join(current, entry.name);
      if (entry.isDirectory()) stack.push(path);
      else if (entry.isFile()) total += statSync(path).size;
    }
  }
  return total;
}

function main(): void {
  mkdirSync(outDir, { recursive: true });
  mkdirSync(join(outDir, 'game'), { recursive: true });
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  cpSync(gameDir, join(outDir, 'game'), { recursive: true });
  if (existsSync(shotsDir)) cpSync(shotsDir, join(outDir, 'screenshots'), { recursive: true });

  const gameEntries = countTreeEntries(join(outDir, 'game'));
  const gameBytes = treeBytes(join(outDir, 'game'));
  const shotNames = readdirSync(join(outDir, 'screenshots'))
    .filter((name) => !name.startsWith('.'))
    .sort();
  console.log(`game/: ${gameEntries} entries, ${gameBytes} bytes`);
  console.log(`screenshots/: ${shotNames.length} files: ${shotNames.join(', ')}`);
  for (const name of shotNames) {
    console.log(`  ${name}: ${statSync(join(outDir, 'screenshots', name)).size} bytes`);
  }

  try {
    writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: buildDossier refused this entry: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
  const dossierPath = join(outDir, 'dossier.json');
  const dossierBytes = statSync(dossierPath).size;
  if (dossierBytes > 1572864) {
    console.error(`main.ts: dossier.json is ${dossierBytes} bytes (max 1,572,864)`);
    process.exitCode = 1;
    return;
  }
  const dossierHash = createHash('sha256').update(readFileSync(dossierPath)).digest('hex');
  console.log(`dossier.json: ${dossierBytes} bytes, sha256 ${dossierHash}`);
}

main();
