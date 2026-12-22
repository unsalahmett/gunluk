import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import Icon, { type IconName } from "./Icon";
import Ticker from "./ui/Ticker";
import { type RequestFilters, requestsHref } from "@/lib/request-filters";
import { AWAITING_REPLY_STATUSES, type PanelRequestRow, isUnopened } from "@/lib/requests-query";
import { daysBetween, istanbulDay, shiftDay } from "./requests-days";
import styles from "./RequestsKpis.module.css";

// Talepler ekranının nabız kartları (Genel bakış ile aynı dil: renkli ikon kutusu, kademeli sayan sayı, sırayla
// yerine oturan kartlar). Sayılar kişinin görebildiği BÜTÜN talepler üzerinden hesaplanır (RLS; listedeki süzmeden
// ve sayfadan bağımsız). "Bugün" sunucu sayfasından gelir (İstanbul günü).
type Tone = "amber" | "violet" | "blue" | "green";

export default function RequestsKpis({
  requests,
  filters,
  today,
}: {
  requests: PanelRequestRow[];
  filters: RequestFilters;
  today: string;
}) {
  const yesterday = shiftDay(today, -1);
  const weekStart = shiftDay(today, -6);
  let todayCount = 0;
  let yesterdayCount = 0;
  let weekCount = 0;
  for (const r of requests) {
    const day = istanbulDay(r.created_at);
    if (day === today) todayCount++;
    if (day === yesterday) yesterdayCount++;
    if (day >= weekStart && day <= today) weekCount++;
  }

  const unopened = requests.filter(isUnopened).length;
  const awaiting = requests.filter((r) => AWAITING_REPLY_STATUSES.includes(r.status));
  // En eski bekleyen: liste en yeni önce geldiği için sonuncusu en eskisidir; yine de sıraya güvenmeden bulunur.
  const oldestDay = awaiting.reduce<string | null>((min, r) => {
    const day = istanbulDay(r.created_at);
    return min === null || day < min ? day : min;
  }, null);
  const oldest = oldestDay === null ? 0 : Math.max(0, daysBetween(oldestDay, today));

  // Kapanma oranı: iptal edilenler hesaba katılmaz (sonuçlanması beklenmeyen talep).
  const live = requests.filter((r) => r.status !== "cancelled");
  const closed = live.filter((r) => r.status === "closed").length;
  const rate = live.length === 0 ? 0 : Math.round((closed / live.length) * 100);

  return (
    <div className={styles.kpis}>
      <Kpi i={0} icon="calendar" tone="amber" label="Bugün gelen">
        <p className={styles.value}>
          <strong>
            <Ticker value={todayCount} delay={200} />
          </strong>
          <span>talep</span>
        </p>
        <p className={styles.foot}>
          <span className={styles.chip}>Dün {yesterdayCount}</span>
          Son 7 günde {weekCount}
        </p>
      </Kpi>

      <Kpi i={1} icon="requests" tone="violet" label="Açılmamış">
        <p className={styles.value}>
          <strong>
            <Ticker value={unopened} delay={270} />
          </strong>
          <span>talep</span>
        </p>
        <p className={styles.foot}>
          {unopened > 0 ? (
            <>
              <span className={styles.dot} aria-hidden="true" />
              Listede kalın ve amber noktalı
            </>
          ) : (
            <span className={styles.ok}>Hepsi okundu</span>
          )}
        </p>
      </Kpi>

      <Kpi i={2} icon="records" tone="blue" label="Yanıt bekleyen">
        <p className={styles.value}>
          <strong>
            <Ticker value={awaiting.length} delay={340} />
          </strong>
          <span>açık ya da üstlenilmiş</span>
        </p>
        <p className={styles.foot}>
          {awaiting.length > 0 ? (
            <span className={oldest >= 7 ? styles.flag : styles.chip}>En eski {oldest} gün</span>
          ) : (
            <span className={styles.ok}>Bekleyen yok</span>
          )}
          <Link href={requestsHref({ ...filters, status: "open" })} className={styles.more}>
            Açıklar
            <span aria-hidden="true">→</span>
          </Link>
        </p>
      </Kpi>

      <Kpi i={3} icon="compare" tone="green" label="Kapanma oranı">
        <p className={styles.value}>
          <strong>
            %<Ticker value={rate} delay={410} />
          </strong>
          <span>
            {closed}/{live.length} kapandı
          </span>
        </p>
        <span className={styles.meter} aria-hidden="true">
          <i style={{ "--w": rate / 100 } as CSSProperties} />
        </span>
      </Kpi>
    </div>
  );
}

function Kpi({ i, icon, tone, label, children }: { i: number; icon: IconName; tone: Tone; label: string; children: ReactNode }) {
  return (
    <section className={styles.kpi} style={{ "--i": i } as CSSProperties}>
      <header className={styles.head}>
        <span className={styles.tile} data-tone={tone}>
          <Icon name={icon} size={18} />
        </span>
        <h2>{label}</h2>
      </header>
      {children}
    </section>
  );
}
