import type { Metadata } from "next";
import { Suspense } from "react";
import AccessDenied from "@/components/AccessDenied";
import CoverageFilterForm from "@/components/CoverageFilterForm";
import CoverageTable from "@/components/CoverageTable";
import { istanbulToday } from "@/lib/attendance-grid";
import { defaultPeriod, parseCoverageFilters } from "@/lib/coverage-filters";
import { fetchCoverage } from "@/lib/coverage-query";
import { fetchSprintOptions, fetchSquadOptions } from "@/lib/filter-options";
import { checkCoverageAccess } from "@/lib/panel-access";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Ekip karşılaştırma",
};

const COVERAGE_PATH = "/team-comparison";

// 26 · GNL-3.5-T2 · Ekip karşılaştırma tablosu: seçilen dönemde ekiplerin kayıt bırakma oranları yan yana.
// Oturum ve URL sorgusu isteğe bağlı olduğu için Suspense içinde okunur (cacheComponents).
export default function CoveragePage({ searchParams }: PageProps<"/team-comparison">) {
  return (
    <Suspense fallback={<p>Yükleniyor…</p>}>
      <CoverageContent searchParams={searchParams} />
    </Suspense>
  );
}

async function CoverageContent({ searchParams }: Pick<PageProps<"/team-comparison">, "searchParams">) {
  // Program ekibi ve Direktörlük girer; Direktörlük yalnız bu toplu sonucu görür (PO kararı, 7 Aralık).
  const access = await checkCoverageAccess();
  if (access.status === "denied") {
    return <AccessDenied />;
  }

  const [squads, sprints, params] = await Promise.all([fetchSquadOptions(), fetchSprintOptions(), searchParams]);
  const filters = parseCoverageFilters(params, defaultPeriod(sprints, istanbulToday()));
  const rows = await fetchCoverage(filters);

  return (
    <main className={styles.page}>
      <div className="page-head">
        <h1>Ekip karşılaştırma</h1>
        <p>Kayıt bırakılan katılımcı-günü / toplam katılımcı-program günü.</p>
      </div>
      <CoverageFilterForm action={COVERAGE_PATH} filters={filters} squads={squads} sprints={sprints} />
      {rows.length === 0 ? (
        // AC4: seçilen dönemde program günü yok
        <p className={styles.empty}>Program günü yok</p>
      ) : (
        <section className="glass table-card">
          <CoverageTable rows={rows} />
        </section>
      )}
    </main>
  );
}
