import { useState } from 'react';
import { useStore } from '../lib/store';
import { Icon } from '../components/ui';

export const MATES: [string, number, number][] = [
  ['Номин', 820, 21], ['Анужин', 760, 18], ['Тэмүүлэн', 705, 15], ['Хулан', 640, 14], ['Билгүүн', 590, 12], ['Мишээл', 520, 11], ['Төгөлдөр', 470, 9],
  ['Сарнай', 430, 9], ['Батзориг', 380, 7], ['Энхжин', 310, 6], ['Оргил', 270, 5], ['Ариунаа', 220, 4], ['Мөнх-Эрдэнэ', 180, 3], ['Золбоо', 120, 2], ['Гэрэлмаа', 60, 1],
];
export default function Leaders() {
  const s = useStore();
  const [scope, setScope] = useState<'week' | 'all'>('week');
  const k = scope === 'week' ? 0.42 : 1;
  const rows = [...MATES.map(([n, xp, st]) => ({ n, xp: Math.round(xp * k), st, me: false })), { n: s.name, xp: Math.round(s.xp * k), st: s.streak, me: true }].sort((a, b) => b.xp - a.xp);
  const myRank = rows.findIndex((r) => r.me) + 1;
  return (
    <div className="stack-24" style={{ maxWidth: 760, paddingTop: 8 }}>
      <div className="spread" style={{ flexWrap: 'wrap' }}>
        <div className="stack" style={{ gap: 6 }}><h1>{s.className} анги</h1><p className="muted">Чи {myRank}-р байрт байна. Өнөөдрийн хичээл +15 XP.</p></div>
        <div className="seg" role="tablist" aria-label="Хугацаа">
          <button role="tab" aria-selected={scope === 'week'} onClick={() => setScope('week')}>Энэ долоо хоног</button>
          <button role="tab" aria-selected={scope === 'all'} onClick={() => setScope('all')}>Нийт</button>
        </div>
      </div>
      <ol className="card" style={{ listStyle: 'none', margin: 0, padding: 8 }}>
        {rows.map((r, i) => (
          <li key={r.n} className="row" style={{ padding: '10px 16px', borderRadius: 16, background: r.me ? 'color-mix(in srgb, var(--pine) 12%, transparent)' : undefined }}>
            <span className="label" style={{ width: 24, color: i < 3 ? 'var(--pine)' : 'var(--ink-muted)' }}>{i + 1}</span>
            <span className="avatar" style={{ width: 36, height: 36, fontSize: 14, background: r.me ? 'var(--pine)' : 'var(--mist)', color: r.me ? 'var(--on-pine)' : 'var(--ink)' }}>{r.n.slice(0, 1)}</span>
            <span style={{ flex: 1, fontWeight: r.me ? 700 : 400 }}>{r.n}{r.me && ' (чи)'}</span>
            <span className="row small muted" style={{ gap: 4 }}><Icon.flame />{r.st}</span>
            <span className="label" style={{ width: 64, textAlign: 'right' }}>{r.xp} XP</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
