// Normalise script typed on a Chinese-standard (GB) keyboard to the Mongolia-standard encoding the app,
// converter and recogniser use. Same letters, different code points: in front-vowel words ᠬ/ᠭ -> ᢈ/ᢉ, ᠬᠢ -> ᢈᠢ;
// diphthong ᠶ (vowel + ᠶ + consonant/end) -> ᠢ; a suffix typed after a plain space -> NNBSP (+FVS1 on ᠤ/ᠦ).
const V = 'ᠠᠡᠢᠣᠤᠥᠦᠧ';
const SUF = new Set(['ᠤ', 'ᠦ', 'ᠤᠨ', 'ᠦᠨ', 'ᠶᠢᠨ', 'ᠢ', 'ᠶᠢ', 'ᠳᠤ', 'ᠳᠦ', 'ᠲᠤ', 'ᠲᠦ', 'ᠢᠶᠠᠷ', 'ᠢᠶᠡᠷ', 'ᠪᠠᠷ', 'ᠪᠡᠷ', 'ᠠᠴᠠ', 'ᠡᠴᠡ', 'ᠪᠠᠨ', 'ᠪᠡᠨ', 'ᠲᠠᠢ', 'ᠲᠡᠢ']);
export function normTrad(t) {
  t = t.normalize('NFC').trim().replace(/\s+/g, ' ');
  t = t.replace(/ ([^ ]+)/g, (m, w) => (SUF.has(w.replace(/[᠋-᠍]/g, '')) ? ' ' + w : m));
  t = t.replace(/ ([ᠤᠦᠳᠶ])(?!᠋)/g, ' $1᠋');
  return t.split(' ').map((word) => word.split(' ').map((part, i) => {
    let w = part;
    const stem = word.split(' ')[0];
    if (i === 0 && !/[ᠠᠣᠤ]/.test(stem) && /[ᠡᠥᠦ]/.test(stem)) w = w.replace(/ᠬ/g, 'ᢈ').replace(/ᠭ/g, 'ᢉ');
    if (i === 0) w = w.replace(/ᠬᠢ/g, 'ᢈᠢ');
    w = w.replace(new RegExp(`([${V}])ᠶᠢ?(?=[^${V}᠋-᠍]|$)`, 'g'), '$1ᠢ');
    return w;
  }).join(' ')).join(' ');
}
