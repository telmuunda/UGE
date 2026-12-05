import { useState } from 'react';
import { setState, useStore } from '../lib/store';
import { go } from '../lib/router';
import { Bichig, Icon, LogoIcon, Viewfinder } from '../components/ui';

export default function Onboarding() {
  const s = useStore();
  const [i, setI] = useState(() => Math.min(2, +(new URLSearchParams(location.search).get('ob') ?? 0)));
  const [name, setName] = useState(s.name);
  const [cls, setCls] = useState(s.className);
  const finish = () => { setState({ onboarded: true, name: name.trim() || 'Сурагч', className: cls.trim() }); go('home'); };
  const slides = [
    { art: <Viewfinder style={{ width: 200, height: 260 }}><Bichig text="ᠮᠣᠩᠭᠣᠯ ᠪᠢᠴᠢᠭ" size={56} /></Viewfinder>,
      h: 'Монгол бичгийг өдөрт 5 минут', p: 'Үсгээс эхлээд үг, өгүүлбэр хүртэл алхам алхмаар сурна. 21 хоногт өөрийн гараар бичдэг болно.' },
    { art: <Viewfinder style={{ width: 200, height: 260 }}><span style={{ width: 96, height: 96, color: 'var(--pine)' }}><Icon.camera /></span></Viewfinder>,
      h: 'Бич. Уншуул. Сур.', p: 'Цаасан дээр бичээд зураг ав. ҮГЭ үг бүрийг уншиж, кирилл болгоод, нэг засвар санал болгоно.' },
  ];
  return (
    <div style={{ minHeight: '100%', display: 'flex', flexDirection: 'column', maxWidth: 480, margin: '0 auto', padding: '24px 24px calc(24px + env(safe-area-inset-bottom))' }}>
      <div className="spread"><LogoIcon size={40} />{i < 2 && <button className="btn quiet" style={{ minHeight: 40, padding: '8px 16px' }} onClick={() => setI(2)}>Алгасах</button>}</div>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 48, padding: '48px 0' }}>
        {i < 2 ? (<>
          <div style={{ display: 'grid', placeItems: 'center' }}>{slides[i].art}</div>
          <div className="stack" style={{ textAlign: 'center' }}><h1>{slides[i].h}</h1><p className="muted" style={{ fontSize: 18, lineHeight: '28px' }}>{slides[i].p}</p></div>
        </>) : (
          <div className="stack-24">
            <div className="stack"><h1>Чамайг хэн гэдэг вэ?</h1><p className="muted">Ангийнхантайгаа жагсаалтад харагдана.</p></div>
            <div className="stack"><label className="label" htmlFor="on">Нэр</label><input id="on" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" /></div>
            <div className="stack"><label className="label" htmlFor="oc">Анги</label><input id="oc" className="input" value={cls} onChange={(e) => setCls(e.target.value)} placeholder="11б" /></div>
          </div>
        )}
      </div>
      <div className="stack">
        <div className="row" style={{ justifyContent: 'center', gap: 8 }} aria-hidden="true">
          {[0, 1, 2].map((d) => <span key={d} style={{ width: d === i ? 24 : 8, height: 8, borderRadius: 8, background: d === i ? 'var(--pine)' : 'var(--line)', transition: 'width .2s' }} />)}
        </div>
        <button className="btn block big" onClick={() => (i < 2 ? setI(i + 1) : finish())}>{i < 2 ? 'Үргэлжлүүлэх' : 'Эхлэх'}</button>
      </div>
    </div>
  );
}
