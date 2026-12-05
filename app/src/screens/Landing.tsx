import { useLayoutEffect, useRef, useState } from 'react';
import { useStore } from '../lib/store';
import { data } from '../lib/data';
import { UNITS, nextLesson, previewGlyph } from '../lib/content';
import { RECOGNIZER_KIND } from '../recognizer';
import { Bichig, Icon, Margin, Viewfinder } from '../components/ui';
import { Lockup } from '../components/Brand';
import ScanWorkspace from '../components/ScanWorkspace';
import ScriptView from '../components/ScriptView';
import { DayGrid } from './Learn';
import { ThemeToggle, LangToggle, useInstall } from '../App';

// Team roles are placeholders until the team confirms them.
const TEAM = [
  { name: 'Т.Зоригт', role: 'Үүсгэн байгуулагч' },
  { name: 'Д.Тэлмүүн', role: 'Үүсгэн байгуулагч' },
  { name: 'Б.Билэгзаяа', role: 'Үүсгэн байгуулагч' },
];
const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });

function Signature() {
  const sig = useRef<HTMLDivElement>(null), word = useRef<HTMLDivElement>(null);
  const [fin, setFin] = useState('20% 24%');
  useLayoutEffect(() => {
    const m = () => {
      const a = sig.current?.getBoundingClientRect(), b = word.current?.getBoundingClientRect(); if (!a || !b || !a.width) return;
      const px = 22; const t = Math.max(2, ((b.top - a.top - px) / a.height) * 100), l = Math.max(2, ((b.left - a.left - px) / a.width) * 100);
      const bt = Math.max(2, ((a.bottom - b.bottom - px) / a.height) * 100), r = Math.max(2, ((a.right - b.right - px) / a.width) * 100);
      setFin(`${t.toFixed(1)}% ${r.toFixed(1)}% ${bt.toFixed(1)}% ${l.toFixed(1)}%`);
    };
    document.fonts.ready.then(m); addEventListener('resize', m); return () => removeEventListener('resize', m);
  }, []);
  return (
    <div className="sig" ref={sig} style={{ ['--fin' as string]: fin }} aria-label="Гараар бичсэн «монгол бичиг» гэсэн үгийг жааз хүрээлж, кириллээр уншиж байна" role="img">
      <div className="paper" />
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
        <div className="word" ref={word} lang="mn-Mong"><span>ᠮᠣᠩᠭᠤᠯ</span><span>ᠪᠢᠴᠢᢉ</span></div>
      </div>
      <div className="frame" aria-hidden="true"><i className="tl" /><i className="tr" /><i className="br" /><i className="bl" /></div>
      <div className="out" aria-hidden="true">монгол бичиг</div>
    </div>
  );
}

function ConverterTeaser() {
  const [t, setT] = useState('Монгол бичиг бол манай үндэсний бичиг');
  const r = t.trim() ? data.converter.cyrToTrad(t) : null;
  return (
    <div className="convteaser">
      <div className="card stack" style={{ background: 'var(--mist)' }}>
        <label className="label" htmlFor="teaser">Кириллээр бич</label>
        <textarea id="teaser" className="input" value={t} onChange={(e) => setT(e.target.value)} style={{ minHeight: 120, fontSize: 18 }} />
        <div className="row" style={{ flexWrap: 'wrap' }}>
          {r && (r.draft ? <span className="badge-draft" title="Зарим үгийг дүрмээр хөрвүүлсэн">ноорог</span> : <span className="chip line">толь бичгээс</span>)}
          <a className="btn quiet sm" href={'#/app/convert?t=' + encodeURIComponent(t)}>Хөрвүүлэгчид нээх</a>
        </div>
      </div>
      <div className="scriptbox" style={{ background: 'var(--mist)', minHeight: 280 }} aria-live="polite">
        {r ? <ScriptView text={r.text} words={r.words} galig size={36} /> : <p className="muted" style={{ margin: 'auto' }}>Бичихэд энд босоо гарна.</p>}
      </div>
    </div>
  );
}

export default function Landing() {
  const s = useStore();
  const install = useInstall();
  const next = nextLesson(s.done);
  const unit = UNITS[0];
  return (
    <div className="lp vflow">
      <header className="lp-top">
        <div className="wrap">
          <a href="#/" aria-label="ҮГЭ" style={{ color: 'var(--on-pine)', marginRight: 16 }}><Lockup height={36} reversed={s.theme === 'light'} /></a>
          <a className="navl" href="#demo" onClick={(e) => { e.preventDefault(); scrollTo('demo'); }}>Туршаад үз</a>
          <a className="navl" href="#lessons" onClick={(e) => { e.preventDefault(); scrollTo('lessons'); }}>Хичээл</a>
          <a className="navl" href="#convert" onClick={(e) => { e.preventDefault(); scrollTo('convert'); }}>Хөрвүүлэгч</a>
          <span className="grow" />
          <LangToggle className="onpine" />
          <ThemeToggle />
          <a className="btn onpine sm" href="#/app/scan">Апп нээх</a>
        </div>
      </header>

      <section className="hero" aria-labelledby="slogan">
        <div className="wrap">
          <div>
            <h1 id="slogan"><span>Бич.</span><span>Уншуул.</span><span>Сур.</span></h1>
            <p className="lead">Монгол бичгээр гараараа бич, зургийг нь ав. ҮГЭ үг бүрийг кирилл болгож, хамгийн чухал нэг засварыг хэлнэ.</p>
            <div className="ctas">
              <a className="btn onpine big" href="#/app/scan">Туршаад үз</a>
              <a className="btn onpine-ghost big" href={'#/app/lesson/' + next.id}>Хичээл эхлэх</a>
            </div>
            <p className="note">Хөтөч дээр шууд ажиллана. Утсандаа апп болгон суулгаж болно.</p>
          </div>
          <Signature />
        </div>
      </section>

      <section className="sec" aria-labelledby="problem">
        <div className="wrap">
          <Margin cyr="шалгалт" />
          <div>
            <h2 id="problem" className="sech">Гараараа бичнэ. Харин хэн шалгах вэ?</h2>
            <p className="secp">Шалгалтад монгол бичгээ гараараа бичдэг. Гэтэл дасгалын аппууд хариултыг товчлуураар сонгуулдаг, багшид хуудас бүрийг шалгах цаг хүрдэггүй.</p>
            <div className="statgrid">
              <Viewfinder className="card stat" style={{ placeItems: 'start' }}>
                <p className="num">12 964</p>
                <p className="words">сурагч 2025 онд Монгол хэл, бичгийн шалгалтад тэнцээгүй.</p>
                <p className="muted">83 374 сурагчаас, бараг 6 хүн тутмын 1.</p>
              </Viewfinder>
              <div className="lawcard">
                <p className="yr">2025</p>
                <p style={{ font: '600 20px/28px var(--font-display)' }}>оноос төрийн байгууллагууд албан бичгээ кирилл, монгол бичгээр зэрэг хөтөлж эхэлсэн.</p>
                <p className="muted">Монгол бичиг одоо зөвхөн хичээл биш, ажил дээр хэрэгтэй ур чадвар боллоо.</p>
              </div>
            </div>
            <p className="source">Эх сурвалж: ikon.mn, 2025.05.09 (шалгалтын тоо); ikon.mn, 2025.01.02 (Монгол хэлний тухай хууль, 7.2, 24.2).</p>
          </div>
        </div>
      </section>

      <section className="sec alt" aria-labelledby="how">
        <div className="wrap">
          <Margin cyr="бичих" />
          <div>
            <h2 id="how" className="sech">Цаас, утас, гурван алхам.</h2>
            <ol className="steps">
              <li className="stepc">
                <div className="art" style={{ display: 'grid', placeItems: 'center', background: '#F7F5EC' }}><span className="hand" style={{ fontSize: 64, color: '#1d2b4a' }} lang="mn-Mong">ᠪᠢᠴᠢᢉ</span></div>
                <span className="n">1</span><h3>Бич</h3><p className="muted">Цаасан дээр, өөрийн гараар монгол бичгээр бич.</p>
              </li>
              <li className="stepc">
                <Viewfinder className="art xs" style={{ padding: 0 }}><div className="mini-page" aria-hidden="true">{[62, 80, 48, 74, 56, 70].map((h, i) => <i key={i} style={{ height: `${h}%` }} />)}</div></Viewfinder>
                <span className="n">2</span><h3>Зургийг нь ав</h3><p className="muted">Утас эсвэл компьютерээрээ хуудсаа яг дээрээс нь, гэрэлтэй газар зураг ав.</p>
              </li>
              <li className="stepc">
                <div className="art row" style={{ justifyContent: 'center', gap: 20 }}>
                  <span style={{ padding: '10px 6px', borderRadius: 10, boxShadow: 'inset 0 0 0 2.5px var(--pine)' }}><Bichig text="ᠪᠢᠴᠢᢉ" size={44} /></span>
                  <span className="stack" style={{ gap: 6 }}><b style={{ font: '800 26px/30px var(--font-display)' }}>бичиг</b><span className="small muted">Нэг засвар: төгсгөлийг тод бич</span></span>
                </div>
                <span className="n">3</span><h3>Уншуулж, засвараа ав</h3><p className="muted">Үг бүр кирилл болно. Хамгийн чухал нэг засварыг л хэлнэ.</p>
              </li>
            </ol>
          </div>
        </div>
      </section>

      <section className="sec" id="demo" aria-labelledby="demoh">
        <div className="wrap">
          <Margin cyr="унших" />
          <div>
            <h2 id="demoh" className="sech">Туршаад үз</h2>
            <p className="secp">{RECOGNIZER_KIND === 'mock'
              ? 'Жишээ хуудсаар эсвэл өөрийн зургаар үр дүн ямар харагдахыг үз. Одоогоор үзүүлэн горимд ажиллаж байгаа тул бичвэрийг жинхэнэ загвар уншаагүй.'
              : 'Жишээ хуудсыг уншуул, эсвэл өөрийн зургаа чирж тавь. Зураг чинь төхөөрөмжөөс гарахгүй.'}</p>
            <div className="demo-shell"><ScanWorkspace variant="landing" /></div>
            <p style={{ marginTop: 20 }}><a className="btn ghost" href="#/app/scan">Бүтэн ажлын талбарт нээх</a></p>
          </div>
        </div>
      </section>

      <section className="sec alt" id="convert" aria-labelledby="convh">
        <div className="wrap">
          <Margin cyr="үсэг" />
          <div>
            <h2 id="convh" className="sech">Кириллээр бич, монгол бичгээр хар.</h2>
            <p className="secp">Үг бүрийн доор галиг нь гарна. Толь бичигт байхгүй үгийг дүрмээр хөрвүүлж «ноорог» гэж тэмдэглэнэ.</p>
            <ConverterTeaser />
          </div>
        </div>
      </section>

      <section className="sec" id="lessons" aria-labelledby="lessh">
        <div className="wrap">
          <Margin cyr="хичээл" />
          <div>
            <h2 id="lessh" className="sech">Өдөрт 5 минут. 21 хоногт өөрийн гараар.</h2>
            <p className="secp">Үсгээс эхлээд үг, өгүүлбэр хүртэл. Дасгал бүр нэг зүйл заана. Алдвал дахиад нэг гарна, загнахгүй.</p>
            <div className="lessonprev">
              <div className="stack-24">
                <ol className="lessons" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
                  {unit.lessons.slice(0, 4).map((l) => {
                    const done = s.done.includes(l.id), cur = l.id === next.id;
                    return <li key={l.id}><a href={'#/app/lesson/' + l.id} className={'lnode vfh' + (done ? ' done' : '') + (cur ? ' cur on' : '')} style={{ textDecoration: 'none' }}>
                      <span className="gl"><Bichig text={previewGlyph(l)} size={34} style={{ maxHeight: 72, overflow: 'hidden' }} /></span><span className="label">{l.title}</span><span className="state">{done ? 'Дууссан' : cur ? 'Одоо эхлэх' : unit.title}</span></a></li>;
                  })}
                </ol>
                <a className="btn big" style={{ alignSelf: 'flex-start' }} href={'#/app/lesson/' + next.id}>Хичээл эхлэх</a>
              </div>
              <div className="card"><DayGrid /></div>
            </div>
          </div>
        </div>
      </section>

      <section className="sec alt" aria-labelledby="whoh">
        <div className="wrap">
          <Margin cyr="сурагч" />
          <div>
            <h2 id="whoh" className="sech">Хэнд зориулсан бэ?</h2>
            <div className="who">
              <a className="whoc vfh" href={'#/app/lesson/' + next.id}><h3>Сурагч</h3><p className="muted">Шалгалтдаа гараараа бичиж бэлд. Бичсэнээ уншуулаад нэг засвараа ав.</p><span className="go">Хичээл эхлэх</span></a>
              <a className="whoc vfh" href="#/app/scan?mode=check"><h3>Багш</h3><p className="muted">Сурагчдынхаа хуудсыг эхтэй нь харьцуулж, алдааг нь хурдан олоорой.</p><span className="go">Шалгах горим</span></a>
              <a className="whoc vfh" href="#/app/convert"><h3>Төрийн албан хаагч</h3><p className="muted">Албан бичгээ хоёр бичгээр бэлтгэхэд тань туслана. Хөрвүүлсэн бичвэрээ шалгуулж ашиглаарай.</p><span className="go">Хөрвүүлэгч</span></a>
            </div>
          </div>
        </div>
      </section>

      <section className="sec" aria-labelledby="teamh">
        <div className="wrap">
          <Margin cyr="бид" />
          <div>
            <h2 id="teamh" className="sech">Баг</h2>
            <p className="secp">Монгол бичгийг өдөр тутмын зүйл болгохыг хүссэн сурагчид.</p>
            <ul className="team" style={{ listStyle: 'none', padding: 0, margin: '40px 0 0' }}>
              {TEAM.map((m) => <li key={m.name} className="member"><span className="avatar">{m.name.split('.')[1]?.[0] ?? m.name[0]}</span><span><b style={{ font: '800 20px/26px var(--font-display)' }}>{m.name}</b><br /><span className="muted">{m.role}</span></span></li>)}
            </ul>
          </div>
        </div>
      </section>

      <section className="cta" aria-labelledby="ctah">
        <div className="wrap">
          <h2 id="ctah">Өнөөдөр нэг үг бичээд үз.</h2>
          <div className="row" style={{ flexWrap: 'wrap' }}>
            <a className="btn onpine big" href="#/app/scan">Туршаад үз</a>
            <a className="btn onpine-ghost big" href={'#/app/lesson/' + next.id}>Хичээл эхлэх</a>
            {install && <button className="btn onpine-ghost big" onClick={install}><Icon.install />Апп болгон суулгах</button>}
          </div>
        </div>
      </section>
      <footer className="foot">
        <div className="wrap">
          <span className="row" style={{ gap: 16 }}><Lockup height={32} reversed={s.theme === 'light'} /><span>Бич. Уншуул. Сур.</span></span>
          <span className="row small" style={{ gap: 20, flexWrap: 'wrap' }}>
            <a href="#/app/scan">Унших</a><a href="#/app/convert">Хөрвүүлэгч</a><a href="#/app/learn">Хичээл</a>
            <a href="https://github.com/telmuunda/UGE" target="_blank" rel="noreferrer">GitHub</a><span>© 2026 ҮГЭ баг</span>
          </span>
        </div>
      </footer>
    </div>
  );
}
