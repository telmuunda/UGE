import type { ConvWord } from '../../../converter/index';
import { scriptToGalig } from '../../../converter/index';

/** Vertical traditional script. `galig` on: one column per word with галиг + Cyrillic under it; off: continuous columns (left → right). */
export default function ScriptView({ text, words, galig, height = 300, size = 40, hover, onHover }: {
  text: string; words: ConvWord[]; galig: boolean; height?: number; size?: number; hover?: number; onHover?: (i?: number) => void;
}) {
  if (!galig) return <div className="scriptflow" lang="mn-Mong" style={{ height, fontSize: size }}>{text}</div>;
  return (
    <div className="wordcols" lang="mn-Mong" translate="no">
      {words.map((w, i) => (
        <div key={i} className={'wordcol vfh' + (hover === i ? ' on' : '')} onMouseEnter={() => onHover?.(i)} onMouseLeave={() => onHover?.(undefined)}>
          <span className="bichig" style={{ fontSize: size }}>{w.out}</span>
          <span className="g">{scriptToGalig(w.out)}</span>
          <span className="c" lang="mn">{w.src}</span>
        </div>
      ))}
    </div>
  );
}
