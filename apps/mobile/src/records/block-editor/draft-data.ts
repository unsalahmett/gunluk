// R · T-06 (revizyon R-07): yeni kayıt taslağının telefonda saklanan biçimi. Yazı blokları kayıttaki biçimle aynıdır
// (blocks-json); görsel bloğu `images` dizisindeki sırayı (1'den) taşır, dizide görselin telefondaki dosyası durur.
// React Native'e bağlı değil: birim testi node --test ile çalışır (draft-data.test.ts). node uzantısız içe aktarmayı
// çözmediği için blocks-json'ın iki işlevi parametreyle gelir; buradan yalnız tipler alınır.
import type { EditorBlock, StoredBlock } from './blocks-json';
import type { RecordKind } from '../record-types';
import type { RichText } from './rich-text';

export type DraftImage = { uri: string; width: number; height: number };
export type DraftBlock = { type: 'text'; value: RichText } | ({ type: 'image' } & DraftImage);

/** Editördeki hâl: çıkarken bundan taslak yazılır, "Devam et"te editör bununla açılır. */
export type Draft = {
  kind: RecordKind | null;
  title: string;
  gain: string;
  blocks: DraftBlock[];
  /** Taslağın bırakıldığı an (ISO). */
  savedAt: string;
};

type StoredDraft = Omit<Draft, 'blocks'> & { blocks: StoredBlock[]; images: DraftImage[] };

const EMPTY: RichText = { text: '', marks: [] };

export function serializeDraft(draft: Draft, toStoredBlocks: (blocks: readonly EditorBlock[]) => StoredBlock[]): string {
  const images: DraftImage[] = [];
  const blocks = draft.blocks.map((block): EditorBlock => {
    if (block.type === 'text') return block;
    images.push({ uri: block.uri, width: block.width, height: block.height });
    return { type: 'image', position: images.length };
  });
  const stored: StoredDraft = { ...draft, blocks: toStoredBlocks(blocks), images };
  return JSON.stringify(stored);
}

function isImage(value: unknown): value is DraftImage {
  if (typeof value !== 'object' || value === null) return false;
  const { uri, width, height } = value as Record<string, unknown>;
  return typeof uri === 'string' && typeof width === 'number' && typeof height === 'number';
}

type ParseTools = {
  fromStoredBlocks: (stored: unknown, imageCount: number) => EditorBlock[] | null;
  kinds: readonly RecordKind[];
  imageExists: (uri: string) => boolean;
};

/**
 * Saklanan taslağı çözer; bozuk veri null döner. `imageExists`: dosyası telefondan silinmiş görsel taslaktan düşer.
 * Boş yazı blokları saklanmadığı için görsellerin arasına ve sonuna yeniden konur: oraya yine yazılabilir.
 */
export function parseDraft(raw: string, { fromStoredBlocks, kinds, imageExists }: ParseTools): Draft | null {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof value !== 'object' || value === null) return null;
  const { kind, title, gain, savedAt, blocks: storedBlocks, images } = value as Record<string, unknown>;
  if (typeof title !== 'string' || typeof gain !== 'string' || typeof savedAt !== 'string') return null;
  if (Number.isNaN(Date.parse(savedAt)) || !Array.isArray(images) || !images.every(isImage)) return null;
  const stored = fromStoredBlocks(storedBlocks, images.length);
  if (stored === null) return null;

  const blocks: DraftBlock[] = [];
  for (const block of stored) {
    if (block.type === 'text') {
      blocks.push(block);
      continue;
    }
    const image = images[block.position - 1];
    if (!imageExists(image.uri)) continue;
    if (blocks.at(-1)?.type !== 'text') blocks.push({ type: 'text', value: EMPTY });
    blocks.push({ type: 'image', uri: image.uri, width: image.width, height: image.height });
  }
  if (blocks.at(-1)?.type !== 'text') blocks.push({ type: 'text', value: EMPTY });
  return { kind: kinds.find((known) => known === kind) ?? null, title, gain, blocks, savedAt };
}

/** Taslakta yazı ya da görsel var mı? Boş editörden çıkınca taslak bırakılmaz. */
export function draftHasContent(draft: Pick<Draft, 'title' | 'gain' | 'blocks'>): boolean {
  return (
    draft.title.trim() !== '' ||
    draft.gain.trim() !== '' ||
    draft.blocks.some((block) => block.type === 'image' || block.value.text.trim() !== '')
  );
}

/** Kartta gösterilecek ilk satır: başlık, yoksa ilk yazının ilk satırı, o da yoksa kazanım. Yalnız görsel varsa null. */
export function draftFirstLine(draft: Pick<Draft, 'title' | 'gain' | 'blocks'>): string | null {
  const texts = draft.blocks.flatMap((block) => (block.type === 'text' ? [block.value.text] : []));
  for (const text of [draft.title, ...texts, draft.gain]) {
    const line = text.trim().split('\n')[0].trim();
    if (line) return line;
  }
  return null;
}

/** Taslağın ne zaman bırakıldığı: "Az önce bıraktın", "Dün bıraktın"... */
export function draftLeftLabel(savedAt: string, now: number): string {
  const minutes = Math.max(0, Math.floor((now - Date.parse(savedAt)) / 60000));
  if (minutes < 1) return 'Az önce bıraktın';
  if (minutes < 60) return `${minutes} dk önce bıraktın`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} sa önce bıraktın`;
  const days = Math.floor(hours / 24);
  return days === 1 ? 'Dün bıraktın' : `${days} gün önce bıraktın`;
}
