import "server-only";

import type { DateRange } from "@/lib/attendance-query";
import { type ParticipantEntry, rangeToTimestamps } from "@/lib/participant-history";
import { createClient } from "@/lib/supabase/server";

// 20 · GNL-3.4-T3 · Katılımcı kayıt geçmişi verisi (AC5).
// Kaynak kayıt listesiyle aynı: gunluk.panel_entries (divizyon-veri, 20261210030000_gunluk_panel_entries.sql).
// Görünüm sorgulayanın yetkisiyle çalışır; hangi kayıtların döneceğine RLS karar verir.

/**
 * Panelde gösterilen en fazla kayıt. Aralık bir sprint kadarken bu sınıra yaklaşılmaz; aralık boş
 * bırakılırsa (tüm program) liste uzamasın diye sınır var, aşılırsa panel bunu söyler.
 */
export const HISTORY_LIMIT = 200;

const COLUMNS = "id, kind, created_at, body_excerpt, body_truncated, user_name, user_surname, removed_at";

export type ParticipantHistory = {
  /** Eskiden yeniye. */
  entries: ParticipantEntry[];
  /** Aralıkta HISTORY_LIMIT'ten fazla kayıt varsa true; yalnız ilk HISTORY_LIMIT kayıt döner. */
  truncated: boolean;
};

export async function fetchParticipantHistory(userId: string, range: DateRange): Promise<ParticipantHistory> {
  const supabase = await createClient();
  const { gte, lt } = rangeToTimestamps(range);

  let query = supabase.schema("gunluk").from("panel_entries").select(COLUMNS).eq("user_id", userId);
  if (gte) query = query.gte("created_at", gte);
  if (lt) query = query.lt("created_at", lt);

  // Sınırı aşıp aşmadığını anlamak için bir fazlası istenir.
  const { data, error } = await query
    .order("created_at", { ascending: true })
    .order("id", { ascending: true })
    .limit(HISTORY_LIMIT + 1)
    .overrideTypes<ParticipantEntry[], { merge: false }>();

  if (error) {
    console.error("Panel: katılımcı kayıt geçmişi okunamadı", error);
    throw new Error("Katılımcının kayıtları yüklenemedi.");
  }

  const rows = data ?? [];
  return { entries: rows.slice(0, HISTORY_LIMIT), truncated: rows.length > HISTORY_LIMIT };
}
