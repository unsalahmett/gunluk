// 05 · GNL-9.2-T2 · Öne çıkarma: gunluk.featured_entries okuma ve yazma (divizyon-veri #265).
// Yetki ve sınır veritabanında: yalnız sahibi, yalnız kendi yayında kaydını; sprint başına en çok 5 (23514).
// user_id istemciden gönderilmez; veritabanı auth.uid() ile doldurur.

import { supabase } from '../lib/supabase';
import { featureOutcomeOf, type FeatureOutcome, type FeaturedRow } from './featured';

type Row = {
  entry_id: string;
  entry: { entry_date: string | null; sprint_id: number | null; removed_at: string | null } | null;
};

/**
 * Oturumdaki kişinin öne çıkardığı kayıtlar (RLS yalnız kendi satırlarını döndürür), kaydın günüyle.
 * Tablo veritabanına henüz uygulanmamışsa boş liste döner ve `available` false olur.
 */
export async function fetchFeatured(): Promise<{ rows: FeaturedRow[]; available: boolean }> {
  const { data, error } = await supabase
    .schema('gunluk')
    .from('featured_entries')
    .select('entry_id, entry:entries(entry_date, sprint_id, removed_at)')
    .overrideTypes<Row[], { merge: false }>();
  if (error) {
    if (featureOutcomeOf(error) === 'unavailable') return { rows: [], available: false };
    throw error;
  }
  return {
    rows: data.map((row) => ({
      entryId: row.entry_id,
      entryDate: row.entry?.entry_date ?? null,
      sprintId: row.entry?.sprint_id ?? null,
      removed: row.entry?.removed_at != null,
    })),
    available: true,
  };
}

/** Öne çıkarır (true) ya da kaldırır (false). Hata fırlatmaz; sonucu döner. */
export async function setFeatured(entryId: string, featured: boolean): Promise<FeatureOutcome> {
  const table = supabase.schema('gunluk').from('featured_entries');
  const { error } = featured
    ? await table.insert({ entry_id: entryId })
    : await table.delete().eq('entry_id', entryId);
  if (error) console.error(featured ? 'Kayıt öne çıkarılamadı' : 'Öne çıkarma kaldırılamadı', error);
  return featureOutcomeOf(error);
}
