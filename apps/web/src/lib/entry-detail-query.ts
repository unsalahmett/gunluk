import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { RecordKind } from "@/lib/records-filters";

// 06 · GNL-3.1-T4 · Kayıt detay paneli verisi (AC5): tam metin ve kayda ait tüm görseller.
// Okuma izni RLS'tedir (gunluk.can_read_entry); görünmeyen kayıt null döner. Görsel satırları ve entry-images
// dosyaları aynı kuraldan geçer: kaydı okuyan görselini de okur. Dosyalar yalnız imzalı URL ile alınır,
// bucket özeldir (mobildeki record-detail-query.ts ile aynı yöntem).

const IMAGE_BUCKET = "entry-images";

/**
 * İmzalı URL'nin geçerlilik süresi (saniye): 5 dakika, talep eklerindeki (#73, request-detail-query.ts) gibi.
 * Kısa süre, bağlantı paylaşılırsa açık kalma süresini sınırlar; panel her açılışta yeni bağlantı üretir.
 */
const SIGNED_URL_SECONDS = 5 * 60;

export type EntryImage = {
  id: string;
  url: string;
  /**
   * Görsel panelden kaldırıldıysa zamanı ve gerekçesi; yayındaysa null. VERİTABANI BEKLENİYOR: entry_images'ta
   * removed_at / removal_reason kolonları henüz yok (docs/handoff/entry-image-removal.md), bu yüzden şimdilik hep
   * null. Kolonlar gelince fetchImages'taki select'e eklenir ve buraya yazılır.
   */
  removal: { at: string; reason: string } | null;
};

export type EntryDetail = {
  id: string;
  userName: string;
  userSurname: string;
  /** Kaydın tarihindeki ekip; üyeliği yoksa null. */
  squadName: string | null;
  kind: RecordKind;
  createdAt: string;
  /** Tam metin. */
  body: string;
  /** Sıralı (position). İmzalanamayan dosya atlanır, panel yine açılır. */
  images: EntryImage[];
  /**
   * 04 · GNL-8.2-T2: yayından kaldırıldıysa zamanı ve gerekçesi; yayındaysa null. Kaldırılan kaydı RLS yalnız
   * program ekibine (ve sahibine) açar; başkası için kayıt hiç gelmez.
   */
  removal: { at: string; reason: string } | null;
};

type MetaRow = {
  id: string;
  user_name: string;
  user_surname: string;
  squad_name: string | null;
  kind: RecordKind;
  created_at: string;
  removed_at: string | null;
  removal_reason: string | null;
};

type ImageRow = { id: string; entry_id: string; storage_path: string; position: number };

/** Kaydı id ile getirir; bulunamazsa (erişim yok ya da kayıt yok) null döner. Kimlik çağıranda doğrulanır. */
export async function fetchEntryDetail(id: string): Promise<EntryDetail | null> {
  const supabase = await createClient();

  // Ad, ekip ve tür kayıt listesiyle aynı kaynaktan (panel_entries); tam metin entries'ten.
  const [meta, body] = await Promise.all([
    supabase
      .schema("gunluk")
      .from("panel_entries")
      .select("id, user_name, user_surname, squad_name, kind, created_at, removed_at, removal_reason")
      .eq("id", id)
      .maybeSingle()
      .overrideTypes<MetaRow | null, { merge: false }>(),
    supabase
      .schema("gunluk")
      .from("entries")
      .select("body")
      .eq("id", id)
      .maybeSingle()
      .overrideTypes<{ body: string } | null, { merge: false }>(),
  ]);

  if (meta.error || body.error) {
    console.error("Panel: kayıt detayı okunamadı", meta.error ?? body.error);
    throw new Error("Kayıt yüklenemedi.");
  }
  if (!meta.data || !body.data) {
    return null;
  }

  return {
    id: meta.data.id,
    userName: meta.data.user_name,
    userSurname: meta.data.user_surname,
    squadName: meta.data.squad_name,
    kind: meta.data.kind,
    createdAt: meta.data.created_at,
    body: body.data.body,
    images: await fetchImages(id),
    removal: meta.data.removed_at ? { at: meta.data.removed_at, reason: meta.data.removal_reason ?? "" } : null,
  };
}

/** Görseller ayrı okunur: görsel okunamazsa metin yine gösterilir (mobildeki detayla aynı davranış). */
async function fetchImages(entryId: string): Promise<EntryImage[]> {
  return (await fetchImagesForEntries([entryId])).get(entryId) ?? [];
}

/**
 * Birden çok kaydın görselleri tek sorgu ve tek imzalama çağrısıyla (kayıt listesindeki küçük önizlemeler için).
 * Dönen haritada görseli olmayan kayıt yer almaz. Okuma/imzalama hatasında boş harita döner; liste yine açılır.
 */
export async function fetchImagesForEntries(entryIds: string[]): Promise<Map<string, EntryImage[]>> {
  const result = new Map<string, EntryImage[]>();
  if (entryIds.length === 0) return result;

  const supabase = await createClient();
  const { data: rows, error } = await supabase
    .schema("gunluk")
    .from("entry_images")
    .select("id, entry_id, storage_path, position")
    .in("entry_id", entryIds)
    .order("position", { ascending: true })
    .overrideTypes<ImageRow[], { merge: false }>();

  if (error) {
    console.error("Panel: kayıt görselleri okunamadı", error);
    return result;
  }
  if (!rows || rows.length === 0) {
    return result;
  }

  const { data: signed, error: signError } = await supabase.storage.from(IMAGE_BUCKET).createSignedUrls(
    rows.map((r) => r.storage_path),
    SIGNED_URL_SECONDS,
  );
  if (signError || !signed) {
    console.error("Panel: kayıt görselleri imzalanamadı", signError);
    return result;
  }

  // createSignedUrls istek sırasını korur; tek bir dosya imzalanamazsa o görsel atlanır.
  rows.forEach((row, i) => {
    const item = signed[i];
    if (!item || item.error || !item.signedUrl) {
      console.error("Panel: kayıt görseli imzalanamadı", row.storage_path, item?.error);
      return;
    }
    const list = result.get(row.entry_id) ?? [];
    list.push({ id: row.id, url: item.signedUrl, removal: null });
    result.set(row.entry_id, list);
  });
  return result;
}
