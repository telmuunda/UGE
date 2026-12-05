import { analyze } from '@gege-mn/gege-converter';
import fs from 'fs';
const words = fs.readFileSync(0,'utf8').split(/\s+/).filter(Boolean);
const out = {};
for (const w of words) { const t = analyze(w); out[w] = t.map(x => { const c = x.candidates?.[0]; return c ? {script:c.script, classical:c.classical, prov:c.provenance, alts:x.candidates.slice(1,3).map(a=>a.classical)} : null; }); }
console.log(JSON.stringify(out));
