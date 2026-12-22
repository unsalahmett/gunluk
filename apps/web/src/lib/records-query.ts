import "server-only";

import type { RecordKind, RecordsFilters } from "@/lib/records-filters";
import { createClient } from "@/lib/supabase/server";
import { type EntryImage, fetchImagesForEntries } from "@/lib/entry-detail-query";

// 05 · GNL-3.1-T3 · Kayıt listesi sorgusu: en yeni önce, 50'şerli sayfa (AC4).
// 07 · GNL-3.2-T1 · Arama ve filtreler: gunluk.search_panel_entries fonksiyonu
//   (divizyon-veri, 20261211015000_gunluk_panel_search.sql). Ad soyadda ve kayıt metninde büyük-küçük harf
//   duyarsız, kısmi arar (Türkçe harfler dahil); ekip, sprint, tür ve tarih filtreleri aramayla birlikte uygulanır.
// Fonksiyon gunluk.panel_entries görünümünün (20261209282300_gunluk_panel_entries.sql) satırlarını döner ve
// sorgulayanın yetkisiyle çalışır; hangi kayıtların döneceğine RLS karar verir.
//
// GEÇİCİ TİPLER: veritabanından üretilen tipler @gunluk/shared'e gelince (T35) bu tipler onlara bağlanır.
// Görünürlük yok: PO revizyonuyla (6 Aralık, GNL-1.8) görünürlük ayrımı kaldırıldı.

/** Bir sayfadaki kayıt sayısı (AC4). */
export const PAGE_SIZE = 50;

/** gunluk.panel_entries'ten okunan kolonlar. */
export type PanelEntryRow = {
  id: string;
  user_name: string;
  user_surname: string;
  /** Kayıt sahibinin kaydın tarihindeki ekibi; üyeliği yoksa null. */
  squad_name: string | null;
  kind: RecordKind;
  created_at: string;
  /** Metnin ilk 140 karakteri. */
  body_excerpt: string;
  body_truncated: boolean;
  /** 04 · GNL-8.2-T2: yayından kaldırılma zamanı; yayındaysa null. Kaldırılan kaydı RLS yalnız program ekibine açar. */
  removed_at: string | null;
  /** Kayda ekli görseller (imzalı URL, 5 dk); listede küçük önizleme olarak gösterilir. */
  images: EntryImage[];
};

const COLUMNS = "id, user_name, user_surname, squad_name, kind, created_at, body_excerpt, body_truncated, removed_at";

export type RecordsPage = {
  rows: PanelEntryRow[];
  /** Okunabilen toplam kayıt sayısı. */
  total: number;
  /** 1'den başlayan sayfa numarası. */
  page: number;
  /** Toplam sayfa sayısı; kayıt yoksa 0. */
  pageCount: number;
};

/**
 * Üretilmiş tipler olmadığı için istemci fonksiyonun satır kümesi döndüğünü bilemez; burada söylenir (T35'e kadar).
 */
type SearchRpc = {
  Row: Omit<PanelEntryRow, "images">;
  Result: Omit<PanelEntryRow, "images">[];
  RelationName: "search_panel_entries";
  Relationships: null;
};

/** gunluk.search_panel_entries parametreleri; null olan filtre gönderilmez. */
type SearchArgs = {
  p_query?: string;
  p_squad_ids?: number[];
  p_sprint_id?: number;
  p_kinds?: RecordKind[];
  p_from?: string;
  p_to?: string;
};

/**
 * Ekip filtresi ile mentorun kapsamını birleştirir. Mentor (GNL-3.3-T1) yalnız kendi ekiplerini görür;
 * başka bir ekip seçtiyse sonuç boş kalır (boş dizi hiçbir kaydı getirmez).
 */
function squadFilter(selected: number[] | null, scope: number[] | undefined): number[] | null {
  if (!scope) return selected;
  return selected ? selected.filter((id) => scope.includes(id)) : scope;
}

function searchArgs(filters: RecordsFilters, scopeSquadIds: number[] | undefined): SearchArgs {
  const args: SearchArgs = {};
  const squadIds = squadFilter(filters.squadIds, scopeSquadIds);
  if (filters.query) args.p_query = filters.query;
  if (squadIds) args.p_squad_ids = squadIds;
  if (filters.sprintId !== null) args.p_sprint_id = filters.sprintId;
  if (filters.kinds) args.p_kinds = filters.kinds;
  if (filters.from) args.p_from = filters.from;
  if (filters.to) args.p_to = filters.to;
  return args;
}

/**
 * @param filters Arama ve filtreler (GNL-3.2-T1); hepsi boşsa tüm liste.
 * @param scopeSquadIds Verilirse yalnız bu squad'ların kayıtları (mentor, GNL-3.3-T1). Kaydın squad'ı,
 *   yazıldığı gün yazarın üye olduğu squad'dır (panel_entries.squad_id).
 */
export async function fetchRecordsPage(
  page: number,
  filters: RecordsFilters,
  scopeSquadIds?: number[],
): Promise<RecordsPage> {
  const supabase = await createClient();
  const from = (page - 1) * PAGE_SIZE;

  const { data, count, error } = await supabase
    .schema("gunluk")
    .rpc<"search_panel_entries", SearchArgs, SearchRpc>("search_panel_entries", searchArgs(filters, scopeSquadIds), {
      count: "exact",
    })
    .select(COLUMNS)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, from + PAGE_SIZE - 1)
    .overrideTypes<Omit<PanelEntryRow, "images">[], { merge: false }>();

  if (error) {
    console.error("Panel: kayıt listesi okunamadı", error);
    throw new Error("Kayıtlar yüklenemedi.");
  }

  const total = count ?? 0;
  const base = (data ?? []) as Omit<PanelEntryRow, "images">[];
  // Sayfadaki kayıtların görselleri tek seferde okunur ve imzalanır (satır başına istek yok).
  const images = await fetchImagesForEntries(base.map((r) => r.id));
  return {
    rows: base.map((r) => ({ ...r, images: images.get(r.id) ?? [] })),
    total,
    page,
    pageCount: Math.ceil(total / PAGE_SIZE),
  };
}

/** URL'deki ?page değerini sayfa numarasına çevirir; geçersizse 1. */
export function parsePage(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value;
  const page = Number(raw);
  return Number.isInteger(page) && page >= 1 ? page : 1;
}
