import type { Word } from '../recognizer';
import { Bichig, Galig, Sheet } from './ui';

export default function WordSheet({ word, onClose, expected }: { word: Word | null; onClose: () => void; expected?: { cyrillic: string; trad: string } }) {
  const pct = word ? Math.round(word.confidence * 100) : 0;
  const low = !!word && word.confidence < 0.6;
  return (
    <Sheet open={!!word} onClose={onClose} label="Үгийн дэлгэрэнгүй">
      {word && (
        <div className="stack-24">
          <div className="row" style={{ alignItems: 'stretch', gap: 24 }}>
            <div style={{ background: 'var(--mist)', borderRadius: 24, padding: '16px 20px', display: 'grid', placeItems: 'center', minWidth: 96, minHeight: 160 }}>
              <Bichig text={word.trad || '—'} size={56} />
              {word.trad && <Galig text={word.trad} style={{ marginTop: 6, textAlign: 'center' }} />}
            </div>
            <div className="stack" style={{ justifyContent: 'center', gap: 8 }}>
              <h1 style={{ fontSize: 34, lineHeight: '40px' }}>{word.cyrillic || '—'}</h1>
              <p className={low ? 'ember label' : 'label'}>Уншигдах байдал {pct}% <span className="muted" style={{ fontWeight: 400 }}>(тооцоо)</span></p>
              {low && <p className="small">Энэ үгийг сайн уншиж чадсангүй. Үсгээ томоор, тод бичээд дахин үзээрэй.</p>}
            </div>
          </div>
          {expected && expected.cyrillic !== word.cyrillic && (
            <div className="card" style={{ background: 'var(--mist)', padding: 16 }}>
              <p className="label">Энд «{expected.cyrillic}» гэж бичих ёстой</p>
              <div className="row" style={{ marginTop: 8 }}><Bichig text={expected.trad} size={44} /><Galig text={expected.trad} /></div>
            </div>
          )}
          <div className="stack" style={{ gap: 8 }}>
            <h3>Магадгүй эдгээрийн нэг</h3>
            {word.candidates.slice(0, 3).map((c, i) => (
              <div key={i} className="row" style={{ padding: '8px 12px', borderRadius: 16, background: i === 0 ? 'var(--mist)' : 'transparent' }}>
                <Bichig text={c.trad} size={28} style={{ maxHeight: 72 }} />
                <span style={{ flex: 1, font: '700 18px/24px var(--font-body)' }}>{c.cyrillic}<Galig text={c.trad} /></span>
                <span className="small muted">{Math.round(c.score * 100)}%</span>
              </div>
            ))}
          </div>
          <button className="btn block" onClick={onClose}>Ойлголоо</button>
        </div>
      )}
    </Sheet>
  );
}
