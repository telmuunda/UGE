import { useMemo, useState } from 'react';
import ScanStage from '../components/ScanStage';
import WordSheet from '../components/WordSheet';
import { Bichig, Progress } from '../components/ui';
import type { PageResult, Word } from '../recognizer';
import { setMockHint } from '../recognizer/mock';
import { data, demoPassage, passageById, passageTokens } from '../lib/data';
import { diffWords, constrainPage } from '../lib/diff';
import { useStore } from '../lib/store';
import CyrToScript from './CyrToScript';

const TABS = [['read', 'Унших'], ['check', 'Шалгах'], ['word', 'Нэг үг'], ['cyr', 'Кирилл→Бичиг']] as const;
type Tab = (typeof TABS)[number][0];
const lexToks = () => data.lexicon.map((l) => ({ cyrillic: l.cyrillic, trad: l.trad }));

export default function Scan() {
  const [tab, setTab] = useState<Tab>(() => (new URLSearchParams(location.hash.split('?')[1]).get('tab') as Tab) || 'read');
  return (
    <div className="stack-24">
      <div className="stack" style={{ gap: 12 }}>
        <h1>Уншуулах</h1>
        <div className="seg" role="tablist" aria-label="Горим">
          {TABS.map(([id, label]) => <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{label}</button>)}
        </div>
      </div>
      {tab === 'read' && <ReadMode key="read" />}
      {tab === 'check' && <CheckMode key="check" />}
      {tab === 'word' && <WordMode key="word" />}
      {tab === 'cyr' && <CyrToScript />}
    </div>
  );
}

export function ReadMode() {
  const s = useStore();
  const [res, setRes] = useState<PageResult | null>(null);
  const [sel, setSel] = useState<number | undefined>();
  const words = res?.columns.flatMap((c) => c.words) ?? [];
  const low = words.filter((w) => w.confidence < 0.6).length;
  return (<>
    <ScanStage mode="page" beforeScan={() => setMockHint({ passage: passageTokens(demoPassage()), lexicon: lexToks() })}
      onPage={(r) => setRes(s.demo ? constrainPage(r, passageTokens(demoPassage())) : r)} onReset={() => { setRes(null); setSel(undefined); }} selected={sel} onWordTap={(_, i) => setSel(i)}
      hint={<p className="muted" style={{ marginBottom: 16 }}>Гараар бичсэн хуудсаа дээрээс нь, гэрэлтэй газар зураг ав.</p>}
      side={res && (
        <section className="panel" aria-label="Кирилл бичвэр">
          <div className="spread"><h2>Кирилл</h2><span className="chip line">{words.length} үг</span></div>
          <div className="stack" style={{ gap: 6 }}>
            <p className="label">Уншигдах байдал {Math.round(res.confidence * 100)}% <span className="muted" style={{ fontWeight: 400 }}>(тооцоо)</span></p>
            <Progress value={res.confidence} />
          </div>
          <p className="wordline">
            {words.map((w, i) => <button key={i} className={'wtok' + (w.confidence < 0.6 ? ' low' : '') + (sel === i ? ' sel' : '')} onClick={() => setSel(i)}>{w.cyrillic}</button>)}
          </p>
          {low > 0 && <p className="small"><span className="ember label">{low} үг тодорхойгүй.</span> Дээр нь дарж хувилбаруудыг хар.</p>}
          <p className="small muted">{(res.ms / 1000).toFixed(1)} секундэд уншлаа. Үг дээр дарвал босоо бичгээр нь харна.</p>
        </section>
      )} />
    <WordSheet word={sel !== undefined ? words[sel] ?? null : null} onClose={() => setSel(undefined)} />
  </>);
}

export function CheckView({ passageId, res, sel, setSel }: { passageId: string; res: PageResult; sel?: number; setSel: (i?: number) => void }) {
  const p = passageById(passageId); const toks = passageTokens(p);
  const words = res.columns.flatMap((c) => c.words);
  const ops = diffWords(toks.map((t) => t.cyrillic), words.map((w) => w.cyrillic));
  const ok = ops.filter((o) => o.kind === 'ok').length;
  const score = Math.round((ok / Math.max(1, toks.length)) * 100);
  const fixIdx = ops.findIndex((o) => o.kind !== 'ok');
  const fix = ops[fixIdx];
  const fixTok = fix?.expected ? toks.find((t) => t.cyrillic === fix.expected!.toLowerCase()) : undefined;
  return (
    <section className="panel" aria-label="Шалгалтын дүн">
      <div className="spread"><h2>Дүн</h2><span className="chip line">{ok}/{toks.length} үг зөв</span></div>
      <div className="stack" style={{ gap: 6 }}>
        <p className="label">Уншигдах байдал {score}% <span className="muted" style={{ fontWeight: 400 }}>(тооцоо)</span></p>
        <Progress value={score / 100} />
      </div>
      <p className="wordline">
        {ops.map((o, i) => o.kind === 'ok' ? <button key={i} className={'wtok' + (sel === o.gotIndex ? ' sel' : '')} onClick={() => setSel(o.gotIndex)}>{o.got}</button>
          : <button key={i} className={'wtok low' + (sel === o.gotIndex ? ' sel' : '')} onClick={() => o.gotIndex !== undefined && setSel(o.gotIndex)}>{o.expected ?? o.got}</button>)}
      </p>
      {fix ? (
        <div className="card" style={{ background: 'var(--mist)', padding: 16 }}>
          <div className="row" style={{ alignItems: 'flex-start', gap: 16 }}>
            {fixTok && <Bichig text={fixTok.trad} size={44} />}
            <div className="stack" style={{ gap: 4 }}>
              <h3>Нэг засвар</h3>
              <p>{fix.kind === 'miss' ? <>«{fix.expected}» гэдэг үг алга байна. Нэмээд бичээрэй.</> : fix.kind === 'extra' ? <>«{fix.got}» гэдэг үг илүү байна.</> : <>«{fix.expected}» гэж бичих байсан, «{fix.got}» гэж уншигдлаа. Үгийн төгсгөлийг тод бич.</>}</p>
            </div>
          </div>
        </div>
      ) : <p className="label" style={{ color: 'var(--pine)' }}>Бүх үг зөв уншигдлаа. Гайхалтай!</p>}
      <p className="small muted">Бусад үгс сайн уншигдсан. Нэг удаад нэг л засвар.</p>
    </section>
  );
}

function CheckMode() {
  const s = useStore();
  const [pid, setPid] = useState(() => demoPassage()?.id ?? '');
  const [res, setRes] = useState<PageResult | null>(null);
  const [sel, setSel] = useState<number | undefined>();
  const p = passageById(pid);
  const toks = useMemo(() => passageTokens(p), [p]);
  const words = res?.columns.flatMap((c) => c.words) ?? [];
  const ops = res ? diffWords(toks.map((t) => t.cyrillic), words.map((w) => w.cyrillic)) : [];
  const bad = new Set(ops.filter((o) => o.kind !== 'ok' && o.gotIndex !== undefined).map((o) => o.gotIndex));
  const list = data.passages; void s;
  const selOp = ops.find((o) => o.gotIndex === sel);
  const expected = selOp?.expected ? toks.find((t) => t.cyrillic === selOp.expected!.toLowerCase()) : undefined;
  return (<>
    <ScanStage mode="page" beforeScan={() => setMockHint({ passage: toks, lexicon: lexToks() })} onPage={setRes} onReset={() => { setRes(null); setSel(undefined); }}
      selected={sel} onWordTap={(_, i) => setSel(i)} marks={(_, i) => (bad.has(i) ? 'bad' : 'ok')}
      hint={
        <div className="card stack" style={{ marginBottom: 16 }}>
          <label className="label" htmlFor="psg">Аль хэсгийг бичсэн бэ?</label>
          <select id="psg" className="input" value={pid} onChange={(e) => setPid(e.target.value)}>
            {list.map((x) => <option key={x.id} value={x.id}>{x.cyrillic.slice(0, 48)}{x.cyrillic.length > 48 ? '…' : ''}</option>)}
          </select>
          <p style={{ font: '400 18px/28px var(--font-body)' }}>{p?.cyrillic}</p>
          <p className="small muted">Цаасан дээр монгол бичгээр бичээд зураг ав. Бид үг бүрийг шалгана.</p>
        </div>
      }
      side={res && <CheckView passageId={pid} res={res} sel={sel} setSel={setSel} />} />
    <WordSheet word={sel !== undefined ? words[sel] ?? null : null} onClose={() => setSel(undefined)} expected={expected} />
  </>);
}

function WordMode() {
  const s = useStore();
  const [w, setW] = useState<Word | null>(null);
  const hint = passageTokens(demoPassage())[1] ?? { cyrillic: 'монгол', trad: 'ᠮᠣᠩᠭᠣᠯ' };
  void s;
  return (
    <ScanStage mode="word" beforeScan={() => setMockHint({ word: hint, lexicon: lexToks() })} onWord={setW} onReset={() => setW(null)}
      hint={<p className="muted" style={{ marginBottom: 16 }}>Нэг үгээ ойроос, жаазны голд багтааж зураг ав.</p>}
      side={w && (
        <section className="panel" aria-label="Үг">
          {w.cyrillic ? (<>
            <div className="row" style={{ gap: 24, alignItems: 'stretch' }}>
              <div style={{ background: 'var(--mist)', borderRadius: 24, padding: 16, display: 'grid', placeItems: 'center', minWidth: 110, minHeight: 200 }}><Bichig text={w.trad} size={64} /></div>
              <div className="stack" style={{ justifyContent: 'center', gap: 8 }}>
                <h1 style={{ fontSize: 40, lineHeight: '48px' }}>{w.cyrillic}</h1>
                <p className={w.confidence < 0.6 ? 'ember label' : 'label'}>Уншигдах байдал {Math.round(w.confidence * 100)}% <span className="muted" style={{ fontWeight: 400 }}>(тооцоо)</span></p>
              </div>
            </div>
            <div className="stack" style={{ gap: 8 }}>
              <h3>Бусад хувилбар</h3>
              {w.candidates.slice(1, 3).map((c, i) => <div key={i} className="spread"><span style={{ font: '700 18px/24px var(--font-body)' }}>{c.cyrillic}</span><span className="small muted">{Math.round(c.score * 100)}%</span></div>)}
            </div>
          </>) : <p>Жаазанд бичиг олдсонгүй. Үгээ голд нь багтааж дахин аваарай.</p>}
        </section>
      )} />
  );
}
