import { cpSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const source = fileURLToPath(new URL('.', import.meta.url));
const output = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const images = readdirSync(join(source, 'screenshots'), { withFileTypes: true })
  .filter(file => !file.name.startsWith('.'));
if (images.length < 3 || images.length > 4 || images.some(file => !file.isFile() || !/^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,127}$/.test(file.name))) {
  throw new Error('screenshots/ must contain 3 or 4 correctly named images.');
}

mkdirSync(output, { recursive: true });
for (const directory of ['game', 'screenshots']) {
  cpSync(join(source, directory), join(output, directory), { recursive: true });
}
const dossier = buildDossier(output, caps);
if (dossier.byteLength > 1572864) throw new Error('The dossier exceeds the 1.5 MiB contest limit.');
writeFileSync(join(output, 'dossier.json'), dossier);
