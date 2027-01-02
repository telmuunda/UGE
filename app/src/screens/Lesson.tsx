import { useEffect, useMemo, useRef, useState } from 'react';
import { lessonById, type Exercise } from '../lib/content';
import { go } from '../lib/router';
import { completeLesson, getState, useStore } from '../lib/store';
import { cappedDayProgress, scoreLesson } from '../lib/lesson-scoring';
import { MODEL_LOAD_MESSAGE, ModelLoadError, recognizeWord, setHint, warmUp } from '../recognizer';
import { passageById } from '../lib/data';
import { Bichig, Icon, Progress, Viewfinder, Galig } from '../components/ui';
import ScanWorkspace from '../components/ScanWorkspace';

type Res = { ok: boolean; msg?: string; answer?: string; silent?: boolean };
const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
type Done = { xp: number; acc: number; streakBefore: number; quiz?: { right: number; total: number; need: number; passed: boolean; exam: boolean } };

export default function Lesson({ id }: { id: string }) {
  const [run, setRun] = useState(0);
  return <LessonRun key={id + run} id={id} onRetry={() => setRun((r) => r + 1)} />;
}

function LessonRun({ id, onRetry }: { id: string; onRetry: () => void }) {
  const lesson = lessonById(id);
  const quiz = !!lesson?.kind;
  const writes = !!lesson?.exercises.some((e) => e.type === 'write_canvas');
  useEffect(() => { if (writes) warmUp('word'); }, [writes]);
  const [queue, setQueue] = useState<number[]>(() => lesson?.exercises.map((_, i) => i) ?? []);
  const [pos, setPos] = useState(() => Math.max(0, +(new URLSearchParams(location.search).get('ex') ?? 0)));
  const [res, setRes] = useState<Res | null>(null);
  const [misses, setMisses] = useState(0);
  const [right, setRight] = useState(0);
  const [timed, setTimed] = useState<null | boolean>(lesson?.timer ? null : false);
  const [left, setLeft] = useState(lesson?.timer ?? 0);
  const [done, setDone] = useState<null | Done>(() => (new URLSearchParams(location.search).get('result') ? { xp: 15, acc: 92, streakBefore: 0 } : null));
  const finish = (rightNow: number) => {
    if (!lesson) return;
    const total = lesson.exercises.length; const streakBefore = getState().streak;
    if (quiz) {
      const need = Math.ceil((lesson.pass ?? 0.8) * total); const passed = rightNow >= need; const xp = passed ? (lesson.kind === 'exam' ? 50 : 30) : 0;
      if (passed) completeLesson(lesson.id, xp);
      setDone({ xp, acc: Math.round((rightNow / total) * 100), streakBefore, quiz: { right: rightNow, total, need, passed, exam: lesson.kind === 'exam' } });
    } else {
      const ex = lesson.exercises[queue[pos]];
      const { xp, acc } = scoreLesson(total, misses, ex?.type === 'write_page');
      completeLesson(lesson.id, xp); setDone({ xp, acc, streakBefore });
    }
  };
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') go('app/learn'); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  useEffect(() => {
    if (!timed || done) return;
    if (left <= 0) { finish(right); return; }
    const t = setTimeout(() => setLeft((x) => x - 1), 1000); return () => clearTimeout(t);
  });
  if (!lesson) return <div className="main"><p>Хичээл олдсонгүй.</p><button className="btn" onClick={() => go('app/learn')}>Хичээл рүү буцах</button></div>;
  const ex = lesson.exercises[queue[pos]];
  const next = (r: Res | null = res) => {
    let q = queue;
    if (!quiz && r && !r.ok && ex.type !== 'write_page') { q = [...queue, queue[pos]]; setQueue(q); }
    setRes(null);
    if (pos + 1 >= q.length) finish(right); else setPos(pos + 1);
  };
  const onResult = (r: Res) => {
    if (r.silent) { next(null); return; }
    setRes(r); if (!r.ok) setMisses((m) => m + 1); else if (quiz) setRight((n) => n + 1);
  };
  if (done) return <Result {...done} onRetry={onRetry} />;
  if (timed === null) return <ExamStart title={lesson.title} n={lesson.exercises.length} minutes={Math.round((lesson.timer ?? 0) / 60)} onStart={setTimed} />;
  const progress = Math.min(1, (pos + (res ? 1 : 0)) / queue.length);
  const tip = ex.tip;
  return (
    <div className="lessonroot vflow" style={{ minHeight: '100%', display: 'flex', flexDirection: 'column' }}>
      <header className="row" style={{ padding: '16px', maxWidth: 1080, width: '100%', margin: '0 auto' }}>
        <button className="iconbtn" onClick={() => go('app/learn')} aria-label="Хичээлээс гарах"><Icon.close /></button>
        <div style={{ flex: 1 }}><Progress value={progress} /></div>
        {quiz && <span className="chip line" aria-label={`${lesson.exercises.length} асуултаас ${pos + 1} дэх`}>{pos + 1}/{lesson.exercises.length}</span>}
        {timed && <span className={'chip' + (left < 60 ? ' saffron' : ' line')} role="timer" aria-label="Үлдсэн хугацаа">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span>}
      </header>
      <main className="main" style={{ display: 'flex', flexDirection: 'column', paddingBottom: 112, maxWidth: ex.type === 'write_page' ? 1080 : 560 }}>
        {ex.v === false && <span className="chip line" style={{ alignSelf: 'flex-start', marginBottom: 12 }} title="Хөрвүүлэгчийн гаргасан бичлэг. Багштайгаа шалгаарай.">ноорог</span>}
        <ExerciseView key={queue[pos] + '-' + pos} ex={ex} locked={!!res} onResult={onResult} />
        {res ? (
          <div className={'feedback ' + (res.ok ? 'good' : 'bad')} role="status">
            <h3>{res.ok ? 'Зөв!' : 'Бараг болсон'}</h3>
            {res.msg && <p>{res.msg}</p>}
            {!res.ok && res.answer && <p>Зөв хариулт: <b translate="no">{res.answer}</b>.{quiz ? '' : ' Энэ дасгал дахиад нэг гарна.'}</p>}
            {tip && <p className="small">{tip}</p>}
            <button className="btn block" onClick={() => next()} autoFocus>Үргэлжлүүлэх</button>
          </div>
        ) : null}
      </main>
    </div>
  );
}

function ExamStart({ title, n, minutes, onStart }: { title: string; n: number; minutes: number; onStart: (timed: boolean) => void }) {
  return (
    <div style={{ minHeight: '100%', display: 'flex', flexDirection: 'column', maxWidth: 480, margin: '0 auto', padding: 24, gap: 24, justifyContent: 'center' }}>
      <div className="stack" style={{ textAlign: 'center' }}><h1>{title}</h1><p className="muted">{n} асуулт. {Math.ceil(n * 0.8)} зөв хариулбал дараагийн түвшин нээгдэнэ.</p></div>
      <button className="btn block big" onClick={() => onStart(true)} autoFocus>{minutes} минуттай эхлэх</button>
      <button className="btn ghost block" onClick={() => onStart(false)}>Цаггүй эхлэх</button>
      <button className="btn ghost block" onClick={() => go('app/learn')}>Хичээл рүү буцах</button>
    </div>
  );
}

function ExerciseView({ ex, locked, onResult }: { ex: Exercise; locked: boolean; onResult: (r: Res) => void }) {
  switch (ex.type) {
    case 'intro': return <Intro ex={ex} onResult={onResult} />;
    case 'pick_cyrillic': return <Pick q={ex.q ?? 'Энэ юу гэж уншигдах вэ?'} prompt={<Bichig text={ex.prompt} size={88} />} options={ex.options} answer={ex.answer} locked={locked} onResult={onResult} />;
    case 'pick_script': return <Pick q={ex.q ?? 'Монгол бичгээр аль нь вэ?'} prompt={<span translate="no" style={{ font: '800 48px/56px var(--font-display)' }}>{ex.prompt}</span>} options={ex.options} answer={ex.answer} script locked={locked} onResult={onResult} />;
    case 'match_pairs': return <Match pairs={ex.pairs} onResult={onResult} />;
    case 'build_word': return <Build ex={ex} locked={locked} onResult={onResult} />;
    case 'write_canvas': return <Write ex={ex} locked={locked} onResult={onResult} />;
    case 'write_page': return <WritePage passageId={ex.passageId} locked={locked} onResult={onResult} />;
    case 'type_cyrillic': return <TypeCyr ex={ex} locked={locked} onResult={onResult} />;
    case 'suffix_choice': return <Pick q={`«${ex.word}» болгохын тулд аль нөхцөлийг залгах вэ?`} prompt={<span className="row" style={{ gap: 4, alignItems: 'flex-start' }}><Bichig text={ex.stemTrad} size={72} /><span className="bichig" aria-hidden="true" style={{ fontSize: 72, lineHeight: 1.35, opacity: .35 }}>…</span></span>} options={ex.options} answer={ex.answer} script locked={locked} onResult={onResult} />;
    case 'old_to_modern': return <Pick q="Энэ үгийг өнөөдөр яаж уншдаг вэ?" prompt={<span className="stack" style={{ alignItems: 'center', gap: 8 }}><Bichig text={ex.trad} size={80} /><span className="small muted" translate="no">галиг: <b>{ex.galig}</b></span></span>} options={ex.options} answer={ex.answer} locked={locked} onResult={onResult} />;
    case 'spot_error': return <SpotError ex={ex} locked={locked} onResult={onResult} />;
    case 'order_sentence': return <Order ex={ex} locked={locked} onResult={onResult} />;
  }
}

function Intro({ ex, onResult }: { ex: Extract<Exercise, { type: 'intro' }>; onResult: (r: Res) => void }) {
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); onResult({ ok: true, silent: true }); } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [onResult]);
  return (
    <div className="stack-24">
      <p className="label muted">Шинэ</p>
      <Viewfinder style={{ minHeight: 240, padding: 32, flexDirection: 'column', gap: 16 }}>
        <span className="row" style={{ gap: 20, alignItems: 'flex-start', flexWrap: 'wrap', justifyContent: 'center' }}>{ex.trad.split(' ').map((t, i, all) => <Bichig key={i} text={t} size={all.length > 2 ? 60 : 88} />)}</span>
      </Viewfinder>
      <div className="stack" style={{ gap: 4, textAlign: 'center' }}>
        <h2 translate="no">{ex.cyrillic}</h2>
        {ex.galig && <span className="small muted" translate="no">галиг: {ex.galig}</span>}
      </div>
      {ex.tip && <p className="card" style={{ padding: 16 }}>{ex.tip}</p>}
      <button className="btn block" onClick={() => onResult({ ok: true, silent: true })} autoFocus>Ойлголоо</button>
    </div>
  );
}

const normCyr = (s: string) => s.toLowerCase().replace(/ё/g, 'е').replace(/[.,!?\s]+/g, ' ').trim();
function TypeCyr({ ex, locked, onResult }: { ex: Extract<Exercise, { type: 'type_cyrillic' }>; locked: boolean; onResult: (r: Res) => void }) {
  const [v, setV] = useState('');
  const check = () => { const ok = normCyr(v) === normCyr(ex.answer); onResult({ ok, answer: ok ? undefined : ex.answer }); };
  return (
    <form className="stack-24" onSubmit={(e) => { e.preventDefault(); if (v.trim() && !locked) check(); }}>
      <h2>Кириллээр бич</h2>
      <Viewfinder style={{ minHeight: 220, padding: 32 }}><Bichig text={ex.trad} size={88} /></Viewfinder>
      <label className="stack" style={{ gap: 6 }}><span className="label">Хариулт</span>
        <input className="input" value={v} onChange={(e) => setV(e.target.value)} disabled={locked} autoFocus lang="mn" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="жишээ нь: ус" style={{ fontSize: 22 }} /></label>
      {!locked && <button className="btn block" type="submit" disabled={!v.trim()}>Шалгах</button>}
    </form>
  );
}

function SpotError({ ex, locked, onResult }: { ex: Extract<Exercise, { type: 'spot_error' }>; locked: boolean; onResult: (r: Res) => void }) {
  const [sel, setSel] = useState<number | null>(null);
  const check = () => onResult({ ok: sel === ex.wrong, msg: sel === ex.wrong ? undefined : `«${ex.items[ex.wrong].cyrillic}» буруу бичигдсэн байсан.` });
  useEffect(() => {
    if (locked) return;
    const k = (e: KeyboardEvent) => { const n = +e.key; if (n >= 1 && n <= ex.items.length) setSel(n - 1); if (e.key === 'Enter' && sel !== null) { e.preventDefault(); check(); } };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  });
  return (
    <div className="stack-24">
      <h2>Аль үг буруу бичигдсэн бэ?</h2>
      <div className="options" role="radiogroup" translate="no" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
        {ex.items.map((it, i) => {
          const cls = locked ? (i === ex.wrong ? ' wrong' : '') : sel === i ? ' sel' : '';
          return <button key={i} role="radio" aria-checked={sel === i} className={'opt' + cls} disabled={locked} onClick={() => setSel(i)} style={{ minHeight: 200, gridTemplateRows: '1fr auto', gap: 8, padding: '28px 4px 12px' }}>
            <kbd className="key" aria-hidden="true">{i + 1}</kbd><span className="bichig" lang="mn-Mong">{it.trad}</span><span className="small">{it.cyrillic}</span></button>;
        })}
      </div>
      {locked && <div className="row" style={{ justifyContent: 'center' }}><span className="muted">Зөв нь:</span><Bichig text={ex.correct} size={44} /><span>{ex.items[ex.wrong].cyrillic}</span></div>}
      {!locked && <button className="btn block" disabled={sel === null} onClick={check}>Шалгах</button>}
    </div>
  );
}

function Order({ ex, locked, onResult }: { ex: Extract<Exercise, { type: 'order_sentence' }>; locked: boolean; onResult: (r: Res) => void }) {
  const tiles = useMemo(() => { let t = shuffle(ex.tokens.map((w, i) => ({ w, i }))); if (t.every((x, k) => x.i === k) && t.length > 1) t = [...t.slice(1), t[0]]; return t; }, [ex]);
  const [picked, setPicked] = useState<number[]>([]);
  const built = picked.map((k) => tiles[k].w);
  const ok = built.join(' ') === ex.tokens.join(' ');
  return (
    <div className="stack-24">
      <h2>Өгүүлбэрийг зөв дараалалд оруул</h2>
      <p translate="no" style={{ font: '700 20px/28px var(--font-body)' }}>{ex.cyrillic}</p>
      <Viewfinder style={{ minHeight: 240, padding: 24 }}>
        {built.length ? <span className="row" style={{ gap: 12, alignItems: 'flex-start', flexWrap: 'wrap', justifyContent: 'center' }}>{built.map((w, i) => <Bichig key={i} text={w} size={40} />)}</span> : <p className="muted">Эхний үгнээс эхлээд дарааллаар нь сонго</p>}
      </Viewfinder>
      <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'center', gap: 10 }}>
        {tiles.map((t, k) => (
          <button key={k} className={'opt' + (picked.includes(k) ? ' gone' : '')} disabled={locked} style={{ minWidth: 64, minHeight: 140, padding: '12px 10px' }} onClick={() => setPicked([...picked, k])} aria-label={'үг ' + (k + 1)}>
            <span className="bichig" lang="mn-Mong" style={{ fontSize: 30 }}>{t.w}</span>
          </button>
        ))}
      </div>
      {!locked && <div className="row">
        <button className="btn ghost" onClick={() => setPicked(picked.slice(0, -1))} disabled={!picked.length}>Буцаах</button>
        <button className="btn" style={{ flex: 1 }} disabled={picked.length !== tiles.length} onClick={() => onResult({ ok, msg: ok ? undefined : 'Үгийн дарааллыг дахин хараарай.' })}>Шалгах</button>
      </div>}
      {locked && !ok && <div className="row" style={{ justifyContent: 'center' }}><span className="muted">Зөв нь:</span>{ex.tokens.map((w, i) => <Bichig key={i} text={w} size={32} />)}</div>}
    </div>
  );
}

function Pick({ q, prompt, options, answer, script, locked, onResult }: { q: string; prompt: React.ReactNode; options: string[]; answer: string; script?: boolean; locked: boolean; onResult: (r: Res) => void }) {
  const [sel, setSel] = useState<string | null>(null);
  useEffect(() => {
    if (locked) return;
    const k = (e: KeyboardEvent) => {
      const n = +e.key; if (n >= 1 && n <= options.length) { e.preventDefault(); setSel(options[n - 1]); }
      if (e.key === 'Enter' && sel) { e.preventDefault(); onResult({ ok: sel === answer, answer: script ? undefined : answer }); }
    };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, [locked, sel, options, answer, script, onResult]);
  return (
    <div className="stack-24" style={{ flex: 1 }}>
      <h2>{q}</h2>
      <Viewfinder style={{ minHeight: 200, padding: 32 }}>{prompt}</Viewfinder>
      <div className="options" role="radiogroup" translate="no">
        {options.map((o, oi) => {
          const cls = locked ? (o === answer ? ' right' : o === sel ? ' wrong' : '') : sel === o ? ' sel' : '';
          return <button key={o} role="radio" aria-checked={sel === o} className={'opt' + cls} disabled={locked} onClick={() => setSel(o)} style={script ? { minHeight: 120 } : undefined}>
            <kbd className="key" aria-hidden="true">{oi + 1}</kbd>{script ? <span className="bichig">{o}</span> : o}</button>;
        })}
      </div>
      {!locked && <button className="btn block" disabled={!sel} onClick={() => onResult({ ok: sel === answer, answer: script ? undefined : answer })}>Шалгах</button>}
    </div>
  );
}

function Match({ pairs, onResult }: { pairs: [string, string][]; onResult: (r: Res) => void }) {
  const left = useMemo(() => shuffle(pairs.map((p) => p[0])), [pairs]);
  const right = useMemo(() => shuffle(pairs.map((p) => p[1])), [pairs]);
  const [a, setA] = useState<string | null>(null);
  const [gone, setGone] = useState<string[]>([]);
  const [bad, setBad] = useState<string | null>(null);
  const [miss, setMiss] = useState(0);
  const tryPair = (r: string) => {
    if (!a) return;
    if (pairs.some((p) => p[0] === a && p[1] === r)) {
      const g = [...gone, a, r]; setGone(g); setA(null);
      if (g.length === pairs.length * 2) setTimeout(() => onResult({ ok: true, msg: miss ? `${miss} удаа андуурсан ч бүгдийг нь холболоо.` : 'Бүгдийг нь зөв холболоо.' }), 250);
    } else { setBad(r); setMiss(miss + 1); setTimeout(() => setBad(null), 500); }
  };
  return (
    <div className="stack-24">
      <h2>Хосыг нь ол</h2>
      <p className="muted">Зүүн талаас бичгийг, баруун талаас кириллийг сонго.</p>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <div className="stack" style={{ gap: 12 }}>{left.map((l) => <button key={l} className={'opt' + (a === l ? ' sel' : '') + (gone.includes(l) ? ' gone' : '')} style={{ minHeight: 96 }} onClick={() => setA(l)}><span className="bichig" style={{ fontSize: 36 }}>{l}</span></button>)}</div>
        <div className="stack" style={{ gap: 12 }}>{right.map((r) => <button key={r} className={'opt' + (bad === r ? ' wrong' : '') + (gone.includes(r) ? ' gone' : '')} style={{ minHeight: 96 }} onClick={() => tryPair(r)}>{r}</button>)}</div>
      </div>
    </div>
  );
}

function Build({ ex, locked, onResult }: { ex: Extract<Exercise, { type: 'build_word' }>; locked: boolean; onResult: (r: Res) => void }) {
  const [picked, setPicked] = useState<number[]>([]);
  const word = picked.map((i) => ex.tiles[i]).join('');
  return (
    <div className="stack-24">
      <h2>«<span translate="no">{ex.cyrillic}</span>» гэдгийг үсгээр нь бүтээ</h2>
      <Viewfinder style={{ minHeight: 220, padding: 24 }}>
        {word ? <Bichig text={word} size={72} /> : <p className="muted">Доорх үсгүүдээс дараалуулан сонго</p>}
      </Viewfinder>
      <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'center', gap: 10 }}>
        {ex.tiles.map((t, i) => (
          <button key={i} className={'opt' + (picked.includes(i) ? ' gone' : '')} disabled={locked} style={{ width: 64, height: 88, minHeight: 0 }} onClick={() => setPicked([...picked, i])} aria-label={'үсэг ' + (i + 1)}>
            <span className="bichig" style={{ fontSize: 34 }}>{ex.glyphs?.[i] ?? t}</span>
          </button>
        ))}
      </div>
      {!locked && <div className="row">
        <button className="btn ghost" onClick={() => setPicked(picked.slice(0, -1))} disabled={!picked.length}>Буцаах</button>
        <button className="btn" style={{ flex: 1 }} disabled={!picked.length} onClick={() => onResult({ ok: word === ex.trad, msg: word === ex.trad ? undefined : 'Үсгийн дарааллыг дахин хараарай.' })}>Шалгах</button>
      </div>}
      {locked && <div className="row" style={{ justifyContent: 'center' }}><span className="muted">Зөв нь:</span><Bichig text={ex.trad} size={40} /><Galig text={ex.cyrillic} /></div>}
    </div>
  );
}

function Write({ ex, locked, onResult }: { ex: Extract<Exercise, { type: 'write_canvas' }>; locked: boolean; onResult: (r: Res) => void }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<[number, number][][]>([]);
  const [n, setN] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const s = useStore();
  const ink = s.theme === 'dark' ? '#EEF5EF' : '#10292A';
  const redraw = () => {
    const c = cv.current!; const ctx = c.getContext('2d')!; ctx.clearRect(0, 0, c.width, c.height);
    ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = ink;
    for (const st of strokes.current) { ctx.beginPath(); st.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); }
  };
  useEffect(() => { const c = cv.current!; const r = c.getBoundingClientRect(); c.width = r.width * 2; c.height = r.height * 2; redraw(); });
  const pt = (e: React.PointerEvent) => { const r = cv.current!.getBoundingClientRect(); return [(e.clientX - r.left) * 2, (e.clientY - r.top) * 2] as [number, number]; };
  const down = (e: React.PointerEvent) => { if (locked) return; cv.current!.setPointerCapture(e.pointerId); strokes.current.push([pt(e)]); redraw(); };
  const move = (e: React.PointerEvent) => { if (!e.buttons || locked) return; strokes.current[strokes.current.length - 1]?.push(pt(e)); redraw(); };
  const up = () => setN(strokes.current.length);
  async function check() {
    setBusy(true); setErr('');
    const c = cv.current!; const out = document.createElement('canvas'); out.width = c.width; out.height = c.height;
    const ctx = out.getContext('2d')!; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, out.width, out.height);
    ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.strokeStyle = '#000';
    for (const st of strokes.current) { ctx.beginPath(); st.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); }
    setHint({ word: { cyrillic: ex.cyrillic, trad: ex.trad } });
    let w: Awaited<ReturnType<typeof recognizeWord>>;
    try { w = await recognizeWord(out); }
    catch (e) { console.error(e); setErr(e instanceof ModelLoadError ? MODEL_LOAD_MESSAGE : 'Бичгийг уншиж чадсангүй. Дахин оролдоорой.'); return; }
    finally { setBusy(false); }
    const ok = w.cyrillic.toLowerCase() === ex.cyrillic.toLowerCase();
    onResult({ ok, msg: ok ? `«${w.cyrillic}» гэж уншигдлаа. Уншигдах байдал ${Math.round(w.confidence * 100)}% (тооцоо).` : w.cyrillic ? `«${w.cyrillic}» гэж уншигдлаа. Хэлбэрийг нь дээрх жишээтэй харьцуулаарай.` : 'Бичгээ томоор, жаазны голд бичээрэй.', answer: ok ? undefined : ex.cyrillic });
  }
  return (
    <div className="stack-24">
      <div className="spread"><h2>«<span translate="no">{ex.cyrillic}</span>» гэж бич</h2><span className="row" style={{ gap: 8 }}><span className="small muted">Жишээ</span><Bichig text={ex.trad} size={40} /><Galig text={ex.cyrillic} /></span></div>
      <Viewfinder style={{ height: 320 }}>
        <canvas ref={cv} onPointerDown={down} onPointerMove={move} onPointerUp={up} aria-label="Бичих талбай" style={{ width: '100%', height: '100%', touchAction: 'none', borderRadius: 24, background: 'var(--card)', cursor: 'crosshair' }} />
        {!n && <p className="muted" style={{ position: 'absolute', pointerEvents: 'none' }}>Хуруугаараа дээрээс доош бич</p>}
      </Viewfinder>
      {err && <p className="ember label" role="alert">{err}</p>}
      {!locked && <div className="row">
        <button className="btn ghost" onClick={() => { strokes.current = []; setN(0); redraw(); }} disabled={!n}>Арилгах</button>
        <button className="btn" style={{ flex: 1 }} onClick={check} disabled={!n || busy}>{busy ? 'Уншиж байна…' : 'Шалгах'}</button>
      </div>}
    </div>
  );
}

function WritePage({ passageId, locked, onResult }: { passageId: string; locked: boolean; onResult: (r: Res) => void }) {
  const p = passageById(passageId);
  return (
    <div className="stack-24">
      <div className="card stack">
        <h2>Энэ хэсгийг цаасан дээр монгол бичгээр бич</h2>
        <p translate="no" style={{ font: '400 22px/34px var(--font-body)' }}>{p?.cyrillic}</p>
        <p className="small muted">Дараа нь хуудсаа зураг ав. Үг бүрийг эхтэй нь харьцуулж, нэг засвар санал болгоно.</p>
      </div>
      <ScanWorkspace variant="lesson" mode="check" passageId={passageId} onDone={locked ? undefined : () => onResult({ ok: true, msg: 'Хуудсаа илгээлээ. +10 XP нэмэгдлээ.' })} />
    </div>
  );
}

function Result({ xp, acc, streakBefore, quiz, onRetry }: Done & { onRetry: () => void }) {
  const s = useStore(); const up = s.streak > streakBefore; const days = cappedDayProgress(s.days.length);
  const failed = quiz && !quiz.passed;
  const title = !quiz ? 'Хичээл дууслаа' : failed ? 'Бараг л болчихлоо' : quiz.exam ? 'Түвшний шалгалт давлаа' : 'Шалгах цэг давлаа';
  const sub = !quiz ? (up ? `${s.streak} хоног дараалан. Маргааш ч ирээрэй.` : 'Сайн ажиллалаа.')
    : failed ? `${quiz.total}-аас ${quiz.need} зөв хэрэгтэй. Чи ${quiz.right} зөв хийлээ. Хичээлээ нэг давтаад дахин оролдоорой.`
    : quiz.exam ? 'Дараагийн түвшин нээгдлээ.' : 'Дараагийн бүлэг нээгдлээ.';
  return (
    <div style={{ minHeight: '100%', display: 'flex', flexDirection: 'column', maxWidth: 480, margin: '0 auto', padding: 24, gap: 48, justifyContent: 'center' }}>
      <div className="stack" style={{ textAlign: 'center' }}><h1>{title}</h1><p className="muted">{sub}</p></div>
      <Viewfinder style={{ height: 200 }}>
        <div style={{ textAlign: 'center' }}>{quiz
          ? <><p style={{ font: '800 72px/1 var(--font-display)', color: failed ? 'var(--ink)' : 'var(--pine)' }}>{quiz.right}/{quiz.total}</p><p className="label muted">зөв хариулт</p></>
          : <><p style={{ font: '800 72px/1 var(--font-display)', color: 'var(--pine)' }}>+{xp}</p><p className="label muted">XP</p></>}</div>
      </Viewfinder>
      <div className="row" style={{ gap: 12 }}>
        <div className="card" style={{ flex: 1, padding: 16 }}><p style={{ font: '800 24px/32px var(--font-display)' }}>{quiz ? `+${xp} XP` : `${acc}%`}</p><p className="small muted">{quiz ? 'оноо' : 'нарийвчлал'}</p></div>
        <div className="card" style={{ flex: 1, padding: 16 }}><p style={{ font: '800 24px/32px var(--font-display)' }}>{days}/21</p><p className="small muted">хоногийн сорил</p></div>
      </div>
      {failed ? <div className="stack" style={{ gap: 12 }}>
        <button className="btn block big" onClick={onRetry} autoFocus>Дахин оролдох</button>
        <button className="btn ghost block" onClick={() => go('app/learn')}>Хичээл рүү буцах</button>
      </div> : <button className="btn block big" onClick={() => go('app/learn')} autoFocus>Үргэлжлүүлэх</button>}
    </div>
  );
}
