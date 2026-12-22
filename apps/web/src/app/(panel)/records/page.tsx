import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import AccessDenied from "@/components/AccessDenied";
import EntryDetailPanel from "@/components/EntryDetailPanel";
import Icon from "@/components/Icon";
import Pagination from "@/components/Pagination";
import RecordsFilterForm from "@/components/RecordsFilterForm";
import RecordsKindBand from "@/components/RecordsKindBand";
import RecordsTable from "@/components/RecordsTable";
import Search from "@/components/ui/Search";
import { istanbulToday } from "@/lib/attendance-grid";
import { fetchEntryDetail } from "@/lib/entry-detail-query";
import { canModerateEntries } from "@/lib/entry-moderation";
import { type FilterOption, type SprintOption, fetchSprintOptions, fetchSquadOptions } from "@/lib/filter-options";
import { checkRecordsAccess } from "@/lib/panel-access";
import { isUserId as isUuid } from "@/lib/participant-history";
import {
  kindsInGroup,
  selectedKindGroup,
  hasActiveFilters,
  parseRecordsFilters,
  QUERY_MAX_LENGTH,
  recordsSearchParams,
  type RecordsFilters,
} from "@/lib/records-filters";
import { fetchRecordsPage, parsePage } from "@/lib/records-query";
import { fetchRecordsSummary } from "@/lib/records-summary";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Kayıtlar",
};

const RECORDS_PATH = "/records";

/**
 * Sayfa bağlantısı; arama ve filtreler korunur (GNL-3.2-T1). entry verilirse kayıt detay paneli de açılır
 * (06 · GNL-3.1-T4): /records?...&entry=<kayıt id>.
 */
function recordsHref(filters: RecordsFilters, page = 1, entry: string | null = null): string {
  const params = recordsSearchParams(filters, page);
  if (entry) params.set("entry", entry);
  const query = params.toString();
  return query ? `${RECORDS_PATH}?${query}` : RECORDS_PATH;
}

const shortDate = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const fmtDay = (iso: string) => shortDate.format(new Date(`${iso}T00:00:00Z`));

/** Uygulanan filtreler: her biri tek tıkla kaldırılabilen etiket. Tür üstteki tür bandında, arama arama
 *  kutusunda görünür; ikisi burada yok. */
function activeChips(filters: RecordsFilters, squads: FilterOption[], sprints: SprintOption[]) {
  const chips: { label: string; href: string }[] = [];
  const squadIds = filters.squadIds ?? [];
  squadIds.forEach((id) => {
    const rest = squadIds.filter((x) => x !== id);
    chips.push({
      label: squads.find((s) => s.id === id)?.name ?? "Ekip",
      href: recordsHref({ ...filters, squadIds: rest.length > 0 ? rest : null }),
    });
  });
  if (filters.sprintId !== null) {
    chips.push({
      label: sprints.find((s) => s.id === filters.sprintId)?.name ?? "Sprint",
      href: recordsHref({ ...filters, sprintId: null }),
    });
  }
  if (filters.from || filters.to) {
    const label = filters.from && filters.to ? `${fmtDay(filters.from)} – ${fmtDay(filters.to)}` : filters.from ? `${fmtDay(filters.from)} sonrası` : `${fmtDay(filters.to ?? "")} öncesi`;
    chips.push({ label, href: recordsHref({ ...filters, from: null, to: null }) });
  }
  return chips;
}

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

// Oturum ve URL sorgusu (?page, arama ve filtreler) isteğe bağlı olduğu için Suspense içinde okunur (cacheComponents).
export default function RecordsPage({ searchParams }: PageProps<"/records">) {
  return (
    <Suspense fallback={<p>Yükleniyor…</p>}>
      <RecordsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function RecordsContent({ searchParams }: Pick<PageProps<"/records">, "searchParams">) {
  const access = await checkRecordsAccess();

  if (access.status === "denied") {
    return <AccessDenied />;
  }

  // Mentor yalnız kendi ekibinin kayıtlarını görür (GNL-3.3-T1, AC2)
  const mentorSquads = access.scope.kind === "squads" ? access.scope.squads : null;

  const params = await searchParams;
  const page = parsePage(params.page);
  const filters = parseRecordsFilters(params);
  // 06 · GNL-3.1-T4: ?entry=<kayıt id> kayıt detay panelini açar. Bozuk değer sorguya gitmez.
  const entryParam = firstValue(params.entry);
  const requestedEntryId = isUuid(entryParam) ? entryParam : null;
  // Mentorun ekip seçenekleri yalnız kendi ekipleridir (GNL-3.3-T1)
  const today = istanbulToday();
  const scope = mentorSquads?.map((s) => s.id);
  const [result, squads, sprints, loadedEntry, canModerate, summary] = await Promise.all([
    fetchRecordsPage(page, filters, scope),
    mentorSquads ?? fetchSquadOptions(),
    fetchSprintOptions(),
    requestedEntryId ? fetchEntryDetail(requestedEntryId) : null,
    canModerateEntries(),
    // 21 Aralık: üstteki tür bandının sayıları (tür filtresi hariç aynı filtrelerle); okunamazsa null.
    fetchRecordsSummary(filters, today, scope),
  ]);
  const pageHref = (target: number) => recordsHref(filters, target);
  // Mentor yalnız listesindeki (kendi ekibindeki) kaydın detayını açar; liste gibi panel de ekibiyle sınırlı.
  // Kayıtlar programda herkese açık olduğu için (6 Aralık) bu veri sınırı değil, ekranın tutarlılığı içindir.
  const entryId =
    mentorSquads !== null && !result.rows.some((r) => r.id === requestedEntryId) ? null : requestedEntryId;
  const entry = entryId ? loadedEntry : null;

  // Son sayfadan büyük bir sayfa istendiyse son sayfaya gönder
  if (result.total > 0 && result.rows.length === 0) {
    redirect(pageHref(result.pageCount));
  }

  const chips = activeChips(filters, squads, sprints);

  return (
    <main className={styles.page}>
      <h1 className="sr-only">Kayıtlar</h1>
      {mentorSquads && (
        <p className={styles.squads}>
          {mentorSquads.length > 1 ? "Ekipler" : "Ekip"}: {mentorSquads.map((s) => s.name).join(", ")}
        </p>
      )}

      {/* Tür bandı: özet kartları aynı zamanda tür sekmeleridir; tek tıkla türe süzer, diğer filtreler korunur. */}
      <RecordsKindBand
        summary={summary}
        selected={filters.kinds === null ? null : (selectedKindGroup(filters.kinds) ?? "mixed")}
        allHref={recordsHref({ ...filters, kinds: null })}
        kindHref={(k) => recordsHref({ ...filters, kinds: kindsInGroup(k) })}
      />

      {/* Arama ve filtreler: kutusuz şerit. Arama yazdıkça ?q= güncellenir, filtreler korunur. */}
      <div className={styles.toolbar}>
        <Search
          framed
          placeholder="Ad ya da kayıt metni ara"
          label="Kayıtlarda ara: katılımcı adı ya da kayıt metni"
          maxLength={QUERY_MAX_LENGTH}
        />
        <RecordsFilterForm action={RECORDS_PATH} filters={filters} squads={squads} sprints={sprints} />
      </div>

      <section className={styles.results} aria-labelledby="records-count">
        <header className={styles.resultsHead}>
          <p className={styles.count} id="records-count">
            <strong>{result.total.toLocaleString("tr-TR")}</strong> kayıt
            {result.pageCount > 1 && (
              <span>
                {" "}
                · sayfa {result.page} / {result.pageCount}
              </span>
            )}
          </p>
          {chips.length > 0 && (
            <div className={styles.chips}>
              <span className={styles.chipsLabel}>Filtreler</span>
              {chips.map((c) => (
                <Link key={c.label} href={c.href} className={styles.chip} aria-label={`${c.label} filtresini kaldır`}>
                  {c.label}
                  <span aria-hidden="true">×</span>
                </Link>
              ))}
              <Link href={RECORDS_PATH} className={styles.clearAll}>
                Tümünü temizle
              </Link>
            </div>
          )}
        </header>

        {result.total === 0 && hasActiveFilters(filters) ? (
          // GNL-3.2-T2, AC4 ve AC5: temizleyince tüm liste geri gelir
          <div className={styles.empty}>
            <span className={styles.emptyIcon} aria-hidden="true">
              <Icon name="search" size={22} />
            </span>
            <p className={styles.emptyTitle}>Sonuç bulunamadı</p>
            <p>Aramayı kısaltmayı ya da bir filtreyi kaldırmayı deneyin.</p>
            <Link href={RECORDS_PATH} className={styles.clear}>
              Filtreleri temizle
            </Link>
          </div>
        ) : result.total === 0 ? (
          // GNL-3.1-T3, AC6
          <div className={styles.empty}>
            <span className={styles.emptyIcon} aria-hidden="true">
              <Icon name="records" size={22} />
            </span>
            <p className={styles.emptyTitle}>Henüz kayıt yok</p>
            <p>Katılımcılar mobilden kayıt bıraktıkça burada görünür.</p>
          </div>
        ) : (
          <>
            <RecordsTable
              rows={result.rows}
              selectedId={entryId}
              entryHref={(id) => recordsHref(filters, result.page, id)}
              today={today}
              query={filters.query}
              canModerate={canModerate}
            />
            <Pagination page={result.page} pageCount={result.pageCount} hrefFor={pageHref} />
          </>
        )}
      </section>
      {entryId ? (
        <EntryDetailPanel entry={entry} closeHref={recordsHref(filters, result.page)} canModerate={canModerate} />
      ) : null}
    </main>
  );
}
