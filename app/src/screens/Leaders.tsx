import { useStore } from '../lib/store';
import { Icon } from '../components/ui';

export default function Leaders() {
  const s = useStore();
  return (
    <div className="stack-24" style={{ maxWidth: 760, paddingTop: 8 }}>
      <div className="stack" style={{ gap: 6 }}><h1>Миний ахиц</h1><p className="muted">Таны хувийн суралцах явц.</p></div>
      <section className="card stack" aria-label="Хувийн явц">
        <div className="spread"><span className="label">Нэр</span><strong>{s.name}</strong></div>
        <div className="spread"><span className="label">Оноо</span><strong>{s.xp} XP</strong></div>
        <div className="spread"><span className="label">Дараалсан хоног</span><span className="row small muted"><Icon.flame />{s.streak}</span></div>
      </section>
    </div>
  );
}
