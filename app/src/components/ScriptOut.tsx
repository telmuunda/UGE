import type { ConvResult } from '../../../converter/index';
import { Viewfinder } from './ui';

/** Vertical script output in a frame, columns left -> right, labelled "ноорог" when rules were used. */
export default function ScriptOut({ r, empty }: { r: ConvResult | null; empty: string }) {
  const has = !!r && r.text.trim().length > 0;
  return (
    <div className="stack">
      <div className="spread">
        <h3>Монгол бичгээр</h3>
        {has && (r!.draft ? <span className="badge-draft" title="Дүрмээр хөрвүүлсэн. Багшаар шалгуулаарай.">ноорог</span> : <span className="chip line">толь бичгээс</span>)}
      </div>
      <Viewfinder className="sm" style={{ minHeight: 260, padding: 28, background: 'var(--card)', borderRadius: 24 }}>
        {has ? (
          <div lang="mn-Mong" style={{ fontFamily: 'var(--font-bichig)', writingMode: 'vertical-lr', fontSize: 40, lineHeight: 1.5, maxHeight: 340, maxWidth: '100%', overflowX: 'auto', whiteSpace: 'pre-wrap' }}>{r!.text}</div>
        ) : <p className="muted" style={{ textAlign: 'center', maxWidth: 260 }}>{empty}</p>}
      </Viewfinder>
      {has && r!.words.some((w) => w.alts.length) && (
        <div className="stack" style={{ gap: 8 }}>
          <p className="label">Өөр бичлэгүүд</p>
          {r!.words.filter((w) => w.alts.length).slice(0, 4).map((w, i) => (
            <div key={i} className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
              <span style={{ fontWeight: 700, minWidth: 80 }}>{w.src}</span>
              {[w.out, ...w.alts].map((a, j) => <span key={j} className={j ? 'chip line' : 'chip'} style={{ fontFamily: 'var(--font-bichig)', fontWeight: 400, fontSize: 18 }}>{a}</span>)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
