// User-typed script is used exactly as typed. Only the Ali Gali letters U+1888/U+1889, once misused for
// front k/g, are read as QA/GA (U+182C/U+182D); the font draws the feminine shape from context.
export const normTrad = (t) => t.normalize('NFC').trim().replace(/ᢈ/g, 'ᠬ').replace(/ᢉ/g, 'ᠭ');
