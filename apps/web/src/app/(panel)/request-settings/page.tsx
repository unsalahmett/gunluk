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
// Yeni arayüz: üstte özet (talep türü, grup, sorumlu kişi, yönlendirme oranı), altta yan yana Varsayılan gruplar ve Gruplar panelleri.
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

  const found = requestTypes.flatMap((t) => (t.status === "found" ? [t] : []));
  const activeGroups = groups.filter((g) => g.isActive);
  const memberIds = new Set(activeGroups.flatMap((g) => g.members.filter((m) => m.isActive).map((m) => m.userId)));
  const routed = found.filter((t) => t.warning === "none").length;
  const unrouted = requestTypes.length - routed;
  const routedShare = requestTypes.length === 0 ? 0 : Math.round((routed / requestTypes.length) * 100);
  const emptyGroups = activeGroups.filter((g) => g.members.length === 0).length;

  return (
    <main className={styles.page}>

      <ul className={styles.stats} aria-label="Özet">
        <li className={styles.stat}>
          <span className={styles.statLabel}>Talep türü</span>
          <strong>{requestTypes.length}</strong>
          <small>{found.length === requestTypes.length ? "Hepsi tanımlı" : `${requestTypes.length - found.length} tür tanımlı değil`}</small>
        </li>
        <li className={styles.stat}>
          <span className={styles.statLabel}>Aktif grup</span>
          <strong>{activeGroups.length}</strong>
          <small>{emptyGroups > 0 ? `${emptyGroups} grup üyesiz` : "Hepsinde üye var"}</small>
        </li>
        <li className={styles.stat}>
          <span className={styles.statLabel}>Sorumlu kişi</span>
          <strong>{memberIds.size}</strong>
          <small>aktif gruplarda</small>
        </li>
        <li className={styles.stat} data-tone={unrouted > 0 ? "warn" : "ok"}>
          <span className={styles.statLabel}>Yönlendirme</span>
          <strong>%{routedShare}</strong>
          <small>{unrouted > 0 ? `${unrouted} türün varsayılan grubu yok` : "Her tür bir gruba düşüyor"}</small>
          <span className={styles.meter} aria-hidden="true">
            <i style={{ width: `${routedShare}%` }} />
          </span>
        </li>
      </ul>

      <div className={styles.grid}>
        <TypeRoutingSettings requestTypes={requestTypes} groups={groups} />
        <GroupSettings
          groups={groups}
          people={people}
          routedTypes={found.map((t) => ({ id: t.id, name: t.name, groupId: t.groupId }))}
        />
      </div>
    </main>
  );
}
