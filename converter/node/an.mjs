import { analyze } from '@gege-mn/gege-converter';
import fs from 'fs';
const words = fs.readFileSync(0,'utf8').split(/\s+/).filter(Boolean);
for (const w of words) {
  const toks = analyze(w);
  const out = toks.map(t => { const c=t.candidates?.[0]; return c ? `${c.classical}|${c.provenance}|${(t.candidates.length)}${t.verbForm?'|V':''}` : `?${t.token.kind}`;});
  console.log(w, toks.length, out.join(' ; '));
}
