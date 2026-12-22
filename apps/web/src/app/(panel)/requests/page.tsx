import type { Metadata } from "next";
import { Suspense } from "react";
import AccessDenied from "@/components/AccessDenied";
import RequestFilters from "@/components/RequestFilters";
import StatusCards from "@/components/StatusCards";
import RequestTabs from "@/components/RequestTabs";
import RequestsTable from "@/components/RequestsTable";
import { checkRequestsAccess } from "@/lib/panel-access";
import { hasAnyFilter, parseRequestFilters } from "@/lib/request-filters";
import {
  fetchInbox,
  fetchPanelRequests,
  fetchRequestFilterOptions,
  INBOX_LIMIT,
  parseInboxTab,
  type InboxTab,
} from "@/lib/requests-query";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Talepler",
};

// 09 · GNL-3.6-T2 · Talep kutusu sayfası
// 10 · GNL-3.6-T3 · Filtreler (tür, durum, atanan grup, tarih aralığı) sekmelerle birlikte çalışır.
// Oturum, ?tab ve filtreler isteğe bağlı olduğu için hepsi Suspense içinde okunur (cacheComponents).
export default function RequestsPage({ searchParams }: PageProps<"/requests">) {
  return (
    <Suspense fallback={<p>Yükleniyor…</p>}>
      <RequestsContent searchParams={searchParams} />
    </Suspense>
  );
}

const EMPTY_MESSAGES: Record<InboxTab, string> = {
  awaiting: "Yanıt bekleyen talep yok.",
  mine: "Alanınızda talep yok.",
  all: "Henüz talep yok.",
};

async function RequestsContent({ searchParams }: Pick<PageProps<"/requests">, "searchParams">) {
  const access = await checkRequestsAccess();

  if (access.status === "denied") {
    return <AccessDenied />;
  }

  const { userId } = access;
  const params = await searchParams;
  const tab = parseInboxTab(params.tab);
  const filters = parseRequestFilters(params);
  const [{ rows, hasMore }, filterOptions, allRequests] = await Promise.all([
    fetchInbox(tab, userId, filters),
    fetchRequestFilterOptions(filters.groupId, filters.typeId),
    fetchPanelRequests(),
  ]);

  return (
    <main className={styles.page}>
      <div className="page-head">
        <h1>Talepler</h1>
        <p>Gelen öneri ve destek talepleri; durum kartına basınca süzülür.</p>
      </div>
      <StatusCards requests={allRequests} filters={filters} />
      <RequestTabs current={tab} filters={filters} />
      <RequestFilters tab={tab} options={filterOptions} values={filters} />
      <section className="glass table-card">
        <div className="card-head">
          <span>{rows.length} talep</span>
        </div>
        {rows.length === 0 ? (
          <p className={styles.empty}>{hasAnyFilter(filters) ? "Bu filtrelere uyan talep yok." : EMPTY_MESSAGES[tab]}</p>
        ) : (
          <RequestsTable rows={rows} />
        )}
      </section>
      {hasMore ? <p className={styles.limitNote}>En yeni {INBOX_LIMIT} talep gösteriliyor.</p> : null}
    </main>
  );
}
