import "server-only";

import { KIND_GROUPS, type KindGroup, type RecordKind, type RecordsFilters, kindsInGroup } from "@/lib/records-filters";
import { createClient } from "@/lib/supabase/server";

// 21 Aralık · Kayıtlar ekranının üstündeki tür özeti: her tür grubunda kaç kayıt var, bugün kaç kayıt geldi.
// Liste sorgusuyla (records-query.ts) aynı fonksiyonu, gunluk.search_panel_entries'i, aynı arama ve filtrelerle
// çağırır; yalnız tür filtresi yok sayılır (özet kartları türler arasında geçiş içindir). Satır okunmaz, yalnız
// sayı istenir (count: "exact", tek satırlık aralık). Salt okunur; hangi kayıtların sayılacağına yine RLS karar verir.
// Özet ekranın süsüdür: okunamazsa null döner, liste yine açılır.

export type RecordsSummary = {
  /** Tür grubuna göre kayıt sayısı (tür filtresi hariç diğer filtrelerle). */
  byKind: Record<KindGroup, number>;
  /** Bütün türlerin toplamı. */
  total: number;
  /** Aynı filtrelerle İstanbul'da bugün bırakılan kayıt sayısı; tarih aralığı bugünü kapsamıyorsa 0. */
  today: number;
};

type SummaryArgs = {
  p_query?: string;
  p_squad_ids?: number[];
  p_sprint_id?: number;
  p_kinds?: RecordKind[];
  p_from?: string;
  p_to?: string;
};

type SummaryRpc = {
  Row: { id: string };
  Result: { id: string }[];
  RelationName: "search_panel_entries";
  Relationships: null;
};

/** Ekip filtresi mentorun kapsamıyla kesişir (records-query.ts'teki kuralın aynısı). */
function squadFilter(selected: number[] | null, scope: number[] | undefined): number[] | null {
  if (!scope) return selected;
  return selected ? selected.filter((id) => scope.includes(id)) : scope;
}

function baseArgs(filters: RecordsFilters, scope: number[] | undefined): SummaryArgs {
  const args: SummaryArgs = {};
  const squadIds = squadFilter(filters.squadIds, scope);
  if (filters.query) args.p_query = filters.query;
  if (squadIds) args.p_squad_ids = squadIds;
  if (filters.sprintId !== null) args.p_sprint_id = filters.sprintId;
  if (filters.from) args.p_from = filters.from;
  if (filters.to) args.p_to = filters.to;
  return args;
}

export async function fetchRecordsSummary(
  filters: RecordsFilters,
  today: string,
  scopeSquadIds?: number[],
): Promise<RecordsSummary | null> {
  const supabase = await createClient();
  const base = baseArgs(filters, scopeSquadIds);

  async function count(args: SummaryArgs): Promise<number> {
    const { count: n, error } = await supabase
      .schema("gunluk")
      .rpc<"search_panel_entries", SummaryArgs, SummaryRpc>("search_panel_entries", args, { count: "exact" })
      .select("id")
      .range(0, 0);
    if (error) throw error;
    return n ?? 0;
  }

  // Bugün, seçili tarih aralığının içindeyse sayılır.
  const todayInRange = (!filters.from || filters.from <= today) && (!filters.to || filters.to >= today);

  try {
    const [kindCounts, todayCount] = await Promise.all([
      Promise.all(KIND_GROUPS.map((group) => count({ ...base, p_kinds: kindsInGroup(group) }))),
      todayInRange ? count({ ...base, p_from: today, p_to: today }) : Promise.resolve(0),
    ]);
    const byKind = Object.fromEntries(KIND_GROUPS.map((group, i) => [group, kindCounts[i]])) as Record<KindGroup, number>;
    return { byKind, total: kindCounts.reduce((a, b) => a + b, 0), today: todayCount };
  } catch (error) {
    console.error("Panel: kayıt özeti okunamadı", error);
    return null;
  }
}
