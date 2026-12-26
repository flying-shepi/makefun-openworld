// main.ts — hand-in entrypoint for AURELIA: Tides of Dawn.
// Runs with plain `node main.ts` (Node 22.18+; tested on Node 24.19). It uses only Node built-ins and
// the kit's vendor library: it copies game/ and screenshots/ into the output directory
// (MAKEFUN_OUTPUT_DIR, default /output) and writes dossier.json with buildDossier.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const REPO_ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)));
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ? resolve(process.env.MAKEFUN_OUTPUT_DIR) : '/output';

// Caps handed to buildDossier: the competition's kit caps (text 160 KiB, up to 4 screenshots of 256 KiB,
// 993 game entries, 48 MiB of game files, 1000-byte game paths).
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function countTree(root: string): { files: number; bytes: number } {
  // Iterative walk so the summary works for any depth without extra dependencies.
  let files = 0;
  let bytes = 0;
  const stack: string[] = [root];
  while (stack.length > 0) {
    const dir = stack.pop()!;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      const st = statSync(full);
      if (st.isDirectory()) stack.push(full);
      else if (st.isFile()) {
        files += 1;
        bytes += st.size;
      }
    }
  }
  return { files, bytes };
}

function copyFresh(name: 'game' | 'screenshots'): void {
  const src = join(REPO_ROOT, name);
  const dest = join(OUT_DIR, name);
  if (!existsSync(src)) throw new Error(`main.ts: missing source directory ${name}/ beside main.ts`);
  if (existsSync(dest)) rmSync(dest, { recursive: true, force: true });
  mkdirSync(OUT_DIR, { recursive: true });
  cpSync(src, dest, { recursive: true });
}

function main(): void {
  mkdirSync(OUT_DIR, { recursive: true });
  copyFresh('game');
  copyFresh('screenshots');

  const dossier = buildDossier(OUT_DIR, CAPS);
  writeFileSync(join(OUT_DIR, 'dossier.json'), dossier);

  const game = countTree(join(OUT_DIR, 'game'));
  const shots = countTree(join(OUT_DIR, 'screenshots'));
  const text = Buffer.from(dossier).toString('utf8');
  const cut = text.includes('[Cut at ');
  console.log(`AURELIA hand-in written to ${OUT_DIR}`);
  console.log(`  game files: ${game.files} files (${game.bytes} bytes)`);
  console.log(`  screenshots: ${shots.files} files (${shots.bytes} bytes)`);
  console.log(`  dossier.json: ${dossier.length} bytes (text ${cut ? 'truncated to cap' : 'complete, all sources included'})`);
}

main();
