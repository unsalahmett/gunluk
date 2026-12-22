// 10 · GNL-1.1-T2 (PO kararı, 21 Aralık 17:41): kaydın blokları gunluk.entries.blocks (jsonb) sütununda saklanır:
// yazı parçaları, biçim bilgisi ve görselin metin içindeki yeri. body (düz metin) bloklardan üretilir; arama, panel,
// kart ve istatistik body'yi kullanır. Görsel blokları dosya yolunu değil entry_images.position sırasını (1'den) taşır.
// React Native'e ve Supabase'e bağlı değil: birim testi node --test ile çalışır (blocks-json.test.ts).
// Çalışma anında rich-text'e bağlanmaz (node --test uzantısız içe aktarmayı çözmez); yalnız tipler.
import type { Marks, RichText } from './rich-text';

const PLAIN: Marks = { bold: false, italic: false, strike: false, underline: null };

function sameMarks(a: Marks, b: Marks): boolean {
  return a.bold === b.bold && a.italic === b.italic && a.strike === b.strike && a.underline === b.underline;
}

export type StoredMark = { start: number; end: number; bold?: true; italic?: true; strike?: true; underline?: string };
export type StoredBlock = { type: 'text'; text: string; marks?: StoredMark[] } | { type: 'image'; position: number };

/** Editör bloğunun saklanabilir hâli: görselin yüklenmiş sırası (1'den) bilinir. */
export type EditorBlock = { type: 'text'; value: RichText } | { type: 'image'; position: number };

function storedMarksOf(value: RichText): StoredMark[] {
  const result: StoredMark[] = [];
  let start = 0;
  for (let index = 1; index <= value.text.length; index++) {
    const current = value.marks[index] ?? PLAIN;
    const first = value.marks[start] ?? PLAIN;
    if (index < value.text.length && sameMarks(current, first)) continue;
    if (!sameMarks(first, PLAIN)) {
      const mark: StoredMark = { start, end: index };
      if (first.bold) mark.bold = true;
      if (first.italic) mark.italic = true;
      if (first.strike) mark.strike = true;
      if (first.underline) mark.underline = first.underline;
      result.push(mark);
    }
    start = index;
  }
  return result;
}

/** Boş yazı blokları atılır; biçimsiz yazı parçasında `marks` yazılmaz. */
export function toStoredBlocks(blocks: readonly EditorBlock[]): StoredBlock[] {
  const result: StoredBlock[] = [];
  for (const block of blocks) {
    if (block.type === 'image') {
      result.push({ type: 'image', position: block.position });
    } else if (block.value.text !== '') {
      const marks = storedMarksOf(block.value);
      result.push(marks.length > 0 ? { type: 'text', text: block.value.text, marks } : { type: 'text', text: block.value.text });
    }
  }
  return result;
}

/**
 * Saklanan bloklar → editör blokları. Biçimi bozuk ya da tanınmayan veri null döner: ekran body ve görsellerle eski
 * biçimde açılır, kayıt kaybolmaz. `imageCount`: kayda bağlı görsel sayısı; ondan büyük bir sıra tanımsız sayılır.
 */
export function fromStoredBlocks(stored: unknown, imageCount: number): EditorBlock[] | null {
  if (!Array.isArray(stored)) return null;
  const result: EditorBlock[] = [];
  for (const item of stored as unknown[]) {
    if (typeof item !== 'object' || item === null) return null;
    const block = item as Record<string, unknown>;
    if (block.type === 'image') {
      const position = block.position;
      if (typeof position !== 'number' || !Number.isInteger(position) || position < 1 || position > imageCount) return null;
      result.push({ type: 'image', position });
    } else if (block.type === 'text') {
      const text = block.text;
      if (typeof text !== 'string') return null;
      const marks: Marks[] = Array.from({ length: text.length }, () => PLAIN);
      const stored = block.marks;
      if (stored !== undefined) {
        if (!Array.isArray(stored)) return null;
        for (const raw of stored as unknown[]) {
          if (typeof raw !== 'object' || raw === null) return null;
          const mark = raw as Record<string, unknown>;
          const { start, end } = mark;
          if (typeof start !== 'number' || typeof end !== 'number' || !Number.isInteger(start) || !Number.isInteger(end)) return null;
          if (start < 0 || end > text.length || start >= end) return null;
          const underline = typeof mark.underline === 'string' ? mark.underline : null;
          for (let at = start; at < end; at++) {
            marks[at] = { bold: mark.bold === true, italic: mark.italic === true, strike: mark.strike === true, underline };
          }
        }
      }
      result.push({ type: 'text', value: { text, marks } });
    } else {
      return null;
    }
  }
  return result;
}

/** Kaydın düz metni (body): yazı blokları kırpılır, boşlar atılır, aralarına boş satır konur. */
export function bodyOfBlocks(blocks: readonly EditorBlock[]): string {
  return blocks
    .flatMap((block) => (block.type === 'text' ? [block.value.text.trim()] : []))
    .filter(Boolean)
    .join('\n\n');
}
