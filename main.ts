// HELIO DRIFT entrypoint (program/v1): copy game/ and screenshots/ from this
// repository into /output (or $MAKEFUN_OUTPUT_DIR) and write the dossier
// buildDossier builds from them. Runs twice; both runs write the same bytes.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
// The grader runs `node /bot/main.ts` from a working directory of /, never
// /bot, so the repository is found from this file's own location, not cwd.
const repoDir = dirname(fileURLToPath(import.meta.url));

function copyDir(name) {
  const src = join(repoDir, name);
  if (!existsSync(src)) throw new Error(`main.ts: missing ${name}/ in the repository`);
  cpSync(src, join(outDir, name), { recursive: true });
}

// /output is a mount point the program may write inside but never remove,
// rename or chmod itself: clear only the entries inside it, never the dir.
mkdirSync(outDir, { recursive: true });
for (const entry of readdirSync(outDir)) {
  rmSync(join(outDir, entry), { recursive: true, force: true });
}
copyDir('game');
copyDir('screenshots');

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
const gameFiles = [];
(function walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else gameFiles.push(p);
  }
})(join(outDir, 'game'));
console.log(`HELIO DRIFT: wrote ${outDir} (${gameFiles.length} game files, dossier ${dossier.length} bytes)`);
