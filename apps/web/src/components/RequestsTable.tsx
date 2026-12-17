import Link from "next/link";
import { formatRecordDate } from "@/lib/record-format";
import type { InboxRow } from "@/lib/requests-query";
import styles from "./RequestsTable.module.css";

// Talep kutusu tablosu (GNL-3.6-T2).
// AC2: takip no, tür, başlık, talep sahibi, atanan, durum, oluşturulma tarihi.
// AC4: grubu olmayan talepte "Atama bekliyor" etiketi. AC5: panelde açılmamış talep kalın.
// 05 · GNL-8.3-T1: 2 iş günü içinde ilk yanıtı gelmeyen açık talepte durumun yanında "Gecikti" etiketi.
export default function RequestsTable({ rows }: { rows: InboxRow[] }) {
  return (
    <table className={styles.table}>
      <thead>
        <tr>
          <th scope="col">Takip no</th>
          <th scope="col">Tür</th>
          <th scope="col">Başlık</th>
          <th scope="col">Talep sahibi</th>
          <th scope="col">Atanan</th>
          <th scope="col">Durum</th>
          <th scope="col">Tarih</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id} className={row.unopened ? styles.unopened : undefined}>
            <td className={styles.no}>{row.trackingNo}</td>
            <td>{row.typeName}</td>
            <td className={styles.title}>
              {/* Detay sayfası: 11 · GNL-3.7-T1 */}
              <Link href={`/requests/${row.id}`}>{row.title}</Link>
            </td>
            <td>{row.ownerName}</td>
            <td>
              {row.groupName === null ? <span className={styles.unassigned}>Atama bekliyor</span> : row.groupName}
            </td>
            <td>
              <span className={`${styles.status} ${styles[`status_${row.statusCode}`] ?? ""}`}>{row.statusName}</span>
              {row.overdue ? <span className={styles.overdue}>Gecikti</span> : null}
            </td>
            <td>
              <time dateTime={row.createdAt}>{formatRecordDate(row.createdAt)}</time>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
