import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import AccessDenied from "@/components/AccessDenied";
import Pagination from "@/components/Pagination";
import RecordsFilterForm from "@/components/RecordsFilterForm";
import RecordsTable from "@/components/RecordsTable";
import SignOutButton from "@/components/SignOutButton";
import { fetchSprintOptions, fetchSquadOptions } from "@/lib/filter-options";
import { checkRecordsAccess } from "@/lib/panel-access";
import {
  hasActiveFilters,
  parseRecordsFilters,
  recordsSearchParams,
  type RecordsFilters,
} from "@/lib/records-filters";
import { fetchRecordsPage, parsePage } from "@/lib/records-query";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Kayıtlar",
};

const RECORDS_PATH = "/records";

/** Sayfa bağlantısı; arama ve filtreler korunur (GNL-3.2-T1). */
function recordsHref(filters: RecordsFilters, page = 1): string {
  const query = recordsSearchParams(filters, page).toString();
  return query ? `${RECORDS_PATH}?${query}` : RECORDS_PATH;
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
  // Mentorun ekip seçenekleri yalnız kendi ekipleridir (GNL-3.3-T1)
  const [result, squads, sprints] = await Promise.all([
    fetchRecordsPage(page, filters, mentorSquads?.map((s) => s.id)),
    mentorSquads ?? fetchSquadOptions(),
    fetchSprintOptions(),
  ]);
  const pageHref = (target: number) => recordsHref(filters, target);

  // Son sayfadan büyük bir sayfa istendiyse son sayfaya gönder
  if (result.total > 0 && result.rows.length === 0) {
    redirect(pageHref(result.pageCount));
  }

  return (
    <main className={styles.page}>
      <div className={styles.header}>
        <h1>Kayıtlar</h1>
        <SignOutButton />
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
          <RecordsTable rows={result.rows} />
          <Pagination page={result.page} pageCount={result.pageCount} hrefFor={pageHref} />
        </>
      )}
    </main>
  );
}
