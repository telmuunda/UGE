# Script → modern Cyrillic rules (`converter/rules.ts`)

Pipeline: `scriptToCyrillic()` = lexicon lookup → else `scriptToGalig()` → `galigToModern()`; `galigTextToModern()` takes whole Latin or Кирил галиг text.
Inverse: `cyrillicToScript()` = lexicon → else `modernToGalig()` → `galigToScript()`. Rule output is a draft ("ноорог").

**Source:** the team's textbook scans in the claude.ai project folder `rules-alphabet/` (lessons I–XXIII, pp. 1–32; pp. 25–32 are script-only reading texts). Their "Кирил галиг → Хөрвүүлэг" sentence pairs are the test set `converter/data/textbook-pairs.tsv`. `galigToModern()` also accepts the textbook's Cyrillic галиг directly (`сүн` → `сүү`), see `cyrGaligToLatin()` (letter table: slide-1).

Source image `HH.MM.SS` = `Screenshot 2026-12-05 at HH.MM.SS.png`.

| # | Rule (English) | Example | Source image |
|---|---|---|---|
| A | Alphabet and Кирил/Latin галиг letters (х эр/эм = q/k, г эр/эм = γ/g, о/у, ө/ү, ж/з = ǰ, ч/ц = č, в = w); hard (б г р с д) vs soft final consonants. | — | slide-1-2048 1.webp |
| R1 | Vowel harmony: back (a/o/u) or front; the first-syllable vowel picks а/о/э/ө for later syllables and suffixes. | mongγul → монгол | slide-2-2048.webp, 17.36.54 |
| R2 | č before i → ч, before a/e → ц; ǰ before i → ж, before a/o/u/ü → з (ǰ/č have one letter in script). | času → цас, ǰun → зун, ǰil → жил | 17.38.04, 17.38.40 |
| R3 | s + i → ш. | baγsi → багш | 17.38.27 |
| R4 | Vowel + Г + vowel = long vowel (aγa → аа, aγu → уу, oγu → оо, uγa → аа/оо, ege → ээ, iye → ээ); no merge right after й. | ulaγan → улаан, utuγ-a → утаа, qičiyel → хичээл | 17.36.54, 17.38.21 |
| R4b | Final -üge/-öge keeps г and loses the vowel. | üge → үг, bömbüge → бөмбөг | 17.36.54, 17.37.24 |
| R4c | Labial attraction: e before ü in the next syllable → ө. | edür → өдөр | 17.38.53 |
| R5 | i-breaking: first-syllable i takes the next syllable's vowel (я after х/м/н/л or word-initial); n/m + i before e → э. | qitad → хятад, imaγ-a → ямаа, nigen → нэгэн | 17.39.36 ("И эгшигтэй үгс") |
| R6 | Verb endings: -qu/-kü → -х; converb -ǰu/-ǰü → -ж; past participle -γsan/-gsen → -сан/-сэн. | yabuqu → явах, ungsiǰu → уншиж | 17.36.54, 17.38.46, 17.39.10 |
| R7 | Short final vowel after a consonant is dropped; final i in back words → ь, but kept after х/г (тамхи, анги). | qota → хот, qoni → хонь | slide-2, 17.38.27 |
| R7b | Final cluster ending in в/г gets a harmony vowel. | arb → арав | 17.39.04 |
| R8 | Unstressed 2nd-syllable short vowel drops in an open syllable. | surudaγ → сурдаг, tamaqi → тамхи | 17.37.48, 17.39.22 |
| R9 | Non-first short vowels follow harmony; b → в except word-initially or after м/н; q,k → х; γ,g → г; ng → н/нг. | qabur → хавар, ulaγanbaγatur → улаанбаатар | 17.37.24, 17.37.40, 17.38.34 |
| R10 | Diphthongs ai → ай, oi/ui → ой/уй, ei → ий; й + vowel → я/е/ё/ю. | ayaγ-a → аяг(а), qoyar → хоёр | 17.38.04 |
| R11 | Lone -a/-e after the vowel separator belongs to the stem; after н it stays as a harmony vowel. | toγ-a → тоо, orun-a → орно, emün-e → өмнө | slide-2, 17.36.54 |
| R12 | Genitive -yin/-un/-ün/-u: -ын / -ийн; н-stems: back -ы (зуны, таны), front fleeting vowel + -ий (бидний, үндэсний). | qota-yin → хотын | slide-2, 17.37.40, 17.38.53 |
| R13 | Accusative -i/-yi → -ыг/-ийг (г after a long vowel); 2-syllable fleeting vowel before г/л/р drops. | bičig-i → бичгийг | 17.38.53, 17.38.59 |
| R14 | Dative -dur/-tur/-du/-tu (often written apart): -т after г/в/р/с, vowel + д after д/т, else -д. | qota dur → хотод, nutuγ tu → нутагт | 17.37.56 |
| R15 | Instrumental -iyar/-bar → -аар/-ээр… (г + long vowel after a vowel); ablative -ača/-eče → -аас/-ээс… | času-bar → цасаар | 17.38.46, 17.39.10 |
| R16 | Reflexive -ban/-iyan → -аа/-ээ…; plural -ud/-üd → -ууд/-үүд; comitative -tai/-tei → -тай/-тэй/-той. | usu-ban → усаа | 17.38.53, 17.38.59, 17.38.21 |
| R17 | Fleeting final -н (их инхэлэг н): not written in the modern nominative, the vowel becomes long; comes back before suffixes. Applied to a list of stems. | сүн → сүү, сүн-ү → сүүний, naran → нар | 17.37.40 (Сануулга) |
| R18 | Past tense -ba/-be → harmony vowel + в (just в after a long vowel). | abuba → авав, ǰiγaba → заав, ögbe → өгөв | 17.37.24 |
| R19 | Perfect -luγ-a/-lüge, -l-a/-l-e → -лаа/-лээ/-лоо/-лөө. | abuluγ-a → авлаа, nemel-e → нэмлээ | 17.37.24, slide-2 |
| R20 | Pronouns/closed-class words by table (миний, манай, энэ, нь, бий, хүн, их, таны, үүний…). | minu → миний, man-u → манай | 17.39.10 |
| D | Digits ᠐᠑᠒᠓᠔᠕᠖᠗᠘᠙ (U+1810–1819) ↔ 0–9. | ᠒᠐᠒᠖ ↔ 2026 | numerals.jpg, 17.38.21 (numerals 1–10) |

## Accuracy (rules only, no lexicon)
- Lexicon (366 rows), script → Cyrillic: 9.6 % (letter table) → 67.5 % (draft rules) → 72.7 % (rules from the images) → **73.5 %** (+ lexical exceptions).
- Textbook sentences (46 pairs, 136 words): 60.3 % → 94.1 % → **97.1 %** of words, 14 → 42 sentences exact.
- Cyrillic → script (compared as галиг): 15.8 % → 22.7 % → **31.4 %**. `modernToGalig()` is now analysis-by-synthesis: it enumerates classical spellings (long vowels, restored syncopated vowels, non-first-syllable о→u, нг+V→ngγ, final -u after х/ж/ч, suffix splits) by cost and keeps the cheapest one that `galigToModern()` maps back to the input word.
- With lexicon first: 100 % of lexicon rows and the DEMO passage (`npx tsx --test converter/rules.test.ts`).

Lexical exceptions table (in `PRON`): жаргал, явган, аяга, үнэлэх, улирал, номло, аав, ээж, ах. Known gaps: lexical long vowels (ногоон, тойрон); in the Cyrillic → script direction, the forward mapping is many-to-one (бид ← bid/bide), so the cheapest candidate is often not the classical spelling.
