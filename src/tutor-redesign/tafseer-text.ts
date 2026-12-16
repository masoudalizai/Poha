import references from "../../assets/lessons/tafseer-verses.json";

export const tafseerVerses: Readonly<Record<string, readonly string[]>> = references;

// Verified against the printed Grade 11 Tafsir glossary pages 7, 51, 55, 63, and 94.
const glossary: Record<string, readonly string[]> = {
  "g11-tafseer:26": ["خَلْق", "السَّمَاوَات", "اللَّيْل", "النَّهَار", "الْفُلْك", "وَبَثَّ", "دَابَّة", "تَصْرِيفِ الرِّيَاح", "السَّحَاب", "الْمُسَخَّر"],
  "g11-tafseer:64877": ["لَقَوِيٌّ عَزِيز"],
  "g11-tafseer:70409": ["كُتِبَ", "الصِّيَام", "أَيَّامًا مَعْدُودَات", "الْيُسْر", "الْعُسْر", "أُجِيبُ", "يَرْشُدُون"],
  "g11-tafseer:82893": ["بَوَّأْنَا"],
  "g11-tafseer:125867": ["عَبَسَ", "تَوَلَّى", "يَزَّكَّى", "يَذَّكَّر", "اسْتَغْنَى", "تَصَدَّى", "تَلَهَّى", "كَلَّا"],
};

export function restoreTafseerGlossary(body: string, lessonId: string) {
  const words = glossary[lessonId];
  if (!words) return body;
  return body.replace(/(^#{1,6}\s+معنای کلمات\s*\n)((?:\|[^\n]*\n?)+)/m, (original, heading: string, table: string) => {
    const blankTerms = /^\|[ \t]*\|(?=[ \t]*[^|\s])/gm;
    if ([...table.matchAll(blankTerms)].length !== words.length) return original;
    let index = 0;
    return heading + table.replace(blankTerms, () => `| ${words[index++]} |`);
  });
}
