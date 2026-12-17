import Link from "next/link";
import type { PanelEntryRow } from "@/lib/records-query";
import { bodyPreview, formatRecordDate, kindLabel, participantName } from "@/lib/record-format";
import styles from "./RecordsTable.module.css";

type Props = {
  rows: PanelEntryRow[];
  /** Detayı açık kayıt (?entry); yoksa null. */
  selectedId: string | null;
  /** Kaydın detay panelini açan adres (06 · GNL-3.1-T4): sayfa ve filtreler korunur, ?entry=<kayıt id> eklenir. */
  entryHref: (id: string) => string;
};

// Kayıt listesi tablosu (GNL-3.1-T3, AC3): katılımcı, ekip, tür, tarih, metnin ilk 140 karakteri.
// Satıra tıklanınca kayıt detay paneli açılır (GNL-3.1 AC5): metin hücresindeki bağlantı bütün satırı kaplar.
// 04 · GNL-8.2-T2: yayından kaldırılan kayıt (yalnız program ekibi görür) "Kaldırıldı" etiketiyle listelenir.
function initials(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "")).toLocaleUpperCase("tr-TR");
}

export default function RecordsTable({ rows, selectedId, entryHref }: Props) {
  // Dar ekranda (ör. 390 px) tablo sayfayı taşırmaz, kendi kutusunda yatay kaydırılır.
  // Kutu klavyeyle de kaydırılabilsin diye odaklanabilir ve adlandırılmış.
  return (
    <div className={styles.scroll} role="region" aria-label="Kayıtlar tablosu" tabIndex={0}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Katılımcı</th>
            <th scope="col">Ekip</th>
            <th scope="col">Tür</th>
            <th scope="col">Tarih</th>
            <th scope="col">Kayıt</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className={row.id === selectedId ? `${styles.row} ${styles.selected}` : styles.row}>
              <td>
                <span className={styles.person}>
                  <i aria-hidden="true">{initials(participantName(row))}</i>
                  {participantName(row)}
                </span>
              </td>
              <td>{row.squad_name ?? "—"}</td>
              <td>
                <span className={`${styles.kind} ${styles[`kind_${row.kind}`] ?? ""}`}>{kindLabel(row.kind)}</span>
              </td>
              <td>
                <time dateTime={row.created_at}>{formatRecordDate(row.created_at)}</time>
              </td>
              <td className={styles.body}>
                <Link
                  href={entryHref(row.id)}
                  scroll={false}
                  className={styles.rowLink}
                  aria-current={row.id === selectedId ? "true" : undefined}
                >
                  <span className={styles.excerpt}>
                    {row.removed_at ? <span className={styles.removed}>Kaldırıldı</span> : null}
                    {bodyPreview(row)}
                  </span>
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
