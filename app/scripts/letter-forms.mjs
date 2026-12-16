// Positional letter forms checked against the official chart "МОНГОЛ БИЧГИЙН ЦАГААН ТОЛГОЙ"
// (эхэн / дунд / адаг), rendered with Noto Sans Mongolian. Front (эм) х/г use QA/GA + FVS2 (feminine
// initial/medial) and GA's default final (feminine), never the Ali Gali letters U+1888/U+1889. ZWJ forces the position; FVS picks the
// chart's variant where the font default differs. null = the letter has no such form in native words.
const Z = '‍', F1 = '᠋', F2 = '᠌', F3 = '᠍';
const ini = (x, f = '') => x + f + Z, med = (x, f = '') => Z + x + f + Z, fin = (x, f = '') => Z + x + f;
const std = (x) => ({ init: ini(x), med: [med(x)], fin: fin(x) });
export const FORMS = [
  { c: 'а', g: 'a', ...std('ᠠ') },
  { c: 'э', g: 'e', ...std('ᠡ') },
  { c: 'и', g: 'i', ...std('ᠢ') },
  { c: 'о', g: 'o', ...std('ᠣ'), note: 'О, У хоёр ижил бичигдэнэ.' },
  { c: 'у', g: 'u', ...std('ᠤ'), note: 'О, У хоёр ижил бичигдэнэ.' },
  { c: 'ө', g: 'ö', ...std('ᠥ'), note: 'Ө, Ү хоёр ижил. Эхэнд нэмэлт шүдтэй, дунд, адагт О, У-тай адил.' },
  { c: 'ү', g: 'ü', ...std('ᠦ'), note: 'Ө, Ү хоёр ижил. Эхэнд нэмэлт шүдтэй, дунд, адагт О, У-тай адил.' },
  { c: 'н', g: 'n', init: ini('ᠨ'), med: [med('ᠨ', F1), med('ᠨ')], fin: fin('ᠨ'), note: 'Үгийн дунд «н» эгшгийн өмнө цэгтэй (хонь), гийгүүлэгчийн өмнө цэггүй (үндэс).', pair: [['ᠬᠣᠨᠢ', 'хонь'], ['ᠦᠨᠳᠦᠰᠦ', 'үндэс']] },
  { c: 'л', g: 'l', ...std('ᠯ') },
  { c: 'м', g: 'm', ...std('ᠮ') },
  { c: 'х', g: 'q', label: 'х (эр)', init: ini('ᠬ'), med: [med('ᠬ', F3)], fin: fin('ᠬ'), note: 'Эр үгийн «х» хоёр шүдтэй. Цэг тавихгүй: цэг нь эр «г»-д л байдаг.' },
  { c: 'х', g: 'k', label: 'х (эм)', init: ini('ᠬ', F2), med: [med('ᠬ', F2)], fin: null, note: 'Эм үгийн «х», «г» хоёр ижил дэгээ хэлбэртэй. «Х» үгийн адагт гардаггүй.' },
  { c: 'г', g: 'γ', label: 'г (эр)', init: ini('ᠭ'), med: [med('ᠭ', F1), med('ᠭ', F3)], fin: fin('ᠭ', F1), note: 'Эр үгийн «г» эгшгийн өмнө хоёр цэгтэй (агаар). Гийгүүлэгчийн өмнө ба адагт цэггүй (багш).', pair: [['ᠠᠭᠠᠷ', 'агаар'], ['ᠪᠠᠭᠰᠢ', 'багш']] },
  { c: 'г', g: 'g', label: 'г (эм)', init: ini('ᠭ', F2), med: [med('ᠭ', F2)], fin: fin('ᠭ'), note: 'Эм үгийн «г» эм «х»-тэй ижил, цэггүй. Адагт урт сүүлтэй.' },
  { c: 'б', g: 'b', ...std('ᠪ') },
  { c: 'нг', g: 'ng', init: null, med: [med('ᠩ')], fin: fin('ᠩ'), note: '«Нг» үгийн эхэнд гардаггүй.' },
  { c: 'т', g: 't', init: ini('ᠲ'), med: [med('ᠲ')], fin: null, note: '«Т» үгийн адагт гардаггүй. Эхэнд «д»-тэй адил.' },
  { c: 'д', g: 'd', init: ini('ᠳ'), med: [med('ᠳ'), med('ᠳ', F1)], fin: fin('ᠳ'), note: '«Д» дунд хоёр хэлбэртэй: эгшгийн өмнө ба гийгүүлэгчийн өмнө.' },
  { c: 'р', g: 'r', ...std('ᠷ') },
  { c: 'ж', g: 'ǰ', label: 'ж/з', init: ini('ᠵ'), med: [med('ᠵ')], fin: null, note: '«Ж», «З» нэг үсгээр бичигдэнэ.' },
  { c: 'й', g: 'y', ...std('ᠶ') },
  { c: 'с', g: 's', ...std('ᠰ') },
  { c: 'ш', g: 'š', init: ini('ᠱ'), med: [med('ᠱ')], fin: null },
  { c: 'ч', g: 'č', label: 'ч/ц', init: ini('ᠴ'), med: [med('ᠴ')], fin: null, note: '«Ч», «Ц» нэг үсгээр бичигдэнэ.' },
  { c: 'в', g: 'w', ...std('ᠸ') },
];
export const formOf = (c, g) => FORMS.find((f) => f.c === c && (!g || f.g === g)) ?? FORMS.find((f) => f.c === c);
/** the card shown for a single letter: its initial form (medial if it never starts a word) */
export const card = (c, g) => { const f = formOf(c, g); return f ? f.init ?? f.med[0] : null; };
const FRONT_K = { ᢈ: 'k', ᢉ: 'g' };
/** display glyph for letter x at index i of word w (back/front aware for х/г) */
export function glyphAt(x, i, w) {
  const n = [...w].length; const pos = i === 0 ? 'init' : i === n - 1 ? 'fin' : 'med';
  const back = /[ᠠᠣᠤ]/.test(w);
  let f;
  if (x === 'ᠬ' || x === 'ᢈ') f = FORMS.find((e) => e.g === (back && x === 'ᠬ' ? 'q' : 'k'));
  else if (x === 'ᠭ' || x === 'ᢉ') f = FORMS.find((e) => e.g === (back && x === 'ᠭ' ? 'γ' : 'g'));
  else f = FORMS.find((e) => e.init?.[0] === x || e.med[0][1] === x);
  if (!f) return pos === 'init' ? ini(x) : pos === 'fin' ? fin(x) : med(x);
  if (x === 'ᠨ' && pos === 'med') { const nx = [...w][i + 1]; return /[ᠠ-ᠧ]/.test(nx) ? f.med[0] : f.med[1]; }
  if (f.g === 'γ' && pos === 'med') { const nx = [...w][i + 1]; return /[ᠠ-ᠧ]/.test(nx) ? f.med[0] : f.med[1]; }
  if (x === 'ᠳ' && pos === 'med') { const nx = [...w][i + 1]; return /[ᠠ-ᠧ]/.test(nx) ? f.med[0] : f.med[1]; }
  return (pos === 'init' ? f.init : pos === 'fin' ? f.fin : f.med[0]) ?? f.med[0];
}
void FRONT_K;
