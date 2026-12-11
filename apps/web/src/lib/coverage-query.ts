import "server-only";

import type { CoverageFilters } from "@/lib/coverage-filters";
import { createClient } from "@/lib/supabase/server";

// 26 · GNL-3.5-T2 · Ekip karşılaştırma verisi: gunluk.squad_coverage (divizyon-veri #127, GNL-3.5-T1,
// 20261211022100_gunluk_kapsama_orani.sql). Fonksiyon gunluk/squad_coverage/read iznine bakar ve yalnız ekip
// toplamı döner; kişi verisi yok. Dönemde program günü yoksa hiç satır dönmez (AC4).
//
// GEÇİCİ TİPLER: veritabanından üretilen tipler @gunluk/shared'e gelince (T35) bu tipler onlara bağlanır.

/** Bir ekibin seçilen dönemdeki kapsama oranı. */
export type CoverageRow = {
  squad_id: number;
  squad_name: string;
  /** Katılımcı-program günü sayısı (payda). */
  member_days: number;
  /** Kayıt bırakılan katılımcı-günü sayısı (pay). */
  entry_days: number;
  /** entry_days / member_days, 0–1 arası; dönemde ekibin üyesi yoksa null. */
  coverage: number | null;
};

/** Seçilen dönemdeki ekip oranları, ekip adına göre. Boş dizi: dönemde program günü yok. */
export async function fetchCoverage(filters: CoverageFilters): Promise<CoverageRow[]> {
  const supabase = await createClient();
  const { period, squadIds } = filters;

  const { data, error } = await supabase.schema("gunluk").rpc("squad_coverage", {
    p_squad_ids: squadIds,
    p_sprint_id: period.kind === "sprint" ? period.sprintId : null,
    p_from: period.kind === "range" ? period.from : null,
    p_to: period.kind === "range" ? period.to : null,
  });

  if (error) {
    console.error("Panel: kapsama oranı okunamadı", error);
    throw new Error("Ekip karşılaştırması yüklenemedi.");
  }

  // Veritabanı tipleri henüz üretilmediği için rpc sonucu tipsiz gelir. numeric kolonlar PostgREST'ten metin
  // olarak da gelebilir; sayıya çevrilir.
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    squad_id: Number(row.squad_id),
    squad_name: String(row.squad_name),
    member_days: Number(row.member_days),
    entry_days: Number(row.entry_days),
    coverage: row.coverage === null ? null : Number(row.coverage),
  }));
}
