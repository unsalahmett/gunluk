import type { Metadata } from "next";
import { Suspense } from "react";
import AccessDenied from "@/components/AccessDenied";
import GroupSettings from "@/components/GroupSettings";
import TypeRoutingSettings from "@/components/TypeRoutingSettings";
import { checkRequestSettingsAccess } from "@/lib/panel-access";
import { fetchRequestSettings } from "@/lib/request-settings-query";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Talep ayarları",
};

// 02 · GNL-8.1-T2 · Talep ayarları: talep türlerinin varsayılan grubu, gruplar ve üyeler.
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

  const { requestTypes, groups, people } = await fetchRequestSettings();

  return (
    <main className={styles.page}>
      <div className="page-head">
        <h1>Talep ayarları</h1>
      </div>
      <section aria-labelledby="default-groups-heading">
        <h2 id="default-groups-heading">Varsayılan gruplar</h2>
        <p>Yeni talep, türünün varsayılan grubuna düşer.</p>
        <TypeRoutingSettings requestTypes={requestTypes} groups={groups} />
      </section>
      <section aria-labelledby="groups-heading">
        <h2 id="groups-heading">Gruplar</h2>
        <GroupSettings groups={groups} people={people} />
      </section>
    </main>
  );
}
