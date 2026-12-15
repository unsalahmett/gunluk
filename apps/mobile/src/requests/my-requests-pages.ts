// 34 · GNL-2.R2: sayfalama filtre ve aramayla birlikte doğru çalışır; aynı talep iki kez gelmez.
//
// İmleç (created_at, id) sayfa sınırında tekrarı zaten önler ve created_at değişmez. Yine de liste yenilenirken
// ya da araya yeni bir talep girerken aynı talep iki sayfada görünmesin diye sayfa eklenirken listede zaten
// olan talepler atlanır.

/** Önceki listeye sonraki sayfayı ekler; listede zaten olan id'ler eklenmez, sıra korunur. */
export function appendPage<T extends { id: string }>(previous: T[], next: T[]): T[] {
  const seen = new Set(previous.map((item) => item.id));
  const added = next.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
  return added.length === 0 ? previous : [...previous, ...added];
}
