// Blok editörünün biçimli metni (yerel prototip, veritabanına yazılmaz): her karakterin kendi biçimi vardır
// (kalın, italik, üstü çizili, alt çizgi rengi). Görünüm aynı biçimli ardışık karakterleri tek parça olarak çizer.

export type Marks = {
  bold: boolean;
  italic: boolean;
  strike: boolean;
  /** Alt çizgi rengi; null = alt çizgi yok. */
  underline: string | null;
};

export type ToggleMark = 'bold' | 'italic' | 'strike';

export const PLAIN: Marks = { bold: false, italic: false, strike: false, underline: null };

export type RichText = { text: string; marks: Marks[] };

export const EMPTY_TEXT: RichText = { text: '', marks: [] };

export function plainText(text: string): RichText {
  return { text, marks: Array.from({ length: text.length }, () => PLAIN) };
}

export function sameMarks(a: Marks, b: Marks): boolean {
  return a.bold === b.bold && a.italic === b.italic && a.strike === b.strike && a.underline === b.underline;
}

/** İmlecin solundaki karakterin biçimi (yazılan harf onu sürdürür); başta sağdaki, boşsa düz. */
export function marksAt(value: RichText, index: number): Marks {
  return value.marks[index - 1] ?? value.marks[index] ?? PLAIN;
}

/**
 * Metin alanından gelen yeni düz metni biçimlerle eşler: değişmeyen baş ve son korunur, araya yazılanlar `typing`
 * biçimini alır, silinenlerin biçimi düşer.
 */
export function applyTextChange(prev: RichText, next: string, typing: Marks | null): RichText {
  const before = prev.text;
  let start = 0;
  while (start < before.length && start < next.length && before[start] === next[start]) start++;
  let end = 0;
  while (
    end < before.length - start &&
    end < next.length - start &&
    before[before.length - 1 - end] === next[next.length - 1 - end]
  ) {
    end++;
  }
  const inserted = next.length - start - end;
  const style = typing ?? marksAt(prev, start);
  return {
    text: next,
    marks: [
      ...prev.marks.slice(0, start),
      ...Array.from({ length: inserted }, () => style),
      ...prev.marks.slice(before.length - end),
    ],
  };
}

function updateRange(value: RichText, start: number, end: number, change: (marks: Marks) => Marks): RichText {
  return { text: value.text, marks: value.marks.map((marks, index) => (index >= start && index < end ? change(marks) : marks)) };
}

/** Seçimin tamamında açıksa kapatır, değilse açar. */
export function toggleMark(value: RichText, start: number, end: number, mark: ToggleMark): RichText {
  const allOn = value.marks.slice(start, end).every((marks) => marks[mark]);
  return updateRange(value, start, end, (marks) => ({ ...marks, [mark]: !allOn }));
}

/** Seçimin tamamı zaten bu renkle çiziliyse alt çizgiyi kaldırır, değilse bu renge boyar. */
export function setUnderline(value: RichText, start: number, end: number, color: string): RichText {
  const same = value.marks.slice(start, end).every((marks) => marks.underline === color);
  return updateRange(value, start, end, (marks) => ({ ...marks, underline: same ? null : color }));
}

/** Seçimde ortak olan biçim (araç çubuğundaki düğmelerin açık/kapalı görünmesi için). */
export function commonMarks(value: RichText, start: number, end: number): Marks {
  if (start === end) return marksAt(value, start);
  const slice = value.marks.slice(start, end);
  const first = slice[0] ?? PLAIN;
  return {
    bold: slice.every((marks) => marks.bold),
    italic: slice.every((marks) => marks.italic),
    strike: slice.every((marks) => marks.strike),
    underline: slice.every((marks) => marks.underline === first.underline) ? first.underline : null,
  };
}

/** Aynı biçimli ardışık karakterler tek parça. */
export function runs(value: RichText): { text: string; marks: Marks }[] {
  const result: { text: string; marks: Marks }[] = [];
  for (let index = 0; index < value.text.length; index++) {
    const marks = value.marks[index] ?? PLAIN;
    const last = result[result.length - 1];
    if (last && sameMarks(last.marks, marks)) last.text += value.text[index];
    else result.push({ text: value.text[index], marks });
  }
  return result;
}
