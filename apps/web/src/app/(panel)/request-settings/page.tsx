import type { Metadata } from "next";
import { Suspense } from "react";
import AccessDenied from "@/components/AccessDenied";
import GroupSettings from "@/components/GroupSettings";
import TopicSettings from "@/components/TopicSettings";
import { checkRequestSettingsAccess } from "@/lib/panel-access";
import { fetchRequestSettings } from "@/lib/request-settings-query";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Talep ayarları",
};

// 02 · GNL-8.1-T2 · Talep ayarları: konular, alt konular, gruplar, üyeler ve konu → sorumlu grup yönlendirmesi.
// Yalnız Program ekibi (gunluk / request_settings / update); asıl koruma RLS'tedir.
// Oturum isteğe bağlı okunduğu için Suspense içinde çalışır (cacheComponents).
export default function RequestSettingsPage() {
  return (
    <Suspense fallback={<p>Yükleniyor…</p>}>
      <RequestSettingsContent />
    </Suspense>
  );
}

async function RequestSettingsContent() {
  const access = await checkRequestSettingsAccess();
  if (access.status === "denied") {
    return <AccessDenied />;
  }

  const { topics, groups, people } = await fetchRequestSettings();

  return (
    <main className={styles.page}>
      <div className="page-head">
        <h1>Talep ayarları</h1>
      </div>
      <section aria-labelledby="topics-heading">
        <h2 id="topics-heading">Konular</h2>
        <TopicSettings topics={topics} groups={groups} />
      </section>
      <section aria-labelledby="groups-heading">
        <h2 id="groups-heading">Gruplar</h2>
        <GroupSettings groups={groups} people={people} />
      </section>
    </main>
  );
}
