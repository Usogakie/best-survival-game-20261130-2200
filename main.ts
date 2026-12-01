// Emberfall Vale — the hand-in program (Node 22, standard library only).
// It copies this entry's game/ and screenshots/ beside this file into
// /output (or MAKEFUN_OUTPUT_DIR outside the grader) and writes
// /output/dossier.json with the vendored make.fun library, the summary the
// judge reads. No network, no dependencies, no build step: the game is
// plain static files a desktop browser opens offline.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty: the dossier text cap shapes the bytes;
// the rest refuse an entry the scorer would refuse anyway, so a local run
// fails loudly here instead of silently on the grader.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function countTree(root: string): { entries: number; bytes: number; bad: string[] } {
  let entries = 0;
  let bytes = 0;
  const bad: string[] = [];
  const walk = (dir: string, rel: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      entries += 1;
      const full = join(dir, entry.name);
      const st = lstatSync(full);
      if (st.isSymbolicLink()) bad.push(`${path} is a symbolic link (game/ holds plain files only)`);
      else if (st.isDirectory()) walk(full, path);
      else if (st.isFile()) {
        bytes += st.size;
        if (Buffer.byteLength(path) > 1000) bad.push(`${path} is over 1000 bytes long`);
      } else bad.push(`${path} is not a plain file or directory`);
    }
  };
  walk(root, '');
  return { entries, bytes, bad };
}

function checkBeforeWriting(): string[] {
  const problems: string[] = [];
  const gameRoot = join(here, 'game');
  if (!existsSync(gameRoot)) return ['game/ is missing beside main.ts'];
  const tree = countTree(gameRoot);
  problems.push(...tree.bad);
  if (tree.entries > 993) problems.push(`game/ has ${tree.entries} files and directories (max 993)`);
  if (tree.bytes > 50331648) problems.push(`game/ is ${tree.bytes} bytes (max 50331648)`);
  const indexBytes = existsSync(join(gameRoot, 'index.html')) ? lstatSync(join(gameRoot, 'index.html')).size : -1;
  if (indexBytes < 0) problems.push('game/index.html is missing');
  else if (indexBytes > 1048576) problems.push(`game/index.html is ${indexBytes} bytes (max 1048576)`);
  const shotsRoot = join(here, 'screenshots');
  if (!existsSync(shotsRoot)) {
    problems.push('screenshots/ is missing beside main.ts');
  } else {
    const shots = readdirSync(shotsRoot, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length < 3 || shots.length > 4) problems.push(`screenshots/ has ${shots.length} images (need 3 or 4)`);
    for (const name of shots) {
      const bytes = lstatSync(join(shotsRoot, name)).size;
      if (bytes > 262144) problems.push(`screenshots/${name} is ${bytes} bytes (max 262144)`);
      const head = readFileSync(join(shotsRoot, name)).subarray(0, 3);
      const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e;
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) problems.push(`screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }
  return problems;
}

const problems = checkBeforeWriting();
if (problems.length > 0) {
  console.error('main.ts: entry refused before writing output:');
  for (const p of problems) console.error(`  ${p}`);
  process.exitCode = 1;
} else {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
    console.log(`main.ts: wrote ${out}/dossier.json (${readFileSync(join(out, 'dossier.json')).length} bytes)`);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: buildDossier refused: ${err.message}`);
    console.error(`  (caps: at most ${DOSSIER_MAX_IMAGES} screenshots of ${DOSSIER_MAX_BYTES} bytes; dossier at most 1.5 MiB)`);
    process.exitCode = 1;
  }
}
