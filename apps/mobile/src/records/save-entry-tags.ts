// 41 · GNL-1.14-T2: kaydın etiketlerini yazar (karar: istemciden sırayla yazma). Kayıt create_entry / update_entry ile
// zaten kaydedilmiştir; bu işlem ondan sonra çalışır ve hata fırlatmaz: başarısızsa kayıt yine geçerlidir, çağıran
// kullanıcıya "etiketler eklenemedi" der ve kullanıcı düzenleyerek yeniden dener.
// Sıra: kendi etiketlerini çek → eksik adları gunluk.tags'e ekle (23505 gelirse yeniden çekip bul) → kaydın mevcut
// entry_tags'ını oku → kaldırılanları sil, yenileri ekle. Silme eklemeden önce yapılır (6. etiket tetikleyicisi, 23514).
// Yetki RLS'tedir: yalnız kendi kaydına kendi etiketi; pasif hesap yazamaz.

import { supabase } from '../lib/supabase';
import { tagKey } from './record-rules';

const UNIQUE_VIOLATION = '23505';

type TagRow = { id: string; name: string };

async function currentUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  const userId = data.session?.user.id;
  if (!userId) throw new Error('Etiketler için oturum gerekli.');
  return userId;
}

/**
 * Oturumdaki kişinin kendi etiketleri. user_id süzgeci şart: RLS, görebildiği kayıtlara bağlı başkalarının
 * etiket adlarını da okutur.
 */
export async function fetchOwnTags(): Promise<TagRow[]> {
  const userId = await currentUserId();
  const { data, error } = await supabase
    .schema('gunluk')
    .from('tags')
    .select('id, name')
    .eq('user_id', userId)
    .overrideTypes<TagRow[], { merge: false }>();
  if (error) throw error;
  return data;
}

function indexByKey(tags: readonly TagRow[]): Map<string, string> {
  return new Map(tags.map((tag) => [tagKey(tag.name), tag.id]));
}

/** Etiket adlarının id'lerini döner; kişide olmayan ad eklenir. user_id gönderilmez (varsayılan auth.uid()). */
async function resolveTagIds(names: readonly string[]): Promise<string[]> {
  let own = indexByKey(await fetchOwnTags());
  const ids: string[] = [];
  for (const name of names) {
    const key = tagKey(name);
    let id = own.get(key);
    if (!id) {
      const { data, error } = await supabase
        .schema('gunluk')
        .from('tags')
        .insert({ name: name.trim() })
        .select('id')
        .single()
        .overrideTypes<{ id: string }, { merge: false }>();
      if (error?.code === UNIQUE_VIOLATION) {
        // Aynı ad başka bir istekle (ya da büyük/küçük harf farkıyla) zaten var: yeniden çekip id'sini bul.
        // Veritabanı tekilliği lower(btrim(name)) ile (Postgres lower, Türkçe değil: 'I' -> 'i'); istemci anahtarı
        // tr kurallarıyla ('I' -> 'ı'). "Işık" varken "işık" eklenince 23505 gelir ama tr anahtarla bulunamaz;
        // bu yüzden çakışan etiketi dil bağımsız toLowerCase ile ararız. Yine bulunamazsa hata fırlatılır.
        const dbKey = name.trim().toLowerCase();
        const fresh = await fetchOwnTags();
        own = indexByKey(fresh);
        id = fresh.find((tag) => tag.name.trim().toLowerCase() === dbKey)?.id;
        if (!id) throw error;
      } else if (error) {
        throw error;
      } else {
        id = data.id;
        own.set(key, id);
      }
    }
    ids.push(id);
  }
  return ids;
}

/** Kaydın etiketlerini verilen adlara eşitler. Hata fırlatmaz; başarısızlık `ok: false` ile döner ve kaydedilir. */
export async function saveEntryTags(entryId: string, names: readonly string[]): Promise<{ ok: boolean }> {
  try {
    const wanted = await resolveTagIds(names);
    const { data: current, error: readError } = await supabase
      .schema('gunluk')
      .from('entry_tags')
      .select('tag_id')
      .eq('entry_id', entryId)
      .overrideTypes<{ tag_id: string }[], { merge: false }>();
    if (readError) throw readError;

    const currentIds = new Set(current.map((row) => row.tag_id));
    const wantedIds = new Set(wanted);
    const removed = [...currentIds].filter((id) => !wantedIds.has(id));
    const added = [...wantedIds].filter((id) => !currentIds.has(id));

    if (removed.length > 0) {
      const { error } = await supabase.schema('gunluk').from('entry_tags').delete().eq('entry_id', entryId).in('tag_id', removed);
      if (error) throw error;
    }
    if (added.length > 0) {
      const { error } = await supabase
        .schema('gunluk')
        .from('entry_tags')
        .insert(added.map((tagId) => ({ entry_id: entryId, tag_id: tagId })));
      if (error) throw error;
    }
    return { ok: true };
  } catch (error: unknown) {
    // Hata yutulmaz, kaydedilir; kullanıcıya iç ayrıntı gösterilmez.
    console.error('Kayıt etiketleri yazılamadı', error);
    return { ok: false };
  }
}
