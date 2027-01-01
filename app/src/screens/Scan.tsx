import { useEffect } from 'react';
import { warmUp } from '../recognizer';
import { go, query } from '../lib/router';
import ScanWorkspace from '../components/ScanWorkspace';

export default function Scan() {
  const mode = query().get('mode') === 'check' ? 'check' : 'read';
  useEffect(() => warmUp('page'), []);
  return (
    <div>
      <div className="pagehead">
        <div className="stack" style={{ gap: 6 }}>
          <h1>{mode === 'check' ? 'Шалгах' : 'Унших'}</h1>
          <p className="muted">{mode === 'check' ? 'Эхээс хуулж бичсэн хуудсаа оруул. Үг бүрийг харьцуулаад, нэг засвар өгнө.' : 'Монгол бичгээр гараар бичсэн хуудсаа оруул. Үг бүрийг кирилл болгоно.'}</p>
        </div>
        <div className="seg" role="group" aria-label="Горим">
          <button aria-pressed={mode === 'read'} onClick={() => go('app/scan')}>Унших</button>
          <button aria-pressed={mode === 'check'} onClick={() => go('app/scan?mode=check')}>Шалгах</button>
        </div>
      </div>
      <ScanWorkspace key={mode} mode={mode} />
    </div>
  );
}
