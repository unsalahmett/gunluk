import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import AccessDenied from "@/components/AccessDenied";
import Pagination from "@/components/Pagination";
import RequestsTable from "@/components/RequestsTable";
import RequestsKpis from "@/components/RequestsKpis";
import StatusCards from "@/components/StatusCards";
import Search from "@/components/ui/Search";
import { istanbulToday } from "@/lib/attendance-grid";
import { checkRequestsAccess } from "@/lib/panel-access";
import { parsePage } from "@/lib/records-query";
import {
  REQUEST_QUERY_MAX_LENGTH,
  hasAnyFilter,
  parseRequestFilters,
  requestsHref,
} from "@/lib/request-filters";
import { fetchInbox, fetchPanelRequests } from "@/lib/requests-query";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Talepler",
};

// 09 · GNL-3.6-T2 · Talep kutusu sayfası.
// 21 Aralık revizesi: sekmeler ve filtre satırı kaldırıldı; sayfa açılınca bütün talepler listelenir. Üstte nabız
// kartları (bugün gelen, açılmamış, yanıt bekleyen, kapanma oranı). Altında gelen kutusu: solda durum menüsü (basınca o
// duruma süzer), sağda sonuç kartı: en üstte arama (?q=, takip no ve başlık), sonra güne göre gruplanmış sayfalı
// liste. Üst çubukta bu sayfada arama kutusu yoktur.
// Oturum ve adres parametreleri isteğe bağlı olduğu için hepsi Suspense içinde okunur (cacheComponents).
export default function RequestsPage({ searchParams }: PageProps<"/requests">) {
  return (
    <Suspense fallback={<p>Yükleniyor…</p>}>
      <RequestsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function RequestsContent({
  searchParams,
}: Pick<PageProps<"/requests">, "searchParams">) {
  const access = await checkRequestsAccess();

  if (access.status === "denied") {
    return <AccessDenied />;
  }

  const params = await searchParams;
  const filters = parseRequestFilters(params);
  const page = parsePage(params.page);
  const today = istanbulToday();
  const [inbox, allRequests] = await Promise.all([
    fetchInbox(filters, page),
    fetchPanelRequests(),
  ]);

  // Son sayfadan büyük bir sayfa istendiyse son sayfaya gönder.
  if (inbox.total > 0 && inbox.rows.length === 0) {
    redirect(requestsHref(filters, inbox.pageCount));
  }

  return (
    <main className={styles.page}>
      <h1 className="sr-only">Talepler</h1>
      <RequestsKpis requests={allRequests} filters={filters} today={today} />

      <div className={styles.inbox}>
        <StatusCards requests={allRequests} filters={filters} today={today} />

        <section className={styles.results}>
          <Search
            placeholder="Takip no ya da başlıkta ara"
            label="Taleplerde ara: takip numarası ya da başlık"
            resultText={`${inbox.total.toLocaleString("tr-TR")} sonuç`}
            maxLength={REQUEST_QUERY_MAX_LENGTH}
          />

          {inbox.total === 0 ? (
            <div className={styles.empty}>
              {hasAnyFilter(filters) ? (
                <>
                  <p className={styles.emptyTitle}>
                    {filters.query
                      ? `“${filters.query}” ile eşleşen talep yok.`
                      : "Bu durumda talep yok."}
                  </p>
                  <Link href={requestsHref()} className={styles.clear}>
                    Bütün talepleri göster
                  </Link>
                </>
              ) : (
                <>
                  <p className={styles.emptyTitle}>Henüz talep yok.</p>
                  <p>
                    Katılımcılar mobilden öneri ya da destek talebi açtıkça
                    burada görünür.
                  </p>
                </>
              )}
            </div>
          ) : (
            <>
              <RequestsTable rows={inbox.rows} today={today} />
              <Pagination
                page={inbox.page}
                pageCount={inbox.pageCount}
                hrefFor={(p) => requestsHref(filters, p)}
              />
            </>
          )}
        </section>
      </div>
    </main>
  );
}
