// npm run content:galig — import the user's spellings and regenerate all lessons/quizzes:
//  shared/user_trad.csv (script typed directly; merged into shared/lexicon.csv, verified) and/or
//  shared/galig.csv (id,theme,cyrillic,galig,note; галиг -> script with galigToScript, verified).
// Optional: npm run content:galig -- /path/to/galig.csv
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
const here = path.dirname(new URL(import.meta.url).pathname);
const file = path.resolve(process.argv[2] ?? path.join(here, '../../shared/galig.csv'));
const userTrad = path.join(here, '../../shared/user_trad.csv');
if (!fs.existsSync(file) && !fs.existsSync(userTrad)) { console.error(`No ${file} or ${userTrad}.`); process.exit(1); }
// 1) user-typed script (shared/user_trad.csv: id,theme,cyrillic,trad,source) -> merged into shared/lexicon.csv
if (fs.existsSync(userTrad)) { const m = spawnSync(process.execPath, [path.join(here, 'merge-user-trad.mjs')], { stdio: 'inherit' }); if (m.status) process.exit(m.status); }
// 2) user галиг (optional) + regenerate every lesson/quiz, report what changed
const r = spawnSync(process.execPath, [path.join(here, 'gen-curriculum.mjs'), ...(fs.existsSync(file) ? [file] : []), '--report'], { stdio: 'inherit' });
process.exit(r.status ?? 1);
