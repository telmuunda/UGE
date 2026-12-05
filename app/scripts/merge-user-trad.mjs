// One-time/idempotent: merge shared/user_trad.csv (user-typed script, verified) into shared/lexicon.csv.
// trad = user's spelling, normalised to Mongolia-standard encoding (norm-trad.mjs). When the old lexicon
// spelling differs beyond encoding, it is kept in alt_trad ("|"-separated) so converter/model accept both.
import fs from 'node:fs'; import path from 'node:path';
import { normTrad } from './norm-trad.mjs';
const S = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../shared');
const parse = (t) => { const rows = []; let row = [], cur = '', q = false; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; } else if (c === '"') q = true; else if (c === ',') { row.push(cur); cur = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some((x) => x !== '')) rows.push(row); row = []; } else cur += c; } if (cur || row.length) { row.push(cur); rows.push(row); } const [h, ...b] = rows; return { head: h.map((x) => x.trim()), rows: b.map((r) => Object.fromEntries(h.map((k, i) => [k.trim(), (r[i] ?? '').trim()]))) }; };
const esc = (v) => (/[",\n]/.test(v ?? '') ? `"${v.replace(/"/g, '""')}"` : v ?? '');
const L = parse(fs.readFileSync(path.join(S, 'lexicon.csv'), 'utf8'));
const head = [...L.head]; for (const c of ['source', 'alt_trad']) if (!head.includes(c)) head.push(c);
const byCyr = new Map(L.rows.map((r) => [r.cyrillic.toLowerCase(), r]));
const enc = (t) => t.replace(/ᢈ/g, 'ᠬ').replace(/ᢉ/g, 'ᠭ');
const addAlt = (r, t) => { const a = new Set((r.alt_trad || '').split('|').filter(Boolean)); if (t && t !== r.trad) a.add(t); r.alt_trad = [...a].join('|'); };
let added = 0, changed = 0, encOnly = 0, same = 0; const log = [];
let nextId = Math.max(...L.rows.map((r) => +(r.id.match(/\d+/)?.[0] ?? 0))) + 1;
for (const u of parse(fs.readFileSync(path.join(S, 'user_trad.csv'), 'utf8')).rows) {
  const c = u.cyrillic.toLowerCase(); const t = normTrad(u.trad); const r = byCyr.get(c);
  if (!r) { const n = { id: 'w' + String(nextId++).padStart(4, '0'), cyrillic: c, trad: t, latin: '', unit: 'user', demo: '0', source: 'user', alt_trad: '' }; addAlt(n, u.trad); L.rows.push(n); byCyr.set(c, n); added++; continue; }
  if (r.trad === t) { same++; addAlt(r, u.trad); if (!r.source) r.source = 'user'; continue; }
  if (enc(r.trad) === enc(t)) { encOnly++; addAlt(r, u.trad); if (!r.source) r.source = 'user'; continue; }
  const old = r.trad; r.trad = t; r.source = 'user'; addAlt(r, old); addAlt(r, u.trad); changed++; log.push(`${c}: ${old} -> ${t}`);
}
fs.writeFileSync(path.join(S, 'lexicon.csv'), [head.join(','), ...L.rows.map((r) => head.map((h) => esc(r[h] ?? '')).join(','))].join('\n') + '\n');
console.log(`user_trad merged: ${added} new, ${changed} user-preferred (old kept in alt_trad), ${encOnly} encoding-only, ${same} identical`); console.log(log.join('\n'));
