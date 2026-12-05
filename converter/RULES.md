# Script → modern Cyrillic rules (`converter/rules.ts`)

Pipeline: `scriptToCyrillic()` = lexicon lookup → else `scriptToGalig()` → `galigToModern()`.
Inverse: `cyrillicToScript()` = lexicon → else `modernToGalig()` → `galigToScript()`. Rule output is a draft ("ноорог").

**Source:** the team's rule screenshots are in the claude.ai project folder `rules-alphabet/` (31 images, `Screenshot 2026-12-05 at 17.36.54.png` … `17.40.38.png`, `slide-1-2048 1.webp`, `slide-2-2048.webp`). The build agent could **not** open them (no Projects access from the build machine), so the rules below come from standard classical → Khalkha orthography. The "Source" column is left for the team to fill with the matching screenshot; please check each rule against the images. Digits: the Mongolian numerals image (`55d4ed1f-image.jpg`).

| # | Rule (English) | Example | Source image |
|---|---|---|---|
| R1 | Vowel harmony: a word is back (a/o/u) or front; the first-syllable vowel picks the harmony vowel а / о / э / ө for later syllables and suffixes. | mongγul → монгол | _team to fill_ |
| R2 | č: before i (and the "broken" i) → ч; before a/e → ц. ǰ: before i → ж, before a/o/u/ü → з. | času → цас, čilaγu → чулуу, ǰun → зун, ǰil → жил | |
| R3 | s + i → ш (the i is then usually silent). | baγsi → багш, sin-e → шинэ | |
| R4 | Intervocalic γ/g drops and the vowels merge into a long vowel (aγa → аа, aγu/uγu → уу, oγu → оо, ege → ээ, iye → ээ). Written double vowels are long. | qaγan → хаан, aduγu → адуу, qičiyel → хичээл | |
| R4b | Labial attraction: e before ü in the next syllable → ө. | edür → өдөр, ebüge → өвөө | |
| R5 | i-breaking: a first-syllable i takes the vowel of the next syllable (with я after х/м/н/л or at word start). | qitad → хятад, imaγ-a → ямаа | |
| R6 | Verb endings: -qu/-kü → -х (with harmony vowel), converb -ǰu/-ǰü → -ж, past -γsan/-gsen → -сан/-сэн. | yabuqu → явах, ungsiǰu → уншиж | |
| R7 | A short final vowel after a consonant is not written; final i in a back word → ь. Numerals drop final -н (тав, арав). | qota → хот, qoni → хонь | |
| R7b | A final cluster ending in в/г gets an inserted harmony vowel. | arb → арав | |
| R8 | Unstressed short vowel of the 2nd syllable drops in an open syllable. | surudaγ → сурдаг, amaralta → амралт | |
| R9 | Non-first short vowels follow harmony (u → а in a-words, → о in o-words; ü → э). b → в except word-initially / after м. q,k → х; γ,g → г; ng → н (нг before g/vowel). | qabur → хавар, orun → орон | |
| R10 | Diphthongs: ai → ай, oi/ui (o-word) → ой, ei → ий. y + vowel → я/е/ё/ю (ё in o-words). | dalai → далай, delekei → дэлхий, soyul → соёл | |
| R11 | A lone -a/-e after the Mongolian vowel separator belongs to the stem. | toγ-a → тоо, qar-a → хар | |
| R12 | Genitive -yin/-un/-ün/-u → -ын (back) / -ийн (front, after г/ш/ч/ж/ь/и) / -ий after н (with fleeting vowel). | qota-yin → хотын, biden-ü → бидний | |
| R13 | Accusative -i/-yi → -ыг / -ийг; a 2-syllable stem's fleeting vowel before г/л drops. | bičig-i → бичгийг | |
| R14 | Dative-locative -du/-dü/-tu/-tü → -д. | surγaγuli-du → сургуульд | |
| R15 | Instrumental -iyar/-iyer/-bar/-ber → -аар/-ээр/-оор/-өөр; ablative -ača/-eče → -аас/-ээс/…; after a vowel → г + long vowel. | času-bar → цасаар, deγer-e-eče → дээрээс | |
| R16 | Reflexive -ban/-ben/-iyan/-iyen → -аа/-ээ/-оо/-өө; plural -ud/-üd → -ууд/-үүд; comitative -tai/-tei → -тай/-тэй. | usu-ban → усаа | |
| D | Digits ᠐᠑᠒᠓᠔᠕᠖᠗᠘᠙ (U+1810–1819) ↔ 0–9 both ways. | ᠒᠐᠒᠖ ↔ 2026 | 55d4ed1f-image.jpg |

## Accuracy (366 lexicon rows, rules only, no lexicon)
- Script → Cyrillic exact: **9.6 % before → 67.5 % after**.
- Cyrillic → script exact (compared as галиг): 15.8 % before → 22.7 % after (classical spelling is mostly lexical; the lexicon covers the demo).
- With lexicon first: 100 % of lexicon rows and the DEMO passage (`npx tsx --test converter/rules.test.ts`).

Known gaps (go to lexicon): words with fleeting -n (зуу, хүн), pronouns (энэ, тэр), irregular long vowels (ногоон, тойрон).
