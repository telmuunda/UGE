import { didToday, localDate, useStore } from '../lib/store';
import { Progress } from './ui';

export default function DayGrid() {
  const s = useStore(); const doneToday = didToday(); const count = Math.min(21, s.days.length);
  return (
    <div className="stack" style={{ gap: 12 }}>
      <div className="spread"><h3>21 хоногийн сорил</h3><span className="label">{count}/21</span></div>
      <Progress value={count / 21} />
      <div className="days" aria-label={`21 хоногоос ${count} нь дууссан`}>
        {Array.from({ length: 21 }, (_, i) => <span key={i} className={'day' + (i < count ? ' done' : '') + (!doneToday && i === count ? ' today' : '')}>{i + 1}</span>)}
      </div>
      <p className="small muted">{doneToday ? `Өнөөдөр (${localDate().slice(5)}) тэмдэглэгдлээ. Маргааш уулзъя.` : `Өнөөдөр нэг хичээл хийвэл ${count + 1} дэх өдөр болно.`}</p>
    </div>
  );
}
