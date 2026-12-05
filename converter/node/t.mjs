import { convert, analyze } from '@gege-mn/gege-converter';
for (const w of ['Монгол бичиг','хотод','сургууль','сурагч','багш','ном','уншина','хэл','улс','эх орон','бид','сургуульд','номыг']) {
  const s = convert(w); console.log(w, s, [...s].map(c=>c.codePointAt(0).toString(16)).join(' '));
}
