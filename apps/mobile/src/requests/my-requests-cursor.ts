// Talepler listesinin imleç tabanlı sayfalaması (09 · GNL-2.6-T1; 34 · GNL-2.R2).
// Sıralama: created_at ↓, id ↓ (kartta görünen tarih "açılma zamanı"; 34: en yeniden eskiye).
// İmleç, bir sayfanın son talebinin bu iki değeridir; sonraki sayfa bu talepten "daha eski" olanlardır.
// id, aynı anda açılan iki talebin sırasını sabitler; sayfa sınırında talep atlanmaz ya da tekrar etmez.
// created_at değişmez: kişi sayfalar arasında gezinirken bir talep güncellense de yeri değişmez, sonraki
// sayfada yeniden gelmez (34: aynı talep iki kez gelmez). Önceden updated_at'e göreydi.

export type CursorValues = {
  /** PostgREST'in döndürdüğü created_at (timestamptz) metni, olduğu gibi. */
  createdAt: string;
  id: string;
};

const SEPARATOR = '|';

/** Sayfanın son talebinden ekrana verilecek opak imleci üretir. */
export function createCursor(values: CursorValues): string {
  return [values.createdAt, values.id].join(SEPARATOR);
}

/** Ekrandan gelen imleci çözer. Biçim bozuksa hata fırlatır; sessizce ilk sayfaya dönülmez. */
export function parseCursor(cursor: string): CursorValues {
  const parts = cursor.split(SEPARATOR);
  const [createdAt, id] = parts;
  if (parts.length !== 2 || !createdAt || !id || Number.isNaN(Date.parse(createdAt))) {
    throw new Error('Talepler imleci geçersiz.');
  }
  return { createdAt, id };
}

/** PostgREST değerini tırnaklar; zaman damgasındaki ":", "+" ve "." filtre sözdizimini bozmasın. */
function quote(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

/**
 * İmleçten sonraki (daha eski) talepler için supabase-js `.or()` filtresi:
 *   created_at < C  VEYA  (created_at = C VE id < I)
 */
export function cursorFilter(cursor: string): string {
  const { createdAt, id } = parseCursor(cursor);
  const c = quote(createdAt);
  return [`created_at.lt.${c}`, `and(created_at.eq.${c},id.lt.${quote(id)})`].join(',');
}
