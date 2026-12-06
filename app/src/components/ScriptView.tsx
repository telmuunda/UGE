import type { ConvWord } from '../../../converter/index';
import { mnum } from './ui';

/** Vertical traditional script: words run top to bottom and wrap into new columns left to right. */
export default function ScriptView({ words, size = 40, height = 284, hover, onHover }: {
  words: ConvWord[]; size?: number; height?: number; hover?: number; onHover?: (i?: number) => void;
}) {
  return (
    <div className="wordcols" lang="mn-Mong" translate="no" style={{ ['--wordcols-h' as string]: height + 'px' }}>
      {words.map((w, i) => (
        <div key={i} className={'wordcol vfh' + (hover === i ? ' on' : '')} onMouseEnter={() => onHover?.(i)} onMouseLeave={() => onHover?.(undefined)}>
          <span className="bichig" style={{ fontSize: size }}>{mnum(w.out)}</span>
        </div>
      ))}
    </div>
  );
}
