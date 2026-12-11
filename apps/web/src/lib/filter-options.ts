import "server-only";

import { createClient } from "@/lib/supabase/server";

// 08 · GNL-3.2-T2 · Kayıt listesindeki ekip ve sprint seçicilerinin seçenekleri, ortak veriden.
// ortak.squads ve ortak.sprints'i oturum açan herkes okur (divizyon-veri, 20261208120000_ortak_program_yapisi.sql).
// GEÇİCİ TİPLER: veritabanından üretilen tipler gelince (T35) bunlara bağlanır.

export type FilterOption = { id: number; name: string };

export type SprintOption = FilterOption & {
  /** YYYY-MM-DD */
  startsOn: string;
  endsOn: string;
};

// Sprint tarihleri gün olarak tutulur (YYYY-MM-DD); saat dilimi kaymasın diye UTC'de biçimlenir.
const sprintDateFormat = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", timeZone: "UTC" });

/** Seçicide sprintin adı ve tarihleri: "Sprint 2 (16 Kas – 4 Ara)". Kayıtlar ve ekip karşılaştırma ekranı kullanır. */
export function sprintLabel(sprint: SprintOption): string {
  const range = sprintDateFormat.formatRange(new Date(sprint.startsOn), new Date(sprint.endsOn));
  return `${sprint.name} (${range})`;
}

/** Tüm ekipler, ada göre. Mentorun seçenekleri bunun yerine kendi ekipleridir (panel-access). */
export async function fetchSquadOptions(): Promise<FilterOption[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .schema("ortak")
    .from("squads")
    .select("id, name")
    .order("name")
    .overrideTypes<FilterOption[], { merge: false }>();

  if (error) {
    console.error("Panel: ekip listesi okunamadı", error);
    throw new Error("Filtre seçenekleri yüklenemedi.");
  }
  return data ?? [];
}

/** Tüm sprintler, en yeni önce. */
export async function fetchSprintOptions(): Promise<SprintOption[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .schema("ortak")
    .from("sprints")
    .select("id, name, starts_on, ends_on")
    .order("starts_on", { ascending: false })
    .order("id", { ascending: false })
    .overrideTypes<{ id: number; name: string; starts_on: string; ends_on: string }[], { merge: false }>();

  if (error) {
    console.error("Panel: sprint listesi okunamadı", error);
    throw new Error("Filtre seçenekleri yüklenemedi.");
  }
  return (data ?? []).map((s) => ({ id: s.id, name: s.name, startsOn: s.starts_on, endsOn: s.ends_on }));
}
