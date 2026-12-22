// 42 · GNL-1.14-T3: kayıt etiketleri. Etiketler ayrı sorguyla değil, kayıt sorgularına PostgREST gömmesiyle gelir
// (kart başına sorgu yok). Satırdaki gömülü alan `entry_tags(tags(name))`; sıra kolonu olmadığı için gösterimde
// ada göre (tr) sıralanır.

/** Kayıt sorgularının select'ine eklenen gömme. */
export const ENTRY_TAGS_SELECT = 'entry_tags(tags(name))';

/** Satırdaki gömülü etiket alanı. RLS yüzünden `tags` null gelebilir (etiketin adı okunamıyorsa). */
export type EntryTagsEmbed = { tags: { name: string } | null }[] | null | undefined;

/** Etiket adlarını ada göre (tr) sıralar; verilen diziyi değiştirmez. */
export function sortTagNames(names: readonly string[]): string[] {
  return [...names].sort((a, b) => a.localeCompare(b, 'tr'));
}

/** Gömülü alanı ada göre (tr) sıralı etiket adlarına çevirir; okunamayan etiket atlanır. */
export function tagNames(embed: EntryTagsEmbed): string[] {
  if (!embed) return [];
  const names: string[] = [];
  for (const item of embed) {
    const name = item.tags?.name;
    if (name) names.push(name);
  }
  return sortTagNames(names);
}
