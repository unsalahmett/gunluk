import Link from "next/link";
import type { CSSProperties } from "react";
import type { InboxRow } from "@/lib/requests-query";
import Avatar from "./Avatar";
import { istanbulDay, shiftDay } from "./requests-days";
import styles from "./RequestsTable.module.css";

// Talep kutusu listesi (GNL-3.6-T2). 21 Aralık revizesi: tablo yerine güne göre gruplanmış gelen kutusu. Her günün
// başlığı ("Bugün", "Dün", "19 Aralık Cumartesi") kaydırırken üst çubuğun altında yapışık kalır.
// AC2: takip no, tür, başlık, talep sahibi, atanan, durum, oluşturulma tarihi. Satırda: sahibin avatarı, başlık,
// altında "sahip · takip no · tür"; sağda atanan grup, durum ve saat (gün, grubun başlığındadır).
// AC4: grubu olmayan talepte "Atama bekliyor" etiketi. AC5: panelde açılmamış talep kalın, avatarında amber nokta.
// 05 · GNL-8.3-T1: 2 iş günü içinde ilk yanıtı gelmeyen açık talepte durumun yanında "Gecikti" etiketi.
// Satırın tamamı tıklanır: başlıktaki bağlantı, satırı kaplayan görünmez bir katman açar; satırın her yerine basmak
// detayı açar ve bağlantı klavyeyle de tek odak noktasıdır. Satıra ileride bağımsız bir düğme eklenirse `.action`
// sınıfı verilmeli: katmanın üstünde durur, basınca detay açılmaz.

const fullDate = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Istanbul",
});
const time = new Intl.DateTimeFormat("tr-TR", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Istanbul",
});
// Grup başlığı için gün adı; gün metni (YYYY-AA-GG) öğlen UTC olarak okunur, saat dilimi kayması olmaz.
const dayName = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", weekday: "long", timeZone: "UTC" });
const dayNameWithYear = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "long",
  year: "numeric",
  weekday: "long",
  timeZone: "UTC",
});

function dayLabel(day: string, today: string): string {
  if (day === today) return "Bugün";
  if (day === shiftDay(today, -1)) return "Dün";
  const date = new Date(`${day}T12:00:00Z`);
  return (day.slice(0, 4) === today.slice(0, 4) ? dayName : dayNameWithYear).format(date);
}

/** Satırlar en yeni önce gelir; art arda aynı güne düşenler bir grupta toplanır. */
// `start`: grubun ilk satırının listedeki sırası (giriş animasyonu bütün liste boyunca sırayla akar).
function groupByDay(rows: InboxRow[]): { day: string; start: number; rows: InboxRow[] }[] {
  const groups: { day: string; start: number; rows: InboxRow[] }[] = [];
  rows.forEach((row, i) => {
    const day = istanbulDay(row.createdAt);
    const last = groups[groups.length - 1];
    if (last && last.day === day) last.rows.push(row);
    else groups.push({ day, start: i, rows: [row] });
  });
  return groups;
}

export default function RequestsTable({ rows, today }: { rows: InboxRow[]; today: string }) {
  return (
    <div className={styles.inbox}>
      {groupByDay(rows).map((group) => {
        const label = dayLabel(group.day, today);
        const unopened = group.rows.filter((r) => r.unopened).length;
        return (
          <section key={group.day} className={styles.group} aria-label={label}>
            <h3 className={styles.dayHead} data-today={group.day === today || undefined}>
              <span className={styles.dayName}>{label}</span>
              <span className={styles.dayCount}>{group.rows.length} talep</span>
              {unopened > 0 ? <span className={styles.dayNew}>{unopened} açılmamış</span> : null}
            </h3>
            <ol className={styles.list}>
              {group.rows.map((row, j) => (
                <li
                  key={row.id}
                  className={row.unopened ? `${styles.row} ${styles.unopened}` : styles.row}
                  style={{ "--n": Math.min(group.start + j, 20) } as CSSProperties}
                >
                  <span className={styles.who}>
                    <Avatar name={row.ownerName} size={36} />
                    {row.unopened ? <span className={styles.newDot} aria-hidden="true" /> : null}
                  </span>

                  <span className={styles.main}>
                    {/* Detay sayfası: 11 · GNL-3.7-T1 */}
                    <Link href={`/requests/${row.id}`} className={styles.rowLink}>
                      {row.unopened ? <span className={styles.srOnly}>Açılmamış: </span> : null}
                      {row.title}
                    </Link>
                    <span className={styles.meta}>
                      <span className={styles.owner}>{row.ownerName}</span>
                      <span aria-hidden="true">·</span>
                      <span className={styles.no}>{row.trackingNo}</span>
                      <span aria-hidden="true">·</span>
                      <span>{row.typeName}</span>
                    </span>
                  </span>

                  <span className={styles.assignee}>
                    <span className={styles.srOnly}>Atanan: </span>
                    {row.groupName === null ? (
                      <span className={styles.unassigned}>Atama bekliyor</span>
                    ) : (
                      <span className={styles.assigned}>{row.groupName}</span>
                    )}
                  </span>

                  <span className={styles.statusCell}>
                    <span className={`${styles.status} ${styles[`status_${row.statusCode}`] ?? ""}`}>{row.statusName}</span>
                    {row.overdue ? <span className={styles.overdue}>Gecikti</span> : null}
                  </span>

                  <span className={styles.when}>
                    <time dateTime={row.createdAt} title={fullDate.format(new Date(row.createdAt))}>
                      {time.format(new Date(row.createdAt))}
                    </time>
                    <span className={styles.chev} aria-hidden="true">
                      →
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
        );
      })}
    </div>
  );
}
