import type { Metadata } from "next";
import { Suspense } from "react";
import AccessDenied from "@/components/AccessDenied";
import CoverageFilterForm from "@/components/CoverageFilterForm";
import CoverageKpis from "@/components/CoverageKpis";
import CoverageStandings from "@/components/CoverageStandings";
import CoverageTable from "@/components/CoverageTable";
import CoverageTrendChart from "@/components/CoverageTrendChart";
import { fetchCoverageTrend } from "@/lib/coverage-trend";
import { istanbulToday } from "@/lib/attendance-grid";
import { defaultPeriod, parseCoverageFilters } from "@/lib/coverage-filters";
import { fetchCoverage } from "@/lib/coverage-query";
import { fetchSprintOptions, fetchSquadOptions } from "@/lib/filter-options";
import { checkCoverageAccess } from "@/lib/panel-access";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Ekip karşılaştırma",
};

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
  const today = istanbulToday();
  const filters = parseCoverageFilters(params, defaultPeriod(sprints, today));
  // Adreste dönem yoksa varsayılan dönem (açık sprint) gösteriliyordur; filtre "Açık sprint"i seçili gösterir.
  const isDefaultPeriod = params.sprint === undefined && params.from === undefined && params.to === undefined;
  // Satırdan katılım tablosuna geçerken aynı dönem: sprintse sprintin günleri, aralıksa seçilen uçlar.
  const { period } = filters;
  const sprint = period.kind === "sprint" ? sprints.find((s) => s.id === period.sprintId) : null;
  const range =
    period.kind === "sprint"
      ? { from: sprint?.startsOn ?? null, to: sprint?.endsOn ?? null }
      : { from: period.from, to: period.to };
  const [rows, trend] = await Promise.all([fetchCoverage(filters), fetchCoverageTrend(range, filters.squadIds)]);
  // İlk açılışta öne çıkan: dönemin en yüksek oranlı üç ekibi.
  const initial = rows
    .filter((r) => r.coverage !== null)
    .sort((a, b) => (b.coverage ?? 0) - (a.coverage ?? 0))
    .slice(0, 3)
    .map((r) => r.squad_id);

  return (
    <main className={styles.page}>
      <CoverageFilterForm
        filters={filters}
        squads={squads}
        range={range}
        isDefaultPeriod={isDefaultPeriod}
        today={today}
      />
      {rows.length === 0 ? (
        // AC4: seçilen dönemde program günü yok
        <p className={styles.empty}>
          <strong>Program günü yok</strong>
          Seçilen dönemde program günü bulunmuyor. Başka bir sprint ya da tarih aralığı seçin.
        </p>
      ) : (
        <>
          {/* Özet kartları ve kürsü: tablonun özeti; ortalama, en geride kalan, ilk üç ve dağılım. */}
          <CoverageKpis rows={rows} range={range} />
          <CoverageStandings rows={rows} range={range} />
          {trend && <CoverageTrendChart trend={trend} initial={initial} />}
          <CoverageTable rows={rows} range={range} />
        </>
      )}
    </main>
  );
}
