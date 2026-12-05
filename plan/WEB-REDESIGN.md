# ҮГЭ web redesign (website = main product)

## Concept: "the page under the camera"
The whole site behaves like a sheet seen through a viewfinder. Saffron corners are the only accent and they are the interaction language: they frame the one thing that matters (hero word, stat, selected word, focused control). Section titles carry a **margin column**: the section word written vertically in traditional script with its галиг, like a manuscript margin. No icons-in-circles, no card grids for decoration.

## Routes (hash router, works under /UGE/ and in Capacitor)
| Route | Page |
|---|---|
| `#/` | Landing (desktop-first). Native Android build skips it → `#/app/learn` |
| `#/app/scan` | Унших / Шалгах workspace (`?mode=check`) |
| `#/app/convert` | Хөрвүүлэгч (Кирилл ↔ бичиг, photo→script) |
| `#/app/learn` | Хичээл: path + streak + 21-day + leaderboard + inline name/class card |
| `#/app/lesson/:id` | Lesson player (full screen, keys 1–4 / Enter / Esc) |
| `#/app/leaders`, `#/app/profile` | Жагсаалт, Би (theme, name) |
Old routes (`home`, `path`, `scan`, `convert`, `lesson/x`…) redirect.

## Landing layout
1. Top bar: lockup · Хичээл · Хөрвүүлэгч · theme toggle · "Апп нээх".
2. Hero, full-bleed pine: left = slogan "Бич. Уншуул. Сур." (Montserrat 800, huge), value line, CTA "Туршаад үз" (→ scan, saffron-cornered pill on pine = only place corners sit on a button), ghost "Хичээл эхлэх". Right = signature animation: paper card, handwritten-feel vertical word (ᠮᠣᠩᠭᠣᠯ ᠪᠢᠴᠢᠭ, slight tilt), corners close in, Cyrillic "монгол бичиг" types in. Loops every 6 s; static final state under reduced motion.
3. Problem: one framed ember number 12,964 / 83,374 + words, dual-script law line, source bottom.
4. How it works: 3 framed steps (real sequence → numbered 1–3).
5. Try it: inline mini-demo (drop or "Жишээ хуудас") using the same recognizer, word boxes + Cyrillic; mock badge.
6. Converter teaser: input → live vertical columns, one per word, галиг under each, "ноорог".
7. Lessons preview: path snippet + 21-day grid + streak.
8. For whom: сурагч / багш / төрийн албан хаагч (чи vs та voice).
9. Team, footer (slogan, GitHub, source).

## App shell
Left rail (240 px, ≥960 px): lockup, Унших, Хөрвүүлэх, Хичээл, Жагсаалт, Би; bottom: theme toggle + "Нүүр хуудас". Phones: bottom bar. Active item = corners around it (not a filled pill).

## Scan workspace
Empty: big drop zone (whole stage) framed by corners, buttons Зураг сонгох / Камер / Жишээ хуудас, keyboard: `O` open file, `J` sample. Drag over → corners snap inward.
Running: page image with a column-by-column progress line sweeping across (right→left as columns are read, left→right in Mongolian order) + step text.
Result: left page with word boxes; right Cyrillic transcript. Hover/select syncs both; selected word gets four corners on the image; detail card (vertical script, галиг, Cyrillic, top-3, "Уншигдах байдал … (тооцоо)"). ←/→ move selection.
Шалгах: choose passage, diff, ONE fix.

## Converter
Two panes side by side, live, direction swap button, script pane vertical columns, галиг toggle, copy both, "ноорог" chip, photo (tesseract mon) → script.

## Corner rules
- One persistent frame per view (hero word / stat / stage / selected word).
- Hover/focus: small corners appear on interactive cards and nav items (CSS only, `.vfh`).
- Reduced motion: corners appear without travel.

## Keep / cut
Keep: recognizer API, store, lesson exercise components, converter, ScanStage logic (rewritten as workspace), tesseract. Cut: Home dashboard (merged into Learn), long-press demo toggle (kept hidden), separate "Нэг үг" tab from the main nav (still in lessons).

## Honesty
RECOGNIZER_KIND='mock' → badge "Үзүүлэн горим — жинхэнэ загвар удахгүй" on every result + landing demo copy says "ингэж харагдана", no accuracy numbers.
