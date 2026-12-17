import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import AccessDenied from "@/components/AccessDenied";
import EntryDetailPanel from "@/components/EntryDetailPanel";
import Pagination from "@/components/Pagination";
import RecordsFilterForm from "@/components/RecordsFilterForm";
import RecordsTable from "@/components/RecordsTable";
import { fetchEntryDetail } from "@/lib/entry-detail-query";
import { canModerateEntries } from "@/lib/entry-moderation";
import { fetchSprintOptions, fetchSquadOptions } from "@/lib/filter-options";
import { checkRecordsAccess } from "@/lib/panel-access";
import { isUserId as isUuid } from "@/lib/participant-history";
import {
  hasActiveFilters,
  parseRecordsFilters,
  recordsSearchParams,
  type RecordsFilters,
} from "@/lib/records-filters";
import { fetchRecordsPage, PAGE_SIZE, parsePage } from "@/lib/records-query";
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
  const [result, squads, sprints, loadedEntry, canModerate] = await Promise.all([
    fetchRecordsPage(page, filters, mentorSquads?.map((s) => s.id)),
    mentorSquads ?? fetchSquadOptions(),
    fetchSprintOptions(),
    requestedEntryId ? fetchEntryDetail(requestedEntryId) : null,
    requestedEntryId ? canModerateEntries() : false,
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

  return (
    <main className={styles.page}>
      <div className="page-head">
        <h1>Kayıtlar</h1>
        <p>En yeni üstte · sayfa başına {PAGE_SIZE} kayıt</p>
      </div>
      {mentorSquads && (
        <p className={styles.squads}>
          {mentorSquads.length > 1 ? "Ekipler" : "Ekip"}: {mentorSquads.map((s) => s.name).join(", ")}
        </p>
      )}
      <RecordsFilterForm action={RECORDS_PATH} filters={filters} squads={squads} sprints={sprints} />
      {result.total === 0 && hasActiveFilters(filters) ? (
        // GNL-3.2-T2, AC4 ve AC5: temizleyince tüm liste geri gelir
        <div className={styles.empty}>
          <p>Sonuç bulunamadı</p>
          <Link href={RECORDS_PATH} className={styles.clear}>
            Filtreleri temizle
          </Link>
        </div>
      ) : result.total === 0 ? (
        // GNL-3.1-T3, AC6
        <p>Henüz kayıt yok</p>
      ) : (
        <>
          <section className="glass table-card">
            <div className="card-head">
              <span>{result.total} kayıt</span>
            </div>
            <RecordsTable
              rows={result.rows}
              selectedId={entryId}
              entryHref={(id) => recordsHref(filters, result.page, id)}
            />
            <Pagination page={result.page} pageCount={result.pageCount} hrefFor={pageHref} />
          </section>
        </>
      )}
      {entryId ? (
        <EntryDetailPanel entry={entry} closeHref={recordsHref(filters, result.page)} canModerate={canModerate} />
      ) : null}
    </main>
  );
}
