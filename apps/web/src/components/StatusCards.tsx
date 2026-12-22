import Link from "next/link";
import type { CSSProperties } from "react";
import Ticker from "./ui/Ticker";
import { type RequestFilters, requestsHref } from "@/lib/request-filters";
import type { PanelRequestRow } from "@/lib/requests-query";
import { istanbulDay, shiftDay } from "./requests-days";
import styles from "./StatusCards.module.css";

const STATUSES = [
  { code: "open", label: "Açık" },
  { code: "claimed", label: "Üstlenildi" },
  { code: "answered", label: "Yanıtlandı" },
  { code: "closed", label: "Kapandı" },
] as const;

const TREND_DAYS = 14;
const weekday = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", timeZone: "UTC" });

// Talep kutusunun sol sütunu (21 Aralık revizesi: yatay durum şeridi yerine dikey durum menüsü).
// Üstte bütün talep sayısı ve durumların oranını gösteren tek parça çubuk; altında durum listesi (sayı ve pay).
// Sayılar kişinin görebildiği BÜTÜN talepler üzerinden hesaplanır (RLS; liste süzmesinden ve sayfadan bağımsız).
// Duruma basınca liste o duruma süzülür (arama korunur, sayfa 1'e döner); seçili duruma yeniden basınca süzme kalkar.
// İptal edilen talep varsa ayrı satırda görünür; yoksa satır çıkmaz. En altta son 14 günde gelen talep sütunları.
export default function StatusCards({
  requests,
  filters,
  today,
}: {
  requests: PanelRequestRow[];
  filters: RequestFilters;
  today: string;
}) {
  const total = requests.length;
  const cancelled = requests.filter((r) => r.status === "cancelled").length;
  const items = cancelled > 0 ? [...STATUSES, { code: "cancelled", label: "İptal" } as const] : STATUSES;
  const counts = items.map((item) => ({
    ...item,
    count: requests.filter((r) => r.status === item.code).length,
  }));
  const share = (n: number) => (total === 0 ? 0 : Math.round((n / total) * 100));

  // Son 14 gün: her gün gelen talep sayısı (İstanbul günü). Bugün amber.
  const days = Array.from({ length: TREND_DAYS }, (_, i) => shiftDay(today, i - (TREND_DAYS - 1)));
  const perDay = new Map(days.map((d) => [d, 0]));
  for (const r of requests) {
    const day = istanbulDay(r.created_at);
    const n = perDay.get(day);
    if (n !== undefined) perDay.set(day, n + 1);
  }
  const peak = Math.max(1, ...perDay.values());
  const trendTotal = [...perDay.values()].reduce((a, b) => a + b, 0);

  return (
    <aside className={styles.menu} aria-label="Durumlar">
      <div className={styles.summary}>
        <span className={styles.kicker}>Bütün talepler</span>
        <p className={styles.total}>
          <strong>
            <Ticker value={total} delay={120} />
          </strong>
          <span>talep</span>
        </p>
        {/* Durumların oranı: tek parça çubuk; renkler listedeki işaretlerle aynı. */}
        <span className={styles.ratio} aria-hidden="true">
          {counts
            .filter((c) => c.count > 0)
            .map((c, i) => (
              <i key={c.code} data-status={c.code} style={{ "--w": c.count, "--k": i } as CSSProperties} />
            ))}
        </span>
      </div>

      <ul className={styles.list}>
        <li>
          <Link
            href={requestsHref({ ...filters, status: null })}
            className={styles.item}
            aria-current={filters.status === null ? "true" : undefined}
          >
            <span className={styles.label}>Tümü</span>
            <span className={styles.count}>{total}</span>
          </Link>
        </li>
        {counts.map((c, i) => {
          const active = filters.status === c.code;
          return (
            <li key={c.code} style={{ "--k": i + 1 } as CSSProperties}>
              <Link
                href={requestsHref({ ...filters, status: active ? null : c.code })}
                className={styles.item}
                data-status={c.code}
                aria-current={active ? "true" : undefined}
                title={active ? "Süzmeyi kaldır" : `${c.label} talepleri göster`}
              >
                <span className={styles.label}>{c.label}</span>
                <small className={styles.share}>%{share(c.count)}</small>
                <span className={styles.count}>{c.count}</span>
              </Link>
            </li>
          );
        })}
      </ul>

      <figure className={styles.trend}>
        <figcaption>
          <span>Son {TREND_DAYS} gün</span>
          <b>{trendTotal} talep</b>
        </figcaption>
        <ol className={styles.bars}>
          {days.map((d, i) => {
            const n = perDay.get(d) ?? 0;
            const label = weekday.format(new Date(`${d}T12:00:00Z`));
            return (
              <li
                key={d}
                data-today={d === today || undefined}
                style={{ "--h": n / peak, "--k": i } as CSSProperties}
                title={`${label}: ${n} talep`}
              >
                <span className="sr-only">
                  {label}: {n} talep
                </span>
              </li>
            );
          })}
        </ol>
      </figure>
    </aside>
  );
}
