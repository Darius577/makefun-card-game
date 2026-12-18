// SEALFALL hand-in: stage game/ + screenshots/ into the output folder
// and let the kit's dossier builder summarise them for the judge.
// Locally:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const root = new URL('.', import.meta.url).pathname;
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function walk(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    acc.push(path);
    if (entry.isDirectory()) walk(path, acc);
  }
  return acc;
}

mkdirSync(join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(join(root, 'game'), join(out, 'game'), { recursive: true });
if (existsSync(join(root, 'screenshots'))) {
  cpSync(join(root, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const staged = walk(join(out, 'game'));
const stagedBytes = staged.reduce(
  (sum, p) => sum + (statSync(p).isFile() ? statSync(p).size : 0), 0,
);
const shots = readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.')).sort();
console.log(`SEALFALL staged: game ${staged.length} entries / ${stagedBytes} bytes; shots ${shots.join(', ')}`);
for (const name of shots) {
  console.log(`  ${name} ${statSync(join(out, 'screenshots', name)).size} bytes`);
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`dossier.json ${Buffer.byteLength(dossier)} bytes`);
  if (Buffer.byteLength(dossier) > 1572864) {
    console.error('dossier exceeds the 1.5 MiB cap');
    process.exitCode = 1;
  }
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
