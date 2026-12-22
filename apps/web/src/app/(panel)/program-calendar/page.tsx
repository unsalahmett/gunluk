import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import AccessDenied from "@/components/AccessDenied";
import ProgramCalendar, { type CalendarTab } from "@/components/ProgramCalendar";
import { checkProgramCalendarAccess } from "@/lib/panel-access";
import { fetchProgramCalendar } from "@/lib/program-calendar-query";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Program takvimi",
};

// 08 · GNL-8.5-T1 · Program takvimi: iterasyon, sprint ve etkinlik ekleme / düzenleme. Yalnız Program ekibi.
// Seçili sekme adreste durur (?tab=); ilk sekme (iterations) adrese yazılmaz.
// Yeni arayüz: başlık ve açıklama üst çubukta; sekmeler Katılım ekranındaki gibi alt çizgili.
// Oturum ve ?tab isteğe bağlı olduğu için Suspense içinde okunur (cacheComponents).
export default function ProgramCalendarPage({ searchParams }: PageProps<"/program-calendar">) {
  return (
    <Suspense fallback={<p>Yükleniyor…</p>}>
      <ProgramCalendarContent searchParams={searchParams} />
    </Suspense>
  );
}

const TABS: Record<CalendarTab, { label: string; href: string }> = {
  iterations: { label: "İterasyonlar", href: "/program-calendar" },
  sprints: { label: "Sprintler", href: "/program-calendar?tab=sprints" },
  events: { label: "Etkinlikler", href: "/program-calendar?tab=events" },
};

async function ProgramCalendarContent({ searchParams }: Pick<PageProps<"/program-calendar">, "searchParams">) {
  const access = await checkProgramCalendarAccess();
  if (access.status === "denied") {
    return <AccessDenied />;
  }

  const { tab: rawTab } = await searchParams;
  const tab: CalendarTab = rawTab === "sprints" || rawTab === "events" ? rawTab : "iterations";
  const data = await fetchProgramCalendar();

  return (
    <main className={styles.page}>
      <nav className={styles.tabs} aria-label="Takvim sekmeleri">
        {(Object.keys(TABS) as CalendarTab[]).map((key) => (
          <Link key={key} href={TABS[key].href} aria-current={key === tab ? "page" : undefined}>
            {TABS[key].label}
            <span className={styles.tabCount}>{data[key].length}</span>
          </Link>
        ))}
      </nav>
      {/* key: sekme değişince açık form ve taslak diğer sekmeye taşınmaz. */}
      <ProgramCalendar key={tab} tab={tab} {...data} />
    </main>
  );
}
