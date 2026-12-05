import type { ConvWord } from '../../../converter/index';

/** Vertical traditional script, with one column per word. */
export default function ScriptView({ words, size = 40, hover, onHover }: {
  words: ConvWord[]; size?: number; hover?: number; onHover?: (i?: number) => void;
}) {
  return (
    <div className="wordcols" lang="mn-Mong" translate="no">
      {words.map((w, i) => (
        <div key={i} className={'wordcol vfh' + (hover === i ? ' on' : '')} onMouseEnter={() => onHover?.(i)} onMouseLeave={() => onHover?.(undefined)}>
          <span className="bichig" style={{ fontSize: size }}>{w.out}</span>
        </div>
      ))}
    </div>
  );
}
