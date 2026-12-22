// 09 · GNL-1.10-T1 · Kayıtlarım sorgusu: yalnızca kendi kayıtları, en yeni önce, 50'lik imleçle.
// Ekranlar (20 · Kayıtlarım listesi) yalnızca fetchMyRecords'u çağırır.
//
// Neden user_id filtresi şart: RLS "entries: okur" politikası başkalarının Program kayıtlarını
// da açar (GNL-1.8). RLS tek başına "yalnızca benimkiler" demez; filtreyi biz koyarız (AC1).
//
// Sütunlar divizyon-veri'de birleşmiş migration'lara göre. Henüz olmayanlar:
//   entry_date (divizyon-veri #31): gelince sıralamanın başına eklenir; gün gösterimi entry_date'i kullanır.
//   deleted_at (GNL-1.13): gelince .is('deleted_at', null) eklenir.

import { supabase } from '../lib/supabase';
import { ENTRY_TAGS_SELECT, tagNames, type EntryTagsEmbed } from './entry-tags';
import { kindGroupOf, kindsInGroup, RECORD_KINDS, type RecordKind, type RecordPage, type RecordSummary } from './record-types';
import { createCursor, cursorFilter } from './my-records-cursor';

/** Bir sayfadaki kayıt sayısı (GNL-1.10 AC6). */
export const PAGE_SIZE = 50;

/**
 * gunluk.entries'ten okunan sütunlar (K-09). visibility bilerek yok: PO revizyonuyla (6 Aralık)
 * kolon kaldırılıyor; seçilmediği için sorgu migration'dan önce de sonra da çalışır.
 */
export type RecordRow = {
  id: string;
  created_at: string;
  kind: RecordKind;
  body: string;
  /** Son düzenlenme zamanı; düzenlenmemiş kayıtta null (divizyon-veri #91, GNL-1.12-T1). */
  edited_at: string | null;
  /**
   * divizyon-veri #31 (GNL-1.2-T2) ile gelen dört alan; o migration dev'e uygulanana kadar satırda yok.
   * Sunucu hepsini ekleme anında yazar, istemci göndermez.
   */
  entry_date?: string | null;
  program_day_id?: number | null;
  sprint_id?: number | null;
  is_off_program?: boolean | null;
  /**
   * Yayından kaldırılma (divizyon-veri #233, GNL-8.2-T1); o migration dev'e uygulanana kadar satırda yok.
   * Kolonları yalnız program ekibi işlemle yazar.
   */
  removed_at?: string | null;
  removal_reason?: string | null;
  /** Gömülü etiketler (42 · GNL-1.14-T3); sorgu select'inde ENTRY_TAGS_SELECT varsa gelir. */
  entry_tags?: EntryTagsEmbed;
};

/**
 * Okunan kolonlar. Normalde açık liste olmalı (K-09: tabloya yeni kolon eklenince istemciye kendiliğinden
 * gelmez). Şimdilik tüm kolonlar okunur: entry_date, program_day_id, sprint_id ve is_off_program (divizyon-veri
 * #31, GNL-1.2-T2) dev'e uygulanana kadar tabloda yok ve açık listede olsalardı sorgu 42703 ile düşerdi.
 * #31 uygulanınca açık listeye dönülür: 'id, created_at, kind, body, edited_at, entry_date, program_day_id,
 * sprint_id, is_off_program'.
 */
export const RECORD_COLUMNS: string = `*, ${ENTRY_TAGS_SELECT}`;

/** Türkiye 2016'dan beri yaz saati uygulamıyor: İstanbul her zaman UTC+3. */
const ISTANBUL_OFFSET_MS = 3 * 60 * 60 * 1000;

/** "2026-12-05T22:30:00+00:00" → "2026-12-06" (İstanbul günü). */
export function istanbulDate(timestamp: string): string {
  const ms = Date.parse(timestamp);
  if (Number.isNaN(ms)) {
    throw new Error('Kayıt zamanı okunamadı.');
  }
  return new Date(ms + ISTANBUL_OFFSET_MS).toISOString().slice(0, 10);
}

export function toSummary(row: RecordRow): RecordSummary {
  // Veritabanına yeni bir tür eklenip RECORD_KINDS güncellenmezse bütün liste düşmesin: hata kaydedilir,
  // kart yine gösterilir, etiket yerine türün kendisi yazar (kindLabel). Web panelindeki davranışla aynı.
  if (!RECORD_KINDS.includes(row.kind)) {
    console.error('Kayıtlarım: bilinmeyen kayıt türü', row.kind);
  }
  return {
    id: row.id,
    // entry_date (#31) kaydın günüdür; kolon gelene kadar gün created_at'ten türetilir.
    recordDate: row.entry_date ?? istanbulDate(row.created_at),
    createdAt: row.created_at,
    // Program günü sırası ortak veride program günleri gelince eklenecek (GNL-1.2); şimdilik gösterilmez.
    programDay: null,
    programDayId: row.program_day_id ?? null,
    sprintId: row.sprint_id ?? null,
    isOffProgram: row.is_off_program === true,
    kind: row.kind,
    body: row.body,
    editedAt: row.edited_at,
    // Gerekçe kaldırmada zorunlu (DB kısıtı); yine de boş gelirse kayıt "kaldırıldı" görünür, gerekçe satırı çıkmaz.
    removalReason: row.removed_at ? (row.removal_reason ?? '') : null,
    tags: tagNames(row.entry_tags),
  };
}

type MyRecordsOptions = {
  /** Önceki sayfanın `nextCursor` değeri; ilk sayfa için verilmez. */
  cursor?: string | null;
  /**
   * Yalnız bu türdeki kayıtlar (34 · GNL-1.11-T1, AC2). Verilmezse ya da null ise bütün türler ("Tümü").
   * Sayfalama filtreyle birlikte çalışır: imleç, aynı filtreyle alınmış bir önceki sayfanın imleci olmalı.
   * Ekran türü değiştirince imleci sıfırlayıp ilk sayfadan başlar (35 · GNL-1.11-T2).
   */
  kind?: RecordKind | null;
  /**
   * Yalnız metninde bu ifade geçen kayıtlar (07 · GNL-4.3-T1, AC1/AC3). Boş ya da yalnız boşluksa uygulanmaz.
   * Büyük/küçük harf ve Türkçe I/İ duyarsız kısmi eşleşmeyi sunucudaki gunluk.search_my_entries yapar.
   * Tür filtresi, sıralama ve sayfalama aramayla birlikte aynen çalışır.
   */
  search?: string | null;
};

/**
 * Oturumdaki kullanıcının kayıtlarından bir sayfa getirir.
 * Hata olursa fırlatır; ekran hata durumunu ve "Tekrar dene"yi gösterir.
 */
export async function fetchMyRecords({
  cursor = null,
  kind = null,
  search = null,
}: MyRecordsOptions = {}): Promise<RecordPage> {
  // Bilinmeyen tür sessizce "Tümü"ye dönmesin; tip dışı bir değer gelirse hata görünsün.
  if (kind !== null && !RECORD_KINDS.includes(kind)) {
    throw new Error(`Bilinmeyen kayıt türü: ${String(kind)}`);
  }

  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) {
    throw sessionError;
  }
  const userId = sessionData.session?.user.id;
  if (!userId) {
    throw new Error('Kayıtlarım için oturum gerekli.');
  }

  // Arama varsa satırlar gunluk.search_my_entries'ten gelir (Türkçe harf katlaması sunucuda); yoksa tablodan.
  // İkisi de gunluk.entries satırı döndürür; user_id, tür, imleç ve sıralama üstüne aynen eklenir.
  const trimmedSearch = search?.trim() ?? '';
  const source =
    trimmedSearch === ''
      ? supabase.schema('gunluk').from('entries').select(RECORD_COLUMNS)
      : supabase.schema('gunluk').rpc('search_my_entries', { p_query: trimmedSearch }).select(RECORD_COLUMNS);

  let query = source.eq('user_id', userId);

  // Tür filtresi (GNL-1.11, AC2). Sıralama ve imleç aynı kalır; filtre yalnız hangi satırların sayılacağını daraltır.
  if (kind !== null) {
    // Seçilen tür grubunun bütün veritabanı değerleri (eski Anı ve Öğrenme kayıtları dahil).
    query = query.in('kind', kindsInGroup(kindGroupOf(kind)));
  }

  if (cursor !== null) {
    query = query.or(cursorFilter(cursor));
  }

  // Bir fazlasını isteyip sonraki sayfa olup olmadığını ek sorgu yapmadan anlarız.
  const { data, error } = await query
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(PAGE_SIZE + 1)
    .overrideTypes<RecordRow[], { merge: false }>();

  if (error) {
    throw error;
  }

  const hasMore = data.length > PAGE_SIZE;
  const page = hasMore ? data.slice(0, PAGE_SIZE) : data;
  const last = page[page.length - 1];

  return {
    records: page.map(toSummary),
    nextCursor: hasMore && last ? createCursor({ createdAt: last.created_at, id: last.id }) : null,
  };
}
